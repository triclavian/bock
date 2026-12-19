import { normalMissionCapacity } from "./mission-capacity.js";

export function missionAt(data, state, stars = state.stars) {
  const ship = data.ships[state.ship];
  const voyage = ship.voyages[state.duration];
  const capacity =
    normalMissionCapacity(ship.key, state.duration, stars, state.research) *
    (state.double ? 2 : 1);
  return {
    voyage,
    stars,
    capacity,
    launches: state.launches,
    target: ship.canTarget && state.target,
    maxQuality:
      Math.round(100 * (voyage.maxQuality + stars * voyage.levelQualityBump)) /
      100,
  };
}

export function lootOdds(mission, artifact, row, tier, rarity) {
  const { voyage, stars, capacity, target, maxQuality, launches } = mission;
  const item = artifact.tiers[tier - 1];
  if (!item.rarities.includes(rarity)) return { reason: "No such rarity" };
  if (!item.drops) return { reason: "Craft only" };
  // Targeting can bring back items below the usual minimum. The ceiling
  // still applies, including to historical Totem drops that predate rebalancing.
  if (!target && item.quality < voyage.minQuality)
    return { reason: "Below mission range" };
  if (item.quality > maxQuality) {
    const first = voyage.levels.findIndex(
      (_, s) =>
        Math.round(100 * (voyage.maxQuality + s * voyage.levelQualityBump)) >=
        Math.round(100 * item.quality),
    );
    return { reason: first < 0 ? "Above mission range" : `Needs ${first}★` };
  }
  const bucket = voyage.levels[stars][row][Number(target)];
  const total = bucket?.[0] ?? 0;
  const count = bucket?.[tier]?.[rarity] ?? 0;
  // Suppress tiny samples instead of treating unobserved drops as impossible.
  if (count < 5 || total < 20 * capacity)
    return { reason: "Limited data", count, total };
  const logMiss = capacity * Math.log1p(-count / total);
  return {
    count,
    total,
    chance: -Math.expm1(launches * logMiss),
    single: -Math.expm1(logMiss),
    median: Math.max(1, Math.ceil(-Math.LN2 / logMiss)),
  };
}
