import { $, displayNumber, fmt } from "../ui/display.js";
import { state } from "../browser/state.js";

import { earningsBonus } from "../domain/shared.js";

import { value as scoreLoadout } from "../domain/engine.js";

const PRELOAD_REFERENCE = {
  se: 30_904_856_433_023_144,
  earned: 13.02e15,
  event: 2,
  ebPercent: 385.873e18,
  artifactInput: 33.5664,
  population: 11_189_643_096,
};
function calibrationMultiplier(value) {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : 1;
}
function preloadEstimate(p, items, event = 1, calibration = 1) {
  const eb = earningsBonus(p);
  if (!(eb > 0)) return null;
  const referenceInput = (2 * 1.75 * 1.08 ** 2 * 6 * (p.rcb + 200)) / p.rcb;
  const virtual = scoreLoadout(items, "prestige", {
    ...p,
    multistige: false,
    feedBoost: true,
    soulBoost: true,
  });
  // The calibration farm was running chickens. Away gear replaces that bonus.
  const gain =
    ((PRELOAD_REFERENCE.earned / PRELOAD_REFERENCE.event) *
      event *
      calibrationMultiplier(calibration) *
      (eb / PRELOAD_REFERENCE.ebPercent) ** 0.21 *
      virtual) /
    (referenceInput * (p.away ? p.rcb : 1)) ** 0.21;
  return { gain, percent: (gain / p.se) * 100, total: p.se + gain };
}
function renderPrestigeEstimate() {
  const box = $("prestige-estimate");
  box.classList.toggle("hidden", state.goal !== "prestige");
  if (state.goal !== "prestige") return;
  if (state.params.multistige) {
    box.innerHTML =
      '<p class="muted">Multistige · SE per leg includes hatchery growth. Gussets only contribute stones.</p>';
    return;
  }
  const p = state.params,
    estimate = preloadEstimate(
      p,
      state.result.items,
      state.prestigeEvent,
      state.prestigeCalibration,
    );
  if (!estimate) {
    box.innerHTML =
      '<p class="muted">Load your profile to estimate a preload.</p>';
    return;
  }
  box.innerHTML =
    '<div class="preload-heading"><h3>' +
    (p.away ? "Lunar preload estimate" : "Preload estimate") +
    '</h3><label>Prestige event <select aria-label="Prestige event" data-prestige-event>' +
    [1, 2, 3, 4]
      .map(
        (n) =>
          '<option value="' +
          n +
          '"' +
          (n === state.prestigeEvent ? " selected" : "") +
          ">" +
          n +
          "×</option>",
      )
      .join("") +
    '</select></label></div><div class="preload-stats"><div><span>Collect</span><b>' +
    displayNumber(estimate.gain) +
    " SE</b></div><div><span>SE & EB gain</span><b>+" +
    fmt(estimate.percent) +
    "%</b></div><div><span>After prestige</span><b>" +
    displayNumber(estimate.total) +
    " SE</b></div></div>" +
    (state.prestigeCalibration === 1
      ? ""
      : '<small class="preload-calibration">Calibration: ' +
        String(state.prestigeCalibration) +
        "× · Adjust in Settings</small>");
}
export {
  PRELOAD_REFERENCE,
  calibrationMultiplier,
  preloadEstimate,
  renderPrestigeEstimate,
};
