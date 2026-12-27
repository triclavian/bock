import { $, displayNumber, bonusPercent } from "./display.js";
import { assetUrl } from "./asset-url.js";
import { state } from "../browser/state.js";
import { prestigeEstimates } from "../domain/prestige.js";

const names = {
  double: "Pro · Double beacon",
  extraFeed: "Pro · Extra feed",
  budget: "Pro · Budget",
  beaconSoul: "F2P · Boost + Soul",
  feedSoul: "F2P · Feed + Soul",
  prismSoul: "F2P · Prism + Soul",
  smallPrism: "F2P · 100× Prism + Soul",
  none: "No boosts",
  feed: "Bird Feed only",
};

function clock(seconds) {
  const whole = Math.round(seconds);
  return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
}

function recipe({ feed, prism, soul, beacon }) {
  return [
    [feed, "Bird Feed", "jimbos_orange"],
    [
      prism,
      "Tachyon Prism",
      prism === 100 ? "tachyon_prism_purple" : "tachyon_prism_orange_big",
    ],
    [soul, "Soul Beacon", "soul_beacon_orange"],
    [
      beacon,
      "Boost Beacon",
      beacon === 20 ? "boost_beacon_purple" : "boost_beacon_orange",
    ],
  ]
    .filter(([n]) => n)
    .map(
      ([n, name, icon]) =>
        `<span title="${n}× ${name}"><img alt="${name}" src="${assetUrl("/assets/b_icon_" + icon + ".png")}" width="22" height="22">${n}×</span>`,
    )
    .join("");
}

function comparison(rows) {
  const splits = rows.map(({ legs, legSeconds, gain, population }, i) => {
    const previous = rows[i - 1]?.gain;
    const change = previous ? bonusPercent(gain / previous) : "—";
    const breakdown = legs
      .map((n) => displayNumber(n).replace(" ", "&nbsp;"))
      .join(" → ");
    return `<tr class="prestige-split"><th scope="row">${legs.length}</th>
      <td>${clock(legSeconds)}</td><td>${displayNumber(population)}</td>
      <td>${displayNumber(gain)}</td><td>${change}</td></tr>
      ${i ? `<tr><td colspan="5">SE by leg · ${breakdown}</td></tr>` : ""}`;
  });
  return `<table class="prestige-comparison"><thead><tr><th>Legs</th><th>Time/leg</th><th>Chickens</th><th>Total SE</th><th>vs prior</th></tr></thead>
    <tbody>${splits.join("")}</tbody></table>`;
}

function summary(rows, multi) {
  const first = rows[0];
  const stats = multi
    ? rows
        .slice(0, 3)
        .map(({ legs, gain }) => [
          legs.length === 1 ? "1 prestige" : legs.length + " prestiges",
          displayNumber(gain) + " SE",
        ])
    : [
        ["Collect", displayNumber(first.gain) + " SE"],
        ["SE & EB gain", "+" + displayNumber(first.percent) + "%"],
        ["After prestige", displayNumber(first.total) + " SE"],
      ];
  return `<div class="preload-stats">${stats.map(([label, amount]) => `<div><span>${label}</span><b>${amount}</b></div>`).join("")}</div>`;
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
  const multi = p.multistige;
  const best = rows.reduce((a, b) => (a.gain >= b.gain ? a : b));
  const title = multi
    ? "Compare legs"
    : p.away
      ? "Lunar preload estimate"
      : "Preload estimate";
  const open = box.querySelector("details")?.open;
  const duration =
    p.dilithiumSeconds > 600
      ? `<label>Timer <select data-prestige-duration><option value="base">10:00</option><option value="dilithium"${timer > 600 ? " selected" : ""}>${clock(p.dilithiumSeconds)} · Dilithium</option></select></label>`
      : "";
  const options = Object.entries(p.presets)
    .map(
      ([id, combo]) =>
        `<option value="${id}"${p.prestigeBoosts === combo ? " selected" : ""}>${names[id]}</option>`,
    )
    .join("");
  box.innerHTML = `<div class="prestige-controls">
    <select aria-label="Boost preset" data-prestige-preset>${options}</select>
    <div class="prestige-boosts">${recipe(p.prestigeBoosts)}</div>
    <label>Event <select aria-label="Prestige event" data-prestige-event>
      ${[1, 2, 3, 4].map((n) => `<option value="${n}"${n === state.prestigeEvent ? " selected" : ""}>${n}×</option>`).join("")}
    </select></label></div>
    ${summary(rows, multi)}
    <details${open ? " open" : ""}><summary>${title} · ${clock(timer)}${multi && rows.length > 1 ? ` · ${best.legs.length} ${best.legs.length === 1 ? "leg" : "legs"} best (${displayNumber(best.gain)} SE)` : ""}</summary>
      <div class="prestige-controls">${duration}
      ${multi ? `<label>Rebuild (s) <input type="number" required min="0" step="1" data-prestige-rebuild value="${state.prestigeRebuild}"></label>` : ""}
      <span>Maxed Universe · 2× video · ${multi ? "Fresh legs" : p.away ? "Full habs" : "95% full"}${p.away ? " · Away" : " · " + displayNumber(rows[0].running) + "× running"}</span></div>
      ${multi ? comparison(rows) : ""}
    </details>
    ${multi && rows.length < 3 ? `<small>No time for ${rows.length + 1} prestiges after rebuilds.</small>` : ""}
    ${state.prestigeCalibration === 1 ? "" : `<small class="preload-calibration">Calibration: ${state.prestigeCalibration}× · Adjust in Settings</small>`}`;
}
