// node scripts/calibrate-legendary-loot.mjs <wasmegg-json-dir> [--check]
// See docs/game-api.md for pinned wasmegg downloads, checksums, and replay check.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import model from "../src/data/guide-loot.json" with { type: "json" };
import { ENUMS } from "../src/domain/catalog.js";
import {
  offTargetScale,
  untargetedItemRate,
} from "../src/domain/guide-loot.js";
import {
  PRE_REVISION,
  fitLootModel,
  loadPostLoot,
  readVerified,
} from "./import-guide-loot.mjs";

const dir = process.argv[2];
assert(
  dir,
  "Usage: node scripts/calibrate-legendary-loot.mjs <wasmegg-json-dir> [--check]",
);

const postLoot = loadPostLoot(dir);
const preLoot = readVerified(dir, "loot-2025-03-13.json");
const config = readVerified(dir, "eiafx-config.json");
const data = readVerified(dir, "eiafx-data.json");
const legacy = readVerified(dir, "legacy-henerprise.json");

const round = (n) => Number(n.toFixed(5));

// Fit pre-crossover parametric voyage curves only for legendary-capable voyages.
const minLegQuality = Math.min(
  ...model.artifacts.flatMap((a) =>
    a.tiers
      .filter((t) => t.drops && t.rarities.includes(3))
      .map((t) => t.quality),
  ),
);
const { model: preModel } = fitLootModel(preLoot, config, data, {
  constants: model.constants,
  shipFilter: (_ship, _dur, v) =>
    Math.round(100 * (v.maxQuality + v.maxStars * v.levelQualityBump)) / 100 >=
    minLegQuality,
});

const preVoyages = {};
for (const [ship, s] of preModel.ships.entries()) {
  for (const [duration, v] of s.voyages.entries()) {
    if (v.u) preVoyages[`${ship}:${duration}`] = { u: v.u, t: v.t };
  }
}

function calibrateRegime(regimeModel, { missions }) {
  const untargeted = {};
  const offTarget = {};
  for (const { afxShip: ship, afxDurationType: duration, levels } of missions) {
    const voyage = regimeModel.ships[ship]?.voyages[duration];
    if (!voyage?.u) continue;
    for (const isUntargeted of [true, false]) {
      if (!isUntargeted && !voyage.t) continue;
      const tiers = new Map();
      let observed = 0,
        expected = 0;
      for (const { level: stars, targets } of levels) {
        for (const { targetAfxId: target, totalDrops, items } of targets) {
          if (!totalDrops) continue;
          if (isUntargeted ? target !== 10000 : target === 10000) continue;
          const scale = isUntargeted
            ? 1
            : offTargetScale(regimeModel, voyage, stars, target);
          assert.notEqual(scale, null);
          const counts = new Map(
            items.map((i) => [`${i.afxId}:${i.afxLevel}`, i.counts[3] ?? 0]),
          );
          // Replay the parametric equation at the recorded star level and slot
          // count. The focused family already has its own fitted equation.
          for (const a of regimeModel.artifacts) {
            if (!isUntargeted && a.id === target) continue;
            for (const [level, tier] of a.tiers.entries()) {
              if (!tier.rarities.includes(3)) continue;
              const key = `${a.id}:${level}`;
              const rate = untargetedItemRate(
                regimeModel.constants,
                voyage,
                stars,
                a,
                level + 1,
                3,
              );
              if (!rate) continue;
              const n = counts.get(key) ?? 0,
                mu = totalDrops * scale * rate;
              const row = tiers.get(key) ?? { n: 0, mu: 0, stars: {} };
              row.n += n;
              row.mu += mu;
              const cell = (row.stars[stars] ??= { n: 0, mu: 0 });
              cell.n += n;
              cell.mu += mu;
              tiers.set(key, row);
              observed += n;
              expected += mu;
            }
          }
        }
      }
      // Use the parametric model for small samples. Shrink rare tiers toward
      // the voyage ratio with the weight of 50 expected drops.
      if (expected < 100) continue;
      const pooled = observed / expected;
      const byTier = {},
        byStar = {};
      for (const [key, { n, mu }] of tiers)
        if (mu >= 10) byTier[key] = round((n + 50 * pooled) / (mu + 50));
      // Only fit a residual star effect with enough data to resolve a few percent.
      for (const { level } of levels) {
        let count = 0,
          predicted = 0;
        for (const [key, row] of tiers) {
          const cell = row.stars[level];
          if (!cell) continue;
          count += cell.n;
          predicted += cell.mu * (byTier[key] ?? pooled);
        }
        if (predicted >= 500) byStar[level] = round(count / predicted);
      }
      (isUntargeted ? untargeted : offTarget)[`${ship}:${duration}`] = {
        pooled: round(pooled),
        byTier,
        byStar,
      };
    }
  }
  return { untargeted, offTarget };
}

const post = calibrateRegime(model, postLoot);
const preCal = calibrateRegime(preModel, preLoot);

// Pre-targeting extended Henerprise. Stars affected capacity, so weight
// the old observations by drops, not by the number of launches.
const legacyExtended = { total: 0, counts: {} };
for (const { count, rewards } of Object.values(legacy.henerprise.epic)) {
  legacyExtended.total += count;
  for (const [name, levels] of Object.entries(rewards))
    for (const [level, { legendary }] of Object.entries(levels)) {
      if (!legendary) continue;
      const id = ENUMS[name.toUpperCase()];
      assert(Number.isInteger(id));
      const key = `${id}:${level}`;
      legacyExtended.counts[key] =
        (legacyExtended.counts[key] ?? 0) + legendary;
    }
}

const file = new URL("../src/data/legendary-loot.json", import.meta.url);
const output = {
  revision: model.revision,
  preRevision: PRE_REVISION,
  post,
  pre: { voyages: preVoyages, ...preCal },
  legacyExtended,
};

if (process.argv.includes("--check")) {
  assert.deepEqual(JSON.parse(readFileSync(file)), output);
  const { legendaryLuck } = await import("../src/domain/legendary-luck.js");
  for (const [label, snap, isPre] of [
    ["Post-crossover", postLoot, false],
    ["Pre-crossover", preLoot, true],
  ]) {
    const lootGroups = [];
    let actual = 0;
    for (const m of snap.missions)
      for (const l of m.levels)
        for (const t of l.targets) {
          if (!t.totalDrops) continue;
          lootGroups.push({
            ship: m.afxShip,
            durationType: m.afxDurationType,
            level: l.level,
            target: t.targetAfxId === 10000 ? null : t.targetAfxId,
            capacity: t.totalDrops,
            ...(isPre && { pre: true }),
            count: 1,
          });
          for (const item of t.items) actual += item.counts[3] ?? 0;
        }
    const { rows } = legendaryLuck(
      { items: [], craftCounts: {} },
      { artifacts: { craftingXp: 0 }, artifactsDb: { lootGroups } },
    );
    const predicted = rows.reduce((n, r) => n + r.ships, 0);
    console.log(
      `${label} missions: ${actual} observed, ${predicted.toFixed(1)} predicted (${((predicted / actual - 1) * 100).toFixed(2)}%)`,
    );
    assert(Math.abs(predicted / actual - 1) < 0.01);
  }
} else {
  writeFileSync(file, JSON.stringify(output) + "\n");
}
