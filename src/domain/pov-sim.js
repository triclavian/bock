// Seeded coupled drop + craft + calendar replay simulator for PoV paths.
import {
  bankBeforePrestige,
  currentContext,
  withPurchases,
  launchOptions,
} from "./pov-current.js";
import { catalogMap } from "./catalog.js";
import { factors } from "./engine.js";
import { povCurve, curveMinutes, shiftBudget, POV_FACTS } from "./pov.js";
import {
  untargetedItemRate,
  targetedItemRate,
  offTargetScale,
  DEFAULT_CONSTANTS,
} from "./guide-loot.js";
import { normalMissionCapacity } from "./mission-capacity.js";
import { craftingRarityChance } from "./crafting.js";
import {
  profile,
  farm,
  buildPlayerProfile,
  researchAt,
  effectiveShipId,
  missionDuration,
  stepDuration,
  stepFlightDays,
  stepHumilityFuel,
  doubleCapacityShips,
  waitToSale,
  startClockForWeekday,
  eggTE,
  teForDelivered,
  replayRow,
} from "./pov-model.js";
import {
  planCustomPost80,
  buildCorvetteOnlyRow,
  playstyleShiftPenalty,
} from "./pov-planner.js";
import lootData from "../data/guide-loot.json" with { type: "json" };
import craftFacts from "../data/crafting-facts.json" with { type: "json" };
import stoneFacts from "../data/stone-facts.json" with { type: "json" };
import consumptionFacts from "../data/consumption-facts.json" with { type: "json" };

export const DEFAULT_PERSONAL_TRIALS = 20;
export const PLAYSTYLES = ["general", "fast", "low-shift"];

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

// Deterministic 32-bit FNV-1a hash for seeding EID + playstyle.
export function hashSeed(input) {
  const str = String(input ?? "");
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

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
  const ck = `${shipIdx}:${durIdx}:${stars}:${zeroG}:${targetId ?? "none"}`;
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
  if (!entries.length || cap <= 0 || ships <= 0) return;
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

function missionTarget(step, id, row, batchIndex = 0) {
  if ("targetId" in step) return step.targetId;
  // Comparison files from older guides encoded targets only in display labels.
  if (id === 5) return /target (?:puzzle )?cubes/i.test(step.goal) ? 23 : null;
  if (id !== 9) return null;
  const t = (row.target || "").toLowerCase();
  const ids = [];
  if (t.includes("geode")) ids.push(18);
  if (t.includes("metronome")) ids.push(24);
  if (t.includes("compass")) ids.push(27);
  if (t.includes("gusset")) ids.push(8);
  if (t.includes("ankh")) ids.push(12);
  if (t.includes("gold")) ids.push(17);
  return ids.length ? ids[batchIndex % ids.length] : null;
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
  allowHigherTier = false,
) {
  const has = () => {
    const maxL = allowHigherTier ? 3 : level;
    for (let l = level; l <= maxL; l++) {
      for (let r = minR; r <= 3; r++) {
        if (getC(inv, `${id}:${l}:${r}`) > 0) return true;
      }
    }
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

function combinations(items, k) {
  if (items.length <= k) return [items];
  const out = [];
  const step = (start, chosen) => {
    if (chosen.length === k) {
      out.push(chosen);
      return;
    }
    for (let i = start; i <= items.length - (k - chosen.length); i++) {
      step(i + 1, [...chosen, items[i]]);
    }
  };
  step(0, []);
  return out;
}

function slotLunar(pieces, lun) {
  const totalSlots = pieces.reduce((s, a) => s + a.slots, 0);
  const stones = buildStoneList(lun, 33, totalSlots);
  let si = 0;
  return pieces.map((a) => ({
    ...a,
    stones: Array.from({ length: a.slots }, () => stones[si++]).filter(Boolean),
  }));
}

export function buildBestEarnings(inv, playerProfile = profile) {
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
  const maxPieces = playerProfile.slots || 4;
  if (pieces.length <= maxPieces) return slotLunar(pieces, lun);
  let best = null;
  for (const sub of combinations(pieces, maxPieces)) {
    const set = slotLunar(sub, lun);
    const f = factors(set);
    const power = (f.egg * f.away) / f.cost;
    if (!best || power > best.power) best = { power, set };
  }
  return best.set;
}

function bestDeliverySplit(basePieces, qList, tList, state, playerProfile) {
  const slots = basePieces.reduce((s, a) => s + a.slots, 0);
  if (!slots) {
    const set = basePieces.map((a) => ({ ...a, stones: [] }));
    const { stats } = povCurve(state, playerProfile, set);
    return {
      rate: Math.min(stats.capacity * stats.layingPerChicken, stats.shipping),
      set,
    };
  }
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
    const { stats } = povCurve(state, playerProfile, set);
    const rate = Math.min(
      stats.capacity * stats.layingPerChicken,
      stats.shipping,
    );
    if (!best || rate > best.rate) best = { rate, set };
  }
  return best;
}

export function buildBestDelivery(inv, state, playerProfile = profile) {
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
  if (!basePieces.length) return [];
  const maxPieces = playerProfile.slots || 4;
  if (basePieces.length <= maxPieces) {
    return bestDeliverySplit(basePieces, qList, tList, state, playerProfile)
      .set;
  }
  let best = null;
  for (const sub of combinations(basePieces, maxPieces)) {
    const cand = bestDeliverySplit(sub, qList, tList, state, playerProfile);
    if (!best || cand.rate > best.rate) best = cand;
  }
  return best.set;
}

function meetsEarnings(actual, target) {
  if (!target) return true;
  const a = factors(actual);
  const t = factors(target);
  return (a.egg * a.away) / a.cost >= ((t.egg * t.away) / t.cost) * (1 - 1e-6);
}

function meetsDelivery(actual, target, state, playerProfile = profile) {
  if (!target) return true;
  const rate = (set) => {
    const { stats } = povCurve(state, playerProfile, set);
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

function craftForStage(inv, row, craftMult, prevMap, rng, allowHigherTier) {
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
  if (row.craftTargets?.length) {
    for (const [id, lvl, minR] of row.craftTargets) {
      if (id === 21 && minR === 3) {
        if (getC(inv, "21:3:3") || getC(inv, "3:3:3") || getC(inv, "9:3:3"))
          continue;
      }
      targets.push([id, lvl, minR]);
    }
  }
  for (const [id, lvl, minR] of targets) {
    craftUntil(
      inv,
      id,
      lvl,
      minR,
      craftMult,
      prevMap,
      keep,
      rng,
      allowHigherTier,
    );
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
  {
    craftLevel = 23,
    priorCrafts = 0,
    priorCraftsMap = null,
    time2x = true,
    seed,
    record = false,
    recordLaunches = false,
    playerProfile = profile,
    startClock = 6,
    initialDelivered = null,
    initialInventory = null,
    initialLaunch = null,
    starsMap = null,
    maxShip = null,
    zeroG = null,
    ftl = null,
    rows: customRows = null,
    allowHigherTier = false,
    returnFinalState = false,
  },
) {
  const rng = makeRng(seed);
  const clampedCL = Math.max(
    1,
    Math.min(craftFacts.levels.length, Math.floor(Number(craftLevel) || 1)),
  );
  const craftMult = craftFacts.levels[clampedCL - 1].rarityMult;
  const inv = new Map();
  if (initialInventory) {
    const entries =
      initialInventory instanceof Map
        ? initialInventory.entries()
        : Object.entries(initialInventory);
    for (const [k, qty] of entries) {
      const n = Math.floor(Number(qty) || 0);
      if (n > 0) inv.set(k, n);
    }
  }
  const prevMap = new Map(
    craftFacts.tiers.map((t) => [
      t.key,
      priorCraftsMap
        ? Math.max(
            0,
            Math.floor(
              Number(
                priorCraftsMap instanceof Map
                  ? priorCraftsMap.get(t.key)
                  : priorCraftsMap[t.key],
              ) || 0,
            ),
          )
        : priorCrafts,
    ]),
  );

  const effectiveFtl =
    ftl ??
    playerProfile.epic.find((r) => r.id === "afx_mission_time")?.level ??
    60;
  const effectiveZeroG =
    zeroG ??
    playerProfile.epic.find((r) => r.id === "afx_mission_capacity")?.level ??
    10;

  // Sample pre-prestige cargo on its own stream so testing another batch
  // doesn't reroll the comparison's calendar or later ship drops.
  function cargo(ship, dIdx, target, count, random) {
    const maxStars = lootData.ships[ship].voyages[dIdx].maxStars;
    const stars = starsMap
      ? Math.min(maxStars, Math.max(0, Number(starsMap[ship]) || 0))
      : maxStars;
    collectCargo(
      inv,
      getMissionDrops(ship, dIdx, stars, target, effectiveZeroG),
      count,
      random,
    );
  }
  if (initialLaunch) {
    const { id, duration, target, count, stage } = initialLaunch;
    const launchRng = makeRng(seed ^ 0x79d4be21);
    cargo(id, durToIdx(duration), target, count, launchRng);
    consumeJunk(inv, launchRng);
    craftForStage(inv, stage, craftMult, prevMap, launchRng, allowHigherTier);
  }

  // Calendar: Friday research sale (offset 0, period 7); randomize hab/vehicle/2x phases.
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

  const runRows = customRows ?? pathObj.rows;
  let clock = startClock;
  let delivered = initialDelivered
    ? {
        C: initialDelivered.C ?? 0,
        I: initialDelivered.I ?? 0,
        K: initialDelivered.K ?? 0,
        R: initialDelivered.R ?? 0,
        H: initialDelivered.H ?? 0,
      }
    : { C: 0, I: 0, K: 0, R: 0, H: 0 };

  let currentEarnings = inv.size ? buildBestEarnings(inv, playerProfile) : [];
  const launchGear = initialLaunch && record ? packSet(currentEarnings) : null;
  const firstBuildSnap =
    rowSnapshot(runRows.find((r) => r.build)?.build) ?? farm;
  let currentDelivery = inv.size
    ? buildBestDelivery(inv, firstBuildSnap, playerProfile)
    : [];
  const stageMet = [];
  const rows = [];

  for (const row of runRows) {
    // Earlier launches can already have supplied the guide's Totem goal.
    const startingTotemTier =
      record && initialInventory
        ? (bestOwned(inv, 0, (a) => a.tier)?.tier ?? 0)
        : null;
    const snap = rowSnapshot(row.build) ?? farm;
    let exhenBatchIdx = 0;
    let equip;
    const launches = recordLaunches ? [] : null;
    let deliveryMetThisRow = true;
    let earningsMetThisRow = true;

    const res = replayRow(row, index, {
      startClock: clock,
      calendar,
      delivered,
      earningsGear: currentEarnings,
      priorDeliveryGear: currentDelivery,
      rowDeliveryGear: currentDelivery,
      playerProfile,
      ftl: effectiveFtl,
      maxShip,
      onFlightLaunch(s, ctx) {
        let doubledShips = 0;
        const ready = ctx.clock;
        if (s.flights.length === 1 && s.flights[0][0] === 9) {
          const ship = effectiveShipId(9, maxShip);
          if (ship >= 0) {
            const remEggs = Math.max(0, ctx.targetEggs - ctx.delivered.H);
            const estCurve = povCurve(
              ctx.state,
              { ...playerProfile, te: ctx.activeTE },
              ctx.gear,
              { away: true },
            );
            const estDays =
              curveMinutes(estCurve, remEggs) / (1440 * ctx.uptime);
            const wait2x = waitToSale(ctx.clock, calendar.doubleCap);
            if (time2x && s.finish && wait2x + 3.2 <= estDays) {
              ctx.deliverFor(wait2x, "H");
            }
            const [[, count]] = s.flights;
            const waveDays = stepFlightDays(
              { ...s, flights: [[9, 1]] },
              effectiveFtl,
              maxShip,
            );
            doubledShips = doubleCapacityShips(
              ctx.clock,
              count,
              waveDays,
              calendar.doubleCap,
            );
          }
        }
        return { doubledShips, waitDays: ctx.clock - ready };
      },
      onFlightReturn(s, _ctx, meta) {
        const doubledShips = meta?.doubledShips ?? 0;
        for (const [id, n] of s.flights) {
          const ship = effectiveShipId(id, maxShip);
          if (ship < 0) continue;
          const dur = ship === id ? stepDuration(s, id) : missionDuration(ship);
          const dIdx = durToIdx(dur);
          const target = missionTarget(s, id, row, exhenBatchIdx);
          if (id === 9) {
            exhenBatchIdx++;
            if (launches)
              launches.push({
                target:
                  lootData.artifacts.find((a) => a.id === target)?.name ??
                  "Untargeted",
                waitDays: Math.round(meta.waitDays * 10) / 10,
                doubled: doubledShips,
              });
          }
          cargo(ship, dIdx, target, n + (id === 9 ? doubledShips : 0), rng);
        }
        consumeJunk(inv, rng);
        craftForStage(inv, row, craftMult, prevMap, rng, allowHigherTier);

        if (s.equip) {
          currentEarnings = buildBestEarnings(inv, playerProfile);
          if (record && currentEarnings.length)
            equip = packSet(currentEarnings);
          return { earningsGear: currentEarnings };
        }
        if (s.finish && (row.gear || (row.custom && row.build))) {
          currentDelivery = buildBestDelivery(inv, snap, playerProfile);
          deliveryMetThisRow = meetsDelivery(
            currentDelivery,
            row.gear,
            snap,
            playerProfile,
          );
          return { deliveryGear: currentDelivery };
        }
        return null;
      },
      onBeforeFinish(s) {
        if (
          s.egg === "H" &&
          !s.flights &&
          (row.gear || (row.custom && row.build))
        ) {
          currentDelivery = buildBestDelivery(inv, snap, playerProfile);
          deliveryMetThisRow = meetsDelivery(
            currentDelivery,
            row.gear,
            snap,
            playerProfile,
          );
          return currentDelivery;
        }
        return null;
      },
    });

    clock = res.clock;
    delivered = res.delivered;
    const trackNext = Boolean(row.next || (row.custom && row.to < 490));
    const trackGear = Boolean(row.gear || (row.custom && row.build));
    if (trackNext) {
      currentEarnings = buildBestEarnings(inv, playerProfile);
      earningsMetThisRow = meetsEarnings(currentEarnings, row.next);
    }
    if (record)
      rows.push({
        day: Math.round((clock - startClock) * 10) / 10,
        te: res.claimedTE,
        ...(startingTotemTier !== null && { startingTotemTier }),
        ...(equip?.length && { equip }),
        ...(launches?.length && { launches }),
        ...(trackGear &&
          currentDelivery.length && { gear: packSet(currentDelivery) }),
        ...(trackNext &&
          currentEarnings.length && { next: packSet(currentEarnings) }),
      });
    stageMet.push({
      stage: `${row.from}->${row.to}`,
      earningsOk: earningsMetThisRow,
      deliveryOk: deliveryMetThisRow,
      bothOk: earningsMetThisRow && deliveryMetThisRow,
    });
  }

  return {
    totalDays: clock - startClock,
    stageMet,
    rows,
    ...(launchGear && { launchGear }),
    ...(returnFinalState && {
      finalDelivered: delivered,
      finalTE: teForDelivered(delivered),
      finalInventory: new Map(inv),
      finalEarnings: inv.size ? buildBestEarnings(inv, playerProfile) : [],
      finalDelivery: inv.size
        ? buildBestDelivery(inv, farm, playerProfile)
        : [],
    }),
  };
}

export function normalizePlayerDelivered(farmData) {
  const pov = farmData?.pov || {};
  const raw = pov.delivered || {};
  const earned = Array.isArray(pov.earned) ? pov.earned : [];
  // Egg order in virtue.eovEarned / virtue.eggsDelivered: [C, I, H, R, K]
  const order = ["C", "I", "H", "R", "K"];
  const delivered = {};
  for (let i = 0; i < order.length; i++) {
    const egg = order[i];
    const minFromEarned =
      earned[i] > 0 ? (POV_FACTS.thresholds[earned[i] - 1] ?? 0) : 0;
    delivered[egg] = Math.max(Number(raw[egg]) || 0, minFromEarned);
  }
  if (pov.current) delivered[pov.current.egg] += pov.current.offlineEggs;
  const claimedTE = Math.max(0, Math.floor(Number(farmData?.te) || 0));
  const deliveredTE = teForDelivered(delivered);
  const startTE = Math.max(claimedTE, deliveredTE);
  const pendingTE = Math.max(0, startTE - claimedTE);
  const minEggTE = Math.min(...order.map((e) => eggTE(delivered[e])));
  return { delivered, claimedTE, pendingTE, startTE, minEggTE };
}

export function sliceRemainingRows(templateRows, delivered, startTE) {
  if (startTE >= 490) return [];
  const minEggTE = Math.min(
    ...["C", "I", "K", "R", "H"].map((e) => eggTE(delivered[e] ?? 0)),
  );
  const out = [];
  for (let i = 0; i < templateRows.length; i++) {
    const row = templateRows[i];
    if (row.to > startTE && minEggTE < row.perEgg) {
      out.push({ row, templateIndex: i });
    }
  }
  return out;
}

export function summarizeShiftRetention(se, priorShifts, remainingShifts) {
  const balance = Math.max(0, Number(se) || 0);
  const prior = Math.max(0, Math.floor(Number(priorShifts) || 0));
  const remaining = Math.max(0, Math.floor(Number(remainingShifts) || 0));
  if (remaining === 0) {
    return {
      se: balance,
      priorShifts: prior,
      remainingShifts: 0,
      totalShifts: prior,
      affordable: 0,
      canAffordAll: true,
      afterSE: balance,
      retainedPct: balance > 0 ? 100 : null,
    };
  }
  const budget = shiftBudget(balance, prior);
  const affordable = budget?.affordable ?? 0;
  const canAffordAll = Boolean(budget && remaining <= affordable);
  const afterSE = canAffordAll ? budget.points[remaining - 1].after : 0;
  return {
    se: balance,
    priorShifts: prior,
    remainingShifts: remaining,
    totalShifts: prior + remaining,
    affordable,
    canAffordAll,
    afterSE,
    retainedPct: balance > 0 ? (afterSE / balance) * 100 : null,
  };
}

function parseFuelAmount(label) {
  if (!label) return 0;
  return parseInt(label, 10) * (label.endsWith("B") ? 1e9 : 1e12);
}

function formatFuelCeil(eggs) {
  if (eggs >= 1e12) return `${Math.ceil(eggs / 1e12)}T`;
  return `${Math.max(1, Math.ceil(eggs / 1e9))}B`;
}

function formatFuelFloor(eggs) {
  if (eggs >= 1e12) return `${Math.floor(eggs / 1e12)}T`;
  return `${Math.floor(eggs / 1e9)}B`;
}

// Resolve carried-over R fuel on the first remaining ascension against the
// player's actual Virtue fuel tank so replay, shift count, and rendered stops match.
export function resolveFirstRowCarry(row, savedR = 0) {
  if (!row?.carry) return { row, adjusted: false };
  const required = parseFuelAmount(row.carry);
  const banked = Math.max(0, Number(savedR) || 0);
  if (banked >= required * (1 - 1e-6)) {
    return {
      row: {
        ...row,
        carryNote: `Uses ${row.carry} R already in your Virtue tank.`,
      },
      adjusted: true,
    };
  }
  const shortfall = required - banked;
  const fuelLabel = formatFuelCeil(shortfall);
  const firstH = row.steps.findIndex((s) => s.egg === "H");
  if (firstH < 0) return { row, adjusted: false };
  const steps = [
    ...row.steps.slice(0, firstH),
    { egg: "R", goal: "", fuel: fuelLabel },
    ...row.steps.slice(firstH),
  ];
  const carryNote =
    banked >= 1e9
      ? `Uses ${formatFuelFloor(banked)} R already in your Virtue tank plus the ${fuelLabel} R stop above.`
      : undefined;
  return {
    row: {
      ...row,
      steps,
      route: steps.map((s) => s.egg).join(""),
      shifts: steps.length - 1,
      carry: undefined,
      carryNote,
    },
    adjusted: true,
  };
}

// Match the selected route to lifetime progress before timing it, returning
// both the resolved rows and the exact remaining tank stock after allocation.
// Only remove delivery-only visits; purchases, launches, equipment and fuel
// still matter on eggs that have already reached the delivery target.
export function allocatePersonalRows(rows, delivered, tank) {
  const stock = { ...tank };
  const resolved = rows.map((original, index) => {
    const row =
      index === 0 ? resolveFirstRowCarry(original, stock.R).row : original;
    if (index === 0 && original.carry)
      stock.R = Math.max(0, (stock.R ?? 0) - parseFuelAmount(original.carry));
    const target = POV_FACTS.thresholds[row.perEgg - 1];
    let changed = false;
    const steps = [];
    for (const step of row.steps) {
      const { egg } = step;
      let adjusted = step;
      if (step.fuel && stock[egg] > 0) {
        const required = parseFuelAmount(step.fuel);
        const used = Math.min(stock[egg], required);
        stock[egg] -= used;
        const left = required - used;
        adjusted = {
          ...step,
          fuel: left > 0 ? formatFuelCeil(left) : undefined,
          banked: used,
        };
      }
      if (step.flights && stock.H > 0) {
        const used = Math.min(stock.H, stepHumilityFuel(step));
        stock.H -= used;
        adjusted = { ...adjusted, bankedH: used };
      }
      if (step.finish && delivered[egg] >= target) {
        changed = true;
        if (
          (!step.goal || step.goal === "Deliver") &&
          !step.flights &&
          !step.equip &&
          !step.ceiling &&
          !adjusted.fuel
        )
          continue;
        adjusted = { ...adjusted, deliveredAlready: true };
      }
      changed ||= adjusted !== step;
      steps.push(adjusted);
    }
    return changed
      ? {
          ...row,
          steps,
          route: steps.map((s) => s.egg).join(""),
          shifts: steps.length - 1,
        }
      : row;
  });
  return { rows: resolved, stock };
}

export function personalRows(rows, delivered, tank) {
  return allocatePersonalRows(rows, delivered, tank).rows;
}

// Optimize < 80 TE paths by:
// 1. Generating candidate early-stage sequences (full template, Low-shift Corvette-only
//    without repeating Chicken Heavies, skipping redundant early ship runs when owned gear
//    or starting TE allows, and skipping Defihents straight into custom ExHens when faster).
// 2. Projecting each early sequence through coupled drop/craft replay so the post-80 DP
//    sees the actual post-early inventory, earnings gear, delivery gear, TE, and tank.
// 3. Comparing structural finalists head-to-head over a common >= 80 TE horizon and
//    retaining the exact scored prefix + tail route.
function planUnder80({
  earlyEntries,
  startTE,
  delivered,
  invMap,
  fuels,
  playstyleIndex,
  playerProfile,
  tank,
  ftl,
  maxShip,
  craftLevel,
  affordableShifts,
  replay,
  opening = null,
}) {
  const shiftPenalty = playstyleShiftPenalty(playstyleIndex);
  const totemTier = bestOwned(invMap, 0, (a) => a.tier)?.tier ?? 0;
  const hasDeliveryCore = Boolean(
    bestOwned(invMap, 24, (a) => a.tier) &&
    bestOwned(invMap, 27, (a) => a.tier) &&
    bestOwned(invMap, 8, (a) => a.tier),
  );
  const first = earlyEntries[0];
  const families = [];
  const addFamily = (key, entries) => {
    families.push({ key, entries });
  };

  addFamily("full", earlyEntries);

  // Low-shift row 0 combines 24 Heavies + 45 Corvettes; if the player already
  // has >= 15 TE or a T3+ Totem, also consider a Corvette-only opening.
  const firstHasHeavies = first.row.steps.some((s) =>
    s.flights?.some(([id]) => id === 2),
  );
  const firstHasCorvettes = first.row.steps.some((s) =>
    s.flights?.some(([id]) => id === 5),
  );
  if (
    playstyleIndex === 2 &&
    firstHasHeavies &&
    firstHasCorvettes &&
    (startTE >= 15 || totemTier >= 3)
  ) {
    addFamily("corvette-only", [
      {
        row: buildCorvetteOnlyRow(startTE, first.row.perEgg),
        templateIndex: null,
      },
      ...earlyEntries.slice(1),
    ]);
  }

  // Skip first early stage (Heavies or Corvettes) when partway through or gear is owned.
  if (
    earlyEntries.length >= 2 &&
    (startTE > first.row.from ||
      (first.row.perEgg === 4 && totemTier >= 3) ||
      (first.row.perEgg === 10 && totemTier >= 4))
  ) {
    addFamily("skip-1", earlyEntries.slice(1));
  }

  // Skip both Heavies and Corvettes straight to Defihents when a T4+ Totem is owned.
  if (earlyEntries.length >= 3 && totemTier >= 4) {
    addFamily("skip-2", earlyEntries.slice(2));
  }

  // Skip Defihents straight into custom post-early DP when >= 50 TE (or >= 40 TE
  // with strong earnings + delivery gear already owned).
  if (startTE >= 50 || (startTE >= 40 && totemTier >= 4 && hasDeliveryCore)) {
    addFamily("skip-all", []);
  }

  const optionsCache = new Map();
  const baseEarnings = invMap.size
    ? buildBestEarnings(invMap, playerProfile)
    : [];
  const baseDelivery = invMap.size
    ? buildBestDelivery(invMap, farm, playerProfile)
    : [];

  function evaluateSequence(entries, projSeeds = [0]) {
    const { rows: resolvedEarly, stock: earlyStock } = allocatePersonalRows(
      entries.map((e) => e.row),
      delivered,
      fuels,
    );
    const earlyShifts = resolvedEarly.reduce((n, r) => n + r.shifts, 0);
    let earlyDays = 0;
    let afterDelivered = delivered;
    let afterTE = startTE;
    let afterInv = invMap;
    let afterEarnings = baseEarnings;
    let afterDelivery = baseDelivery;
    let afterFuels = earlyStock;

    if (resolvedEarly.length > 0) {
      const projs = projSeeds
        .map((t) => replay(resolvedEarly, t, false, opening, true))
        .sort((a, b) => a.totalDays - b.totalDays);
      const med = projs[Math.floor(projs.length / 2)];
      earlyDays = med.totalDays;
      afterDelivered = med.finalDelivered;
      afterTE = med.finalTE;
      afterInv = med.finalInventory;
      afterEarnings = med.finalEarnings;
      afterDelivery = med.finalDelivery;
    }

    const postPlan = planCustomPost80({
      startTE: afterTE,
      delivered: afterDelivered,
      playstyleIndex,
      playerProfile,
      inv: afterInv,
      baseEarnings: afterEarnings,
      baseDelivery: afterDelivery,
      tank,
      fuels: afterFuels,
      ftl,
      maxShip,
      craftLevel,
      affordableShifts: Math.max(0, affordableShifts - earlyShifts),
      optionsCache,
    });
    const combinedEntries = [
      ...entries,
      ...postPlan.rows.map((row) => ({ row, templateIndex: null })),
    ];
    const resolvedFull = personalRows(
      combinedEntries.map((e) => e.row),
      delivered,
      fuels,
    );
    const totalShifts = resolvedFull.reduce((n, r) => n + r.shifts, 0);
    const estDays = earlyDays + postPlan.estimatedDays;
    return {
      entries: combinedEntries,
      resolvedFull,
      postPlan,
      totalShifts,
      estDays,
      estScore: estDays + shiftPenalty * totalShifts,
    };
  }

  // Tune perEgg on the first early row within each structural family.
  const finalists = [];
  for (const fam of families) {
    if (!fam.entries.length) {
      finalists.push(evaluateSequence([]));
      continue;
    }
    const [head, second] = fam.entries;
    const basePerEgg = head.row.perEgg;
    const perEggSet = new Set([basePerEgg]);
    if (startTE > head.row.from || basePerEgg === 16) {
      for (const delta of [-1, 1]) {
        const p = basePerEgg + delta;
        if (p * 5 > startTE && (!second || p < second.row.perEgg) && p < 98) {
          perEggSet.add(p);
        }
      }
      if (basePerEgg === 16 && startTE >= 65) {
        perEggSet.add(18);
      }
    }
    let bestInFamily = null;
    for (const p of perEggSet) {
      const seq =
        p === basePerEgg
          ? fam.entries
          : [
              { ...head, row: { ...head.row, perEgg: p, to: p * 5 } },
              ...fam.entries.slice(1),
            ];
      // Use 3-seed median projection when there is only one candidate (e.g. 0 TE);
      // use shared seed 0 across perEgg tweaks for fast apples-to-apples comparison.
      const cand = evaluateSequence(
        seq,
        families.length === 1 && perEggSet.size === 1 ? [0, 1, 2] : [0],
      );
      const candAff = cand.totalShifts <= affordableShifts;
      const bestAff = bestInFamily
        ? bestInFamily.totalShifts <= affordableShifts
        : false;
      if (
        !bestInFamily ||
        (candAff && !bestAff) ||
        (candAff === bestAff && cand.estScore < bestInFamily.estScore)
      ) {
        bestInFamily = cand;
      }
    }
    finalists.push(bestInFamily);
  }

  if (finalists.length === 1) return finalists[0];

  // Compare structural finalists through a common horizon (>= 80 TE) using
  // 3-seed median coupled replay plus deterministic DP remainder, and keep
  // the exact prefix + tail route whose score and affordability passed.
  const scored = finalists.map((f) => {
    const horizonIdx = f.entries.findIndex((e) => e.row.perEgg >= 16);
    const prefixEntries =
      horizonIdx >= 0 ? f.entries.slice(0, horizonIdx + 1) : f.entries;
    const { rows: prefix, stock: prefixStock } = allocatePersonalRows(
      prefixEntries.map((e) => e.row),
      delivered,
      fuels,
    );
    const prefixShifts = prefix.reduce((n, r) => n + r.shifts, 0);
    const projs = [0, 1, 2]
      .map((t) => replay(prefix, t, false, opening, true))
      .sort((a, b) => a.totalDays - b.totalDays);
    const med = projs[1];
    let entries = f.entries;
    let postPlan = f.postPlan;
    let tailDays = 0;
    if (prefixEntries.length < f.entries.length) {
      const lastPrefixRow = prefixEntries.at(-1).row;
      const lastStep = lastPrefixRow.steps.at(-1);
      const carriedOutR =
        lastPrefixRow.custom && lastStep?.egg === "R" && lastStep.fuel
          ? parseFuelAmount(lastStep.fuel)
          : 0;
      const tailFuels = carriedOutR
        ? { ...prefixStock, R: Math.max(prefixStock.R ?? 0, carriedOutR) }
        : prefixStock;
      const tailPlan = planCustomPost80({
        startTE: med.finalTE,
        delivered: med.finalDelivered,
        playstyleIndex,
        playerProfile,
        inv: med.finalInventory,
        baseEarnings: med.finalEarnings,
        baseDelivery: med.finalDelivery,
        tank,
        fuels: tailFuels,
        ftl,
        maxShip,
        craftLevel,
        affordableShifts: Math.max(0, affordableShifts - prefixShifts),
        optionsCache,
      });
      tailDays = tailPlan.estimatedDays;
      postPlan = tailPlan;

      // Sync any trailing pre-prestige R carry on a custom prefix row with the new tail.
      let syncedPrefixEntries = prefixEntries;
      if (lastPrefixRow.custom && lastStep?.egg === "R") {
        const nextCarry = tailPlan.rows[0]?.carry;
        if ((lastStep.fuel || undefined) !== (nextCarry || undefined)) {
          const updatedSteps = [
            ...lastPrefixRow.steps.slice(0, -1),
            { ...lastStep, fuel: nextCarry || undefined },
          ];
          syncedPrefixEntries = [
            ...prefixEntries.slice(0, -1),
            {
              ...prefixEntries.at(-1),
              row: { ...lastPrefixRow, steps: updatedSteps },
            },
          ];
        }
      }
      entries = [
        ...syncedPrefixEntries,
        ...tailPlan.rows.map((row) => ({ row, templateIndex: null })),
      ];
    }
    const resolvedFull = personalRows(
      entries.map((e) => e.row),
      delivered,
      fuels,
    );
    const totalShifts = resolvedFull.reduce((n, r) => n + r.shifts, 0);
    const estTotalDays = med.totalDays + tailDays;
    return {
      entries,
      resolvedFull,
      postPlan,
      estTotalDays,
      totalShifts,
      affordable: totalShifts <= affordableShifts,
      score: estTotalDays + shiftPenalty * totalShifts,
    };
  });
  const affordable = scored.filter((c) => c.affordable);
  const pool = affordable.length ? affordable : scored;
  pool.sort((a, b) => a.score - b.score || a.totalShifts - b.totalShifts);
  return pool[0];
}

// A shift keeps the build but starts a new flock. Every stop uses the
// equipped set and the pre-prestige bonus, including when several TE are due.
function continuationOptions(current, delivered, firstGoal, limit) {
  const { stay, shift } = current;
  const clock = current.clock(current.build);
  const options = new Map();
  function stop(egg, level) {
    const target = POV_FACTS.thresholds[level - 1];
    if (!(target > delivered[egg])) return null;
    const minutes = curveMinutes(
      egg === current.egg ? stay : shift,
      target - delivered[egg],
    );
    if (!Number.isFinite(minutes)) return null;
    return { egg, target, minutes, gain: level - eggTE(delivered[egg]) };
  }
  function add(stops) {
    if (!stops.length) return;
    const balances = { ...delivered };
    let days = 0,
      shifts = 0;
    const steps = stops.map(({ egg, target, minutes, gain }) => {
      if (egg !== current.egg) shifts++;
      // A check-in at each stop refills the silos.
      const duration = clock.days(minutes);
      days += duration;
      balances[egg] = target;
      return { egg, target, gain, days: duration, shift: shifts };
    });
    const to = teForDelivered(balances);
    if (to > limit || !Number.isFinite(days)) return;
    options.set(Object.values(balances).join("|"), {
      steps,
      days,
      shifts,
      delivered: balances,
      to,
    });
  }
  const level = eggTE(delivered[current.egg]);
  const next = stop(current.egg, level + 1);
  if (next) add([next]);
  const second = stop(current.egg, level + 2);
  if (second) add([second]);

  // Try the nearest milestone on another egg, with and without finishing
  // the current egg. Then compare balanced targets across all five eggs.
  const eggs = Object.keys(delivered);
  const nearest = eggs
    .filter((e) => e !== current.egg)
    .map((e) => stop(e, eggTE(delivered[e]) + 1))
    .filter(Boolean)
    .sort((a, b) => a.minutes - b.minutes);
  const closest = nearest[0];
  // Several eggs can be near a threshold while a single slow egg makes
  // the balanced finish unattractive. Compare the cheap group on its own.
  const easy = [...(next ? [next] : []), ...nearest].sort(
    (a, b) => a.minutes - b.minutes,
  );
  let split = 0,
    ratio = 1;
  for (let i = 2; i < easy.length; i++) {
    const gap = easy[i].minutes / easy[i - 1].minutes;
    if (gap > ratio) {
      split = i;
      ratio = gap;
    }
  }
  if (split)
    add(
      easy
        .slice(0, split)
        .sort(
          (a, b) =>
            Number(b.egg === current.egg) - Number(a.egg === current.egg),
        ),
    );
  if (closest) {
    add([closest]);
    if (next) add([next, closest]);
  }
  const average = Math.floor(teForDelivered(delivered) / 5);
  for (const goal of [
    average + 1,
    average + 2,
    firstGoal,
    Math.floor(limit / 5),
  ]) {
    const stops = eggs.map((e) => stop(e, goal)).filter(Boolean);
    stops.sort(
      (a, b) =>
        Number(b.egg === current.egg) - Number(a.egg === current.egg) ||
        a.minutes - b.minutes,
    );
    add(stops);
  }
  return [...options.values()];
}

// Compare the current run and immediate prestige through the same future
// delivery target. The selected opening already includes adjusted breakpoints.
function chooseContinuation(
  current,
  delivered,
  entries,
  ships,
  tank,
  replay,
  affordable,
) {
  const horizon = Math.min(3, entries.length);
  const limit = entries[Math.min(1, horizon - 1)].row.perEgg * 5;
  const now = {
    steps: [],
    days: 0,
    shifts: 0,
    delivered,
    to: teForDelivered(delivered),
  };
  const candidates = [];
  let fastest = Infinity;
  const options = continuationOptions(
    current,
    delivered,
    entries[0].row.perEgg,
    limit,
  );
  const launches = launchOptions(current, delivered, tank, ships, limit);
  const upgraded = options.map((o) => withPurchases(current, delivered, o));
  // Cargo collected on this run can replace the next artifact-farming
  // ascension. Compare skipping it against keeping it to the same endpoint.
  const replacements = launches
    .filter(
      (o) =>
        entries.length > 1 &&
        entries[0].row.steps.some((s) =>
          s.flights?.some(([id]) => id === o.launch.id),
        ) &&
        o.to < entries[0].row.perEgg * 5,
    )
    .map((o) => ({ ...o, skip: true }));
  function consider(option) {
    if (option.days > fastest + 1 || option.shifts > affordable) return;
    const minEggTE = Math.min(...Object.values(option.delivered).map(eggTE));
    const remaining = entries.filter(
      ({ row }, i) => row.perEgg > minEggTE && (!option.skip || i !== 0),
    );
    const rows = personalRows(
      remaining.map((e) => e.row),
      option.delivered,
      option.tank ?? tank,
    );
    const shifts = option.shifts + rows.reduce((n, r) => n + r.shifts, 0);
    // Don't add optional shifts that take the route over budget.
    if (option.shifts && shifts > affordable && shifts > candidates[0].shifts)
      return;
    const completed = entries.length - remaining.length;
    const preview = rows.slice(0, horizon - completed);
    const score =
      option.days +
      (preview.length
        ? [0, 1, 2]
            .map((t) => replay(preview, t, false, option).totalDays)
            .sort((a, b) => a - b)[1]
        : 0);
    candidates.push({ option, remaining, score, shifts });
    fastest = Math.min(fastest, score);
  }
  for (const option of [now, ...upgraded, ...replacements, ...launches])
    consider(option);
  const select = () =>
    candidates
      .filter((c) => c.score <= fastest + 1)
      .sort((a, b) => a.shifts - b.shifts || a.score - b.score)[0];
  // Recheck just the winning continuation with the next run's R fuel.
  const best = select();
  const carry = best.remaining[0]?.row.carry;
  if (!carry) return best;
  const banked = bankBeforePrestige(
    current,
    best.option,
    tank,
    parseFuelAmount(carry),
  );
  if (!banked) return best;
  consider(banked);
  return select();
}

export function simulatePersonalPath(
  templatePath,
  playstyleIndex,
  farmData,
  {
    seedBase = 0,
    dayOfWeek = 4,
    trials = DEFAULT_PERSONAL_TRIALS,
    onProgress,
  } = {},
) {
  const pov = farmData?.pov || {};
  const playerProfile = buildPlayerProfile(
    pov,
    farmData?.permit,
    farmData?.buffs,
  );
  const { delivered, claimedTE, pendingTE, startTE } =
    normalizePlayerDelivered(farmData);
  let sliced = sliceRemainingRows(templatePath.rows, delivered, startTE);
  const fuels = pov.tankFuels ?? {};
  const starsMap = farmData?.loot?.stars || {};
  const maxShip =
    farmData?.loot?.ship != null ? Number(farmData.loot.ship) : -1;
  const craftLevel = Math.max(
    1,
    Math.min(craftFacts.levels.length, Math.floor(Number(pov.craftLevel) || 1)),
  );
  const ftl =
    playerProfile.epic.find((r) => r.id === "afx_mission_time")?.level ?? 0;
  const zeroG =
    playerProfile.epic.find((r) => r.id === "afx_mission_capacity")?.level ?? 0;
  const gold = Math.max(0, Number(pov.gold) || 0);
  const tank = farmData?.tank ?? null;

  const accountSummary = {
    craftLevel,
    henStars: maxShip >= 9 ? (starsMap[9] ?? 0) : null,
    maxShip,
    maxShipName: maxShip >= 0 ? (lootData.ships[maxShip]?.name ?? null) : null,
    ftl,
    zeroG,
    permit: farmData?.permit === "standard" ? "standard" : "pro",
    gold,
  };

  const priorShifts = Math.max(0, Math.floor(Number(pov.shifts) || 0));
  const affordableShifts =
    shiftBudget(farmData?.se ?? 0, priorShifts)?.affordable ?? 0;
  const trialSeed = (t) =>
    ((seedBase >>> 0) + Math.imul(t + 1, 2654435761)) >>> 0;
  const replay = (
    rows,
    t,
    record = false,
    opening = null,
    returnFinalState = false,
  ) =>
    runCoupledTrial(templatePath, playstyleIndex, {
      craftLevel,
      priorCraftsMap: pov.craftCounts || {},
      time2x: true,
      playerProfile,
      startClock: startClockForWeekday(dayOfWeek) + (opening?.days ?? 0),
      initialDelivered: opening?.delivered ?? delivered,
      initialInventory: pov.inventory || {},
      initialLaunch: opening?.launch,
      starsMap,
      maxShip,
      zeroG,
      ftl,
      rows,
      seed: trialSeed(t),
      record,
      allowHigherTier: true,
      returnFinalState,
    });

  const firstStage = sliced[0]?.row;
  const invMap = new Map();
  for (const [k, qty] of Object.entries(pov.inventory || {})) {
    const n = Math.floor(Number(qty) || 0);
    if (n > 0) invMap.set(k, n);
  }

  let customPlan = null;
  if (playerProfile.slots !== 2 && sliced.length > 0) {
    const earlyEntries = sliced.filter((e) => e.row.perEgg <= 16);
    const hasPost80 = sliced.some((e) => e.row.perEgg > 16);
    if (earlyEntries.length > 0 && hasPost80) {
      const earlyRequiredShip = earlyEntries.reduce(
        (max, { row: r }) =>
          Math.max(
            max,
            ...r.steps.flatMap((s) => (s.flights ?? []).map(([id]) => id)),
          ),
        -1,
      );
      if (maxShip >= earlyRequiredShip) {
        const under80 = planUnder80({
          earlyEntries,
          startTE,
          delivered,
          invMap,
          fuels,
          playstyleIndex,
          playerProfile,
          tank,
          ftl,
          maxShip,
          craftLevel,
          affordableShifts,
          replay,
        });
        sliced = under80.entries;
        customPlan = under80.postPlan;
      }
    } else if (hasPost80) {
      const baseEarnings = invMap.size
        ? buildBestEarnings(invMap, playerProfile)
        : [];
      const baseDelivery = invMap.size
        ? buildBestDelivery(invMap, farm, playerProfile)
        : [];
      customPlan = planCustomPost80({
        startTE,
        delivered,
        playstyleIndex,
        playerProfile,
        inv: invMap,
        baseEarnings,
        baseDelivery,
        tank,
        fuels,
        ftl,
        maxShip,
        craftLevel,
        affordableShifts,
      });
      sliced = customPlan.rows.map((row) => ({ row, templateIndex: null }));
    }
  }

  let requiredShip = sliced.reduce(
    (max, { row: r }) =>
      Math.max(
        max,
        ...r.steps.flatMap((s) => (s.flights ?? []).map(([id]) => id)),
      ),
    -1,
  );
  if (customPlan?.needs?.exhenShips > 0 && maxShip < 9) {
    requiredShip = Math.max(requiredShip, 9);
  }

  let opening = null;
  if (
    pov.current &&
    teForDelivered(delivered) === startTE &&
    sliced.length &&
    playerProfile.slots !== 2 &&
    maxShip >= requiredShip
  ) {
    const ships = new Map();
    for (const stage of [firstStage, sliced[0].row]) {
      for (const step of stage.steps) {
        for (const [id, max] of step.flights ?? []) {
          if (ships.has(id)) continue;
          const target = missionTarget(step, id, stage);
          ships.set(id, {
            id,
            max,
            target,
            stage,
            targetName: lootData.artifacts.find((a) => a.id === target)?.name,
          });
        }
      }
    }
    const context = currentContext(
      pov.current,
      playerProfile,
      claimedTE,
      playstyleIndex,
      startClockForWeekday(dayOfWeek),
    );
    const choice = chooseContinuation(
      context,
      delivered,
      sliced,
      ships.values(),
      fuels,
      replay,
      affordableShifts,
    );
    opening = choice.option;
    sliced = choice.remaining;

    // Re-plan the remaining path when the active run launches ships or adds >= 5 TE.
    if (sliced.length && (opening.launch || opening.to >= startTE + 5)) {
      const postState = opening.launch
        ? replay([], 0, false, opening, true)
        : null;
      const postInv = postState?.finalInventory ?? invMap;
      const postEarnings =
        postState?.finalEarnings ??
        (postInv.size ? buildBestEarnings(postInv, playerProfile) : []);
      const postDelivery =
        postState?.finalDelivery ??
        (postInv.size ? buildBestDelivery(postInv, farm, playerProfile) : []);
      const postDelivered = opening.delivered;
      const postTank = opening.tank ?? fuels;
      const postAffordable = Math.max(0, affordableShifts - opening.shifts);
      const remEarly = sliced.filter(
        (e) => e.row.perEgg <= 16 && (!e.row.custom || e.row.earlyStage),
      );
      if (remEarly.length > 0) {
        const replanned = planUnder80({
          earlyEntries: remEarly,
          startTE: opening.to,
          delivered: postDelivered,
          invMap: postInv,
          fuels: postTank,
          playstyleIndex,
          playerProfile,
          tank,
          ftl,
          maxShip,
          craftLevel,
          affordableShifts: postAffordable,
          replay,
          opening,
        });
        sliced = replanned.entries;
      } else {
        const postPlan = planCustomPost80({
          startTE: opening.to,
          delivered: postDelivered,
          playstyleIndex,
          playerProfile,
          inv: postInv,
          baseEarnings: postEarnings,
          baseDelivery: postDelivery,
          tank,
          fuels: postTank,
          ftl,
          maxShip,
          craftLevel,
          affordableShifts: postAffordable,
        });
        sliced = postPlan.rows.map((row) => ({ row, templateIndex: null }));
      }
    }
  }
  const current = opening
    ? {
        egg: pov.current.egg,
        steps: opening.steps,
        shifts: opening.shifts,
        days: opening.days,
        to: opening.to,
      }
    : null;

  const remainingRows = personalRows(
    sliced.map((s) => s.row),
    opening?.delivered ?? delivered,
    opening?.tank ?? fuels,
  );
  const remainingShifts = remainingRows.reduce(
    (sum, r) => sum + r.shifts,
    current?.shifts ?? 0,
  );
  const seSummary = summarizeShiftRetention(
    farmData?.se ?? 0,
    priorShifts,
    remainingShifts,
  );

  if (!remainingRows.length && !current) {
    return {
      playstyleIndex,
      trials: 0,
      seed: seedBase >>> 0,
      done: true,
      unsupported: null,
      unsupportedShort: null,
      startTE,
      claimedTE,
      pendingTE,
      totalDays: 0,
      p25Days: 0,
      p75Days: 0,
      remainingShifts: 0,
      seSummary,
      accountSummary,
      notes: [],
      rows: [],
    };
  }

  // Flag unsupported accounts instead of presenting mismatched stops or fake routes.
  if (playerProfile.slots === 2) {
    return {
      playstyleIndex,
      trials: 0,
      seed: seedBase >>> 0,
      done: false,
      unsupported:
        "My path requires the Pro Permit. These routes assume 4 artifact slots, up to 6 silos, and a 500T fuel tank.",
      unsupportedShort: "Pro Permit required",
      startTE,
      claimedTE,
      pendingTE,
      totalDays: 0,
      p25Days: 0,
      p75Days: 0,
      remainingShifts: 0,
      seSummary,
      accountSummary,
      notes: [],
      rows: [],
    };
  }

  if (requiredShip >= 0 && maxShip < requiredShip) {
    const neededName = lootData.ships[requiredShip]?.name ?? "required ships";
    return {
      playstyleIndex,
      trials: 0,
      seed: seedBase >>> 0,
      done: false,
      unsupported: `Unlock ${neededName} on your home farm first — your remaining runs launch ${neededName}s.`,
      unsupportedShort: `Unlock ${neededName}`,
      startTE,
      claimedTE,
      pendingTE,
      totalDays: 0,
      p25Days: 0,
      p75Days: 0,
      remainingShifts: 0,
      seSummary,
      accountSummary,
      notes: [],
      rows: [],
    };
  }

  const hasFlights = remainingRows.some((r) =>
    r.steps.some((s) => s.flights?.length),
  );
  const hasExHens = remainingRows.some((r) =>
    r.steps.some((s) => s.flights?.some(([id]) => id === 9)),
  );
  const hasTrains = remainingRows.some((r) => Boolean(r.build));

  const notes = [];
  if (hasExHens && tank != null && tank < 500e12) {
    notes.push(
      `${Math.round(tank / 1e12)}T fuel tank — future ExHen stops assume a 500T tank.`,
    );
  }
  if (hasTrains && !playerProfile.hyperloop) {
    notes.push("Hyperloop Station not yet unlocked at home.");
  }
  const lowGeThreshold = hasFlights ? 5e6 : 1e6;
  if (remainingRows.length && gold < lowGeThreshold) {
    notes.push(
      "Low GE balance — crafting and stone socketing assume sufficient GE.",
    );
  }

  const count = Math.max(
    1,
    Math.floor(Number(trials) || DEFAULT_PERSONAL_TRIALS),
  );
  const results = [];
  for (let t = 0; t < count; t++) {
    const seed = trialSeed(t);
    const trial = remainingRows.length
      ? replay(remainingRows, t, true, opening)
      : { totalDays: 0, rows: [] };
    trial.totalDays += current?.days ?? 0;
    results.push({
      seed,
      totalDays: trial.totalDays,
      rows: trial.rows,
      launchGear: trial.launchGear,
    });
    onProgress?.(t + 1, count);
  }

  results.sort((a, b) => a.totalDays - b.totalDays || a.seed - b.seed);
  const median = results[Math.floor(results.length / 2)];
  const p25 = results[Math.floor(results.length * 0.25)];
  const p75 =
    results[Math.min(results.length - 1, Math.floor(results.length * 0.75))];

  if (current && median.launchGear?.length) current.next = median.launchGear;
  const rows = median.rows.map((simRow, i) => {
    const prev = median.rows[i - 1];
    const day = Math.round(simRow.day + (current?.days ?? 0));
    const days = day - Math.round((prev?.day ?? 0) + (current?.days ?? 0));
    const { templateIndex, row } = sliced[i];
    const resolvedRow = remainingRows[i];
    const isCustom = Boolean(resolvedRow.custom);
    const adjusted = isCustom || resolvedRow !== row;
    return {
      templateIndex,
      ...(isCustom && {
        custom: true,
        ...(resolvedRow.earlyStage && { earlyStage: resolvedRow.earlyStage }),
        name: resolvedRow.name,
        build: resolvedRow.build,
        batches: resolvedRow.batches,
        ...(resolvedRow.priorities?.length && {
          priorities: resolvedRow.priorities,
        }),
      }),
      perEgg: resolvedRow.perEgg,
      startingTotemTier: simRow.startingTotemTier,
      from: i === 0 ? (current?.to ?? startTE) : prev.te,
      to: simRow.te,
      day,
      days,
      ...(adjusted && {
        steps: resolvedRow.steps,
        route: resolvedRow.route,
        shifts: resolvedRow.shifts,
        carry: resolvedRow.carry,
        carryNote: resolvedRow.carryNote,
      }),
      ...(simRow.equip && { equip: simRow.equip }),
      ...(simRow.gear && { gear: simRow.gear }),
      ...(simRow.next && { next: simRow.next }),
    };
  });

  return {
    playstyleIndex,
    trials: count,
    seed: median.seed,
    current,
    done: false,
    unsupported: null,
    unsupportedShort: null,
    startTE,
    claimedTE,
    pendingTE,
    totalDays: median.totalDays,
    p25Days: p25.totalDays,
    p75Days: p75.totalDays,
    remainingShifts,
    seSummary,
    accountSummary,
    notes,
    rows,
  };
}
