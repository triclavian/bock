import LOOT_MODEL from "../data/guide-loot.json" with { type: "json" };
import {
  completionShipProgress,
  shipStarProgress,
  COMPLETION_FACTS,
} from "./completion.js";
import { read } from "./farm.js";
import { DEFAULT_CONSTANTS, tierDropRate } from "./guide-loot.js";
import { normalMissionCapacity, zeroGLevel } from "./mission-capacity.js";

const HENLINER_EXTENDED = LOOT_MODEL.ships[10].voyages[2];
const CONSTANTS = LOOT_MODEL.constants || DEFAULT_CONSTANTS;
const ITEM_BY_KEY = new Map();
for (const item of LOOT_MODEL.artifacts) {
  for (let ti = 0; ti < item.tiers.length; ti++) {
    const id = item.stone && ti === 0 ? item.fragId : item.id;
    const level = item.stone ? (ti === 0 ? 0 : ti - 1) : ti;
    ITEM_BY_KEY.set(`${id}:${level}`, { item, tier: ti + 1 });
  }
}

// Convert a per-item drop rate to the estimated chance of at least one
// matching drop in a full normal mission.
export function missionDropChance(rate, capacity) {
  if (!(rate > 0 && rate <= 1 && capacity > 0)) return null;
  const chance = -Math.expm1(capacity * Math.log1p(-rate));
  return { percent: chance * 100 };
}

export function henlinerContext(backup) {
  const db = read(backup, "artifactsDb", "artifacts_db", {});
  const saved = completionShipProgress(db)?.find((s) => Number(s.ship) === 10);
  if (!saved || !(Number(saved.points) > 0 || Number(saved.level) > 0))
    return null;
  const ship = COMPLETION_FACTS.ships.find((s) => s.id === 10);
  const stars = shipStarProgress(ship, saved).stars;
  const capacity = normalMissionCapacity(
    ship.enum,
    "EPIC",
    stars,
    zeroGLevel(backup.game),
  );
  return capacity === null ? null : { stars, capacity };
}

export function henlinerDrops(key, context) {
  if (!context) return null;
  if (!(
    Number.isInteger(context.stars) &&
    context.stars >= 0 &&
    context.stars <= HENLINER_EXTENDED.maxStars &&
    context.capacity > 0
  ))
    return null;
  const parts = String(key).split(":");
  if (parts.length < 2) return null;
  const entry = ITEM_BY_KEY.get(`${Number(parts[0])}:${Number(parts[1])}`);
  if (!entry) return null;
  const rows = [
    ["untargeted", false],
    ["targeted", true],
  ]
    .map(([mode, target]) => {
      const rate = tierDropRate(
        CONSTANTS,
        HENLINER_EXTENDED,
        context.stars,
        entry.item,
        entry.tier,
        target,
      );
      const chance = missionDropChance(rate, context.capacity);
      return chance ? { mode, ...chance } : null;
    })
    .filter(Boolean);
  return rows.length ? { ...context, rows } : null;
}
