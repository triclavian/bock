// Offline planning inputs shared by the checkpoint search and route tests.
import {
  povPaths,
  deliverySet,
  earnings as earningsSet,
} from "../src/guides/content/pov-paths.js";
import { catalogMap } from "../src/domain/catalog.js";
import { tierUnlocks, shopTargets } from "../src/domain/pov-shop.js";
import { povIncome } from "../src/domain/pov-income.js";
import { factors } from "../src/domain/engine.js";
import { FARM_FACTS } from "../src/domain/farm.js";
import {
  povCurve,
  curveMinutes,
  curveDelivery,
  farmAfterGrowth,
  POV_FACTS,
} from "../src/domain/pov.js";
import { fuelMission, voyageSeconds } from "../src/domain/fuel-planner.js";
import completion from "../src/data/completion-facts.json" with { type: "json" };
import shop from "../src/data/pov-shop-facts.json" with { type: "json" };
const profile = {
  slots: 4,
  epic: completion.epic.map(({ id, max }) => ({ id, level: max })),
  collectibles: {},
};
for (const egg of FARM_FACTS.customEggs) {
  const { dimension, value } = egg.buffs.at(-1);
  profile.collectibles[dimension] =
    (profile.collectibles[dimension] ?? 1) * value;
}
const farm = {
  eggId: 50,
  habs: Array(4).fill(18),
  vehicles: Array(17).fill(11),
  trainLength: Array(17).fill(10),
  commonResearch: shop.research.map(({ id, prices }) => ({
    id,
    level: prices.length,
  })),
};
const SELECTIVE_CORE = new Set([
  "graviton_coating",
  "autonomous_vehicles",
  "dark_containment",
  "multi_layering",
  "timeline_diversion",
  "wormhole_dampening",
  "micro_coupling",
  "hyper_portalling",
  "relativity_optimization",
  "timeline_splicing",
]);

const DELIVERY_LABELS = [
  ["dark_containment", "Dark Containment"],
  ["timeline_diversion", "Timeline Diversion"],
  ["wormhole_dampening", "Wormhole Dampening"],
  ["micro_coupling", "Graviton Coupling"],
  ["hyper_portalling", "Hyper Portalling"],
  ["relativity_optimization", "Relativity Optimization"],
];

const researchCache = new Map();
function researchAt(ceiling) {
  const key = Math.round(ceiling * 4);
  if (researchCache.has(key)) return researchCache.get(key);
  const base =
    key > 0
      ? researchAt((key - 1) / 4)
      : shop.research.map(({ id }) => ({ id, level: 0 }));
  const levels = base.map((r) => r.level);
  let bought = levels.reduce((a, b) => a + b, 0);
  const mainCap = 10 ** ceiling;
  const sideCap = 10 ** Math.max(Math.min(ceiling, 31), ceiling - 2);
  for (let tier = 1; tier <= 13; tier++) {
    const need = tierUnlocks[tier - 1];
    while (bought < need) {
      let bestIdx = -1;
      let bestPrice = Infinity;
      for (let i = 0; i < shop.research.length; i++) {
        const r = shop.research[i];
        if (r.tier >= tier || levels[i] >= r.prices.length) continue;
        const p = r.prices[levels[i]];
        if (p <= mainCap && p < bestPrice) {
          bestPrice = p;
          bestIdx = i;
        }
      }
      if (bestIdx < 0) break;
      levels[bestIdx]++;
      bought++;
    }
    if (bought < need) break;
    for (let i = 0; i < shop.research.length; i++) {
      const r = shop.research[i];
      if (r.tier !== tier) continue;
      const cap = r.tier <= 8 || SELECTIVE_CORE.has(r.id) ? mainCap : sideCap;
      while (levels[i] < r.prices.length && r.prices[levels[i]] <= cap) {
        levels[i]++;
        bought++;
      }
    }
  }
  const result = shop.research.map(({ id }, i) => ({ id, level: levels[i] }));
  researchCache.set(key, result);
  return result;
}
function missions(row) {
  return row.steps.flatMap((step) => step.flights ?? []);
}

export function missionDuration(id) {
  return id >= 7 ? "epic" : "short";
}

export function stepDuration(step, id) {
  if (id === 7 && step?.goal?.includes("short Defihent")) return "short";
  if (id === 7 && step?.goal?.includes("extended Defihent")) return "epic";
  return missionDuration(id);
}

export function stepFlightDays(step) {
  return (step.flights ?? []).reduce(
    (days, [id, n]) =>
      days +
      (Math.ceil(n / 3) * voyageSeconds(id, stepDuration(step, id), 60)) /
        86400,
    0,
  );
}

export function stepLaunchCost(step) {
  return (step.flights ?? []).reduce(
    (sum, [id, count]) => sum + count * shop.shipPrices[id],
    0,
  );
}

function flightDays(row) {
  return row.steps.reduce((days, step) => days + stepFlightDays(step), 0);
}

// H time includes all waves, even when its lifetime goal finishes first.
// During flights only the previous set is available. Apply the new drops to
// the remaining eggs after the last return, keeping the existing flock.
export function deliveryDays(
  row,
  state,
  gear,
  uptime,
  flying = 0,
  prior = gear,
) {
  const lifetime = (te) => POV_FACTS.thresholds[Math.floor(te / 5) - 1] ?? 0;
  const player = { ...profile, te: row.from };
  const minutes = 1440 * uptime;
  let eggs = lifetime(row.to) - lifetime(row.from);
  if (flying) {
    const progress = curveDelivery(
      povCurve(state, player, prior),
      flying * minutes,
    );
    eggs -= progress.eggs;
    if (eggs <= 0) return flying;
    state = farmAfterGrowth(state, progress);
  }
  return flying + curveMinutes(povCurve(state, player, gear), eggs) / minutes;
}

export function setupDays(from, index, funding) {
  // High-TE Fast rebuilds can use the next sale. Never cap actual funding.
  const minimum = from < 50 ? 0 : [15, from >= 165 ? 4 : 7, 25][index];
  return Math.max(minimum, funding);
}

export function priceFactor(id, dim) {
  return (
    (1 - 0.05 * profile.epic.find((r) => r.id === id).level) *
    profile.collectibles[dim]
  );
}

export function researchCost(commonResearch, gear) {
  return (
    shop.research.reduce(
      (sum, r, i) =>
        sum +
        r.prices.slice(0, commonResearch[i].level).reduce((a, b) => a + b, 0),
      0,
    ) *
    priceFactor("cheaper_research", 9) *
    0.3 *
    factors(gear).cost
  );
}

export function launchCost(row) {
  return missions(row).reduce(
    (sum, [id, count]) => sum + count * shop.shipPrices[id],
    0,
  );
}

export function atCapacity(state, te, gear) {
  const items = gear.map((a, uid) => ({ ...a, uid }));
  const p = { ...profile, te, items };
  return povIncome(
    {
      silosOwned: 1,
      ...state,
      numChickens: povCurve(state, p, gear).stats.capacity,
      equippedIds: items.map((a) => a.uid),
    },
    p,
  );
}

export function researchLabel(commonResearch) {
  const unfinished = shop.research.find(
    (r, i) => commonResearch[i].level < r.prices.length,
  );
  if (!unfinished) return "Tiers 1–13";
  const prefix = "Tiers 1–" + (unfinished.tier - 1);
  const dc = commonResearch.find((r) => r.id === "dark_containment").level;
  if (dc === 0 || unfinished.tier <= 8) {
    const last = commonResearch.findLastIndex((r) => r.level);
    return (
      prefix +
      " + " +
      shop.research[last].name +
      " " +
      commonResearch[last].level
    );
  }
  // Above 10^33 (selective research), list key delivery targets cleanly.
  const parts = [];
  for (const [id, name] of DELIVERY_LABELS) {
    const idx = shop.research.findIndex((r) => r.id === id);
    const r = shop.research[idx];
    const lvl = commonResearch[idx].level;
    if (lvl <= 0 || r.tier < unfinished.tier) continue;
    parts.push(name + " " + (lvl === r.prices.length ? "max" : lvl));
  }
  return prefix + " + " + parts.join(", ");
}
export { profile, farm, researchAt, flightDays };

// Save for each new group of upgrades at the previous group's income.
// Build the final trains only after the last research purchase. At capacity
// the TE earnings multiplier scales the whole bill, so cache at zero TE.
export function* builds(earnings, trains, launch) {
  const trainFarm = (commonResearch, n, cars) => ({
    ...farm,
    commonResearch,
    vehicles: Array(n).fill(11),
    trainLength: Array(n).fill(cars),
  });
  const daily = (state) =>
    atCapacity(state, 0, earnings).income(1, "closed", 0, true) * 1440;
  let elapsed = 0,
    previous;
  for (let ceiling = trains === 16 ? 33 : 31; ceiling <= 57; ceiling += 0.25) {
    const commonResearch = researchAt(ceiling);
    const price = researchCost(commonResearch, earnings);
    if (previous) elapsed += (price - previous.price) / previous.income;
    const income = daily(trainFarm(commonResearch, trains, 5));
    previous = { price, income };
    const levels = new Map(commonResearch.map(({ id, level }) => [id, level]));
    const count = [
      "vehicle_reliablity",
      "excoskeletons",
      "traffic_management",
      "egg_loading_bots",
      "autonomous_vehicles",
    ].reduce((n, id) => n + levels.get(id), 4);
    const state = trainFarm(
      commonResearch,
      count,
      5 + levels.get("micro_coupling"),
    );
    const funding = Math.max(elapsed, price / income) + launch / daily(state);
    yield { ceiling, state, funding, price };
  }
}

export function tune(state, gear) {
  const slots = gear.flatMap((a) => a.stones).length;
  let best;
  for (let quantum = 0; quantum <= slots; quantum++) {
    let used = 0;
    const set = gear.map((a) => ({
      ...a,
      stones: a.stones.map((s) =>
        catalogMap.get((used++ < quantum ? "36:" : "1:") + s.level + ":0"),
      ),
    }));
    const { stats } = povCurve(state, profile, set);
    const rate = Math.min(
      stats.capacity * stats.layingPerChicken,
      stats.shipping,
    );
    if (!best || rate > best.rate * (1 + 1e-12)) best = { rate, set, quantum };
  }
  return best;
}

// Keep the study's ten fills and five gear milestones independent of how
// the live Fast path distributes its flights across ascensions.
export function fastStudyRows() {
  const [general, fast] = povPaths.map((p) => p.rows);
  const tank = fast.find((r) => r.from === 80).steps.find((s) => s.flights);
  const developed = general.find((r) => r.from === 80).next;
  const late = general.find((r) => r.to === 170).next;
  // Hold the original epic endgame fixed for comparisons with legendary gear.
  const final = {
    gear: deliverySet("T4E", "T4E", "T4E", "T4L", 4, 7),
    next: earningsSet("T4E", "T4E", "T4R", "T4E", 4),
  };
  function group(batches, gear, next) {
    return {
      batches,
      gear,
      next,
      steps: Array(batches).fill(tank),
      shifts: 13 + 4 * (batches - 1),
    };
  }
  const delivery = { ...final, steps: [], batches: 0 };
  return [
    // Preserve the original 51-day opening for the controlled comparison.
    { ...fast[0], days: 1 },
    fast[1],
    {
      ...fast[2],
      gear: deliverySet("T3R", "T3C", "T2E", "T3E", 3, 5),
      next: developed,
      days: 42,
      shifts: 13,
    },
    group(1, general.find((r) => r.from === 80).gear, developed),
    group(2, deliverySet("T3E", "T4C", "T2E", "T4E", 3, 5), developed),
    group(3, deliverySet("T3E", "T4R", "T2E", "T4E", 3, 5), late),
    group(2, deliverySet("T3E", "T4R", "T4E", "T4L", 4, 8), final.next),
    group(2, final.gear, final.next),
    { ...delivery, from: 135, shifts: 13 },
    { ...delivery, from: 280, shifts: 10 },
  ];
}

// Explicit calendar sale schedule: Friday research (7d), hab & vehicle (21d).
export const DEFAULT_CALENDAR = {
  research: { discount: 0.3, period: 7, window: 1, offset: 0 },
  hab: { discount: 0.2, period: 21, window: 1, offset: 10 },
  vehicle: { discount: 0.25, period: 21, window: 1, offset: 17 },
};

export function waitToSale(clockDay, sale) {
  if (!sale) return Infinity;
  const phase =
    (((clockDay - sale.offset) % sale.period) + sale.period) % sale.period;
  return phase < (sale.window ?? 1) ? 0 : sale.period - phase;
}

export function teForDelivered(delivered) {
  let total = 0;
  for (const egg of "CIKRH") {
    const eggs = delivered[egg] ?? 0;
    let te = 0;
    while (
      te < POV_FACTS.thresholds.length &&
      eggs >= POV_FACTS.thresholds[te]
    ) {
      te++;
    }
    total += te;
  }
  return total;
}

function stepCash(m, full, stepDays, activeHours, catchFrac, siloWindows) {
  const awayMins = Math.min(1440, m.siloMinutes * siloWindows);
  const activeMins = Math.min(1440, activeHours * 60);
  const restMins = Math.min(1440 - activeMins, m.siloMinutes * siloWindows);
  if (full) {
    const awayDay = m.income(awayMins, "closed", 0, true, true);
    const activeDay =
      m.income(activeMins, "running", catchFrac, true, false, 1) +
      m.income(restMins, "closed", 0, true, true);
    return Math.max(awayDay, activeDay) * stepDays;
  }
  const awayCash = m.income(awayMins * stepDays, "closed", 0, true, true);
  const activeCash =
    m.income(activeMins * stepDays, "running", catchFrac, true, false, 1) +
    m.income(restMins * stepDays, "closed", 0, true, true);
  return Math.max(awayCash, activeCash);
}

function integrateStep(
  cur,
  p,
  gear,
  stepDays,
  activeHours,
  catchFrac,
  siloWindows,
  uptime,
) {
  const m = povIncome(cur, p);
  const full = (cur.numChickens || 0) >= m.stats.capacity * 0.9999;
  const cashGain = stepCash(
    m,
    full,
    stepDays,
    activeHours,
    catchFrac,
    siloWindows,
  );
  const delivCurve = povCurve(cur, p, gear, { away: true });
  const prog = curveDelivery(delivCurve, stepDays * 1440 * uptime);
  const state = {
    ...farmAfterGrowth(cur, prog),
    silosOwned: cur.silosOwned,
    equippedIds: cur.equippedIds,
  };
  return { state, cashGain, eggsDelivered: prog.eggs, full };
}

export function advanceVisit(
  state,
  te,
  gear,
  dt,
  activeHours,
  catchFrac,
  siloWindows,
  uptime,
) {
  if (dt <= 0) return { state, cashGain: 0, eggsDelivered: 0 };
  const items = gear.map((a, uid) => ({ ...a, uid }));
  const p = { ...profile, te, items };
  let cur = { silosOwned: 1, ...state, equippedIds: items.map((a) => a.uid) };
  let rem = dt;
  let cashGain = 0;
  let eggsDelivered = 0;
  while (rem > 0) {
    const m = povIncome(cur, p);
    const full = (cur.numChickens || 0) >= m.stats.capacity * 0.9999;
    const stepDays = full ? rem : Math.min(1, rem);
    const step = integrateStep(
      cur,
      p,
      gear,
      stepDays,
      activeHours,
      catchFrac,
      siloWindows,
      uptime,
    );
    cashGain += step.cashGain;
    eggsDelivered += step.eggsDelivered;
    cur = step.state;
    rem = rem - stepDays;
    if (rem <= 1e-15) break;
  }
  return { state: cur, cashGain, eggsDelivered };
}

export function daysToEarn(
  state,
  te,
  gear,
  price,
  cash,
  activeHours,
  catchFrac,
  siloWindows,
  uptime = 1,
) {
  const need = price - cash;
  if (need <= 0) return 0;
  const items = gear.map((a, uid) => ({ ...a, uid }));
  const p = { ...profile, te, items };
  let cur = { silosOwned: 1, ...state, equippedIds: items.map((a) => a.uid) };
  let rem = need;
  let elapsed = 0;
  for (let iter = 0; iter < 4000; iter++) {
    const m = povIncome(cur, p);
    const full = (cur.numChickens || 0) >= m.stats.capacity * 0.9999;
    const dayIncome = stepCash(m, full, 1, activeHours, catchFrac, siloWindows);
    if (full) return dayIncome > 0 ? elapsed + rem / dayIncome : Infinity;
    if (dayIncome >= rem) {
      let lo = 0;
      let hi = 1;
      for (let b = 0; b < 32; b++) {
        const mid = (lo + hi) / 2;
        const inc = stepCash(
          m,
          false,
          mid,
          activeHours,
          catchFrac,
          siloWindows,
        );
        if (inc >= rem) hi = mid;
        else lo = mid;
      }
      return elapsed + hi;
    }
    const step = integrateStep(
      cur,
      p,
      gear,
      1,
      activeHours,
      catchFrac,
      siloWindows,
      uptime,
    );
    rem -= step.cashGain;
    elapsed += 1;
    cur = step.state;
  }
  return Infinity;
}

export function fuelEggs(state, te, gear, eggsNeeded, uptime) {
  if (eggsNeeded <= 0) return { days: 0, state };
  const curve = povCurve(state, { ...profile, te }, gear, { away: true });
  for (const s of curve.segments) s.ship = 1e30;
  const mins = curveMinutes(curve, eggsNeeded);
  const after = curveDelivery(curve, mins);
  return {
    days: mins / (1440 * uptime),
    state: farmAfterGrowth(state, after),
  };
}

// Visit-scoped calendar replay of a single ascension row.
// - Resets flock population and gems ONLY on actual shifts (s.egg !== currentEgg).
// - Persists actual per-egg lifetime deliveries across ascensions when `delivered`
//   is supplied and uses the actual claimed TE earned from those balances.
// - Enforces identical income integration between funding lookup and clock advance,
//   asserting wallet solvency before every purchase debit.
export function replayRow(row, index, options = {}) {
  const {
    startClock = 0,
    calendar = DEFAULT_CALENDAR,
    delivered: initialDelivered = null,
    earningsGear: initialEarnings = [],
    priorDeliveryGear: initialPriorDelivery = [],
    rowDeliveryGear: initialRowDelivery = row.gear ?? null,
    onStep,
    onAfterResearch,
    onFlightLaunch,
    onFlightReturn,
    onBeforeFinish,
  } = options;

  const uptime = [0.97, 1, 0.92][index];
  const active = [3, 20, 1][index];
  const catchFrac = index === 1 ? 1 : 0.5;
  const siloWindows = index === 1 ? 8 : 3;

  const baseEggs = POV_FACTS.thresholds[Math.floor(row.from / 5) - 1] ?? 0;
  const targetEggs =
    POV_FACTS.thresholds[(row.perEgg ?? Math.floor(row.to / 5)) - 1];
  const delivered = initialDelivered
    ? { ...initialDelivered }
    : { C: baseEggs, I: baseEggs, K: baseEggs, R: baseEggs, H: baseEggs };
  const activeTE = initialDelivered ? teForDelivered(delivered) : row.from;

  const state = {
    eggId: 50,
    habs: [0],
    vehicles: [0],
    trainLength: [1],
    silosOwned: 1,
    commonResearch: researchAt(0),
    numChickens: 0,
    habPopulation: [0],
  };
  const equipment = { ...profile, hyperloop: true, items: [] };

  let clock = startClock;
  let funding = 0;
  let fueling = 0;
  let flights = 0;
  let delivery = 0;
  let ceiling = 0;
  let cash = 0;
  let currentEgg = null;
  let earningsGear = initialEarnings;
  let priorDeliveryGear = initialPriorDelivery;
  let rowDeliveryGear = initialRowDelivery;
  let gear = earningsGear;

  const advance = (dt, egg) => {
    if (dt <= 0) return;
    const res = advanceVisit(
      state,
      activeTE,
      gear,
      dt,
      active,
      catchFrac,
      siloWindows,
      uptime,
    );
    state.numChickens = res.state.numChickens;
    state.habPopulation = res.state.habPopulation;
    cash += res.cashGain;
    delivered[egg] += res.eggsDelivered;
    clock += dt;
    funding += dt;
  };

  const debit = (price, egg) => {
    if (cash < price * (1 - 1e-6)) {
      throw new Error(
        `Underfunded purchase on ${egg} (${row.from}->${row.to}): cash=${cash.toExponential(3)} < price=${price.toExponential(3)}`,
      );
    }
    cash = Math.max(0, cash - price);
  };

  const buy = (basePrice, egg, saleSpec = null) => {
    if (basePrice <= 0) return;
    if (saleSpec) {
      const salePrice = basePrice * saleSpec.discount;
      const nowWait = waitToSale(clock, saleSpec);
      if (nowWait === 0 && cash >= salePrice) {
        debit(salePrice, egg);
        return;
      }
      if (nowWait > 0 && cash >= basePrice) {
        debit(basePrice, egg);
        return;
      }
      const dSale = daysToEarn(
        state,
        activeTE,
        gear,
        salePrice,
        cash,
        active,
        catchFrac,
        siloWindows,
        uptime,
      );
      const saleTotal = dSale + waitToSale(clock + dSale, saleSpec);
      const fullDays = daysToEarn(
        state,
        activeTE,
        gear,
        basePrice,
        cash,
        active,
        catchFrac,
        siloWindows,
        uptime,
      );
      if (saleTotal <= fullDays) {
        advance(saleTotal, egg);
        debit(salePrice, egg);
        return;
      }
      advance(fullDays, egg);
      debit(basePrice, egg);
      return;
    }
    if (cash >= basePrice) {
      debit(basePrice, egg);
      return;
    }
    const fullDays = daysToEarn(
      state,
      activeTE,
      gear,
      basePrice,
      cash,
      active,
      catchFrac,
      siloWindows,
      uptime,
    );
    advance(fullDays, egg);
    debit(basePrice, egg);
  };

  const shopAt = (eggId, count) =>
    shopTargets(
      { ...state, eggId, equippedIds: [] },
      equipment,
      atCapacity(state, activeTE, gear),
      true,
      count,
    );

  const deliverFor = (dt, egg) => {
    if (dt <= 0) return;
    const delivCurve = povCurve(state, { ...profile, te: activeTE }, gear, {
      away: true,
    });
    const prog = curveDelivery(delivCurve, dt * 1440 * uptime);
    delivered[egg] += prog.eggs;
    state.numChickens = prog.population;
    state.habPopulation = prog.pops;
    clock += dt;
  };

  for (const s of row.steps) {
    if (s.egg !== currentEgg) {
      state.numChickens = 0;
      state.habPopulation = state.habs.map(() => 0);
      cash = 0;
      currentEgg = s.egg;
    }
    const { egg, goal } = s;
    const ctx = {
      state,
      delivered,
      activeTE,
      targetEggs,
      uptime,
      calendar,
      get clock() {
        return clock;
      },
      get ceiling() {
        return ceiling;
      },
      get gear() {
        return gear;
      },
      deliverFor,
    };
    onStep?.(s, ctx);

    if (s.ceiling) {
      while (ceiling < s.ceiling) {
        const next = researchAt((ceiling += 0.25));
        const baseDiff =
          (researchCost(next, gear) -
            researchCost(state.commonResearch, gear)) /
          0.3;
        buy(baseDiff, egg, calendar.research);
        state.commonResearch = next;
      }
      onAfterResearch?.(s, state, ctx);
    } else if (egg === "I" && goal) {
      const id = shop.habs.findIndex((h) => goal === "4 " + h.name + "s");
      for (let j = 0; j < 4; j++) {
        buy(
          shop.habs[id].prices[j] * priceFactor("cheaper_contractors", 8),
          egg,
          calendar.hab,
        );
        state.habs[j] = id;
        if (state.habPopulation.length <= j) state.habPopulation.push(0);
      }
    } else if (egg === "K" && goal) {
      const count = parseInt(goal);
      const cars = Number(goal.match(/× (\d+)/)?.[1] ?? 1);
      const id =
        cars > 1
          ? 11
          : shop.vehicles.findIndex((v) => goal === count + " " + v.name + "s");
      const owned = state.vehicles.filter((v) => v === id).length;
      for (let j = owned; j < count; j++) {
        buy(
          shop.vehicles[id].prices[j] * priceFactor("bust_unions", 7),
          egg,
          calendar.vehicle,
        );
        state.vehicles[j] = id;
        state.trainLength[j] = 1;
      }
      const added = count * cars - state.trainLength.reduce((a, b) => a + b, 0);
      if (added) {
        const up = shopAt(54, added).find(
          (a) => a.name === "Hyperloop train cars",
        );
        buy(up.price / 0.25, egg, calendar.vehicle);
        state.trainLength.fill(cars);
      }
    } else if (egg === "R" && goal?.endsWith("silos")) {
      const n = parseInt(goal);
      buy(shopAt(53, n).find((a) => a.name === "Silo " + n).price, egg, null);
      state.silosOwned = n;
    } else if (s.flights) {
      // Artifact swaps on Humility are free: fund launches with earnings gear,
      // fuel direct H eggs, then wear prior delivery gear while waves fly.
      gear = earningsGear;
      buy(stepLaunchCost(s), egg, null);
      let hFuel = 0;
      for (const [id, n] of s.flights) {
        const fm = fuelMission(id, stepDuration(s, id)).virtue;
        hFuel += n * (fm.find((f) => f.egg === 52)?.amount || 0);
      }
      const fd = fuelEggs(state, activeTE, gear, hFuel, uptime);
      clock += fd.days;
      fueling += fd.days;
      state.numChickens = fd.state.numChickens;
      state.habPopulation = fd.state.habPopulation;

      if (row.gear && priorDeliveryGear.length) gear = priorDeliveryGear;

      const launchMeta = onFlightLaunch?.(s, ctx);
      const waveDays = stepFlightDays(s);
      deliverFor(waveDays, "H");
      flights += waveDays;

      const ret = onFlightReturn?.(s, ctx, launchMeta);
      if (ret?.earningsGear) earningsGear = ret.earningsGear;
      if (ret?.deliveryGear) {
        rowDeliveryGear = ret.deliveryGear;
        priorDeliveryGear = ret.deliveryGear;
      }
      if (s.equip) {
        if (!ret?.earningsGear) earningsGear = s.equip;
        gear = earningsGear;
      } else if (s.finish && rowDeliveryGear) {
        gear = rowDeliveryGear;
      }
    }

    if (s.fuel) {
      const amount = parseInt(s.fuel) * (s.fuel.endsWith("B") ? 1e9 : 1e12);
      const fd = fuelEggs(state, activeTE, gear, amount, uptime);
      clock += fd.days;
      fueling += fd.days;
      state.numChickens = fd.state.numChickens;
      state.habPopulation = fd.state.habPopulation;
    }

    if (s.finish) {
      const override = onBeforeFinish?.(s, ctx);
      if (override) gear = override;
      else if (egg === "H" && !s.flights && rowDeliveryGear) {
        gear = rowDeliveryGear;
      }
      const rem = Math.max(0, targetEggs - delivered[egg]);
      if (rem > 0) {
        const delivCurve = povCurve(state, { ...profile, te: activeTE }, gear, {
          away: true,
        });
        const mins = curveMinutes(delivCurve, rem);
        const dt = mins / (1440 * uptime);
        const prog = curveDelivery(delivCurve, mins);
        state.numChickens = prog.population;
        state.habPopulation = prog.pops;
        delivered[egg] += rem;
        clock += dt;
        delivery += dt;
      }
    }
  }

  return {
    days: clock - startClock,
    clock,
    funding,
    fueling,
    flights,
    delivery,
    state,
    delivered,
    activeTE,
    claimedTE: teForDelivered(delivered),
    ceiling,
  };
}
