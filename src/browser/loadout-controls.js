import { isPov } from "../domain/pov.js";
import { mountCustomArtifactPicker } from "../ui/artifact-picker.js";
import { customSetKey, selectCustomArtifact } from "../ui/custom-loadout.js";
import { $ } from "../ui/display.js";
import { droneSummaryHtml } from "../ui/drones.js";
import { renderPrestigeEstimate } from "../ui/preload.js";
import { contractKey } from "./requirements.js";
import { chosenFarm, farmItems } from "./selectors.js";
import { setState, state } from "./state.js";
import { rememberView } from "./view-storage.js";

export function bindLoadoutControls({ render, selectGoal, openRebuildPath }) {
  $("prestige-estimate").onclick = (e) => {
    if (e.target.closest("[data-open-rebuild-path]")) {
      openRebuildPath(state.params, state.result?.items || []);
      return;
    }
    if (!e.target.matches("[data-prestige-auto]")) return;
    setState({ prestigeRebuild: null });
    renderPrestigeEstimate();
    rememberView();
  };
  $("prestige-estimate").onchange = (e) => {
    const input = e.target;
    if (input.matches("[data-prestige-preset]")) {
      state.prestigeChoices[state.params.presetKey] = input.value;
      render();
      return;
    }
    if (input.matches("[data-prestige-event]"))
      setState({ prestigeEvent: +input.value });
    else if (input.matches("[data-prestige-duration]"))
      setState({ prestigeDilithium: input.value === "dilithium" });
    else if (
      input.matches("[data-prestige-rebuild], [data-prestige-running]")
    ) {
      if (!input.reportValidity()) return;
      if (input.matches("[data-prestige-running]"))
        setState({ prestigeRunning: input.valueAsNumber });
      else
        setState({
          prestigeRebuild: input.value === "" ? null : input.valueAsNumber,
        });
    } else return;
    renderPrestigeEstimate();
    rememberView();
  };
  $("prestige-calibration").oninput = () => {
    const input = $("prestige-calibration");
    const value = Number(input.value);
    input.setCustomValidity(
      Number.isFinite(value) && value > 0
        ? ""
        : "Use a multiplier greater than 0.",
    );
    input.setAttribute("aria-invalid", String(!input.checkValidity()));
    if (!input.checkValidity()) return;
    setState({ prestigeCalibration: value });
    if (state.goal === "custom") render();
    else renderPrestigeEstimate();
    rememberView();
  };
  $("prestige-calibration").onchange = () => {
    $("prestige-calibration").oninput();
    if (!$("prestige-calibration").checkValidity())
      $("prestige-calibration").reportValidity();
  };
  $("goals").onclick = (e) => {
    const b = e.target.closest("[data-goal]");
    if (b) selectGoal(b.dataset.goal);
  };
  const customPicker = mountCustomArtifactPicker($("loadout"), {
    getContext: () =>
      state.goal === "custom"
        ? { slots: state.result.slotItems, available: farmItems() }
        : null,
    onSelect: (slot, uid) => {
      selectCustomArtifact(state, farmItems(), [], chosenFarm(), slot, uid);
      render();
      $("custom-slot-" + slot)?.focus({ preventScroll: true });
    },
  });
  $("custom-equipped").onclick = () => {
    const farm = chosenFarm();
    if (state.goal !== "custom" || !state.params.equipped) return;
    state.customSets[customSetKey(farm)] = [
      ...(farm?.equipmentSlots || farm?.equippedIds || []),
    ];
    render();
  };
  $("custom-clear").onclick = () => {
    if (state.goal !== "custom") return;
    state.customSets[customSetKey(chosenFarm())] = [];
    render();
  };
  $("custom-comparison").onchange = (e) => {
    const input = e.target;
    const n = +input.value;
    const isBase = input.matches("[data-custom-drone-base]");
    if (isBase && [3, 6, 12, 24].includes(n)) state.droneBase = n;
    else if ([1, 2, 3, 4].includes(n)) {
      if (input.matches("[data-custom-drone-event]")) state.droneEvent = n;
      else if (input.matches("[data-custom-prestige-event]"))
        state.prestigeEvent = n;
      else return;
    } else return;
    const attribute = isBase
      ? "data-custom-drone-base"
      : input.matches("[data-custom-drone-event]")
        ? "data-custom-drone-event"
        : "data-custom-prestige-event";
    render();
    const details = $("custom-comparison").querySelector("details");
    details.open = true;
    details.querySelector("[" + attribute + "]")?.focus({
      preventScroll: true,
    });
  };
  for (const [id, key] of [
    ["play-mode", "away"],
    ["prestige-mode", "multistige"],
  ]) {
    $(id).onclick = (e) => {
      if (e.target.dataset[key] === undefined) return;
      setState({ [key]: e.target.dataset[key] === "true" });
      render();
    };
  }
  for (const id of [
    "pe",
    "rcb",
    "slots",
    "lay",
    "ship",
    "resocket",
    "boost-context",
  ])
    $(id).onchange = () => {
      if (!$(id).checkValidity()) {
        $(id).reportValidity();
        return;
      }
      if (id === "boost-context") state.prestigeChoices = {};
      if (id === "rcb")
        state.rcbOverride = $(id).value === "" ? null : $(id).valueAsNumber;
      render();
    };
  $("require-deflector").onchange = () => {
    const farm = chosenFarm();
    if (farm?.type !== 3) return;
    state.deflectorRequirements.set(
      contractKey(farm),
      $("require-deflector").checked,
    );
    render();
  };
  $("drone-summary").onchange = (e) => {
    if (e.target.matches("[data-drone-base]"))
      setState({ droneBase: +e.target.value });
    if (e.target.matches("[data-drone-event]"))
      setState({ droneEvent: +e.target.value });
    $("drone-summary").innerHTML = droneSummaryHtml(state, isPov(chosenFarm()));
    rememberView();
  };
  return customPicker;
}
