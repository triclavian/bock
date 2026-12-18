import { analysisCache } from "./analysis.js";
import { demoProfile } from "../domain/engine.js";
// Mutable dashboard state. Views import this object; domain modules remain stateless.
const state = {
  prestigeEvent: 2,
  prestigeCalibration: 1,
  profile: demoProfile(),
  goal: "current",
  away: false,
  result: undefined,
  params: undefined,
  selectedFarmIndex: 0,
  droneBase: 24,
  droneEvent: 1,
  socketModes: { duration: true, drones: true },
  customSets: {},
  teamOverrides: new Map(),
  deflectorRequirements: new Map(),
  expandedFamilies: new Set(),
  inventoryLimits: new Map(),
  INVENTORY_PAGE: 48,
  AUTO_CARD_LIMIT: 24,
  adviceCache: analysisCache,
  lastAdvice: null,
};

export { state };

// State updates return the changed keys for controllers that update a single panel.
// A profile is a snapshot: replace it, or explicitly clear analysisCache after edits.
export function setState(patch) {
  const changed = new Set();
  for (const [key, value] of Object.entries(patch)) {
    if (!Object.hasOwn(state, key)) throw Error("Unknown state field: " + key);
    if (!Object.is(state[key], value)) {
      state[key] = value;
      changed.add(key);
    }
  }
  if (changed.has("profile")) analysisCache.clear();
  return changed;
}
