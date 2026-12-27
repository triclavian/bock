import { $, displayNumber, bonusPercent } from "./display.js";
import { state } from "../browser/state.js";
import { prestigeEstimates } from "../domain/prestige.js";

function clock(seconds) {
  const whole = Math.round(seconds);
  return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
}

function comparison(rows) {
  const best = rows.reduce((a, b) => (a.gain >= b.gain ? a : b));
  const splits = rows.map(({ legs, legSeconds, gain, population }, i) => {
    const previous = rows[i - 1]?.gain;
    const change = previous ? bonusPercent(gain / previous) : "—";
    const difference = previous
      ? (gain >= previous ? "+" : "") + displayNumber(gain - previous) + " SE"
      : "";
    const breakdown =
      legs.length > 1 ? legs.map(displayNumber).join(" → ") : "";
    return `<div class="prestige-split${rows[i] === best && rows.length > 1 ? " best" : ""}">
      <b>${legs.length}</b><span>${clock(legSeconds)}</span>
      <div class="leg-detail"><span class="leg-population">${displayNumber(population)}<span> chickens</span></span>
      <span class="leg-gains">${breakdown ? "<span>SE by leg </span>" + breakdown : ""}</span></div>
      <b>${displayNumber(gain)}</b><span>${change}<small>${difference}</small></span>
    </div>`;
  });
  const more = rows.length === 4 ? "4" : "4–" + rows.length;
  const highlight =
    best.legs.length > 3
      ? ` · ${best.legs.length} leads at ${displayNumber(best.gain)} SE`
      : "";
  return `<div class="prestige-comparison">
    <div class="prestige-line"><span>Prestiges</span><span>Time/leg</span><span>Chickens/leg</span><span>SE by leg</span><span>Total SE</span><span>vs prior</span></div>
    ${splits.slice(0, 3).join("")}
    ${splits.length > 3 ? `<details><summary>${more} prestiges${highlight}</summary>${splits.slice(3).join("")}</details>` : ""}
    ${rows.length < 3 ? `<small>No time for ${rows.length + 1} prestiges after rebuilds.</small>` : ""}
  </div>`;
}

function assumptions(p) {
  const { feed, prism, soul, beacon } = p.prestigeBoosts;
  const combo = [
    feed && `${feed}× Feed`,
    prism && `${prism}× Prism`,
    soul && `${soul}× Soul Beacon`,
    beacon && `${beacon}× Boost Beacon`,
  ]
    .filter(Boolean)
    .map((label) => `<span>${label}</span>`)
    .join(" · ");
  const start = p.multistige
    ? "Fresh start each leg"
    : p.away
      ? "Full habs"
      : "95% full";
  return `<small class="prestige-assumptions">Maxed Universe · 2× video · ${start}<br>${combo || "No boosts"}</small>`;
}

export function renderPrestigeEstimate() {
  const box = $("prestige-estimate");
  box.classList.toggle("hidden", state.goal !== "prestige");
  if (state.goal !== "prestige") return;
  const p = state.params;
  const timer =
    p.dilithiumSeconds > 600 && state.prestigeDilithium
      ? p.dilithiumSeconds
      : 600;
  const rows = prestigeEstimates(p, state.result.items, {
    seconds: timer,
    rebuild: state.prestigeRebuild,
    event: state.prestigeEvent,
    calibration: state.prestigeCalibration,
  });
  if (!rows?.length) {
    box.innerHTML =
      '<p class="muted">Load a profile with Soul Eggs to estimate a prestige.</p>';
    return;
  }
  const first = rows[0];
  const title = p.multistige
    ? p.away
      ? "Lunar multistige"
      : "Multistige"
    : p.away
      ? "Lunar preload estimate"
      : "Preload estimate";
  const duration =
    p.dilithiumSeconds > 600
      ? `<select data-prestige-duration><option value="base">10:00</option><option value="dilithium"${timer > 600 ? " selected" : ""}>${clock(p.dilithiumSeconds)} · Dilithium</option></select>`
      : "10:00";
  box.innerHTML = `<div class="preload-heading"><h3>${title}</h3>
    <label>Timer ${duration}</label>
    ${p.multistige ? `<label>Rebuild (s) <input type="number" required min="0" step="1" data-prestige-rebuild value="${state.prestigeRebuild}"></label>` : ""}
    <label>Event <select aria-label="Prestige event" data-prestige-event>
      ${[1, 2, 3, 4].map((n) => `<option value="${n}"${n === state.prestigeEvent ? " selected" : ""}>${n}×</option>`).join("")}
    </select></label></div>
    ${
      p.multistige
        ? comparison(rows)
        : `<div class="preload-stats">
      <div><span>Collect</span><b>${displayNumber(first.gain)} SE</b></div>
      <div><span>SE &amp; EB gain</span><b>${"+" + displayNumber(first.percent) + "%"}</b></div>
      <div><span>After prestige</span><b>${displayNumber(first.total)} SE</b></div>
    </div>`
    }
    ${assumptions(p)}
    ${state.prestigeCalibration === 1 ? "" : `<small class="preload-calibration">Calibration: ${state.prestigeCalibration}× · Adjust in Settings</small>`}`;
}
