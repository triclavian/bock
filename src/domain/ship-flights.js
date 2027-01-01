import {
  COMPLETION_FACTS,
  completionShipProgress,
  shipStarProgress,
} from "./completion.js";
import { read } from "./farm.js";
import { CATALOG, ENUMS, materialNames } from "./catalog.js";
import { missionPoints } from "./shared.js";
import { FUEL_SHIPS } from "./fuel-planner.js";
import { normalMissionCapacity, zeroGLevel } from "./mission-capacity.js";

const durationNames = {
  0: "Short",
  1: "Standard",
  2: "Extended",
  3: "Tutorial",
  SHORT: "Short",
  LONG: "Standard",
  EPIC: "Extended",
  TUTORIAL: "Tutorial",
};
const validTime = (value) => Number.isFinite(value) && value >= 1e9;

export function targetName(mission) {
  const target = read(mission, "targetArtifact", "target_artifact", null);
  if (target == null || target === 10000 || target === "UNKNOWN") return null;
  const id =
    typeof target === "string" ? (ENUMS[target] ?? Number(target)) : target;
  const known =
    materialNames[id] || CATALOG.find((item) => item.id === id)?.family;
  if (known) return known;
  const key = Object.keys(ENUMS).find((name) => ENUMS[name] === id);
  return key
    ? key[0] + key.slice(1).toLowerCase().replaceAll("_", " ")
    : "Unknown artifact";
}

// Stars are awarded at launch. The first batch can leave immediately.
export function starMilestones(ship, saved, voyage, duration, slots = 1) {
  if (!ship || !saved) return null;
  const { stars, max } = shipStarProgress(ship, saved);
  if (stars === max) return { stars, max };
  if (!["Short", "Standard", "Extended"].includes(durationNames[voyage]))
    return { stars, max };
  const threshold = (level) =>
    ship.requirements
      .slice(0, level)
      .reduce((total, points) => total + points, 0);
  const points = Math.max(saved.points || 0, threshold(stars));
  const estimate = (level) => {
    const flights = Math.max(
      1,
      Math.ceil((threshold(level) - points - 1e-8) / missionPoints(voyage)),
    );
    return {
      level,
      flights,
      flightSeconds:
        Number.isFinite(duration) && duration > 0
          ? Math.floor((flights - 1) / slots) * duration
          : null,
    };
  };
  return {
    stars,
    max,
    slots,
    next: estimate(stars + 1),
    maximum: estimate(max),
  };
}

export function savedShipFlights(db, savedAt, game) {
  const zeroG = zeroGLevel(game);
  const slots =
    Number(game?.permitLevel ?? game?.permit_level ?? 0) > 0 ? 3 : 1;
  const progress = completionShipProgress(db, true) || [];
  return read(db, "missionInfos", "mission_infos", [])
    .filter(({ status }) => [10, 15, "EXPLORING", "RETURNED"].includes(status))
    .map((mission) => {
      const ship = COMPLETION_FACTS.ships.find(
        (entry) => entry.id === mission.ship || entry.enum === mission.ship,
      );
      const launch = read(
        mission,
        "startTimeDerived",
        "start_time_derived",
        null,
      );
      const duration = read(
        mission,
        "durationSeconds",
        "duration_seconds",
        null,
      );
      const remaining = read(
        mission,
        "secondsRemaining",
        "seconds_remaining",
        null,
      );
      const voyage = read(mission, "durationType", "duration_type", 0);
      const saved = progress.find(
        (entry) => entry.ship === ship?.id || entry.ship === ship?.enum,
      );
      // Anchor remaining time to the save, so reopening an older save doesn't reset it.
      const end =
        validTime(launch) && Number.isFinite(duration) && duration > 0
          ? launch + duration
          : validTime(savedAt) && Number.isFinite(remaining)
            ? savedAt + remaining
            : null;
      const launchStars =
        Number.isInteger(mission.level) && mission.level >= 0
          ? mission.level
          : null;
      return {
        ...(mission.missionIndex != null && {
          missionIndex: mission.missionIndex,
        }),
        name:
          ship?.name ||
          FUEL_SHIPS.find(({ id }) => id === mission.ship)?.name ||
          "Unknown ship",
        voyage: durationNames[voyage],
        target: targetName(mission),
        returned: mission.status === 15 || mission.status === "RETURNED",
        virtue: mission.type === 1 || mission.type === "VIRTUE",
        returnsAt: validTime(end) && end <= 8.64e12 ? end : null,
        durationSeconds:
          Number.isFinite(duration) && duration > 0 ? duration : null,
        launchStars,
        zeroG,
        normalCapacity: normalMissionCapacity(
          ship?.enum ?? (mission.ship === 0 ? "CHICKEN_ONE" : mission.ship),
          voyage,
          launchStars,
          zeroG,
        ),
        artifacts:
          Number.isInteger(mission.capacity) && mission.capacity > 0
            ? mission.capacity
            : null,
        milestones: starMilestones(ship, saved, voyage, duration, slots),
      };
    })
    .sort((a, b) => (a.returnsAt ?? Infinity) - (b.returnsAt ?? Infinity));
}
