import { GOALS } from "../domain/catalog.js";
import { calibrationMultiplier } from "../domain/prestige.js";
import { $ } from "../ui/display.js";
import { contractKey } from "./requirements.js";
import { chosenFarm } from "./selectors.js";
import { state } from "./state.js";

const VIEW_CONTROL_IDS = [
  "rarity-filter",
  "tier-filter",
  "slot-filter",
  "inventory-sort",
  "inventory-view",
  "search",
  "boost-context",
  "display-mode",
  "contract-delay",
];

let restoring = false;

function viewKey(profile = state.profile) {
  return "egg-forge-view-v1:" + (profile.sourceEid || "local");
}

export function withRestoringView(fn) {
  restoring = true;
  try {
    return fn();
  } finally {
    restoring = false;
  }
}

export function rememberView() {
  if (restoring) return;
  try {
    const f = chosenFarm();
    localStorage.setItem(
      viewKey(),
      JSON.stringify({
        inventoryDefaults: 2,
        multistige: state.multistige,
        farm: f?.contractId || (f?.snapshotOnly && "pov-progress") || f?.eggId,
        goal: state.goal,
        away: state.away,
        expandedFamilies: [...state.expandedFamilies],
        resocket: $("resocket").checked,
        socketModes: state.socketModes,
        customSets: state.customSets,
        deflectorRequirements: Object.fromEntries(state.deflectorRequirements),
        droneBase: state.droneBase,
        droneEvent: state.droneEvent,
        prestigeEvent: state.prestigeEvent,
        prestigeChoices: state.prestigeChoices,
        prestigeRebuild: state.prestigeRebuild,
        prestigeRunning: state.prestigeRunning,
        prestigeDilithium: state.prestigeDilithium,
        prestigeCalibration: state.prestigeCalibration,
        options: Object.fromEntries(
          VIEW_CONTROL_IDS.map((id) => [id, $(id).value]),
        ),
      }),
    );
  } catch {}
}

export function restoreView() {
  try {
    const v = JSON.parse(localStorage.getItem(viewKey()) || "null");
    if (!v) return;
    const f = state.profile.farms.find(
      (candidate) =>
        (candidate.contractId ||
          (candidate.snapshotOnly && "pov-progress") ||
          candidate.eggId) === v.farm,
    );
    if (f) state.selectedFarmIndex = f.index;
    for (const [key, required] of Object.entries(v.deflectorRequirements || {}))
      if (typeof required === "boolean")
        state.deflectorRequirements.set(key, required);
    if (f?.type === 3 && v.options?.team === "yes" && !v.deflectorRequirements)
      state.deflectorRequirements.set(contractKey(f), true);
    for (const id of v.expandedFamilies || [])
      if (Number.isInteger(id)) state.expandedFamilies.add(id);
    state.multistige = v.multistige === true;
    if (GOALS[v.goal]) state.goal = v.goal;
    state.away = !!v.away;
    Object.assign(state.socketModes, v.socketModes || {});
    state.customSets = Object.fromEntries(
      Object.entries(v.customSets || {})
        .filter(([key, ids]) => key.length < 256 && Array.isArray(ids))
        .slice(0, 100)
        .map(([key, ids]) => [
          key,
          ids.slice(0, 4).map((id) => (typeof id === "string" ? id : null)),
        ]),
    );
    $("resocket").checked = !!v.resocket;
    state.droneBase = [3, 6, 12, 24].includes(v.droneBase) ? v.droneBase : 24;
    state.droneEvent = [1, 2, 3, 4].includes(v.droneEvent) ? v.droneEvent : 1;
    for (const key of ["preload2", "multi2", "preload4", "multi4"]) {
      const choice = v.prestigeChoices?.[key];
      if (typeof choice === "string") state.prestigeChoices[key] = choice;
    }
    state.prestigeEvent = [1, 2, 3, 4].includes(v.prestigeEvent)
      ? v.prestigeEvent
      : 2;
    if (Number.isSafeInteger(v.prestigeRebuild) && v.prestigeRebuild >= 0)
      state.prestigeRebuild = v.prestigeRebuild;
    if (
      Number.isInteger(v.prestigeRunning) &&
      v.prestigeRunning >= 0 &&
      v.prestigeRunning <= 100
    )
      state.prestigeRunning = v.prestigeRunning;
    state.prestigeDilithium = v.prestigeDilithium !== false;
    state.prestigeCalibration = calibrationMultiplier(v.prestigeCalibration);
    $("prestige-calibration").value = String(state.prestigeCalibration);
    for (const id of VIEW_CONTROL_IDS)
      if (
        typeof v.options?.[id] === "string" &&
        !(
          id === "slot-filter" &&
          v.inventoryDefaults !== 2 &&
          v.options[id] === "1"
        )
      )
        $(id).value = v.options[id];
    document.body.classList.toggle(
      "display-initials",
      $("display-mode").value === "initials",
    );
  } catch {}
}
