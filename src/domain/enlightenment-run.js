import prices from "../data/enlightenment-prices.json" with { type: "json" };
import shop from "../data/pov-shop-facts.json" with { type: "json" };
import { FARM_FACTS } from "./farm.js";
import { HABS_PER_FARM } from "./shared.js";

// A planning run buys production and hatchery upgrades in price order. Assume
// the other tier requirements, shipping and housing are handled by the player.
const laying = new Map(FARM_FACTS.laying.map((r) => [r.id, r.perLevel]));
const hatchById = new Map(
  FARM_FACTS.hatchery
    .filter((r) => !r.multiplicative)
    .map((r) => [r.id, r.perLevel]),
);
const purchases = shop.research
  .filter((r) => r.value || laying.has(r.id) || hatchById.has(r.id))
  .flatMap((r) =>
    prices.research[r.id].map((price, i) => {
      const ratio = (n) => (1 + n * (i + 1)) / (1 + n * i);
      return {
        id: r.id,
        level: i + 1,
        price,
        growth: hatchById.get(r.id) || 0,
        factor:
          (r.power ? r.value : ratio(r.value || 0)) *
          ratio(laying.get(r.id) || 0),
      };
    }),
  )
  .sort((a, b) => a.price - b.price);

function waitTime(gap, population, rate) {
  return gap === 0
    ? 0
    : (2 * gap) / (population + Math.sqrt(population ** 2 + 2 * rate * gap));
}

export function hatchMultiplier({ epicHatch, calm, te, hatchGear, hatchEggs }) {
  return (
    HABS_PER_FARM *
    (1 + epicHatch * 0.05) *
    (1 + calm * 0.1) *
    1.01 ** te *
    hatchGear *
    hatchEggs
  );
}

export function enlightenmentRun({
  eb,
  earningGear,
  researchCost,
  te,
  epicHatch,
  calm,
  hatchGear,
  hatchEggs,
  layingLevel = 20,
  population = 0,
  levels = {},
  cash = 0,
}) {
  const multiplier = hatchMultiplier({
    epicHatch,
    calm,
    te,
    hatchGear,
    hatchEggs,
  });
  // $0.0000001 per egg, two eggs/min, video doubler active.
  let revenue =
    1e-7 * 2 * (1 + layingLevel * 0.05) * 2 * (1 + eb / 100) * earningGear;
  let base = 0,
    neural = 0,
    elapsed = 0;
  function buy(row) {
    base += row.growth;
    revenue *= row.factor;
    if (row.id === "neural_linking") neural = row.level;
  }
  const remaining = [];
  for (const row of purchases) {
    // Start at the first automatic hatchery. Manual hatching is negligible here.
    if (
      row.level <= (levels[row.id] || 0) ||
      (row.id === "internal_hatchery1" && row.level === 1)
    )
      buy(row);
    else remaining.push(row);
  }
  let next = 0;
  function reach(goal) {
    const already = population >= goal;
    while (population < goal) {
      const row = remaining[next];
      const rate = base * multiplier;
      const minutes = (goal - population) / rate;
      if (!row) {
        elapsed += minutes;
        population = goal;
        break;
      }
      const cost = row.price * researchCost;
      // Integrate income from the growing population until the next purchase.
      const gap = Math.max(0, cost - cash) / revenue;
      const wait = waitTime(gap, population, rate);
      if (wait >= minutes) {
        cash += ((minutes * (population + goal)) / 2) * revenue;
        elapsed += minutes;
        population = goal;
        break;
      }
      elapsed += wait;
      population += wait * rate;
      cash = Math.max(0, cash - cost);
      buy(row);
      next++;
    }
    return { minutes: elapsed, neural, rate: base * multiplier, already };
  }
  return { platinum: reach(1e9), diamond: reach(1e10) };
}

// A fresh run starts at the opening of a Friday sale. Habitats can be
// purchased any day. After the first day, research waits for the next sale.
const day = 1440;
const week = 7 * day;
const universes = prices.habs.at(-1).prices;
const dampening = prices.research.wormhole_dampening;
const targetCache = new Map();

function housingOrders(plan, saved, strategy) {
  const deferWD = strategy === "production";
  const levels = saved?.levels ?? {};
  const orders = [];
  const habs = saved?.universes ?? 0;
  if (habs < HABS_PER_FARM)
    orders.push({
      hab: true,
      count: HABS_PER_FARM - habs,
      cost: universes.slice(habs).reduce((a, b) => a + b, 0) * plan.habCost,
    });
  for (let i = levels.wormhole_dampening ?? 0; i < plan.wd; i++)
    orders.push({ wd: i + 1, cost: dampening[i] * plan.researchCost });
  let revenue = 4e-7 * (1 + plan.layingLevel * 0.05);
  let hatch = 0;
  if (!orders.length)
    return { orders, revenue, hatch, milestones: [], strategy };
  const budget = orders.reduce((sum, row) => sum + row.cost, 0);
  const skipResearch = strategy === "housing" || saved?.cash >= budget;
  const prerequisites = new Set();
  // Work backwards through the price-ordered upgrades. An earning upgrade
  // must save more chicken-minutes on subsequent purchases than it costs.
  // Keep hatchery upgrades through 1% of the housing budget per level.
  let remaining = 0;
  const housing = orders.filter((order) => !deferWD || !order.wd);
  if (deferWD) remaining = budget - (housing[0]?.cost ?? 0);
  for (let i = purchases.length - 1; i >= 0; i--) {
    const row = purchases[i];
    if (
      row.level <= (levels[row.id] || 0) ||
      (row.id === "internal_hatchery1" && row.level === 1)
    ) {
      revenue *= row.factor;
      hatch += row.growth;
      continue;
    }
    if (skipResearch) continue;
    const cost = row.price * plan.researchCost;
    while (housing.length && housing.at(-1).cost >= cost)
      remaining += housing.pop().cost;
    if (
      prerequisites.has(row.id) ||
      (row.growth && cost < budget * 0.01 && remaining > 0) ||
      cost < remaining * (1 - 1 / row.factor)
    ) {
      // A multiplier can change payback mid-series. Earlier levels of
      // research we already selected are still required.
      prerequisites.add(row.id);
      orders.push({
        cost,
        factor: row.factor,
        growth: row.growth,
        layering: row.id === "multi_layering" ? row.level : 0,
      });
      remaining = cost + remaining / row.factor;
    }
  }
  orders.sort((a, b) =>
    deferWD && Boolean(a.wd) !== Boolean(b.wd)
      ? a.wd
        ? 1
        : -1
      : a.cost - b.cost,
  );
  return {
    orders,
    revenue,
    hatch,
    milestones: purchaseMilestones(orders),
    strategy,
  };
}

// Keep only major decisions. Preserve interleaving when price order puts
// some WD purchases before a 10× upgrade and others after it.
function purchaseMilestones(orders) {
  const steps = [];
  for (const row of orders) {
    if (row.hab) {
      steps.push({ kind: "universes", count: row.count });
      continue;
    }
    if (!row.wd && !row.layering) continue;
    const kind = row.wd ? "wd" : "layering";
    const level = row.wd || row.layering;
    const last = steps.at(-1);
    if (last?.kind === kind) last.end = level;
    else steps.push({ kind, start: level, end: level, firstCost: row.cost });
  }
  return steps;
}

// Integrate earnings until the next purchase, splitting at the Gusset
// swap and the hard cap. A full farm still earns at constant population.
function stalledMinutes(plan, schedule, power, saved, stopEarly = false) {
  let { orders, revenue, hatch } = schedule;
  let pop = saved?.population ?? 0,
    cash = saved?.cash ?? 0;
  let wd = saved?.levels?.wormhole_dampening ?? 0;
  let built = saved?.universes === HABS_PER_FARM;
  let swapped = false,
    elapsed = 0,
    stalled = 0;
  const firstSale = saved?.saleMinutes ?? 0;
  revenue *= power;
  for (const order of orders) {
    while (true) {
      // Approximate the four Universe upgrades as a single bill due
      // before three Universes fill. Earlier hab tiers are assumed cheap.
      const bare = plan.bare * (built ? 1 : 0.75) * (1 + 0.02 * wd);
      if (!swapped && pop >= bare && plan.gusset > 1) {
        swapped = true;
        revenue *= plan.finishFactor;
      }
      const limit = bare * (swapped ? plan.gusset : 1);
      const rate =
        pop >= limit
          ? 0
          : hatch * (swapped ? plan.finishRate : plan.growthRate);
      const gap = Math.max(0, order.cost - cash) / revenue;
      let wait = waitTime(gap, pop, rate);
      if (!order.hab) {
        const phase = (elapsed + wait - firstSale) % week;
        if (elapsed + wait < firstSale) wait = firstSale - elapsed;
        else if (phase >= day) wait += week - phase;
      }
      if (!Number.isFinite(wait)) return Infinity;
      if (wait === 0) break;
      if (!rate) {
        if (stopEarly) return Infinity;
        stalled += wait;
      }
      const untilLimit = rate ? (limit - pop) / rate : Infinity;
      const step = Math.min(wait, untilLimit);
      cash += step * (pop + (rate * step) / 2) * revenue;
      elapsed += step;
      if (wait <= untilLimit) {
        pop += rate * step;
        break;
      }
      pop = limit;
    }
    cash = Math.max(0, cash - order.cost);
    if (order.hab) built = true;
    else if (order.wd) wd = order.wd;
    else {
      hatch += order.growth;
      revenue *= order.factor;
    }
  }
  return stalled;
}

// Before saving for the second 10× upgrade, try buying cheap WD levels
// to keep growing between sales. Limit the entire detour to 1% of its price.
function stagedHousing(production) {
  const orders = production.orders.slice();
  const upgrade = orders.findIndex((row) => row.layering === 2);
  if (upgrade < 0) return null;
  const first = orders.findIndex((row) => row.wd);
  if (first <= upgrade) return null;
  let budget = orders[upgrade].cost * 0.01;
  let count = 0;
  while (
    first + count < orders.length &&
    orders[first + count].cost <= budget
  ) {
    budget -= orders[first + count].cost;
    count++;
  }
  if (!count) return null;
  orders.splice(upgrade, 0, ...orders.splice(first, count));
  return {
    ...production,
    strategy: "staged",
    orders,
    milestones: purchaseMilestones(orders),
  };
}

function strategies(plan, saved, preferred) {
  const schedules = [housingOrders(plan, saved, "price")];
  if (plan.wd > (saved?.levels?.wormhole_dampening ?? 0) + 1) {
    const production = housingOrders(plan, saved, "production");
    schedules.push(production);
    const staged = stagedHousing(production);
    if (staged) schedules.push(staged);
  }
  // Break ties by following the benchmark unless the farm can simply
  // reserve its existing cash and skip optional research altogether.
  const index = schedules.findIndex((s) => s.strategy === preferred);
  if (index > 0) schedules.unshift(...schedules.splice(index, 1));
  if (saved?.cash > 0) schedules.unshift(housingOrders(plan, saved, "housing"));
  return schedules;
}

export function diamondHousing(plan, eb, saved) {
  const { earningGear, ...inputs } = plan;
  const key = JSON.stringify(inputs);
  let entry = targetCache.get(key);
  if (!entry) {
    const schedules = strategies(plan);
    // Solve in units of effective earning power so all earnings gear and
    // away bonus choices share a single search.
    let low = 1,
      high = 1e60;
    for (let i = 0; i < 24; i++) {
      const mid = Math.sqrt(low * high);
      if (
        schedules.every(
          (schedule) => stalledMinutes(plan, schedule, mid, null, true) > 0,
        )
      )
        low = mid;
      else high = mid;
    }
    const winner = schedules.find(
      (schedule) => stalledMinutes(plan, schedule, high, null, true) === 0,
    );
    entry = { schedules, power: high, winner };
    if (targetCache.size >= 64) targetCache.clear();
    targetCache.set(key, entry);
  }
  const target = (entry.power * 100) / earningGear;
  // Above target, follow the same successful timing instead of buying
  // hatcheries earlier and filling up just before a sale.
  if (eb == null || (!saved && eb >= target))
    return {
      target,
      delay: eb == null ? null : 0,
      milestones: entry.winner?.milestones ?? [],
    };
  const schedules = saved
    ? strategies(plan, saved, entry.winner?.strategy)
    : entry.schedules;
  let best;
  for (const schedule of schedules) {
    const delay = stalledMinutes(
      plan,
      schedule,
      (1 + eb / 100) * earningGear,
      saved,
    );
    if (!best || delay < best.delay)
      best = { target, delay, milestones: schedule.milestones };
    if (delay === 0) break;
  }
  return best;
}
