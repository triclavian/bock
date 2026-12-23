// See docs/game-api.md for both pinned wasmegg downloads and the replay check.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import model from "../src/data/guide-loot.json" with { type: "json" };
import { ENUMS } from "../src/domain/catalog.js";
import {
  offTargetScale,
  untargetedItemRate,
} from "../src/domain/guide-loot.js";

function read(path, digest) {
  const bytes = readFileSync(path);
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    digest,
    `Wrong wasmegg snapshot: ${path}`,
  );
  return JSON.parse(bytes);
}
const { missions } = read(
  process.argv[2],
  "e63b33296f3fe9fe901e7415e14b95e88d3f97fb42f105522e716bf446505650",
);
const legacy = read(
  process.argv[3],
  "9ec2cbcb6540280842fa0ef4816120d18f434652ec208927ce3f17752f2b2509",
);
const factors = {};
const round = (n) => Number(n.toFixed(5));
for (const { afxShip: ship, afxDurationType: duration, levels } of missions) {
  const voyage = model.ships[ship]?.voyages[duration];
  if (!voyage?.t) continue;
  const tiers = new Map();
  let observed = 0,
    expected = 0;
  for (const { level: stars, targets } of levels) {
    for (const { targetAfxId: target, totalDrops, items } of targets) {
      if (target === 10000) continue;
      const scale = offTargetScale(model, voyage, stars, target);
      assert.notEqual(scale, null);
      const counts = new Map(
        items.map((i) => [`${i.afxId}:${i.afxLevel}`, i.counts[3] ?? 0]),
      );
      // Replay the original equation at the recorded star level and slot
      // count. The selected family already has its own fitted equation.
      for (const a of model.artifacts) {
        if (a.id === target) continue;
        for (const [level, tier] of a.tiers.entries()) {
          if (!tier.rarities.includes(3)) continue;
          const key = `${a.id}:${level}`;
          const rate = untargetedItemRate(
            model.constants,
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
  // Use the original model for small samples. Shrink rare tiers toward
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
    if (predicted >= 1000) byStar[level] = round(count / predicted);
  }
  factors[`${ship}:${duration}`] = { pooled: round(pooled), byTier, byStar };
}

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
const output = { revision: model.revision, factors, legacyExtended };
if (process.argv.includes("--check")) {
  assert.deepEqual(JSON.parse(readFileSync(file)), output);
  const { legendaryLuck } = await import("../src/domain/legendary-luck.js");
  const lootGroups = [];
  let actual = 0;
  for (const m of missions)
    for (const l of m.levels)
      for (const t of l.targets) {
        if (t.targetAfxId === 10000) continue;
        lootGroups.push({
          ship: m.afxShip,
          durationType: m.afxDurationType,
          level: l.level,
          target: t.targetAfxId,
          capacity: t.totalDrops,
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
    `Targeted missions: ${actual} observed, ${predicted.toFixed(1)} predicted`,
  );
  assert(Math.abs(predicted / actual - 1) < 0.01);
} else writeFileSync(file, JSON.stringify(output) + "\n");
