import { ENLIGHTENMENT_EGG } from "../domain/shared.js";
import { mountCompletionExport } from "../ui/completion-png.js";
import { $ } from "../ui/display.js";
import { renderContractProgress } from "../ui/farm.js";
import { renderPoV, setForecastAway } from "../ui/pov.js";
import { deflectorRequired } from "./requirements.js";
import { chosenFarm } from "./selectors.js";
import { state } from "./state.js";
import { rememberView } from "./view-storage.js";

export function bindFarmControls({
  applyFarm,
  showArtifactSet,
  selectInventoryTab,
  clearInventoryFilters,
  siteNav,
  openShiftBudget,
  openFuelPlanner,
  openGrowthPlanner,
  enlightenmentPlanner,
}) {
  $("overall-stats").onclick = (e) => {
    if (e.target.closest("#completion-open"))
      $("completion-dialog").showModal();
  };
  $("close-completion").onclick = () => $("completion-dialog").close();
  mountCompletionExport(
    $("completion-export-dialog"),
    $("completion-download"),
    () => state.profile,
  );
  if ($("farm-pills"))
    $("farm-pills").onclick = (e) => {
      const btn = e.target.closest("[data-farm-index]");
      if (!btn) return;
      state.selectedFarmIndex = +btn.dataset.farmIndex;
      $("farm-select").value = String(state.selectedFarmIndex);
      applyFarm();
      $("farm-pills").querySelector('[aria-pressed="true"]')?.focus();
    };
  $("farm-select").onchange = () => {
    state.selectedFarmIndex = +$("farm-select").value;
    applyFarm();
  };
  const handleFarmUpgrade = (e) => {
    const b = e.target.closest("[data-upgrade]");
    if (!b) return;
    if (b.dataset.upgrade === "artifacts") {
      showArtifactSet("delivery", true);
    } else if (b.dataset.upgrade === "gusset") {
      selectInventoryTab("artifacts");
      clearInventoryFilters("Gusset");
      $("search").focus();
    } else if (b.dataset.upgrade === "growth") showArtifactSet("growth");
  };
  $("upgrade-options").onclick = handleFarmUpgrade;
  $("bottleneck").onclick = handleFarmUpgrade;
  $("contract-progress").addEventListener("click", (event) => {
    if (!event.target.closest(".score-settings")) return;
    siteNav.openSettings();
    $("contract-delay").focus();
  });
  $("contract-delay").onchange = () => {
    renderContractProgress(chosenFarm());
    rememberView();
  };
  $("display-mode").onchange = () => {
    document.body.classList.toggle(
      "display-initials",
      $("display-mode").value === "initials",
    );
    rememberView();
  };
  $("team-bonus").onchange = () => {
    const f = chosenFarm();
    if (!f) return;
    const input = $("team-bonus"),
      raw = input.value.trim();
    if (
      raw !== "" &&
      (!input.checkValidity() ||
        !Number.isFinite(+raw) ||
        +raw < 0 ||
        +raw > 100000)
    ) {
      input.reportValidity();
      return;
    }
    if (raw === "") state.teamOverrides.delete(f.index);
    else state.teamOverrides.set(f.index, +raw);
    state.adviceCache.clear();
    applyFarm(false);
  };
  $("team-auto").onclick = () => {
    state.teamOverrides.delete(state.selectedFarmIndex);
    state.adviceCache.clear();
    applyFarm(false);
  };
  $("pov-content").onchange = (event) => {
    if (!event.target.matches("[data-forecast-mode]")) return;
    setForecastAway(event.target.value === "away");
    renderPoV(chosenFarm());
    $("pov-content").querySelector("[data-forecast-mode]")?.focus();
  };
  $("pov-content").onclick = (e) => {
    if (e.target.closest("[data-pov-shifts]")) openShiftBudget(state.profile);
    const button = e.target.closest("[data-pov-goal]");
    if (button) showArtifactSet(button.dataset.povGoal, true);
  };
  $("farm-tank").onclick = (e) => {
    if (e.target.closest("[data-open-fuel-planner]"))
      openFuelPlanner(state.profile, chosenFarm());
  };
  $("farm-panel").addEventListener("click", (e) => {
    if (!e.target.closest("[data-open-growth-planner]")) return;
    const farm = chosenFarm();
    if (farm?.eggId === ENLIGHTENMENT_EGG) enlightenmentPlanner.open();
    else
      openGrowthPlanner(
        { ...state.profile, required: deflectorRequired(farm) },
        farm,
      );
  });
}
