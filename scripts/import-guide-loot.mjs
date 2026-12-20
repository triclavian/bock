// node scripts/import-guide-loot.mjs <directory with the three JSON downloads>
// Paths under https://github.com/wasmegg-carpet/egg/tree/<revision>/wasmegg
// artifact-explorer/data/loot.json and _common/eiafx/eiafx-{config,data}.json
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { normalMissionCapacity } from "../src/domain/mission-capacity.js";
import {
  DEFAULT_CONSTANTS,
  qualityKernel,
  targetedItemRate,
  untargetedItemRate,
} from "../src/domain/guide-loot.js";
import completion from "../src/data/completion-facts.json" with { type: "json" };
import assets from "../src/data/assets.json" with { type: "json" };

const revision = "f12cd5c61cba54a91a8892f70574d48a7eb3c7bf";
const read = (name) =>
  JSON.parse(readFileSync(join(process.argv[2], name + ".json"), "utf8"));
const { missions } = read("loot");
const { missionParameters, artifactParameters } = read("eiafx-config");
const { artifact_families: families } = read("eiafx-data");

const levelIndex = { INFERIOR: 0, LESSER: 1, NORMAL: 2, GREATER: 3 };
const rarityIndex = { COMMON: 0, RARE: 1, EPIC: 2, LEGENDARY: 3 };
const durationNames = ["SHORT", "LONG", "EPIC"];

// Map eiafx-config artifactParameters by spec name -> tier -> rarity -> { q, om }.
const configByEnum = new Map();
const fullCatalog = [];
for (const ap of artifactParameters) {
  const { name, level, rarity } = ap.spec;
  const lv = levelIndex[level];
  const r = rarityIndex[rarity];
  if (!configByEnum.has(name)) configByEnum.set(name, []);
  const tiers = configByEnum.get(name);
  tiers[lv] ||= [0, 0, 0, 0];
  tiers[lv][r] = ap.oddsMultiplier;
  const isFragment = name.endsWith("_FRAGMENT");
  const isStone = name.endsWith("_STONE");
  const isIngredient =
    name === "GOLD_METEORITE" ||
    name === "TAU_CETI_GEODE" ||
    name === "SOLAR_TITANIUM";
  const cat = isFragment ? 1 : isStone ? 2 : isIngredient ? 3 : 0;
  fullCatalog.push({
    cat,
    isT1Art: cat === 0 && lv === 0,
    q: ap.baseQuality,
    om: ap.oddsMultiplier,
  });
}

const enumAliases = {
  CHALICE: "THE_CHALICE",
  VIAL_OF_MARTIAN_DUST: "VIAL_MARTIAN_DUST",
};
function configEnumFor(family) {
  const raw = family.id.toUpperCase().replaceAll("-", "_");
  const name = enumAliases[raw] || raw;
  assert(configByEnum.has(name), `Missing config entry for ${family.id}`);
  return name;
}

// Keep the 14 primary artifacts first, then the remaining 7 artifacts, then all 3 materials.
const orderedFamilies = [
  [8, "Gusset"],
  [27, "Compass"],
  [24, "Metronome"],
  [0, "Lunar Totem"],
  [23, "Puzzle Cube"],
  [9, "Chalice"],
  [6, "Necklace"],
  [12, "Ankh"],
  [11, "Feather"],
  [28, "Monocle"],
  [25, "Bottle"],
  [26, "Deflector"],
  [10, "Book of Basan"],
  [5, "Light of Eggendil"],
  [3, "Medallion"],
  [21, "Brooch"],
  [4, "Beak of Midas"],
  [7, "Martian Dust"],
  [30, "Mercury's Lens"],
  [22, "Rainstick"],
  [29, "Actuator"],
  [17, "Gold Meteorite", true],
  [18, "Tau Ceti Geode", true],
  [43, "Solar Titanium", true],
];

const artifacts = orderedFamilies.map(([id, name, material]) => {
  const family = families.find((f) => f.afx_id === id);
  assert(family, `Missing family ${id}`);
  const omByTier = configByEnum.get(configEnumFor(family));
  const tiers = family.tiers.map((t, ti) => {
    assert(Object.hasOwn(assets, t.icon_filename));
    const odds = t.possible_afx_rarities.map((r) => omByTier[ti][r]);
    assert(odds.every((v) => v > 0));
    return {
      icon: t.icon_filename,
      quality: t.quality,
      rarities: t.possible_afx_rarities,
      drops: t.available_from_missions,
      odds,
    };
  });
  assert.equal(tiers.length, material ? 3 : 4);
  return material ? { id, name, material: true, tiers } : { id, name, tiers };
});

const artifactById = new Map(artifacts.map((a) => [a.id, a]));
const constants = DEFAULT_CONSTANTS;
const round4 = (n) => Math.round(n * 1e4) / 1e4;
const chance = (p, n) =>
  p <= 0 ? 0 : p >= 1 ? 1 : -Math.expm1(n * Math.log1p(-p));

function coordOpt(lossFn, p0, steps, bounds, iters = 6) {
  const p = [...p0];
  let best = lossFn(p);
  for (let it = 0; it < iters; it++) {
    const shrink = 0.5 ** it;
    for (let i = 0; i < p.length; i++) {
      const step = steps[i] * shrink;
      const [lo, hi] = bounds[i];
      let improved = true;
      while (improved) {
        improved = false;
        for (const dir of [-step, step]) {
          const cand = Math.max(lo, Math.min(hi, p[i] + dir));
          if (cand === p[i]) continue;
          const prev = p[i];
          p[i] = cand;
          const val = lossFn(p);
          if (val < best) {
            best = val;
            improved = true;
          } else {
            p[i] = prev;
          }
        }
      }
    }
  }
  return p;
}

function catalogZ(minQ, qBase, maxQ0, bump, stars, durIdx) {
  const qEff = qBase + 0.2 * stars * bump;
  const maxQ = Math.round(100 * (maxQ0 + stars * bump)) / 100;
  const alpha = [0.95, 0.87, 0.77][durIdx];
  const wIng = [1.2, 1.5, 1.86][durIdx];
  let z = 0;
  for (const item of fullCatalog) {
    if (item.q < minQ || item.q > maxQ) continue;
    const [k] = qualityKernel(
      item.q,
      minQ,
      qEff,
      maxQ,
      constants.c0,
      0.81,
      2.37,
    );
    if (k <= 0) continue;
    let w = k * item.om ** alpha;
    if (item.isT1Art && item.q < qEff) w *= constants.mT1;
    if (item.cat === 2) w *= 2.54;
    else if (item.cat === 3) w *= wIng;
    z += w;
  }
  return round4(Math.max(z, 1e-6));
}

function collectObservations(mission, shipKey, durIdx, params, targetMode) {
  const rows = [];
  for (const { level: stars, targets } of mission.levels) {
    const cap = normalMissionCapacity(shipKey, durIdx, stars, 10);
    const maxQ =
      Math.round(100 * (params.maxQuality + stars * params.levelQualityBump)) /
      100;
    const byTarget = new Map(targets.map((t) => [t.targetAfxId, t]));
    for (const a of artifacts) {
      const bucket = byTarget.get(targetMode ? a.id : 10000);
      if (!bucket || bucket.totalDrops < 20 * cap) continue;
      const byLevel = new Map();
      for (const item of bucket.items) {
        if (item.afxId === a.id) byLevel.set(item.afxLevel, item.counts);
      }
      for (let ti = 0; ti < a.tiers.length; ti++) {
        const tier = a.tiers[ti];
        if (!tier.drops) continue;
        if (!targetMode && tier.quality < params.minQuality) continue;
        if (tier.quality > maxQ) continue;
        const counts = byLevel.get(ti);
        for (const r of tier.rarities) {
          const c = counts?.[r] ?? 0;
          if (c < 5) continue;
          rows.push({
            stars,
            artifact: a,
            tier: ti + 1,
            rarity: r,
            cap,
            count: c,
            total: bucket.totalDrops,
            pEmp: c / bucket.totalDrops,
          });
        }
      }
    }
  }
  return rows;
}

assert.equal(missionParameters.length, 11);
const evalErrors = { u: [], t: [], exU: [], exT: [] };

const ships = missionParameters.map((params, id) => {
  const name =
    id === 0 ? "Chicken One" : completion.ships.find((s) => s.id === id).name;
  const canTarget = id >= 4;
  const voyages = durationNames.map((type, durIdx) => {
    const d = params.durations.find((x) => x.durationType === type);
    const mission = missions.find(
      (m) => m.afxShip === id && m.afxDurationType === durIdx,
    );
    const maxStars = params.levelMissionRequirements.length;
    assert.equal(mission.levels.length, maxStars + 1);
    const z = Array.from({ length: maxStars + 1 }, (_, s) => {
      assert.equal(
        normalMissionCapacity(params.ship, durIdx, s, 0),
        d.capacity + d.levelCapacityBump * s,
      );
      return catalogZ(
        d.minQuality,
        d.quality,
        d.maxQuality,
        d.levelQualityBump,
        s,
        durIdx,
      );
    });
    const baseVoyage = {
      minQuality: d.minQuality,
      quality: d.quality,
      maxQuality: d.maxQuality,
      levelQualityBump: d.levelQualityBump,
      maxStars,
      z,
    };

    // Fit untargeted parameters: [s0, s1, b0, b1, ac0, ac1, ar0, ar1, wIng]
    const uObs = collectObservations(mission, params.ship, durIdx, d, false);
    const aInit = [0.96, 0.87, 0.77][durIdx];
    const wIngInit = [1.2, 1.5, 1.86][durIdx];
    const hasMatU = uObs.some((o) => o.artifact.material);
    const uParams = coordOpt(
      (p) => {
        const voyage = { ...baseVoyage, u: p };
        let loss = 0;
        for (const o of uObs) {
          const pHat = untargetedItemRate(
            constants,
            voyage,
            o.stars,
            o.artifact,
            o.tier,
            o.rarity,
          );
          const w = Math.min(1, o.count / 30);
          const lr = Math.log((pHat + 1e-7) / (o.pEmp + 1e-7));
          const d1 = chance(pHat, o.cap) - chance(o.pEmp, o.cap);
          const di = pHat - o.pEmp;
          loss += w * (0.2 * lr * lr + 30 * d1 * d1 + 1500 * di * di);
        }
        return loss;
      },
      [0, 0, 2.38, 0, aInit, 0, aInit, 0, wIngInit],
      [0.12, 0.02, 0.12, 0.02, 0.05, 0.01, 0.04, 0.008, hasMatU ? 0.1 : 0],
      [
        [-1.5, 1.5],
        [-0.2, 0.2],
        [1.2, 3.8],
        [-0.1, 0.1],
        [0.4, 1.2],
        [-0.05, 0.05],
        [0.5, 1.2],
        [-0.03, 0.03],
        [0.7, 2.5],
      ],
      6,
    ).map(round4);

    // Fit targeted parameters: [z0, z1, dq, dmaxFrac, delta, b0, b1, ac0, ar0, ar1, wIng]
    let tParams = null;
    if (canTarget) {
      const tObs = collectObservations(mission, params.ship, durIdx, d, true);
      const hasMatT = tObs.some((o) => o.artifact.material);
      const ar1Step = id === 10 && durIdx === 2 ? 0.005 : 0.003;
      tParams = coordOpt(
        (p) => {
          const voyage = { ...baseVoyage, t: p };
          let loss = 0;
          for (const o of tObs) {
            const pHat = targetedItemRate(
              constants,
              voyage,
              o.stars,
              o.artifact,
              o.tier,
              o.rarity,
            );
            const w = Math.min(1, o.count / 30);
            const lr = Math.log((pHat + 1e-6) / (o.pEmp + 1e-6));
            const d1 = chance(pHat, o.cap) - chance(o.pEmp, o.cap);
            const di = pHat - o.pEmp;
            loss += w * (0.25 * lr * lr + 30 * d1 * d1 + 1500 * di * di);
          }
          return loss;
        },
        [
          2.3,
          0.02,
          0.02 * d.quality,
          0.036,
          0.09,
          2.36,
          0,
          aInit,
          aInit,
          0,
          wIngInit,
        ],
        [
          0.25,
          0.02,
          0.04,
          0.008,
          0.03,
          0.15,
          0.02,
          0.05,
          0.04,
          ar1Step,
          hasMatT ? 0.15 : 0,
        ],
        [
          [0.5, 5.5],
          [-0.15, 0.25],
          [-0.2, 0.8],
          [0, 0.12],
          [0, 0.5],
          [1.2, 3.8],
          [-0.12, 0.12],
          [0.4, 1.2],
          [0.5, 1.2],
          [-0.03, 0.02],
          [0.7, 2.8],
        ],
        6,
      ).map(round4);

      const fitted = { ...baseVoyage, u: uParams, t: tParams };
      for (const o of tObs) {
        const pHat = targetedItemRate(
          constants,
          fitted,
          o.stars,
          o.artifact,
          o.tier,
          o.rarity,
        );
        const err = Math.abs(pHat - o.pEmp) * 100;
        evalErrors.t.push(err);
        if (id === 10 && durIdx === 2) evalErrors.exT.push(err);
      }
    }

    const fitted = { ...baseVoyage, u: uParams, t: tParams };
    for (const o of uObs) {
      const pHat = untargetedItemRate(
        constants,
        fitted,
        o.stars,
        o.artifact,
        o.tier,
        o.rarity,
      );
      const err = Math.abs(pHat - o.pEmp) * 100;
      evalErrors.u.push(err);
      if (id === 10 && durIdx === 2) evalErrors.exU.push(err);
    }

    return fitted;
  });
  return { name, key: params.ship, canTarget, voyages };
});

assert.equal(artifactById.size, 24);
const out = {
  revision,
  retrieved: "2026-12-19",
  constants,
  artifacts,
  ships,
};
writeFileSync(
  new URL("../src/data/guide-loot.json", import.meta.url),
  JSON.stringify(out) + "\n",
);

const stat = (label, arr) => {
  const mae = arr.reduce((s, x) => s + x, 0) / arr.length;
  const w02 = (arr.filter((x) => x <= 0.2).length / arr.length) * 100;
  console.log(
    `${label}: n=${arr.length}, per-item MAE=${mae.toFixed(4)}%, <=0.2%: ${w02.toFixed(1)}%`,
  );
};
stat("Untargeted (all 24 families, 11 ships)", evalErrors.u);
stat("Targeted   (all 24 families, 7 ships) ", evalErrors.t);
stat("ExLiner Untargeted (all 24 families)  ", evalErrors.exU);
stat("ExLiner Targeted   (all 24 families)  ", evalErrors.exT);
