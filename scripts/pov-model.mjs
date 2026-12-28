// Offline planning inputs shared by the checkpoint search and route tests.
import {
  povPaths,
  deliverySet,
  earnings as earningsSet,
} from "../src/guides/content/pov-paths.js";
import { catalogMap } from "../src/domain/catalog.js";
import { tierUnlocks } from "../src/domain/pov-shop.js";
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
import { voyageSeconds } from "../src/domain/fuel-planner.js";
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
function researchAt(ceiling) {
  let bought = 0;

  const commonResearch = shop.research.map(({ id, prices, tier }) => {
    const level =
      bought < tierUnlocks[tier - 1]
        ? 0
        : prices.filter((p) => p <= 10 ** ceiling).length;
    bought += level;

    return { id, level };
  });
  return commonResearch;
}
function missions(row) {
  return row.steps.flatMap((step) => step.flights ?? []);
}

export function missionDuration(id) {
  return id >= 7 ? "epic" : "short";
}

function flightDays(row) {
  return missions(row).reduce(
    (days, [id, n]) =>
      days +
      (Math.ceil(n / 3) * voyageSeconds(id, missionDuration(id), 60)) / 86400,
    0,
  );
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
  const lifetime = (te) => POV_FACTS.thresholds[te / 5 - 1] ?? 0;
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
  const last = commonResearch.findLastIndex((r) => r.level);
  return unfinished
    ? "Tiers 1–" +
        (unfinished.tier - 1) +
        " + " +
        shop.research[last].name +
        " " +
        commonResearch[last].level
    : "Tiers 1–13";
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
  const developed = general.find((r) => r.to === 100).next;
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
    group(1, general.find((r) => r.to === 100).gear, developed),
    group(2, deliverySet("T3E", "T4C", "T2E", "T4E", 3, 5), developed),
    group(3, deliverySet("T3E", "T4R", "T2E", "T4E", 3, 5), late),
    group(2, deliverySet("T3E", "T4R", "T4E", "T4L", 4, 8), final.next),
    group(2, final.gear, final.next),
    { ...delivery, from: 135, shifts: 13 },
    { ...delivery, from: 280, shifts: 10 },
  ];
}
