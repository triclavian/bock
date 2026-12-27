import { factors, value } from "./engine.js";
import { farmStats } from "./farm.js";
import { earningsBonus } from "./shared.js";
import { droneStats, HOME_DRONE_RULES } from "./drones.js";

// All three columns use identical farm assumptions. Rates hold saved population
// fixed, including the deliberately hypothetical no-artifact baseline.
export function compareCustomSet({
  farm,
  profile,
  params,
  items,
  equipped,
  preload,
  droneBase = 24,
  droneEvent = 1,
}) {
  const normal = !params.virtueMode && !params.enlightenment;
  const score = (gear, goal, extra = {}) =>
    value(gear, goal, { ...params, ...extra });
  const calculate = (gear) => {
    if (gear === null) return null;
    const f = factors(gear, params.enlightenment);
    const stats = farmStats(farm, profile, gear);
    const d = droneStats(gear, params);
    const drop = droneBase * droneEvent * d.rewards;
    return {
      activeEarnings: score(gear, "wealth", { away: false }),
      awayEarnings: score(gear, "wealth", { away: true }),
      activeResearch: score(gear, "research", { away: false }),
      awayResearch: score(gear, "research", { away: true }),
      prestige: normal
        ? score(gear, "prestige", {
            away: false,
            feedBoost: params.prestigeBoosts
              ? !!params.prestigeBoosts.feed
              : true,
            soulBoost: params.prestigeBoosts
              ? !!params.prestigeBoosts.soul
              : true,
          })
        : null,
      preload: normal ? (preload?.(gear)?.gain ?? null) : null,
      eb: params.virtueMode
        ? null
        : earningsBonus({
            ...params,
            soulBase: params.soulBase + f.soul,
            prophecyBase: params.prophecyBase + f.prop,
          }),
      eggValue: f.egg,
      researchCost: f.cost,
      running: params.rcb + f.terra,
      laying: stats ? stats.laying * 60 : null,
      shipping: stats ? stats.shipping * 60 : null,
      delivery: stats ? stats.delivery * 60 : null,
      capacity: stats?.capacity ?? null,
      activeGrowth: stats ? stats.activeGrowth * 60 : null,
      awayGrowth: stats ? stats.growth * 60 : null,
      boostedHatchery: score(gear, "growth"),
      duration: normal ? score(gear, "duration") : null,
      boost: normal ? f.boost : null,
      droneYield: d.score,
      droneChance: d.goldChance,
      droneFrequency: d.frequency,
      droneRewards: d.rewards,
      droneHourly: params.virtueMode
        ? null
        : (HOME_DRONE_RULES.regularPerHour +
            HOME_DRONE_RULES.elitePerHour *
              HOME_DRONE_RULES.eliteRewardMultiplier) *
          d.frequency *
          d.goldChance *
          drop,
      droneDrop: params.virtueMode ? null : drop,
      droneElite: params.virtueMode
        ? null
        : drop * HOME_DRONE_RULES.eliteRewardMultiplier,
    };
  };
  const columns = [calculate(items), calculate(equipped), calculate([])];
  const definitions = [
    ["Earnings & research", "activeEarnings", "Active earnings", "multiplier"],
    ["Earnings & research", "awayEarnings", "Away earnings", "multiplier"],
    [
      "Earnings & research",
      "activeResearch",
      "Active research buying power",
      "multiplier",
    ],
    [
      "Earnings & research",
      "awayResearch",
      "Away research buying power",
      "multiplier",
    ],
    ["Earnings & research", "eb", "Earnings bonus", "eb"],
    ["Earnings & research", "eggValue", "Egg value", "multiplier"],
    ["Earnings & research", "researchCost", "Research cost", "percent", true],
    [
      "Earnings & research",
      "running",
      "Max running chicken bonus",
      "multiplier",
    ],
    [
      "Soul eggs & boosts",
      "prestige",
      "Fresh soul-egg gain · boosted preload",
      "multiplier",
    ],
    ["Soul eggs & boosts", "preload", "Estimated SE / preload", "number"],
    ["Soul eggs & boosts", "duration", "Boost duration", "multiplier"],
    ["Soul eggs & boosts", "boost", "Boost effectiveness", "multiplier"],
    ["Farm production", "laying", "Eggs laid / h", "number"],
    ["Farm production", "shipping", "Shipping capacity / h", "number"],
    ["Farm production", "delivery", "Eggs delivered / h", "number"],
    ["Farm production", "capacity", "Habitat capacity · chickens", "number"],
    ["Farm production", "activeGrowth", "Active chicken growth / h", "number"],
    ["Farm production", "awayGrowth", "Away chicken growth / h", "number"],
    [
      "Farm production",
      "boostedHatchery",
      params.virtueMode || params.enlightenment
        ? "Hatchery rate"
        : "Boosted hatchery rate",
      "multiplier",
    ],
    [
      "Drones",
      "droneYield",
      params.virtueMode ? "Drone yield · relative" : "Golden Egg yield",
      "multiplier",
    ],
    ["Drones", "droneHourly", "Drone GE / h · all drones", "number"],
    ["Drones", "droneDrop", "Regular drone gold drop · GE", "number"],
    ["Drones", "droneElite", "Typical elite gold drop · GE", "number"],
    [
      "Drones",
      "droneChance",
      params.virtueMode ? "Drone reward chance · model" : "Drone gold chance",
      "percent",
    ],
    ["Drones", "droneFrequency", "Drone frequency", "multiplier"],
    ["Drones", "droneRewards", "Drone reward size", "multiplier"],
  ];
  // Inapplicable metrics stay absent, while unavailable farm observations remain
  // visible as unknown rather than becoming invented zeros.
  const rows = definitions
    .filter(
      ([, key]) =>
        !["prestige", "preload", "duration", "boost"].includes(key) || normal,
    )
    .filter(([, key]) => key !== "eb" || !params.virtueMode)
    .filter(
      ([, key]) =>
        !params.virtueMode ||
        !["droneHourly", "droneDrop", "droneElite", "droneChance"].includes(
          key,
        ),
    )
    .map(([group, key, label, format, lowerBetter = false]) => ({
      group,
      key,
      label,
      format,
      lowerBetter,
      values: columns.map((c) => c?.[key] ?? null),
    }));
  const stats = farmStats(farm, profile, items);
  const exceedsCapacity =
    stats &&
    (stats.population > stats.capacity + 0.001 ||
      stats.habPopulations.some(
        (n, i) => n > (stats.habCapacities[i] || 0) + 0.001,
      ));
  return { rows, exceedsCapacity };
}
