import { analysisCache } from "./analysis.js";
import { DEFAULT_RUNNING_PERCENT } from "../domain/prestige.js";
import { demoProfile } from "../domain/engine.js";
// Mutable dashboard state. Views import this object; domain modules remain stateless.
export function defaultFarmView() {
  return {
    rcbOverride: null,
    prestigeEvent: 2,
    prestigeChoices: {},
    multistige: false,
    prestigeRebuild: null,
    prestigeRunning: DEFAULT_RUNNING_PERCENT,
    prestigeDilithium: true,
    prestigeCalibration: 1,
    goal: "current",
    away: false,
    droneBase: 24,
    droneEvent: 1,
    socketModes: { duration: true, drones: true },
    customSets: {},
  };
}

const state = {
  ...defaultFarmView(),
  profile: demoProfile(),
  result: undefined,
  params: undefined,
  selectedFarmIndex: 0,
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
