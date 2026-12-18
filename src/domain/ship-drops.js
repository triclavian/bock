import FACTS from "../data/ship-drop-facts.json" with { type: "json" };
import {
  completionShipProgress,
  shipStarProgress,
  COMPLETION_FACTS,
} from "./completion.js";
import { read } from "./farm.js";
import { normalMissionCapacity, zeroGLevel } from "./mission-capacity.js";

// Community rates are per collected item, not per ship. Convert to the
// estimated chance of at least one matching tier in a full normal mission.
export function missionDropChance(count, total, capacity) {
  if (!(
    count >= 20 &&
    total >= capacity * 20 &&
    capacity > 0 &&
    count <= total
  ))
    return null;
  const chance = -Math.expm1(capacity * Math.log1p(-count / total));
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
  const counts = FACTS.levels[context.stars]?.[key];
  if (!counts) return null;
  const rows = ["untargeted", "targeted"]
    .filter((mode) => counts[mode])
    .map((mode) => {
      const [count, total] = counts[mode];
      const chance = missionDropChance(count, total, context.capacity);
      return chance ? { mode, ...chance } : null;
    })
    .filter(Boolean);
  return rows.length ? { ...context, rows } : null;
}
