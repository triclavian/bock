// Personalized PoV path planner: inventory-aware ship batches, dynamic targeting,
// tank-sized fuel stops, and DP optimization over TE breakpoints and builds.
import { catalogMap } from "./catalog.js";
import { factors } from "./engine.js";
import { POV_FACTS, povCurve, curveMinutes } from "./pov.js";
import {
  builds,
  tune,
  researchAt,
  researchLabel,
  eggTE,
  stepFlightDays,
  stepLaunchCost,
  profile as defaultProfile,
} from "./pov-model.js";
import { fuelMission } from "./fuel-planner.js";
import { FLEET_RESEARCH } from "./advice.js";
import craftFacts from "../data/crafting-facts.json" with { type: "json" };

// Core endgame artifact specs and targeting metadata.
const DELIVERY_CORES = [
  {
    id: 24,
    targetName: "Quantum Metronome",
    short: "Metronomes",
    label: "T4L Metronome",
    weight: 1.0,
  },
  {
    id: 8,
    targetName: "Gusset",
    short: "Gussets",
    label: "T4L Gusset",
    weight: 1.0,
  },
  {
    id: 27,
    targetName: "Interstellar Compass",
    short: "Compasses",
    label: "T4L Compass",
    weight: 1.0,
  },
];

const HOLDER_IDS = [21, 3, 9];

const EARNINGS_CORES = [
  { id: 0, targetLevel: 3, label: "T4L Totem", weight: 0.8 },
  { id: 6, targetLevel: 3, label: "T4L Necklace", weight: 0.4 },
  { id: 12, targetLevel: 2, label: "T3L Ankh", weight: 0.4 },
  { id: 23, targetLevel: 3, label: "T4L Cube", weight: 0.4 },
];

const TARGET_META = new Map([
  [18, { id: 18, name: "Tau Ceti Geode", short: "Geodes" }],
  [24, { id: 24, name: "Quantum Metronome", short: "Metronomes" }],
  [27, { id: 27, name: "Interstellar Compass", short: "Compasses" }],
  [8, { id: 8, name: "Gusset", short: "Gussets" }],
  [null, { id: null, name: null, short: "Untargeted" }],
]);

// Playstyle tuning for the DP planner: [general, fast, low-shift].
const STYLE_CONFIG = [
  {
    uptime: 0.97,
    maxBatchesPerRun: 3,
    baselineExHens: 84,
    shiftPenalty: 2.0,
    setupFloor: 10,
    directTE: 160,
    skipSilos: false,
  },
  {
    uptime: 1.0,
    maxBatchesPerRun: 4,
    baselineExHens: 98,
    shiftPenalty: 0.5,
    setupFloor: 4,
    directTE: 250,
    skipSilos: true,
  },
  {
    uptime: 0.92,
    maxBatchesPerRun: 2,
    baselineExHens: 49,
    shiftPenalty: 8.0,
    setupFloor: 15,
    directTE: 170,
    skipSilos: false,
  },
];

function toInvMap(inv) {
  if (inv instanceof Map) return inv;
  const map = new Map();
  if (inv && typeof inv === "object") {
    for (const [k, v] of Object.entries(inv)) {
      const n = Math.floor(Number(v) || 0);
      if (n > 0) map.set(k, n);
    }
  }
  return map;
}

const getCount = (inv, k) => inv.get(k) || 0;

// Deficit in [0, 1] for an artifact variant against targetLevel (3 = T4, 2 = T3) and T4L/T3L.
function variantDeficit(level, rarity, targetLevel = 3) {
  if (level >= targetLevel) {
    if (rarity === 3) return 0.0;
    if (rarity === 2) return 0.35;
    if (rarity === 1) return 0.65;
    return 0.85;
  }
  if (level === targetLevel - 1 && rarity >= 2) return 0.8;
  return 1.0;
}

function bestPieceDeficit(inv, id, targetLevel = 3) {
  let best = 1.0;
  for (let level = 0; level <= 3; level++) {
    for (let rarity = 0; rarity <= 3; rarity++) {
      if (getCount(inv, `${id}:${level}:${rarity}`) > 0) {
        const def = variantDeficit(level, rarity, targetLevel);
        if (def < best) best = def;
      }
    }
  }
  return best;
}

function hasAtLeast(inv, id, minLevel, minRarity) {
  for (let level = minLevel; level <= 3; level++) {
    for (let rarity = minRarity; rarity <= 3; rarity++) {
      if (getCount(inv, `${id}:${level}:${rarity}`) > 0) return true;
    }
  }
  return false;
}

function stoneT4Equivalent(inv, fragKey, t2Key, t3Key, t4Key) {
  const t2PerT3 = fragKey === "46:0:0" ? 20 : 15;
  const t3PerT4 = fragKey === "46:0:0" ? 25 : 20;
  const f = getCount(inv, fragKey);
  const t2Total = getCount(inv, t2Key) + Math.floor(f / 20);
  const t3Total = getCount(inv, t3Key) + Math.floor(t2Total / t2PerT3);
  return getCount(inv, t4Key) + Math.floor(t3Total / t3PerT4);
}

function holderDeficit(inv) {
  let bestSlots = 0;
  for (const id of HOLDER_IDS) {
    for (let level = 0; level <= 3; level++) {
      for (let rarity = 0; rarity <= 3; rarity++) {
        if (getCount(inv, `${id}:${level}:${rarity}`) <= 0) continue;
        const item = catalogMap.get(`${id}:${level}:${rarity}`);
        if (item && item.slots > bestSlots) bestSlots = item.slots;
      }
    }
  }
  if (bestSlots >= 3) return 0.0;
  if (bestSlots === 2) return 0.4;
  return 1.0;
}

// Assess missing endgame artifacts/stones, recommend ExHen count, ship targets,
// and inventory-driven crafting priorities.
export function assessInventoryNeeds(
  rawInv,
  playstyleIndex = 0,
  craftLevel = 23,
) {
  const inv = toInvMap(rawInv);
  const style = STYLE_CONFIG[playstyleIndex] || STYLE_CONFIG[0];

  let totalDeficit = 0;
  const missingDelivery = [];
  const priorities = [];

  for (const core of DELIVERY_CORES) {
    const def = bestPieceDeficit(inv, core.id, 3);
    totalDeficit += def * core.weight;
    if (def > 0) {
      missingDelivery.push({ ...core, deficit: def });
      priorities.push(core.label);
    }
  }

  const hDef = holderDeficit(inv);
  totalDeficit += hDef * 0.5;
  if (hDef > 0) priorities.push("3-slot legendary");

  for (const core of EARNINGS_CORES) {
    const def = bestPieceDeficit(inv, core.id, core.targetLevel);
    totalDeficit += def * core.weight;
    if (def > 0 && priorities.length < 4) {
      priorities.push(core.label);
    }
  }

  const lunarT4 = stoneT4Equivalent(
    inv,
    "46:0:0",
    "33:0:0",
    "33:1:0",
    "33:2:0",
  );
  const deliveryT4 =
    stoneT4Equivalent(inv, "49:0:0", "36:0:0", "36:1:0", "36:2:0") +
    stoneT4Equivalent(inv, "2:0:0", "1:0:0", "1:1:0", "1:2:0");
  const stoneDeficit =
    0.6 * Math.max(0, 1 - deliveryT4 / 12) +
    0.4 * Math.max(0, 1 - lunarT4 / 10);
  totalDeficit += stoneDeficit;

  const maxWeight = 6.5;
  const needFraction = Math.min(1, totalDeficit / maxWeight);

  // Higher crafting level needs slightly fewer ExHens for the same expected shinies.
  const clIdx = Math.max(
    0,
    Math.min(
      craftFacts.levels.length - 1,
      Math.floor(Number(craftLevel) || 1) - 1,
    ),
  );
  const craftMult = craftFacts.levels[clIdx].rarityMult;
  const refMult = craftFacts.levels[22].rarityMult; // CL 23 baseline
  const craftScale = Math.max(
    0.75,
    Math.min(1.2, Math.sqrt(refMult / craftMult)),
  );

  let exhenShips = 0;
  if (totalDeficit > 0.15) {
    exhenShips = Math.min(
      style.baselineExHens,
      Math.max(1, Math.round(style.baselineExHens * needFraction * craftScale)),
    );
  }

  // Dynamic ship target rotation based strictly on missing delivery pieces.
  missingDelivery.sort((a, b) => b.deficit - a.deficit);
  const targetIds = [];
  const t3Geodes =
    getCount(inv, "18:2:0") + Math.floor(getCount(inv, "18:1:0") / 9);
  if (missingDelivery.length >= 2 && t3Geodes < 80) {
    targetIds.push(18);
  }
  for (const m of missingDelivery) {
    targetIds.push(m.id);
  }
  if (!targetIds.length) {
    targetIds.push(null); // Untargeted for stones / holder / earnings
  }

  // Machine-readable progressive crafting targets for craftForStage.
  const craftTargets = buildCraftTargets(inv);

  return {
    totalDeficit,
    needFraction,
    exhenShips,
    targetIds,
    priorities: priorities.slice(0, 4),
    craftTargets,
    lunarT4,
    deliveryT4,
  };
}

// Progressive crafting goals so inventory-driven crafting upgrades through
// intermediate rarities without relying on static template gear sets.
export function buildCraftTargets(rawInv) {
  const inv = toInvMap(rawInv);
  const targets = [];
  const pushMissing = (id, level, minRarity) => {
    if (hasAtLeast(inv, id, level, minRarity)) return;
    targets.push([id, level, minRarity]);
  };

  // Earnings progression first so every rebuild funds faster.
  pushMissing(0, 3, 1);
  pushMissing(0, 3, 2);
  pushMissing(0, 3, 3);
  pushMissing(6, 3, 1);
  pushMissing(6, 3, 2);
  pushMissing(6, 3, 3);
  pushMissing(12, 2, 3);
  pushMissing(23, 3, 1);
  pushMissing(23, 3, 2);
  pushMissing(23, 3, 3);

  // Delivery core progression.
  pushMissing(24, 3, 1);
  pushMissing(24, 3, 2);
  pushMissing(24, 3, 3);
  pushMissing(8, 3, 2);
  pushMissing(8, 3, 3);
  pushMissing(27, 3, 1);
  pushMissing(27, 3, 2);
  pushMissing(27, 3, 3);

  // 3-slot legendary holder only if none owned yet.
  if (holderDeficit(inv) > 0) {
    targets.push([21, 3, 3]);
  }
  return targets;
}

// Compute ExHen batch size and exact rounded tank labels for the player's fuel tank.
export function exhenBatchSpec(tankCapacity) {
  const cap =
    tankCapacity != null && Number.isFinite(Number(tankCapacity))
      ? Number(tankCapacity)
      : 500e12;
  const mission = fuelMission(9, "epic").virtue;
  const perShip = {};
  let storedPerShip = 0;
  for (const { egg, amount } of mission) {
    if (egg === 52) continue;
    perShip[egg] = amount;
    storedPerShip += amount;
  }
  const shipsPerBatch = Math.min(7, Math.floor(cap / storedPerShip));
  if (shipsPerBatch < 1) {
    return { shipsPerBatch: 0, fitsTank: false, bank: {}, carryR: null };
  }
  const label = (eggs) => `${Math.ceil(eggs / 1e12)}T`;
  const bank = {
    C: label(perShip[50] * shipsPerBatch),
    K: label(perShip[54] * shipsPerBatch),
    R: label(perShip[53] * shipsPerBatch),
  };
  return {
    shipsPerBatch,
    fitsTank: true,
    bank,
    carryR: bank.R,
    storedPerBatch: storedPerShip * shipsPerBatch,
  };
}

function makeItem(key, stoneKey) {
  const item = catalogMap.get(key);
  const stone = stoneKey ? catalogMap.get(stoneKey) : null;
  return {
    ...item,
    stones: stone ? Array(item.slots).fill(stone) : [],
  };
}

const ENDGAME_EARNINGS = [
  makeItem("0:3:3", "33:2:0"),
  makeItem("6:3:3", "33:2:0"),
  makeItem("12:2:3", "33:2:0"),
  makeItem("23:3:3", "33:2:0"),
];

const ENDGAME_DELIVERY = [
  makeItem("24:3:3", "1:2:0"),
  makeItem("27:3:3", "1:2:0"),
  makeItem("8:3:3", "1:2:0"),
  makeItem("21:3:3", "1:2:0"),
];

// Scale earnings power smoothly from owned gear toward endgame as ExHen batches complete.
function projectedEarningsMultiplier(baseEarnings, frac) {
  const baseF = factors(baseEarnings);
  const basePow = (baseF.egg * baseF.away) / baseF.cost;
  const endF = factors(ENDGAME_EARNINGS);
  const endPow = (endF.egg * endF.away) / endF.cost;
  if (basePow >= endPow || frac <= 0) return 1;
  // Geometric interpolation in log space matches multiplicative artifact upgrades.
  const targetPow = basePow * (endPow / basePow) ** frac;
  return targetPow / basePow;
}

// Compute train count & car count for a research ceiling.
function buildSummary(ceiling) {
  const commonResearch = researchAt(ceiling);
  const levels = new Map(commonResearch.map(({ id, level }) => [id, level]));
  const trains = Object.keys(FLEET_RESEARCH).reduce(
    (n, id) => n + (levels.get(id) ?? 0),
    4,
  );
  const cars = 5 + (levels.get("micro_coupling") ?? 0);
  return {
    ceiling,
    trains,
    cars,
    research: researchLabel(commonResearch),
  };
}

// Synthesize the exact C/I/K/R/H step sequence for a custom post-80-TE row.
export function buildCustomSteps(spec, playstyleIndex, nextCarry = null) {
  const style = STYLE_CONFIG[playstyleIndex] || STYLE_CONFIG[0];
  const fast = playstyleIndex === 1;
  const {
    from,
    build,
    via,
    batches,
    shipsPerBatch,
    bank,
    carry,
    batchTargetIds,
  } = spec;
  const direct = from >= style.directTE;
  const steps = [];
  const stop = (egg, goal, fuel, ceiling) => {
    if (egg === "C" && ceiling != null) {
      steps.push({ egg, goal, ceiling, fuel });
    } else {
      steps.push({ egg, goal, fuel });
    }
  };
  const researchStep = (ceiling, fuel) => {
    const info = buildSummary(ceiling);
    stop("C", info.research, fuel, ceiling);
  };
  const fleetStep = (info, fuel) => {
    stop("K", `${info.trains} trains × ${info.cars} cars`, fuel);
  };
  const launchStep = (targetId) => {
    const meta = TARGET_META.get(targetId ?? null) || TARGET_META.get(null);
    const suffix = meta.name ? ` · Target ${meta.name}` : " · Untargeted";
    steps.push({
      egg: "H",
      goal: `Send ${shipsPerBatch} extended Henerprises${suffix}`,
      flights: [[9, shipsPerBatch]],
      targetId: targetId ?? null,
    });
  };

  let curCeiling;
  const needBank = batches > 0;
  if (direct) {
    const firstCeil = Math.min(31, build.ceiling);
    const isFinalFirst = build.ceiling <= 31;
    researchStep(firstCeil, isFinalFirst && needBank ? bank.C : undefined);
    curCeiling = firstCeil;
    if (!style.skipSilos) stop("R", "6 silos");
    stop("I", "4 Chicken Universes");
    if (isFinalFirst) {
      fleetStep(build, needBank ? bank.K : undefined);
    } else {
      stop("K", "15 trains × 5 cars");
    }
  } else {
    researchStep(22);
    if (!style.skipSilos) stop("R", "3 silos");
    stop("I", "4 Eggtopias");
    stop("K", "10 Hover Semis");

    const earlySix =
      !fast && from >= 120 && build.cars === 6 && build.ceiling > 37.25;
    const midCeil = earlySix ? 37.25 : 33;
    if (build.ceiling > midCeil) {
      researchStep(midCeil);
      curCeiling = midCeil;
      stop("I", "4 Chicken Universes");
      if (earlySix) {
        fleetStep(buildSummary(midCeil), needBank ? bank.K : undefined);
      } else {
        stop("K", "16 trains × 5 cars");
      }
    } else {
      researchStep(build.ceiling, needBank ? bank.C : undefined);
      curCeiling = build.ceiling;
      stop("I", "4 Chicken Universes");
      fleetStep(build, needBank ? bank.K : undefined);
    }
  }

  // Optional intermediate train detour when the DP found it speeds up funding.
  const bankedKOnMid =
    !direct &&
    !fast &&
    from >= 120 &&
    build.cars === 6 &&
    build.ceiling > 37.25;
  if (via && via > curCeiling && via < build.ceiling) {
    const viaInfo = buildSummary(via);
    researchStep(via);
    fleetStep(
      viaInfo,
      viaInfo.cars === build.cars && needBank && !bankedKOnMid
        ? bank.K
        : undefined,
    );
    researchStep(build.ceiling, needBank ? bank.C : undefined);
    if (viaInfo.cars !== build.cars) {
      fleetStep(build, needBank ? bank.K : undefined);
    }
  } else if (build.ceiling > curCeiling) {
    researchStep(build.ceiling, needBank ? bank.C : undefined);
    if (!bankedKOnMid) {
      fleetStep(build, needBank ? bank.K : undefined);
    }
  }

  if (batches > 0) {
    if (!carry) {
      stop("R", direct ? "" : "6 silos", bank.R);
    }
    launchStep(batchTargetIds[0]);
    for (let b = 1; b < batches; b++) {
      stop("C", "", bank.C);
      stop("K", "", bank.K);
      stop("R", "", bank.R);
      launchStep(batchTargetIds[b]);
    }
  } else {
    stop("H", "Equip delivery set");
  }

  for (const egg of "KCI") stop(egg, "");
  stop("R", "", nextCarry || undefined);

  const route = steps.map((s) => s.egg).join("");
  for (const egg of "CIKRH") {
    const idx = route.lastIndexOf(egg);
    if (idx >= 0) steps[idx].finish = true;
  }
  return steps;
}

// Compute the shift count of a custom row without building full step arrays (for fast DP).
function estimateRowShifts(from, ceiling, via, batches, carry, playstyleIndex) {
  const style = STYLE_CONFIG[playstyleIndex] || STYLE_CONFIG[0];
  const fast = playstyleIndex === 1;
  const direct = from >= style.directTE;
  let stopsCount = 0;

  if (direct) {
    stopsCount += style.skipSilos ? 3 : 4; // C, (R), I, K
    if (ceiling > 31) stopsCount += 2; // C, K
  } else {
    stopsCount += style.skipSilos ? 3 : 4; // C, (R), I, K
    const earlySix = !fast && from >= 120 && ceiling > 37.25 && ceiling < 41.25;
    const midCeil = earlySix ? 37.25 : 33;
    if (ceiling > midCeil) {
      stopsCount += 3; // C, I, K
      stopsCount += earlySix ? 1 : 2; // C, (K)
    } else {
      stopsCount += 3; // C, I, K
    }
  }
  if (via) stopsCount += 2;

  if (batches > 0) {
    if (!carry) stopsCount += 1; // R fuel
    stopsCount += 1; // first H
    stopsCount += (batches - 1) * 4; // C, K, R, H per refill
  } else {
    stopsCount += 1; // H equip
  }
  stopsCount += 4; // K, C, I, R finish
  return stopsCount - 1;
}

// Build Pareto-filtered research/fleet options for a given gear state and train count.
function buildOptions(
  earningsGear,
  deliveryGear,
  trains,
  launchPrice,
  playerProfile,
) {
  const raw = [];
  for (const b of builds(earningsGear, trains, launchPrice, playerProfile)) {
    const tuned = tune(b.state, deliveryGear, playerProfile);
    raw.push({
      ceiling: b.ceiling,
      state: b.state,
      funding: b.funding,
      price: b.price,
      rate: tuned.rate,
      set: tuned.set,
      cars: b.state.trainLength[0],
    });
  }
  // Keep only builds that meaningfully improve delivery rate or unlock a new car tier.
  const pruned = [];
  let bestRate = 0;
  let lastCars = 0;
  for (const o of raw) {
    if (o.rate > bestRate * 1.01 || o.cars > lastCars) {
      pruned.push(o);
      bestRate = Math.max(bestRate, o.rate);
      lastCars = Math.max(lastCars, o.cars);
    }
  }
  return pruned;
}

// Plan a custom post-80-TE ascension path using DP over (perEgg, batchesDone).
export function planCustomPost80({
  startTE,
  delivered,
  playstyleIndex = 0,
  playerProfile = defaultProfile,
  inv,
  baseEarnings,
  baseDelivery,
  tank,
  fuels,
  ftl = 60,
  maxShip = 10,
  craftLevel = 23,
  affordableShifts = Infinity,
}) {
  const style = STYLE_CONFIG[playstyleIndex] || STYLE_CONFIG[0];
  const invMap = toInvMap(inv);
  const needs = assessInventoryNeeds(invMap, playstyleIndex, craftLevel);
  const batchSpec = exhenBatchSpec(tank);

  // Determine how many ExHen batches to schedule across the remaining path.
  let totalBatches = 0;
  if (needs.exhenShips > 0 && maxShip >= 9 && batchSpec.fitsTank) {
    const rawBatches = Math.ceil(needs.exhenShips / batchSpec.shipsPerBatch);
    // Cap batches so smaller tanks don't create runaway shift counts.
    const maxBatchesForStyle = [14, 16, 9][playstyleIndex] ?? 14;
    totalBatches = Math.min(rawBatches, maxBatchesForStyle);
  }

  const minEggTE = Math.min(
    ...["C", "I", "K", "R", "H"].map((e) => eggTE(delivered[e] ?? 0)),
  );
  if (minEggTE >= 98) {
    return { rows: [], needs, batchSpec, totalBatches: 0 };
  }

  // If only 1 perEgg step left (e.g. 485..489 -> 490), skip ExHens and finish cleanly.
  if (minEggTE >= 96 && totalBatches > 0) {
    totalBatches = 0;
  }

  const effEarnings = baseEarnings ?? [];
  const effDelivery = baseDelivery ?? [];

  const endDeliveryRate = (state) =>
    tune(state, ENDGAME_DELIVERY, playerProfile).rate;

  const singleBatchFlightDays =
    batchSpec.shipsPerBatch > 0
      ? stepFlightDays(
          { flights: [[9, batchSpec.shipsPerBatch]] },
          ftl,
          maxShip,
        )
      : 0;
  const singleBatchLaunchCost =
    batchSpec.shipsPerBatch > 0
      ? stepLaunchCost({ flights: [[9, batchSpec.shipsPerBatch]] }, maxShip)
      : 0;

  // Cache Pareto build options per (trains, batchesInRun).
  const optionsCache = new Map();
  const getOptions = (trains, batchesInRun) => {
    const key = `${trains}:${batchesInRun}`;
    if (!optionsCache.has(key)) {
      const list = buildOptions(
        effEarnings,
        effDelivery,
        trains,
        batchesInRun * singleBatchLaunchCost,
        playerProfile,
      ).map((o) => {
        const endRatio = Math.max(
          1,
          endDeliveryRate(o.state) / Math.max(1, o.rate),
        );
        return { ...o, endRatio };
      });
      optionsCache.set(key, list);
    }
    return optionsCache.get(key);
  };

  // Evaluate candidate perEgg breakpoints from minEggTE up to 98.
  const startNode = minEggTE;
  const thresholds = POV_FACTS.thresholds;
  const deliveredEggsAt = (perEgg) => (perEgg > 0 ? thresholds[perEgg - 1] : 0);

  // Remaining eggs across all 5 eggs from the player's actual starting balances
  // to a given perEgg target (used on the very first run from startNode).
  const initialRemainingEggs = (toPerEgg) => {
    const target = deliveredEggsAt(toPerEgg);
    let total = 0;
    for (const egg of "CIKRH") {
      total += Math.max(0, target - (delivered[egg] ?? 0));
    }
    return total;
  };

  const hasInitialCarryR =
    batchSpec.fitsTank &&
    (fuels?.R ?? 0) >= parseInt(batchSpec.carryR, 10) * 1e12 * (1 - 1e-6);

  // DP state: Map<perEgg, Map<batchesDone, { cost, days, shifts, path }>>
  const dp = new Map();
  for (let p = startNode; p <= 98; p++) dp.set(p, new Map());
  dp.get(startNode).set(0, { cost: 0, days: 0, shifts: 0, path: [] });

  const minutesPerDay = 1440 * style.uptime;

  for (let fromPerEgg = startNode; fromPerEgg < 98; fromPerEgg++) {
    const arrivals = dp.get(fromPerEgg);
    if (!arrivals.size) continue;
    const isFirst = fromPerEgg === startNode;
    const fromTE = isFirst ? startTE : fromPerEgg * 5;
    const trains = fromTE >= style.directTE ? 15 : 16;
    const teBonus = 1.1 ** fromTE;
    const playerAtTE = { ...playerProfile, te: fromTE };
    const curveCache = new Map();
    const curveFor = (opt) => {
      let c = curveCache.get(opt.ceiling);
      if (!c) {
        c = povCurve(opt.state, playerAtTE, opt.set);
        curveCache.set(opt.ceiling, c);
      }
      return c;
    };

    for (const [batchesDone, prev] of arrivals) {
      const remBatches = totalBatches - batchesDone;
      const maxAdd = Math.min(remBatches, style.maxBatchesPerRun);
      const earnFrac = totalBatches > 0 ? batchesDone / totalBatches : 0;
      const earnScale = projectedEarningsMultiplier(effEarnings, earnFrac);

      for (let add = 0; add <= maxAdd; add++) {
        // Don't finish at 490 with unlaunched batches unless shift budget is tight.
        const nextBatches = batchesDone + add;
        const delivFrac = totalBatches > 0 ? nextBatches / totalBatches : 0;
        const carry = add > 0 && (!isFirst || hasInitialCarryR);
        const flights = add * singleBatchFlightDays;
        const opts = getOptions(trains, add);

        // Candidate destination perEgg values: dense near fromPerEgg, stride 2 farther out, always include 98.
        const targets = [];
        for (let toP = fromPerEgg + 1; toP <= 98; toP++) {
          if (
            toP <= fromPerEgg + 10 ||
            toP === 98 ||
            (toP - fromPerEgg) % 2 === 0
          ) {
            targets.push(toP);
          }
        }
        if (!targets.length) continue;

        for (const opt of opts) {
          const funding = opt.funding / (teBonus * earnScale);
          const setup = Math.max(style.setupFloor, funding);
          // Skip builds that would take absurdly long to fund (> 120 days).
          if (setup > 120 && opt !== opts[0]) continue;

          const shifts = estimateRowShifts(
            fromTE,
            opt.ceiling,
            0,
            add,
            carry,
            playstyleIndex,
          );
          const totalShifts = prev.shifts + shifts;
          const overBudgetPenalty =
            Number.isFinite(affordableShifts) && totalShifts > affordableShifts
              ? (totalShifts - affordableShifts) * 200
              : 0;
          const speedBoost = opt.endRatio ** delivFrac;
          const curve = curveFor(opt);

          for (const toPerEgg of targets) {
            const eggsNeeded = isFirst
              ? initialRemainingEggs(toPerEgg)
              : 5 * (deliveredEggsAt(toPerEgg) - deliveredEggsAt(fromPerEgg));
            const perEggDelta = eggsNeeded / 5;
            const rawMinutes = curveMinutes(curve, perEggDelta);
            const deliveryDays =
              (rawMinutes * 5) / (minutesPerDay * speedBoost);
            // Flights overlap with H delivery.
            const duration =
              setup + deliveryDays + Math.max(0, flights - deliveryDays / 5);
            const days = prev.days + duration;
            const cost =
              prev.cost +
              duration +
              style.shiftPenalty * shifts +
              overBudgetPenalty;

            const dest = dp.get(toPerEgg);
            const existing = dest.get(nextBatches);
            if (existing) {
              const candAffordable = totalShifts <= affordableShifts;
              const existingAffordable = existing.shifts <= affordableShifts;
              if (existingAffordable && !candAffordable) continue;
              if (
                existingAffordable === candAffordable &&
                cost >= existing.cost
              )
                continue;
            }

            dest.set(nextBatches, {
              cost,
              days,
              shifts: totalShifts,
              path: [
                ...prev.path,
                {
                  from: fromTE,
                  fromPerEgg,
                  perEgg: toPerEgg,
                  to: toPerEgg * 5,
                  ceiling: opt.ceiling,
                  batches: add,
                },
              ],
            });
          }
        }
      }
    }
  }

  // Pick best arrival at 98 (490 TE): prefer completing all planned batches when
  // within shift budget; otherwise prefer any affordable finish over an over-budget one.
  const finals = dp.get(98);
  const allFinals = [...finals.values()];
  const affordableFinals = allFinals.filter(
    (c) => c.shifts <= affordableShifts,
  );
  const fullBatches = finals.get(totalBatches);
  let best =
    fullBatches && fullBatches.shifts <= affordableShifts
      ? fullBatches
      : (affordableFinals.length ? affordableFinals : allFinals).sort(
          (a, b) => a.cost - b.cost,
        )[0];
  if (!best) {
    // Fallback single delivery row to 490 TE.
    best = {
      path: [
        {
          from: startTE,
          fromPerEgg: startNode,
          perEgg: 98,
          to: 490,
          ceiling: 55,
          batches: 0,
        },
      ],
    };
  }

  // Convert DP path into full custom row objects with synthesized steps & dynamic targets.
  let targetCursor = 0;
  const rows = best.path.map((seg, i) => {
    const nextSeg = best.path[i + 1];
    const build = buildSummary(seg.ceiling);
    const batchTargetIds = [];
    for (let b = 0; b < seg.batches; b++) {
      batchTargetIds.push(
        needs.targetIds[targetCursor % needs.targetIds.length],
      );
      targetCursor++;
    }
    const uniqueShorts = [
      ...new Set(
        batchTargetIds.map(
          (id) => (TARGET_META.get(id ?? null) || TARGET_META.get(null)).short,
        ),
      ),
    ];
    const targetLabel = uniqueShorts.join(" & ");
    const carry = seg.batches > 0 ? batchSpec.carryR : undefined;
    const nextCarry =
      nextSeg && nextSeg.batches > 0 ? batchSpec.carryR : undefined;
    const steps = buildCustomSteps(
      {
        from: seg.from,
        build,
        batches: seg.batches,
        shipsPerBatch: batchSpec.shipsPerBatch,
        bank: batchSpec.bank,
        carry,
        batchTargetIds,
      },
      playstyleIndex,
      nextCarry,
    );
    const route = steps.map((s) => s.egg).join("");
    const exhens = seg.batches * batchSpec.shipsPerBatch;
    const name = seg.batches
      ? `${build.cars}-car trains · ${exhens} ExHens (${targetLabel})`
      : `Deliver with ${build.cars}-car trains`;

    return {
      custom: true,
      from: seg.from,
      to: seg.to,
      perEgg: seg.perEgg,
      build,
      batches: seg.batches,
      target: targetLabel || undefined,
      carry,
      steps,
      route,
      shifts: steps.length - 1,
      name,
      priorities: seg.batches > 0 ? needs.priorities : undefined,
      craftTargets: needs.craftTargets,
    };
  });

  // Ensure the final row always has a clean build summary & no stale nextCarry.
  return { rows, needs, batchSpec, totalBatches };
}
