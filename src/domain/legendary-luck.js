import calibration from "../data/legendary-loot.json" with { type: "json" };
import model from "../data/guide-loot.json" with { type: "json" };
import { CRAFTING_FACTS, craftingRarityChance } from "./crafting.js";
import {
  offTargetScale,
  targetedItemRate,
  untargetedItemRate,
  DEFAULT_CONSTANTS,
} from "./guide-loot.js";
import { normalMissionCapacity, zeroGLevel } from "./mission-capacity.js";

// The save has lifetime XP but no recipe timeline. Weight each multiplier
// by XP actually earned at that level, including all XP past the level cap.
function lifetimeMultiplier(xp) {
  const { levels } = CRAFTING_FACTS;
  if (xp <= 0) return levels[0].rarityMult;
  let remaining = xp,
    weighted = 0;
  for (const level of levels) {
    const earned = Math.min(remaining, level.xpRequired);
    weighted += earned * level.rarityMult;
    remaining -= earned;
    if (remaining <= 0) break;
  }
  return (weighted + remaining * levels.at(-1).rarityMult) / xp;
}

function craftStats(recipe, n, mult) {
  if (!n) return { craft: 0, craftChance: 0 };
  // Legendary is the highest threshold, so its chance is already exact.
  const [, rate] = recipe.odds.find(([rarity]) => rarity === 3);
  let craft = 0,
    logMiss = 0;
  // Preserve the individual odds for P(at least one) as the bonus grows.
  // Every attempt after the first 400 has the same capped bonus.
  for (let i = 0; i < Math.min(n, 401); i++) {
    const attempts = i === 400 ? n - i : 1;
    const chance = craftingRarityChance(rate, mult, i);
    craft += attempts * chance;
    logMiss += attempts * Math.log1p(-chance);
  }
  return { craft, craftChance: -Math.expm1(logMiss) };
}

const constants = model.constants ?? DEFAULT_CONSTANTS;
const preVoyages = new Map(
  Object.entries(calibration.pre?.voyages ?? {}).map(([key, curves]) => {
    const [ship, duration] = key.split(":").map(Number);
    const base = model.ships[ship]?.voyages[duration];
    return [key, base ? { ...base, ...curves } : null];
  }),
);

export function legendaryLuck(profile, backup) {
  const groups = backup.artifactsDb?.lootGroups;
  const xp = backup.artifacts?.craftingXp;
  if (!groups) return null;
  if (
    !Number.isFinite(xp) &&
    (!groups.length || Object.values(profile.craftCounts).some((n) => n > 0))
  )
    return null;
  const mult = Number.isFinite(xp) ? lifetimeMultiplier(xp) : null;
  const research = zeroGLevel(backup.game);
  const missions = [];
  for (const g of groups) {
    const ship = model.ships[g.ship],
      baseVoyage = ship?.voyages[g.durationType];
    if (!baseVoyage || g.level > baseVoyage.maxStars) continue;
    const capacity =
      g.capacity > 0
        ? g.capacity
        : normalMissionCapacity(ship.key, g.durationType, g.level, research);
    if (!capacity) continue;
    const legacy =
      g.legacy && g.ship === 9 && g.durationType === 2 && g.target == null;
    const pre = !legacy && Boolean(g.pre);
    const voyageKey = `${g.ship}:${g.durationType}`;
    const voyage = (pre && preVoyages.get(voyageKey)) || baseVoyage;
    const scale = offTargetScale(model, voyage, g.level, g.target);
    const regime = pre ? calibration.pre : calibration.post;
    missions.push({
      voyage,
      stars: g.level,
      target: g.target,
      slots: g.count * capacity,
      scale: scale ?? 1,
      factors:
        scale == null
          ? regime?.untargeted?.[voyageKey]
          : regime?.offTarget?.[voyageKey],
      legacy,
    });
  }
  const rows = CRAFTING_FACTS.tiers
    .filter((t) => t.odds.some(([r]) => r === 3))
    .map((recipe) => {
      const [id, level] = recipe.key.split(":").map(Number);
      const artifact = model.artifacts.find((a) => a.id === id);
      const crafts = profile.craftCounts[recipe.key] ?? 0;
      const owned = profile.items.reduce(
        (sum, a) =>
          a.id === id && a.tier === level + 1 && a.rarity === 3
            ? sum + a.quantity
            : sum,
        0,
      );
      const key = `${id}:${level}`;
      let ships = 0;
      for (const {
        voyage,
        stars,
        target,
        slots,
        scale,
        factors,
        legacy,
      } of missions) {
        if (legacy) {
          const { counts, total } = calibration.legacyExtended;
          ships += (slots * (counts[key] ?? 0)) / total;
          continue;
        }
        const focused = target === id && voyage.t;
        const rate = focused ? targetedItemRate : untargetedItemRate;
        // The targeting model already fits the selected family directly.
        const correction =
          (factors?.byTier[key] ?? factors?.pooled ?? 1) *
          (factors?.byStar?.[stars] ?? 1);
        ships +=
          slots *
          (focused ? 1 : scale * correction) *
          rate(constants, voyage, stars, artifact, level + 1, 3);
      }
      return {
        name: artifact.name,
        tier: level + 1,
        icon: artifact.tiers[level].icon,
        crafts,
        owned,
        ...craftStats(recipe, crafts, mult),
        ships,
      };
    });
  return {
    rows,
    level: profile.craftingLevel,
    missions: groups.reduce((s, g) => s + g.count, 0),
  };
}
