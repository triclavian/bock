import model from "../data/guide-loot.json" with { type: "json" };
import { CRAFTING_FACTS, craftingRarityOdds } from "./crafting.js";
import {
  tierDropRate,
  targetedItemRate,
  untargetedItemRate,
  DEFAULT_CONSTANTS,
} from "./guide-loot.js";
import { normalMissionCapacity, zeroGLevel } from "./mission-capacity.js";

// Spread attempts across lifetime XP. After 400 crafts the count bonus
// saturates, so batch the rest by level instead of looping over a save value.
function craftEV(recipe, n, xp) {
  let sum = 0;
  for (let i = 0; i < n;) {
    const at = xp * ((i + 0.5) / n);
    let end = i + 1;
    if (i >= 400) {
      let threshold = 0;
      for (const level of CRAFTING_FACTS.levels) {
        threshold += level.xpRequired;
        if (threshold > at) break;
      }
      end =
        threshold <= at
          ? n
          : Math.min(n, Math.max(end, Math.ceil((threshold / xp) * n - 0.5)));
    }
    sum +=
      ((end - i) *
        craftingRarityOdds(recipe, at, i).outcomes.find((o) => o.rarity === 3)
          .percent) /
      100;
    i = end;
  }
  return sum;
}

const constants = model.constants ?? DEFAULT_CONSTANTS;

// Keep the relative mix of off-target drops. The base rates already
// reserve some slots for the target, so scale by the ratio of remaining shares.
function offTargetScale(voyage, stars, target) {
  if (target == null || !voyage.t) return 1;
  const family = model.artifacts.find(
    (a) => a.id === target || a.fragId === target,
  );
  if (!family) return 1;
  let base = 0,
    focused = 0;
  for (let i = 0; i < family.tiers.length; i++) {
    // Fragment and whole stone targets have separate loot pools.
    if (family.stone && (i === 0) !== (target === family.fragId)) continue;
    base += tierDropRate(constants, voyage, stars, family, i + 1, false);
    focused += tierDropRate(constants, voyage, stars, family, i + 1, true);
  }
  return focused > base && base < 1 ? Math.max(0, 1 - focused) / (1 - base) : 1;
}

export function legendaryLuck(profile, backup) {
  const groups = backup.artifactsDb?.lootGroups;
  const xp = backup.artifacts?.craftingXp;
  if (!groups) return null;
  if (
    !Number.isFinite(xp) &&
    (!groups.length || Object.values(profile.craftCounts).some((n) => n > 0))
  )
    return null;
  const research = zeroGLevel(backup.game);
  const missions = [];
  for (const g of groups) {
    const ship = model.ships[g.ship],
      voyage = ship?.voyages[g.durationType];
    if (!voyage || g.level > voyage.maxStars) continue;
    const capacity =
      g.capacity > 0
        ? g.capacity
        : normalMissionCapacity(ship.key, g.durationType, g.level, research);
    if (!capacity) continue;
    missions.push({
      voyage,
      stars: g.level,
      target: g.target,
      slots: g.count * capacity,
      scale: offTargetScale(voyage, g.level, g.target),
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
      let ships = 0;
      for (const { voyage, stars, target, slots, scale } of missions) {
        const focused = target === id && voyage.t;
        const rate = focused ? targetedItemRate : untargetedItemRate;
        ships +=
          slots *
          (focused ? 1 : scale) *
          rate(constants, voyage, stars, artifact, level + 1, 3);
      }
      return {
        name: artifact.name,
        tier: level + 1,
        icon: artifact.tiers[level].icon,
        crafts,
        owned,
        craft: craftEV(recipe, crafts, xp),
        ships,
      };
    });
  return {
    rows,
    level: profile.craftingLevel,
    missions: groups.reduce((s, g) => s + g.count, 0),
  };
}
