import { CRAFTING_FACTS } from "./crafting.js";
import { CATALOG } from "./catalog.js";
import { FARM_FACTS } from "./farm.js";
import { ENLIGHTENMENT_EGG } from "./shared.js";

// Wasmegg Rockets Tracker, PlayerCard.vue (c74714e). The July 2026 rules
// use the best possible capacity buffs, regardless of a player's unlocks.
const maxHab = FARM_FACTS.customEggs.reduce((factor, egg) => {
  const buff = egg.buffs.at(-1);
  return buff?.dimension === 6 ? factor * buff.value : factor;
}, 1);
export const legacyNAH = 19_845_000_000;
export const nahTarget = Math.round(legacyNAH * maxHab);
export const fedTarget = Math.round(14_175_000_000 * maxHab);
const level30 = CRAFTING_FACTS.levels
  .slice(0, 29)
  .reduce((sum, level) => sum + level.xpRequired, 0);
const legendaryKeys = CATALOG.filter((a) => a.rarity === 3).map((a) => a.key);

export function wasmeggProgress({
  progress,
  inventory,
  rockets,
  crafting,
  artifactsRecorded,
}) {
  // Only the 19 main eggs count. Don't award FED for a partial or empty save.
  const eggs = Array.from({ length: ENLIGHTENMENT_EGG }, (_, i) => {
    const egg = i + 1;
    const peak = progress.eggPeaks[i] ?? null;
    const target = egg === ENLIGHTENMENT_EGG ? nahTarget : fedTarget;
    return { egg, peak, target, met: peak != null && peak >= target };
  });
  const enlightenment = eggs.at(-1);
  const home = new Set(
    inventory.filter((a) => a.farm === "Home").map((a) => a.key),
  );
  const missing = legendaryKeys.filter((key) => !home.has(key));
  const distinct = artifactsRecorded
    ? legendaryKeys.length - missing.length
    : null;
  const flights = rockets.extendedHenerprises;
  // Despite the historical "7★" title, the tracker checks the highest
  // ship launched against its current star cap after 100 extended runs.
  const last = rockets.shipStars.findLast((s) => s.launched);
  const zero = distinct === 0;
  return {
    eggs,
    enlightenment,
    legacy:
      enlightenment.peak != null &&
      enlightenment.peak >= legacyNAH &&
      !enlightenment.met,
    full: eggs.filter((e) => e.met).length,
    distinct,
    missing,
    total: legendaryKeys.length,
    level: crafting.level ?? null,
    xpLeft: crafting.xp == null ? null : Math.max(0, level30 - crafting.xp),
    diamond:
      progress.medals[ENLIGHTENMENT_EGG - 1] == null
        ? null
        : progress.medals[ENLIGHTENMENT_EGG - 1] === 5,
    zero,
    variant:
      zero && flights >= 100
        ? last && last.stars === last.max
          ? "7★"
          : "100"
        : "",
    last,
  };
}
