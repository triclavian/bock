// node scripts/import-guide-loot.mjs <directory with pinned wasmegg JSON downloads>
// See docs/game-api.md for pinned URLs and SHA-256 digests.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { normalMissionCapacity } from "../src/domain/mission-capacity.js";
import {
  DEFAULT_CONSTANTS,
  qualityKernel,
  targetedItemRate,
  untargetedItemRate,
} from "../src/domain/guide-loot.js";
import completion from "../src/data/completion-facts.json" with { type: "json" };
import assets from "../src/data/assets.json" with { type: "json" };

export const REVISION = "c8b9c2af8cc3b883fbdba1f82309c89cb4ca6d1c";
export const RETRIEVED = "2026-12-24";
export const PRE_REVISION = "7f83e33f2d32d3f4d1d6a2cfd376e56c9868c260";

export const SNAPSHOT_DIGESTS = {
  "loot-latest.json":
    "f6bb2f8a3bb358b5bc2235149d8567dc5b2d3f55ec532893ec0b8237c35b58d9",
  "loot-2025-06-01.json":
    "92a50adce11d8f1ca7c72fb4fbc806c0894f7d4aae2ea69ac95a74d872b98706",
  "loot-2026-06-30.json":
    "11ee35f37da352b358613f63c3c4a65de29ad9768268f4e1e7e0125a6dc35dfc",
  "loot-2026-07-16.json":
    "fb9373c275d47caf2d193e826f22b9460976f7fd4236387a4c2c3755a972d75b",
  "loot-2025-03-13.json":
    "5fea6a43ed35b83ca38e4b4da37da7b2027dbc73c64a7b06c8e92a2eb03be8b3",
  "eiafx-config.json":
    "52854d16ac0e1914285938e1e537cd262369e0aad860dfb16ab2c205ebdcf79a",
  "eiafx-data.json":
    "5797c6911b54ba2f837734e632aaf855794f9050e63c147627ace8d3b3345a7e",
  "legacy-henerprise.json":
    "9ec2cbcb6540280842fa0ef4816120d18f434652ec208927ce3f17752f2b2509",
};

export function readVerified(dir, name) {
  const fullPath = join(dir, name);
  const bytes = readFileSync(fullPath);
  const digest = SNAPSHOT_DIGESTS[name];
  if (digest) {
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      digest,
      `Wrong wasmegg snapshot: ${fullPath}`,
    );
  }
  return JSON.parse(bytes);
}

function indexLoot(snap) {
  const map = new Map();
  for (const mission of snap.missions) {
    for (const level of mission.levels) {
      for (const target of level.targets) {
        const key = `${mission.afxShip}:${mission.afxDurationType}:${level.level}:${target.targetAfxId}`;
        const items = new Map();
        for (const item of target.items)
          items.set(`${item.afxId}:${item.afxLevel}`, item.counts);
        map.set(key, { totalDrops: target.totalDrops, items });
      }
    }
  }
  return map;
}

// Compute incremental loot counts: (end - start) - sum(exEnd - exStart).
export function buildIncrement(endSnap, startSnap, excludes = []) {
  const startIdx = startSnap ? indexLoot(startSnap) : new Map();
  const exIdx = excludes.map(([s, e]) => [indexLoot(s), indexLoot(e)]);
  return {
    missions: endSnap.missions.map((mission) => ({
      afxShip: mission.afxShip,
      afxDurationType: mission.afxDurationType,
      levels: mission.levels.map((level) => ({
        level: level.level,
        targets: level.targets.map((target) => {
          const key = `${mission.afxShip}:${mission.afxDurationType}:${level.level}:${target.targetAfxId}`;
          const base = startIdx.get(key);
          let totalDrops = target.totalDrops - (base?.totalDrops ?? 0);
          for (const [es, ee] of exIdx) {
            totalDrops -=
              (ee.get(key)?.totalDrops ?? 0) - (es.get(key)?.totalDrops ?? 0);
          }
          totalDrops = Math.max(0, totalDrops);
          const items = [];
          for (const item of target.items) {
            const ik = `${item.afxId}:${item.afxLevel}`;
            const bc = base?.items.get(ik) ?? [0, 0, 0, 0];
            const counts = [0, 0, 0, 0];
            let sum = 0;
            for (let r = 0; r < 4; r++) {
              let v = (item.counts[r] ?? 0) - (bc[r] ?? 0);
              for (const [es, ee] of exIdx) {
                const ec = ee.get(key)?.items.get(ik) ?? [0, 0, 0, 0];
                const sc = es.get(key)?.items.get(ik) ?? [0, 0, 0, 0];
                v -= (ec[r] ?? 0) - (sc[r] ?? 0);
              }
              counts[r] = Math.max(0, v);
              sum += counts[r];
            }
            if (sum > 0)
              items.push({
                afxId: item.afxId,
                afxLevel: item.afxLevel,
                counts,
              });
          }
          return { targetAfxId: target.targetAfxId, totalDrops, items };
        }),
      })),
    })),
  };
}

// Build post-crossover wasmegg increment: Jun 1, 2025 – present, excluding Jul 1–16, 2026 Egg Day spike.
export function loadPostLoot(dir) {
  return buildIncrement(
    readVerified(dir, "loot-latest.json"),
    readVerified(dir, "loot-2025-06-01.json"),
    [
      [
        readVerified(dir, "loot-2026-06-30.json"),
        readVerified(dir, "loot-2026-07-16.json"),
      ],
    ],
  );
}

const levelIndex = { INFERIOR: 0, LESSER: 1, NORMAL: 2, GREATER: 3 };
const rarityIndex = { COMMON: 0, RARE: 1, EPIC: 2, LEGENDARY: 3 };
const durationNames = ["SHORT", "LONG", "EPIC"];
const enumAliases = {
  CHALICE: "THE_CHALICE",
  VIAL_OF_MARTIAN_DUST: "VIAL_MARTIAN_DUST",
};

// Keep the 14 primary artifacts first, then the remaining 7 artifacts, 3 materials, and 10 stones.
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
  [17, "Gold Meteorite", "material"],
  [18, "Tau Ceti Geode", "material"],
  [43, "Solar Titanium", "material"],
  [33, "Lunar Stone", "stone"],
  [32, "Shell Stone", "stone"],
  [1, "Tachyon Stone", "stone"],
  [37, "Terra Stone", "stone"],
  [34, "Soul Stone", "stone"],
  [31, "Dilithium Stone", "stone"],
  [36, "Quantum Stone", "stone"],
  [38, "Life Stone", "stone"],
  [40, "Clarity Stone", "stone"],
  [39, "Prophecy Stone", "stone"],
];

const round4 = (n) => Math.round(n * 1e4) / 1e4;
const chance = (p, n) =>
  p <= 0 ? 0 : p >= 1 ? 1 : -Math.expm1(n * Math.log1p(-p));

function coordOpt(lossFn, p0, steps, bounds, iters = 6, passes = 2) {
  const p = [...p0];
  let best = lossFn(p);
  for (let pass = 0; pass < passes; pass++) {
    const passScale = pass === 0 ? 1 : 0.25;
    for (let it = 0; it < iters; it++) {
      const shrink = passScale * 0.5 ** it;
      for (let i = 0; i < p.length; i++) {
        const step = steps[i] * shrink;
        if (step <= 0) continue;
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
  }
  return p;
}

export function fitLootModel(
  { missions },
  { missionParameters, artifactParameters },
  { artifact_families: families },
  { constants = DEFAULT_CONSTANTS, shipFilter = null } = {},
) {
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

  function configEnumFor(family) {
    const raw = family.id.toUpperCase().replaceAll("-", "_");
    const name = enumAliases[raw] || raw;
    assert(configByEnum.has(name), `Missing config entry for ${family.id}`);
    return name;
  }

  const artifacts = orderedFamilies.map(([id, name, kind]) => {
    const family = families.find((f) => f.afx_id === id);
    assert(family, `Missing family ${id}`);
    const enumName = configEnumFor(family);
    const omByTier = configByEnum.get(enumName);
    const fragOm =
      kind === "stone" ? configByEnum.get(enumName + "_FRAGMENT") : null;
    if (kind === "stone") assert(fragOm, `Missing fragment config for ${id}`);
    const tiers = family.tiers.map((t, ti) => {
      assert(Object.hasOwn(assets, t.icon_filename));
      const omRow =
        kind === "stone"
          ? ti === 0
            ? fragOm[0]
            : omByTier[ti - 1]
          : omByTier[ti];
      const odds = t.possible_afx_rarities.map((r) => omRow[r]);
      assert(odds.every((v) => v > 0));
      return {
        icon: t.icon_filename,
        quality: t.quality,
        rarities: t.possible_afx_rarities,
        drops: t.available_from_missions,
        odds,
      };
    });
    assert.equal(tiers.length, kind === "material" ? 3 : 4);
    if (kind === "material") return { id, name, material: true, tiers };
    if (kind === "stone")
      return { id, fragId: family.tiers[0].afx_id, name, stone: true, tiers };
    return { id, name, tiers };
  });

  function catalogZ(minQ, qBase, maxQ0, bump, stars, durIdx) {
    const qEff = qBase + 0.2 * stars * bump;
    const maxQ = Math.round(100 * (maxQ0 + stars * bump)) / 100;
    const alpha = [0.95, 0.87, 0.77][durIdx];
    const wFrag = [0.51, 1.25, 2.05][durIdx];
    const wStone = [1.0, 1.4, 2.35][durIdx];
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
      if (item.cat === 1) w *= wFrag;
      else if (item.cat === 2) w *= wStone;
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
        Math.round(
          100 * (params.maxQuality + stars * params.levelQualityBump),
        ) / 100;
      const byTarget = new Map(targets.map((t) => [t.targetAfxId, t]));
      const indexBucket = (bucket) => {
        const m = new Map();
        for (const item of bucket.items)
          m.set(`${item.afxId}:${item.afxLevel}`, item.counts);
        return m;
      };
      const indexed = new Map();
      const getCounts = (targetId) => {
        const bucket = byTarget.get(targetId);
        if (!bucket || bucket.totalDrops < 20 * cap) return null;
        let map = indexed.get(targetId);
        if (!map) {
          map = indexBucket(bucket);
          indexed.set(targetId, map);
        }
        return { total: bucket.totalDrops, map };
      };
      for (const a of artifacts) {
        for (let ti = 0; ti < a.tiers.length; ti++) {
          const tier = a.tiers[ti];
          if (!tier.drops) continue;
          if (!targetMode && tier.quality < params.minQuality) continue;
          if (tier.quality > maxQ) continue;
          const itemAfxId = a.stone && ti === 0 ? a.fragId : a.id;
          const itemAfxLevel = a.stone ? (ti === 0 ? 0 : ti - 1) : ti;
          const bucketId = targetMode ? itemAfxId : 10000;
          const bucket = getCounts(bucketId);
          if (!bucket) continue;
          const counts = bucket.map.get(`${itemAfxId}:${itemAfxLevel}`);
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
              total: bucket.total,
              pEmp: c / bucket.total,
            });
          }
        }
      }
    }
    return rows;
  }

  assert.equal(missionParameters.length, 11);
  const evalItem = { u: [], t: [], exU: [], exT: [] };
  const evalLaunch = { u: [], t: [], exU: [], exT: [] };
  let bookT3CReport = null;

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
      if (shipFilter && !shipFilter(id, durIdx, baseVoyage)) {
        return { ...baseVoyage, u: null, t: null };
      }

      // Fit untargeted parameters: [s0, s1, b0, b1, ac0, ac1, ar0, ar1, wIng, wStone, wFrag]
      const uObs = collectObservations(mission, params.ship, durIdx, d, false);
      const aInit = [0.96, 0.87, 0.77][durIdx];
      const wIngInit = [1.2, 1.5, 1.86][durIdx];
      const wStoneInit = [1.0, 1.4, 2.35][durIdx];
      const wFragInit = [0.51, 1.25, 2.05][durIdx];
      const hasMatU = uObs.some((o) => o.artifact.material);
      const hasStoneU = uObs.some((o) => o.artifact.stone && o.tier > 1);
      const hasFragU = uObs.some((o) => o.artifact.stone && o.tier === 1);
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
            loss += w * (0.2 * lr * lr + 35 * d1 * d1 + 1500 * di * di);
          }
          return loss;
        },
        [0, 0, 2.38, 0, aInit, 0, aInit, 0, wIngInit, wStoneInit, wFragInit],
        [
          0.12,
          0.02,
          0.12,
          0.02,
          0.05,
          0.01,
          0.04,
          0.008,
          hasMatU ? 0.1 : 0,
          hasStoneU ? 0.12 : 0,
          hasFragU ? 0.12 : 0,
        ],
        [
          [-1.5, 1.5],
          [-0.2, 0.2],
          [1.2, 3.8],
          [-0.1, 0.1],
          [0.4, 1.2],
          [-0.05, 0.05],
          [0.5, 1.2],
          [-0.03, 0.03],
          [0.5, 2.8],
          [0.4, 3.5],
          [0.2, 3.5],
        ],
        6,
      ).map(round4);

      // Fit targeted parameters: [z0, z1, dq, dmaxFrac, delta, b0, b1, ac0, ac1, ar0, ar1, wIng, wStone, wFrag]
      let tParams = null;
      if (canTarget) {
        const tObs = collectObservations(mission, params.ship, durIdx, d, true);
        const hasMatT = tObs.some((o) => o.artifact.material);
        const hasStoneT = tObs.some((o) => o.artifact.stone && o.tier > 1);
        const hasFragT = tObs.some((o) => o.artifact.stone && o.tier === 1);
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
              const w =
                Math.min(1, o.count / 30) *
                (1 + 0.35 * Math.log10(Math.max(1, o.total / 10000)));
              const lr = Math.log((pHat + 1e-6) / (o.pEmp + 1e-6));
              const d1 = chance(pHat, o.cap) - chance(o.pEmp, o.cap);
              const di = pHat - o.pEmp;
              loss += w * (0.4 * lr * lr + 100 * d1 * d1 + 150 * di * di);
            }
            return loss;
          },
          [
            2.3,
            0.02,
            0.02 * d.quality,
            0.036,
            0.09,
            uParams[2],
            uParams[3],
            uParams[4],
            uParams[5],
            uParams[6],
            uParams[7],
            uParams[8],
            uParams[9],
            uParams[10],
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
            0.01,
            0.04,
            ar1Step,
            hasMatT ? 0.15 : 0,
            hasStoneT ? 0.18 : 0,
            hasFragT ? 0.18 : 0,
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
            [-0.05, 0.05],
            [0.5, 1.2],
            [-0.03, 0.02],
            [0.5, 3.0],
            [0.4, 4.5],
            [0.2, 4.0],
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
          const itemErr = Math.abs(pHat - o.pEmp) * 100;
          const cHat = chance(pHat, o.cap) * 100;
          const cEmp = chance(o.pEmp, o.cap) * 100;
          const launchErr = Math.abs(cHat - cEmp);
          evalItem.t.push(itemErr);
          if (id === 10 && durIdx === 2) evalItem.exT.push(itemErr);
          if (o.count >= 50 && o.total >= 50000) {
            evalLaunch.t.push(launchErr);
            if (id === 10 && durIdx === 2) evalLaunch.exT.push(launchErr);
          }
          if (
            id === 10 &&
            durIdx === 2 &&
            o.stars === 8 &&
            o.artifact.id === 10 &&
            o.tier === 3 &&
            o.rarity === 0
          ) {
            bookT3CReport = { pHat, pEmp: o.pEmp, cHat, cEmp };
          }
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
        const itemErr = Math.abs(pHat - o.pEmp) * 100;
        const launchErr =
          Math.abs(chance(pHat, o.cap) - chance(o.pEmp, o.cap)) * 100;
        evalItem.u.push(itemErr);
        if (id === 10 && durIdx === 2) evalItem.exU.push(itemErr);
        if (o.count >= 50 && o.total >= 50000) {
          evalLaunch.u.push(launchErr);
          if (id === 10 && durIdx === 2) evalLaunch.exU.push(launchErr);
        }
      }

      return fitted;
    });
    return { name, key: params.ship, canTarget, voyages };
  });

  assert.equal(artifacts.length, 34);
  return {
    model: { constants, artifacts, ships },
    evalItem,
    evalLaunch,
    bookT3CReport,
  };
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const dir = process.argv[2];
  assert(dir, "Usage: node scripts/import-guide-loot.mjs <wasmegg-json-dir>");
  const postLoot = loadPostLoot(dir);
  const config = readVerified(dir, "eiafx-config.json");
  const data = readVerified(dir, "eiafx-data.json");
  const { model, evalItem, evalLaunch, bookT3CReport } = fitLootModel(
    postLoot,
    config,
    data,
  );
  const out = {
    revision: REVISION,
    retrieved: RETRIEVED,
    ...model,
  };
  writeFileSync(
    new URL("../src/data/guide-loot.json", import.meta.url),
    JSON.stringify(out) + "\n",
  );

  const pct = (arr, q) => {
    const s = [...arr].sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.floor(s.length * q))];
  };
  const statItem = (label, arr) => {
    const mae = arr.reduce((s, x) => s + x, 0) / arr.length;
    const w02 = (arr.filter((x) => x <= 0.2).length / arr.length) * 100;
    console.log(
      `${label}: n=${arr.length}, per-item MAE=${mae.toFixed(4)}%, <=0.2%: ${w02.toFixed(1)}%`,
    );
  };
  const statLaunch = (label, arr) => {
    const mae = arr.reduce((s, x) => s + x, 0) / arr.length;
    console.log(
      `${label}: n=${arr.length}, per-launch MAE=${mae.toFixed(2)}pp, med=${pct(arr, 0.5).toFixed(2)}pp, p90=${pct(arr, 0.9).toFixed(2)}pp, p95=${pct(arr, 0.95).toFixed(2)}pp`,
    );
  };
  statItem("Untargeted (all 34 families, 11 ships)", evalItem.u);
  statItem("Targeted   (all 34 families, 7 ships) ", evalItem.t);
  statItem("ExLiner Untargeted (all 34 families)  ", evalItem.exU);
  statItem("ExLiner Targeted   (all 34 families)  ", evalItem.exT);
  statLaunch("Untargeted per-launch (c>=50, n>=50k) ", evalLaunch.u);
  statLaunch("Targeted   per-launch (c>=50, n>=50k) ", evalLaunch.t);
  statLaunch("ExLiner Untargeted per-launch         ", evalLaunch.exU);
  statLaunch("ExLiner Targeted   per-launch         ", evalLaunch.exT);
  if (bookT3CReport) {
    console.log(
      `8* ExLiner Book-targeted T3C: pred=${bookT3CReport.cHat.toFixed(2)}% (p=${(bookT3CReport.pHat * 100).toFixed(4)}%) vs emp=${bookT3CReport.cEmp.toFixed(2)}% (p=${(bookT3CReport.pEmp * 100).toFixed(4)}%)`,
    );
  }
}
