// Offline planning inputs shared by the checkpoint search and route tests.
import {
  povPaths,
  deliverySet,
  earnings as earningsSet,
} from "../src/guides/content/pov-paths.js";

export {
  profile,
  farm,
  researchAt,
  missionDuration,
  stepDuration,
  stepFlightDays,
  stepLaunchCost,
  flightDays,
  deliveryDays,
  setupDays,
  priceFactor,
  researchCost,
  launchCost,
  atCapacity,
  researchLabel,
  builds,
  tune,
  DEFAULT_CALENDAR,
  waitToSale,
  doubleCapacityShips,
  teForDelivered,
  awayClock,
  replayRow,
} from "../src/domain/pov-model.js";

// Keep the study's ten fills and five gear milestones independent of how
// the live Fast path distributes its flights across ascensions.
export function fastStudyRows() {
  const [general, fast] = povPaths.map((p) => p.rows);
  const tank = fast.find((r) => r.from === 80).steps.find((s) => s.flights);
  const developed = general.find((r) => r.from === 80).next;
  const late = general.find((r) => r.to === 170).next;
  // Hold the original epic endgame fixed for comparisons with legendary gear.
  const final = {
    gear: deliverySet("T4E", "T4E", "T4E", "T4L", 4, 7),
    next: earningsSet("T4E", "T4E", "T4R", "T4E", 4),
  };
  function group(batches, gear, next) {
    return {
      batches,
      gear,
      next,
      steps: Array(batches).fill(tank),
      shifts: 13 + 4 * (batches - 1),
    };
  }
  const delivery = { ...final, steps: [], batches: 0 };
  return [
    // Preserve the original 51-day opening for the controlled comparison.
    { ...fast[0], days: 1 },
    { ...fast[1], days: 8 },
    {
      ...fast[2],
      gear: deliverySet("T3R", "T3C", "T2E", "T3E", 3, 5),
      next: developed,
      days: 42,
      shifts: 13,
    },
    group(1, general.find((r) => r.from === 80).gear, developed),
    group(2, deliverySet("T3E", "T4C", "T2E", "T4E", 3, 5), developed),
    group(3, deliverySet("T3E", "T4R", "T2E", "T4E", 3, 5), late),
    group(2, deliverySet("T3E", "T4R", "T4E", "T4L", 4, 8), final.next),
    group(2, final.gear, final.next),
    { ...delivery, from: 135, shifts: 13 },
    { ...delivery, from: 280, shifts: 10 },
  ];
}
