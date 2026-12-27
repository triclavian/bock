import { COMPLETION_FACTS, shipStarProgress } from "./completion.js";
import { FUEL_SHIPS, voyageSeconds } from "./fuel-planner.js";
import { savedFuelTanks } from "./fuel-tank.js";
import { missionPoints } from "./shared.js";
import { savedShipFlights, starMilestones } from "./ship-flights.js";

// Required total launches on each ship to unlock the next ship (wasmegg lib/missions.ts).
export const SHIP_UNLOCK_LAUNCHES = [4, 6, 12, 15, 18, 21, 24, 27, 30, 40];

export function filterShipHistory(ships, missions = [], scope = "both") {
  if (scope === "both") return ships;
  const targetType = scope === "virtue" ? 1 : 0;
  return ships.map((s) => {
    const counts = [0, 0, 0, 0];
    let completed = 0,
      capacity = 0,
      points = 0,
      flightSeconds = 0,
      flightComplete = true;
    for (const m of missions) {
      if (m.ship !== s.id || m.type !== targetType) continue;
      if (m.status >= 10 && m.status < 30) {
        points += missionPoints(m.durationType);
      }
      if (m.status === 20 || m.status === 25) {
        completed++;
        if (counts[m.durationType] != null) counts[m.durationType]++;
        capacity =
          capacity == null || m.capacity == null ? null : capacity + m.capacity;
        if (m.durationSeconds > 0) flightSeconds += m.durationSeconds;
        else flightComplete = false;
      }
    }
    return {
      ...s,
      counts,
      completed,
      capacity,
      points,
      flightSeconds: flightComplete ? flightSeconds : null,
    };
  });
}

// Older backups only support a total when every completed flight is present.
function totalFlightSeconds(db, id, completed) {
  if (db.flightSeconds && Object.hasOwn(db.flightSeconds, id))
    return db.flightSeconds[id];
  if (!completed) return 0;
  if (!Array.isArray(db.missions)) return null;
  const flights = db.missions.filter(
    (m) =>
      m.ship === id &&
      (m.status === 20 || m.status === 25) &&
      (m.type === 0 || m.type === 1),
  );
  if (
    flights.length !== completed ||
    !flights.every((m) => m.durationSeconds > 0)
  )
    return null;
  return flights.reduce((sum, m) => sum + m.durationSeconds, 0);
}

function nextShipUnlock(ships, missions) {
  const highest = ships.findLast(
    (s) => s.completed > 0 || s.points > 0 || s.stars?.launched,
  );
  if (!highest) return null;
  const required = SHIP_UNLOCK_LAUNCHES[highest.id];
  const next = FUEL_SHIPS.find((s) => s.id === highest.id + 1);
  if (!next || !required) return null;
  const launched = missions.filter(
    (m) =>
      m.ship === highest.id &&
      m.status >= 10 &&
      m.status < 30 &&
      (m.type === 0 || m.type === 1),
  ).length;
  const done = Math.max(launched, highest.completed);
  return {
    from: highest.name,
    to: next.name,
    done,
    required,
    remaining: Math.max(0, required - done),
  };
}

export function rocketReport(backup) {
  const { artifactsDb: db, approxTime, game } = backup;
  const missions = db.missions || [];
  const epic = game?.epicResearch || [];
  const epicLevel = (id, max) =>
    Math.max(0, Math.min(max, epic.find((r) => r.id === id)?.level ?? 0));
  const ships = FUEL_SHIPS.map(({ id, name }) => {
    const facts = COMPLETION_FACTS.ships.find((s) => s.id === id);
    const saved = db.allMissionProgress.find((s) => s.ship === id);
    const stars = facts ? shipStarProgress(facts, saved) : null;
    const counts = [0, 0, 0, 0];
    let completed = 0,
      capacity = 0;
    for (const group of db.lootGroups) {
      if (group.ship !== id) continue;
      completed += group.count;
      if (counts[group.durationType] != null)
        counts[group.durationType] += group.count;
      capacity =
        capacity == null || group.capacity == null
          ? null
          : capacity + group.capacity * group.count;
    }
    return {
      id,
      name,
      stars,
      counts,
      completed,
      capacity,
      points: saved?.points ?? 0,
      flightSeconds: totalFlightSeconds(db, id, completed),
    };
  });
  return {
    missions,
    flights: savedShipFlights(db, approxTime, game),
    ships,
    research: {
      ftl: epicLevel("afx_mission_time", 60),
      zeroG: epicLevel("afx_mission_capacity", 10),
    },
    tanks: savedFuelTanks(backup),
    nextShip: nextShipUnlock(ships, missions),
  };
}

// Stars are awarded at launch. The first batch can leave immediately.
export function starForecast(ship, voyage, slots, ftl) {
  const facts = COMPLETION_FACTS.ships.find((s) => s.id === ship.id);
  const seconds = voyageSeconds(
    ship.id,
    ["short", "long", "epic"][voyage],
    ftl,
  );
  if (!facts || !seconds || !ship.stars || ship.stars.stars === ship.stars.max)
    return null;
  const { next, maximum } = starMilestones(
    facts,
    { points: ship.points, level: ship.stars.stars },
    voyage,
    seconds,
  );
  const estimate = ({ flights }) => ({
    flights,
    wait: Math.floor((flights - 1) / slots) * seconds,
  });
  return {
    required: facts.requirements[ship.stars.stars],
    next: estimate(next),
    maximum: estimate(maximum),
  };
}
