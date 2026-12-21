import prices from "../data/enlightenment-prices.json" with { type: "json" };
import shop from "../data/pov-shop-facts.json" with { type: "json" };
import { FARM_FACTS } from "./farm.js";
import { HABS_PER_FARM } from "./shared.js";

// A planning run buys production and hatchery upgrades in price order. Assume
// the other tier requirements, shipping and housing are handled by the player.
const laying = new Map(FARM_FACTS.laying.map((r) => [r.id, r.perLevel]));
const hatch = new Map(
  FARM_FACTS.hatchery
    .filter((r) => !r.multiplicative)
    .map((r) => [r.id, r.perLevel]),
);
const purchases = shop.research
  .filter((r) => r.value || laying.has(r.id) || hatch.has(r.id))
  .flatMap((r) =>
    prices.research[r.id].map((price, i) => {
      const ratio = (n) => (1 + n * (i + 1)) / (1 + n * i);
      return {
        id: r.id,
        level: i + 1,
        price,
        growth: hatch.get(r.id) || 0,
        factor:
          (r.power ? r.value : ratio(r.value || 0)) *
          ratio(laying.get(r.id) || 0),
      };
    }),
  )
  .sort((a, b) => a.price - b.price);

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
  const multiplier =
    HABS_PER_FARM *
    (1 + epicHatch * 0.05) *
    (1 + calm * 0.1) *
    1.01 ** te *
    hatchGear *
    hatchEggs;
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
      const wait =
        gap === 0
          ? 0
          : (2 * gap) /
            (population + Math.sqrt(population ** 2 + 2 * rate * gap));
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
