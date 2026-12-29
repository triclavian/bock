// Seeded coupled drop + craft + calendar replay simulator for PoV sample paths.
// Usage:
//   node scripts/sim-pov-paths.mjs [--trials 200] [--seed 20260000]
//   node scripts/sim-pov-paths.mjs --compare /path/to/other-pov-paths.mjs [--trials 200]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { catalogMap } from "../src/domain/catalog.js";
import { factors } from "../src/domain/engine.js";
import { povCurve, curveMinutes } from "../src/domain/pov.js";
import {
  untargetedItemRate,
  targetedItemRate,
  offTargetScale,
  DEFAULT_CONSTANTS,
} from "../src/domain/guide-loot.js";
import { normalMissionCapacity } from "../src/domain/mission-capacity.js";
import { craftingRarityChance } from "../src/domain/crafting.js";
import { povPaths as currentPaths } from "../src/guides/content/pov-paths.js";
import {
  profile,
  farm,
  researchAt,
  stepDuration,
  stepFlightDays,
  doubleCapacityShips,
  waitToSale,
  replayRow,
} from "./pov-model.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const readJson = (rel) =>
  JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));

const lootData = readJson("src/data/guide-loot.json");
const craftFacts = readJson("src/data/crafting-facts.json");
const stoneFacts = readJson("src/data/stone-facts.json");
const consumptionFacts = readJson("src/data/consumption-facts.json");

const constants = lootData.constants || DEFAULT_CONSTANTS;
const craftTierMap = new Map(craftFacts.tiers.map((t) => [t.key, t]));
const matRecipeMap = new Map(craftFacts.materials.map((m) => [m.key, m]));
const stoneRecipeMap = new Map();
for (const f of stoneFacts.families || stoneFacts) {
  for (const t of f.tiers) {
    if (t.recipe?.length)
      stoneRecipeMap.set(t.key, { key: t.key, ingredients: t.recipe });
  }
}
const allRecipes = new Map([
  ...craftTierMap,
  ...matRecipeMap,
  ...stoneRecipeMap,
]);

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function samplePoisson(lambda, rng) {
  if (lambda <= 0) return 0;
  if (lambda > 30) {
    const u1 = Math.max(1e-12, rng());
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * rng());
    return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * z));
  }
  const L = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rng();
  } while (p > L);
  return k - 1;
}

const rateCache = new Map();
function getMissionDrops(shipIdx, durIdx, stars, targetId = null, zeroG = 10) {
  const ck = `${shipIdx}:${durIdx}:${stars}:${targetId ?? "none"}`;
  if (rateCache.has(ck)) return rateCache.get(ck);
  const ship = lootData.ships[shipIdx];
  const voyage = ship.voyages[durIdx];
  const cap = normalMissionCapacity(ship.key, durIdx, stars, zeroG);
  const scale =
    targetId != null && ship.canTarget
      ? (offTargetScale(lootData, voyage, stars, targetId) ?? 1)
      : 1;
  const entries = [];
  let total = 0;
  for (const art of lootData.artifacts) {
    for (let ti = 0; ti < art.tiers.length; ti++) {
      const t = art.tiers[ti];
      if (!t.drops) continue;
      let isTarget = false;
      if (targetId != null && ship.canTarget) {
        isTarget = art.stone
          ? (ti === 0 && art.fragId === targetId) ||
            (ti > 0 && art.id === targetId)
          : art.id === targetId;
      }
      for (const r of t.rarities) {
        const rate = isTarget
          ? targetedItemRate(constants, voyage, stars, art, ti + 1, r)
          : untargetedItemRate(constants, voyage, stars, art, ti + 1, r) *
            scale;
        if (rate <= 0) continue;
        const key = art.stone
          ? ti === 0
            ? `${art.fragId}:0:0`
            : `${art.id}:${ti - 1}:0`
          : `${art.id}:${ti}:${r}`;
        total += rate;
        entries.push({ key, end: total });
      }
    }
  }
  const pool = { entries, cap, weight: Math.max(1, total) };
  rateCache.set(ck, pool);
  return pool;
}

// Draw once per cargo slot. Leave any unmodeled probability mass empty.
function collectCargo(inv, pool, ships, rng) {
  const { entries, cap, weight } = pool;
  for (let slot = 0; slot < cap * ships; slot++) {
    const roll = rng() * weight;
    let lo = 0,
      hi = entries.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (roll < entries[mid].end) hi = mid;
      else lo = mid + 1;
    }
    if (lo < entries.length) addC(inv, entries[lo].key, 1);
  }
}

function durToIdx(dur) {
  return dur === "epic" ? 2 : dur === "long" ? 1 : 0;
}

function targetIdsForRow(row) {
  const t = (row.target || "").toLowerCase();
  const ids = [];
  if (t.includes("geode")) ids.push(18);
  if (t.includes("metronome")) ids.push(24);
  if (t.includes("compass")) ids.push(27);
  if (t.includes("gusset")) ids.push(8);
  if (t.includes("ankh")) ids.push(12);
  if (t.includes("gold")) ids.push(17);
  return ids.length ? ids : [null];
}

const getC = (inv, k) => inv.get(k) || 0;
function addC(inv, k, d) {
  const v = (inv.get(k) || 0) + d;
  if (v <= 0) inv.delete(k);
  else inv.set(k, v);
}

function rollCraft(key, craftMult, prevMap, rng) {
  const tier = craftTierMap.get(key);
  const prev = prevMap.get(key) || 0;
  prevMap.set(key, prev + 1);
  if (!tier || !tier.odds?.length) return 0;
  const u = rng();
  const sorted = [...tier.odds].sort((a, b) => b[0] - a[0]);
  for (const [r, rate] of sorted) {
    if (u < craftingRarityChance(rate, craftMult, prev)) return r;
  }
  return 0;
}

function consumeIng(
  inv,
  key,
  need,
  keepProtected,
  dryRun,
  craftMult,
  prevMap,
  rng,
) {
  const [id, level, rarity] = key.split(":").map(Number);
  const availCommon = getC(inv, key);
  let avail = availCommon;
  const shinies = [];
  if (rarity === 0 && !matRecipeMap.has(key) && !stoneRecipeMap.has(key)) {
    for (const r of [1, 2]) {
      const sk = `${id}:${level}:${r}`;
      let c = getC(inv, sk);
      if (c > 0 && keepProtected.has(sk)) c = Math.max(0, c - 1);
      if (c > 0) {
        shinies.push([sk, c]);
        avail += c;
      }
    }
  }
  if (avail >= need) {
    if (!dryRun) {
      let rem = need;
      const u = Math.min(rem, availCommon);
      addC(inv, key, -u);
      rem -= u;
      for (const [sk, c] of shinies) {
        if (rem <= 0) break;
        const us = Math.min(rem, c);
        addC(inv, sk, -us);
        rem -= us;
      }
    }
    return true;
  }
  const recipe = allRecipes.get(key);
  if (!recipe) return false;
  const deficit = need - avail;
  if (dryRun) {
    const clone = new Map(inv);
    if (
      !consumeIng(
        clone,
        key,
        avail,
        keepProtected,
        false,
        craftMult,
        new Map(),
        rng,
      )
    )
      return false;
    for (let i = 0; i < deficit; i++) {
      for (const ing of recipe.ingredients) {
        if (
          !consumeIng(
            clone,
            ing.key,
            ing.count,
            keepProtected,
            false,
            craftMult,
            new Map(),
            rng,
          )
        )
          return false;
      }
    }
    return true;
  }
  let rem = avail;
  const u = Math.min(rem, availCommon);
  addC(inv, key, -u);
  rem -= u;
  for (const [sk, c] of shinies) {
    if (rem <= 0) break;
    const us = Math.min(rem, c);
    addC(inv, sk, -us);
    rem -= us;
  }
  for (let i = 0; i < deficit; i++) {
    for (const ing of recipe.ingredients) {
      if (
        !consumeIng(
          inv,
          ing.key,
          ing.count,
          keepProtected,
          false,
          craftMult,
          prevMap,
          rng,
        )
      )
        return false;
    }
    if (craftTierMap.has(key)) {
      const r = rollCraft(key, craftMult, prevMap, rng);
      const legKey = `${id}:${level}:3`;
      // Never both keep and consume the same crafted item: only keep a rolled
      // legendary intermediate if we can craft a replacement ingredient.
      if (
        r === 3 &&
        !getC(inv, legKey) &&
        consumeIng(inv, key, 1, keepProtected, true, craftMult, new Map(), rng)
      ) {
        addC(inv, legKey, 1);
        keepProtected.add(legKey);
        i--;
      }
    }
  }
  return true;
}

function craftUntil(
  inv,
  id,
  level,
  minR,
  craftMult,
  prevMap,
  keepProtected,
  rng,
) {
  const has = () => {
    for (let r = minR; r <= 3; r++)
      if (getC(inv, `${id}:${level}:${r}`) > 0) return true;
    return false;
  };
  if (has()) return true;
  const key = `${id}:${level}:0`;
  const recipe = craftTierMap.get(key);
  if (!recipe) return false;
  while (!has()) {
    const clone = new Map(inv);
    let ok = true;
    for (const ing of recipe.ingredients) {
      if (
        !consumeIng(
          clone,
          ing.key,
          ing.count,
          keepProtected,
          false,
          craftMult,
          new Map(),
          rng,
        )
      ) {
        ok = false;
        break;
      }
    }
    if (!ok) return false;
    for (const ing of recipe.ingredients) {
      if (
        !consumeIng(
          inv,
          ing.key,
          ing.count,
          keepProtected,
          false,
          craftMult,
          prevMap,
          rng,
        )
      )
        return false;
    }
    const r = rollCraft(key, craftMult, prevMap, rng);
    addC(inv, `${id}:${level}:${r}`, 1);
  }
  return true;
}

function consumeJunk(inv, rng) {
  const keepIds = new Set([
    0, 6, 12, 23, 24, 27, 8, 17, 18, 43, 33, 46, 36, 49, 1, 2,
  ]);
  const keepKeys = new Set([
    "9:0:0",
    "30:1:0",
    "30:2:0",
    "29:0:0",
    "4:3:0",
    "3:3:3",
    "21:3:3",
    "9:3:3",
    "21:3:2",
    "21:2:2",
    "3:3:2",
    "3:2:2",
  ]);
  for (const [k, qty] of [...inv.entries()]) {
    if (qty <= 0) continue;
    const [id, , rarity] = k.split(":").map(Number);
    if (keepIds.has(id) || keepKeys.has(k) || rarity > 0) continue;
    const c = consumptionFacts[k];
    if (!c?.products) continue;
    inv.delete(k);
    for (const [pk, rate] of Object.entries(c.products)) {
      const g = samplePoisson(qty * rate, rng);
      if (g > 0) addC(inv, pk, g);
    }
  }
}

function stoneCounts(inv, fragKey, t2Key, t3Key, t4Key) {
  const t2PerT3 = fragKey === "46:0:0" ? 20 : 15;
  const t3PerT4 = fragKey === "46:0:0" ? 25 : 20;
  const f = getC(inv, fragKey);
  const t2Total = getC(inv, t2Key) + Math.floor(f / 20);
  const t3Total = getC(inv, t3Key) + Math.floor(t2Total / t2PerT3);
  const t4Total = getC(inv, t4Key) + Math.floor(t3Total / t3PerT4);
  const t4 = t4Total;
  const remT3 = t3Total - (t4 - getC(inv, t4Key)) * t3PerT4;
  const remT2 = t2Total - Math.max(0, t3Total - getC(inv, t3Key)) * t2PerT3;
  return {
    t4,
    t3: Math.max(0, remT3),
    t2: Math.max(0, remT2),
    t3Total,
    t2Total,
  };
}

function buildStoneList(counts, id, maxSlots) {
  const list = [];
  for (let i = 0; i < counts.t4 && list.length < maxSlots; i++)
    list.push(catalogMap.get(`${id}:2:0`));
  for (let i = 0; i < counts.t3 && list.length < maxSlots; i++)
    list.push(catalogMap.get(`${id}:1:0`));
  for (let i = 0; i < counts.t2 && list.length < maxSlots; i++)
    list.push(catalogMap.get(`${id}:0:0`));
  return list;
}

function bestOwned(inv, id, scoreFn) {
  let best = null;
  for (let lvl = 3; lvl >= 0; lvl--) {
    for (let r = 3; r >= 0; r--) {
      const k = `${id}:${lvl}:${r}`;
      if (getC(inv, k) > 0) {
        const item = catalogMap.get(k);
        if (!item) continue;
        const sc = scoreFn(item);
        if (!best || sc > best.sc) best = { item, sc };
      }
    }
  }
  return best?.item || null;
}

function buildBestEarnings(inv) {
  const lun = stoneCounts(inv, "46:0:0", "33:0:0", "33:1:0", "33:2:0");
  const avgStoneMult =
    lun.t4 >= 4 ? 1.4 : lun.t3Total >= 4 ? 1.3 : lun.t2Total >= 2 ? 1.2 : 1.0;
  const pieces = [0, 6, 12, 23]
    .map((id) =>
      bestOwned(inv, id, (item) => {
        const f = factors([{ ...item, stones: [] }]);
        return ((f.egg * f.away) / f.cost) * avgStoneMult ** item.slots;
      }),
    )
    .filter(Boolean);
  const totalSlots = pieces.reduce((s, a) => s + a.slots, 0);
  const stones = buildStoneList(lun, 33, totalSlots);
  let si = 0;
  return pieces.map((a) => ({
    ...a,
    stones: Array.from({ length: a.slots }, () => stones[si++]).filter(Boolean),
  }));
}

function buildBestDelivery(inv, state) {
  const qnt = stoneCounts(inv, "49:0:0", "36:0:0", "36:1:0", "36:2:0");
  const tch = stoneCounts(inv, "2:0:0", "1:0:0", "1:1:0", "1:2:0");
  const qList = buildStoneList(qnt, 36, 12);
  const tList = buildStoneList(tch, 1, 12);
  const avgMult = qnt.t4 + tch.t4 >= 6 ? 1.05 : 1.04;

  const pickCore = (id) =>
    bestOwned(inv, id, (item) => {
      const f = factors([{ ...item, stones: [] }]);
      const base = id === 24 ? f.lay : id === 27 ? f.ship : f.hab;
      return base * avgMult ** item.slots;
    });

  const core = [24, 27, 8].map(pickCore).filter(Boolean);
  const holderIds = [21, 3, 9, 6, 12, 0, 23];
  let holder = null;
  for (const id of holderIds) {
    const cand = bestOwned(inv, id, (item) => item.slots * 100 + item.tier);
    if (cand && (!holder || cand.slots > holder.slots)) holder = cand;
  }
  const basePieces = [...core, ...(holder ? [holder] : [])];
  const slots = basePieces.reduce((s, a) => s + a.slots, 0);
  if (!slots) return basePieces.map((a) => ({ ...a, stones: [] }));

  let best = null;
  const maxQ = Math.min(slots, qList.length);
  for (let q = 0; q <= maxQ; q++) {
    const t = Math.min(slots - q, tList.length);
    const chosen = [...qList.slice(0, q), ...tList.slice(0, t)];
    let si = 0;
    const set = basePieces.map((a) => ({
      ...a,
      stones: Array.from({ length: a.slots }, () => chosen[si++]).filter(
        Boolean,
      ),
    }));
    const { stats } = povCurve(state, profile, set);
    const rate = Math.min(
      stats.capacity * stats.layingPerChicken,
      stats.shipping,
    );
    if (!best || rate > best.rate) best = { rate, set };
  }
  return best.set;
}

function meetsEarnings(actual, target) {
  if (!target) return true;
  const a = factors(actual);
  const t = factors(target);
  return (a.egg * a.away) / a.cost >= ((t.egg * t.away) / t.cost) * (1 - 1e-6);
}

function meetsDelivery(actual, target, state) {
  if (!target) return true;
  const rate = (set) => {
    const { stats } = povCurve(state, profile, set);
    return Math.min(stats.capacity * stats.layingPerChicken, stats.shipping);
  };
  return rate(actual) >= rate(target) * (1 - 1e-6);
}

function rowSnapshot(build) {
  if (!build) return null;
  return {
    ...farm,
    commonResearch: researchAt(build.ceiling),
    vehicles: Array(build.trains).fill(11),
    trainLength: Array(build.trains).fill(build.cars),
  };
}

function craftForStage(inv, row, craftMult, prevMap, rng) {
  const keep = new Set();
  for (const id of [0, 6, 12, 23, 24, 27, 8, 21, 3, 9]) {
    for (let lvl = 3; lvl >= 1; lvl--) {
      for (let r = 3; r >= 1; r--) {
        if (getC(inv, `${id}:${lvl}:${r}`)) {
          keep.add(`${id}:${lvl}:${r}`);
          lvl = -1;
          break;
        }
      }
    }
  }
  const targets = [];
  for (const set of [row.next, row.gear].filter(Boolean)) {
    for (const a of set) {
      if (a.id === 21 && a.rarity === 3) {
        if (getC(inv, "21:3:3") || getC(inv, "3:3:3") || getC(inv, "9:3:3"))
          continue;
      }
      targets.push([a.id, a.level, a.rarity]);
    }
  }
  for (const s of row.steps) {
    if (s.equip) {
      for (const a of s.equip) targets.push([a.id, a.level, a.rarity]);
    }
  }
  for (const [id, lvl, minR] of targets) {
    craftUntil(inv, id, lvl, minR, craftMult, prevMap, keep, rng);
    for (let r = 3; r >= 1; r--) {
      if (getC(inv, `${id}:${lvl}:${r}`)) {
        keep.add(`${id}:${lvl}:${r}`);
        break;
      }
    }
  }
}

const packSet = (items) =>
  items.map((a) => [a.key, ...a.stones.map((stone) => stone.key)]);

export function runCoupledTrial(
  pathObj,
  index,
  { craftLevel, priorCrafts, time2x, seed, record = false },
) {
  const rng = makeRng(seed);
  const craftMult = craftFacts.levels[craftLevel - 1].rarityMult;
  const inv = new Map();
  const prevMap = new Map(craftFacts.tiers.map((t) => [t.key, priorCrafts]));

  // Start opening on Thursday (1 day before Friday sale) per guide; randomize hab/vehicle/2x offsets per trial.
  const calendar = {
    research: { discount: 0.3, period: 7, window: 1, offset: 0 },
    hab: {
      discount: 0.2,
      period: 21,
      window: 1,
      offset: Math.floor(rng() * 21),
    },
    vehicle: {
      discount: 0.25,
      period: 21,
      window: 1,
      offset: Math.floor(rng() * 21),
    },
    doubleCap: { period: 35, window: 2, offset: Math.floor(rng() * 35) },
  };

  const startClock = 6;
  let clock = startClock;
  let delivered = { C: 0, I: 0, K: 0, R: 0, H: 0 };
  let currentEarnings = [];
  let currentDelivery = [];
  const stageMet = [];
  const rows = [];

  for (const row of pathObj.rows) {
    const snap = rowSnapshot(row.build);
    const targets = targetIdsForRow(row);
    let exhenBatchIdx = 0;
    let equip;
    const launches = [];
    let deliveryMetThisRow = true;
    let earningsMetThisRow = true;

    const res = replayRow(row, index, {
      startClock: clock,
      calendar,
      delivered,
      earningsGear: currentEarnings,
      priorDeliveryGear: currentDelivery,
      rowDeliveryGear: currentDelivery,
      onFlightLaunch(s, ctx) {
        let doubledShips = 0;
        const ready = ctx.clock;
        if (s.flights.length === 1 && s.flights[0][0] === 9) {
          const remEggs = Math.max(0, ctx.targetEggs - ctx.delivered.H);
          const estCurve = povCurve(
            ctx.state,
            { ...profile, te: ctx.activeTE },
            ctx.gear,
            { away: true },
          );
          const estDays = curveMinutes(estCurve, remEggs) / (1440 * ctx.uptime);
          const wait2x = waitToSale(ctx.clock, calendar.doubleCap);
          if (time2x && s.finish && wait2x + 3.2 <= estDays) {
            ctx.deliverFor(wait2x, "H");
          }
          const [[ship, count]] = s.flights;
          const waveDays = stepFlightDays({ ...s, flights: [[ship, 1]] });
          doubledShips = doubleCapacityShips(
            ctx.clock,
            count,
            waveDays,
            calendar.doubleCap,
          );
        }
        return { doubledShips, waitDays: ctx.clock - ready };
      },
      onFlightReturn(s, _ctx, meta) {
        const doubledShips = meta?.doubledShips ?? 0;
        for (const [id, n] of s.flights) {
          const dur = stepDuration(s, id);
          const dIdx = durToIdx(dur);
          const stars = lootData.ships[id].voyages[dIdx].maxStars;
          let target = null;
          if (id === 5 && s.goal?.toLowerCase().includes("target cubes"))
            target = 23;
          if (id === 9) {
            target = targets[exhenBatchIdx++ % targets.length];
            if (record)
              launches.push({
                target:
                  lootData.artifacts.find((a) => a.id === target)?.name ??
                  "Untargeted",
                waitDays: Math.round(meta.waitDays * 10) / 10,
                doubled: doubledShips,
              });
          }
          const pool = getMissionDrops(id, dIdx, stars, target);
          collectCargo(inv, pool, n + (id === 9 ? doubledShips : 0), rng);
        }
        consumeJunk(inv, rng);
        craftForStage(inv, row, craftMult, prevMap, rng);

        if (s.equip) {
          currentEarnings = buildBestEarnings(inv);
          if (record) equip = packSet(currentEarnings);
          return { earningsGear: currentEarnings };
        }
        if (s.finish && row.gear) {
          currentDelivery = buildBestDelivery(inv, snap);
          deliveryMetThisRow = meetsDelivery(currentDelivery, row.gear, snap);
          return { deliveryGear: currentDelivery };
        }
        return null;
      },
      onBeforeFinish(s) {
        if (s.egg === "H" && !s.flights && row.gear) {
          currentDelivery = buildBestDelivery(inv, snap);
          deliveryMetThisRow = meetsDelivery(currentDelivery, row.gear, snap);
          return currentDelivery;
        }
        return null;
      },
    });

    clock = res.clock;
    delivered = res.delivered;
    if (row.next) {
      currentEarnings = buildBestEarnings(inv);
      earningsMetThisRow = meetsEarnings(currentEarnings, row.next);
    }
    if (record)
      rows.push({
        day: Math.round((clock - startClock) * 10) / 10,
        te: res.claimedTE,
        ...(equip && { equip }),
        ...(launches.length && { launches }),
        ...(row.gear && { gear: packSet(currentDelivery) }),
        ...(row.next && { next: packSet(currentEarnings) }),
      });
    stageMet.push({
      stage: `${row.from}->${row.to}`,
      earningsOk: earningsMetThisRow,
      deliveryOk: deliveryMetThisRow,
      bothOk: earningsMetThisRow && deliveryMetThisRow,
    });
  }

  return { totalDays: clock - startClock, stageMet, rows };
}

function pct(arr, q) {
  const sorted = [...arr].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
}

function evaluateSuite(label, paths, trials, baseSeed) {
  console.log(
    `\n==================== ${label} (${trials} seeded coupled trials, baseSeed=${baseSeed}) ====================`,
  );
  const summary = [];
  for (let idx = 0; idx < 3; idx++) {
    const p = paths[idx];
    const cfg = configs[idx];
    const days = [];
    const metCounts = p.rows.map((r) => ({
      stage: `${r.from}->${r.to}`,
      e: 0,
      d: 0,
      b: 0,
    }));
    for (let t = 0; t < trials; t++) {
      const res = runCoupledTrial(p, idx, {
        ...cfg,
        seed: baseSeed + idx * 10000 + t,
      });
      days.push(res.totalDays);
      res.stageMet.forEach((m, i) => {
        if (m.earningsOk) metCounts[i].e++;
        if (m.deliveryOk) metCounts[i].d++;
        if (m.bothOk) metCounts[i].b++;
      });
    }
    summary.push({
      path: p.title,
      shifts: p.shifts,
      p25: +pct(days, 0.25).toFixed(1),
      median: +pct(days, 0.5).toFixed(1),
      p75: +pct(days, 0.75).toFixed(1),
      finalJointPct: +((100 * metCounts.at(-1).b) / trials).toFixed(1),
    });
    console.log(
      `\n${p.title} (CL${cfg.craftLevel}, prior=${cfg.priorCrafts}, 2x-timed=${cfg.time2x}): P25=${pct(days, 0.25).toFixed(1)}d | Median=${pct(days, 0.5).toFixed(1)}d | P75=${pct(days, 0.75).toFixed(1)}d`,
    );
    console.table(
      metCounts.map((m) => ({
        stage: m.stage,
        "earn>=listed": ((100 * m.e) / trials).toFixed(1) + "%",
        "deliv>=listed": ((100 * m.d) / trials).toFixed(1) + "%",
        "both>=listed": ((100 * m.b) / trials).toFixed(1) + "%",
      })),
    );
  }
  return summary;
}

const configs = [
  { craftLevel: 23, priorCrafts: 75, time2x: true },
  { craftLevel: 30, priorCrafts: 350, time2x: true },
  { craftLevel: 23, priorCrafts: 75, time2x: true },
];

function workedExamples(trials, baseSeed) {
  return currentPaths.map((route, i) => {
    const results = Array.from({ length: trials }, (_, offset) => {
      const seed = baseSeed + 10000 * i + offset;
      const { totalDays, rows } = runCoupledTrial(route, i, {
        ...configs[i],
        seed,
        record: true,
      });
      return { seed, totalDays, rows };
    }).sort((a, b) => a.totalDays - b.totalDays);
    const { seed, rows } = results[Math.floor(trials / 2)];
    return { seed, rows };
  });
}

async function main(args) {
  const trialsArg = args.includes("--trials")
    ? Number(args[args.indexOf("--trials") + 1])
    : 200;
  const seedArg = args.includes("--seed")
    ? Number(args[args.indexOf("--seed") + 1])
    : 20260000;
  const compareIdx = args.indexOf("--compare");
  if (args.includes("--worked-examples")) {
    console.log(JSON.stringify(workedExamples(trialsArg, seedArg), null, 2));
  } else if (compareIdx >= 0) {
    const { povPaths: otherPaths } = await import(args[compareIdx + 1]);
    const oldSum = evaluateSuite("BASELINE", otherPaths, trialsArg, seedArg);
    const newSum = evaluateSuite("CANDIDATE", currentPaths, trialsArg, seedArg);
    console.log(
      "\n==================== SIDE-BY-SIDE COUPLED MEDIAN COMPARISON ====================",
    );
    console.table(
      newSum.map((n, i) => ({
        path: n.path,
        shifts: `${oldSum[i].shifts} -> ${n.shifts}`,
        oldP25: oldSum[i].p25,
        newP25: n.p25,
        oldMedian: oldSum[i].median,
        newMedian: n.median,
        deltaDays: +(n.median - oldSum[i].median).toFixed(1),
        oldP75: oldSum[i].p75,
        newP75: n.p75,
        oldFinalJoint: oldSum[i].finalJointPct + "%",
        newFinalJoint: n.finalJointPct + "%",
      })),
    );
  } else {
    evaluateSuite("CURRENT PATHS", currentPaths, trialsArg, seedArg);
  }
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await main(process.argv.slice(2));
