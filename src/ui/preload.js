import { $, displayNumber, bonusPercent } from "./display.js";
import { assetUrl } from "./asset-url.js";
import { state } from "../browser/state.js";
import { earningsBonus } from "../domain/shared.js";
import {
  DILITHIUM_SWAP_SECONDS,
  prestigeRebuildSeconds,
  prestigeEstimates,
} from "../domain/prestige.js";

const names = {
  double: "Pro · Double beacon",
  triple: "Pro · Triple beacon",
  extraFeed: "Pro · Extra feed",
  tripleBudget: "Pro · 3× 10× beacon",
  budget: "Pro · 2× 10× beacon",
  singleBudget: "Pro · 1× 10× beacon",
  miniBeacon: "Pro · 3× 2× beacon",
  smallPrismBudget: "Pro · 100× Prism · 2× 10×",
  smallPrismSingle: "Pro · 100× Prism · 1× 10×",
  feedSoul: "F2P · Feed + Soul",
  smallSoul: "F2P · Feed + 50× Soul",
  starterPreload: "F2P · 10× Feed + 50× Soul",
  prismSoul: "F2P · Prism + Soul",
  smallPrism: "F2P · 100× Prism + Soul",
  starterMulti: "F2P · 100× Prism + 50× Soul",
  none: "No boosts",
  feed: "Bird Feed only",
};

const BOOST_TIERS = {
  feed: [
    [50, "jimbos_orange"],
    [10, "jimbos_purple"],
    [3, "jimbos_blue"],
  ],
  prism: [
    [1000, "tachyon_prism_orange"],
    [100, "tachyon_prism_purple"],
    [10, "tachyon_prism_blue"],
  ],
  soul: [
    [500, "soul_beacon_orange"],
    [50, "soul_beacon_purple"],
    [5, "soul_beacon_blue"],
  ],
  beacon: [
    [50, "boost_beacon_orange"],
    [10, "boost_beacon_purple"],
    [5, "boost_beacon_blue_big"],
    [2, "boost_beacon_blue"],
  ],
};

function boostTier(family, total) {
  const tiers = BOOST_TIERS[family];
  const match =
    tiers.find(([unit]) => total >= unit && total % unit === 0) ||
    tiers[tiers.length - 1];
  return [match[1], Math.max(1, Math.round(total / match[0]))];
}

function clock(seconds) {
  const whole = Math.round(seconds);
  return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
}

export function prestigeRecipe({ feed, prism, soul, beacon }) {
  return [
    ["feed", feed, "Bird Feed"],
    ["prism", prism, "Tachyon Prism"],
    ["soul", soul, "Soul Beacon"],
    ["beacon", beacon, "Boost Beacon"],
  ]
    .filter(([, n]) => n)
    .map(([family, n, name]) => {
      const [icon, count] = boostTier(family, n);
      const src = assetUrl("/assets/b_icon_" + icon + ".png");
      const image = `<img alt="${name}" src="${src}" width="22" height="22">`;
      return `<span title="${n}× ${name}">${image.repeat(count)}${n}×</span>`;
    })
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

export function prestigeSummary(rows, multi) {
  if (multi) {
    const gains = rows.map((row) => row.gain);
    const best = gains.indexOf(Math.max(...gains));
    const start = Math.max(0, Math.min(best - 1, rows.length - 3));
    const cards = rows.slice(start, start + 3).map((row, i) => {
      const { legs, gain, percent } = row;
      const label =
        legs.length === 1 ? "1 prestige" : legs.length + " prestiges";
      const peak = start + i === best ? ' class="prestige-best"' : "";
      return `<div${peak}><span>${label}</span><b>${displayNumber(gain)} SE</b><small>+${displayNumber(percent)}%</small></div>`;
    });
    return `<div class="preload-stats">${cards.join("")}</div>`;
  }
  const first = rows[0];
  const stats = [
    ["Collect", displayNumber(first.gain) + " SE"],
    ["SE & EB gain", "+" + displayNumber(first.percent) + "%"],
    ["After prestige", displayNumber(first.total) + " SE"],
  ];
  return `<div class="preload-stats">${stats.map(([label, amount]) => `<div><span>${label}</span><b>${amount}</b></div>`).join("")}</div>`;
}

export function prestigeOptions() {
  const seconds =
    state.prestigeDilithium && state.params.dilithiumSeconds > 600
      ? state.params.dilithiumSeconds
      : 600;
  return {
    seconds,
    swap: seconds > 600 ? DILITHIUM_SWAP_SECONDS : 0,
    runningPercent: state.prestigeRunning,
    rebuild: state.prestigeRebuild,
    event: state.prestigeEvent,
    calibration: state.prestigeCalibration,
  };
}

function rebuildControl(p) {
  const auto = prestigeRebuildSeconds(earningsBonus(p));
  const hint =
    state.prestigeRebuild == null
      ? "<span>Auto · EB</span>"
      : `<button type="button" class="prestige-auto" data-prestige-auto>Auto · ${auto}s</button>`;
  return `<div class="rebuild-control"><label>Rebuild (s) <input type="number" min="0" max="86400" step="1" data-prestige-rebuild placeholder="${auto}" value="${state.prestigeRebuild ?? ""}"></label>${hint}</div>`;
}

export function renderPrestigeEstimate() {
  const box = $("prestige-estimate");
  box.classList.toggle("hidden", state.goal !== "prestige");
  if (state.goal !== "prestige") return;
  const p = state.params;
  const settings = prestigeOptions();
  const { seconds: timer, swap } = settings;
  const rows = prestigeEstimates(p, state.result.items, settings);
  if (!rows?.length) {
    box.innerHTML =
      '<p class="muted">Load a profile with Soul Eggs to estimate a prestige.</p>';
    return;
  }
  const multi = p.multistige;
  const title = multi
    ? rows.length > 1
      ? `Compare 1–${rows.length} legs`
      : "Leg details"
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
    <div class="prestige-boosts">${prestigeRecipe(p.prestigeBoosts)}</div>
    <label>Event <select aria-label="Prestige event" data-prestige-event>
      ${[1, 2, 3, 4].map((n) => `<option value="${n}"${n === state.prestigeEvent ? " selected" : ""}>${n}×</option>`).join("")}
    </select></label></div>
    ${prestigeSummary(rows, multi)}
    ${multi ? '<div class="prestige-path-row"><button type="button" class="rebuild-path-open" data-open-rebuild-path aria-haspopup="dialog" aria-controls="rebuild-path-dialog">Rebuild path to Universe</button></div>' : ""}
    <details${open ? " open" : ""}><summary>${title} · ${clock(timer)}</summary>
      <div class="prestige-controls">${duration}
      ${multi ? rebuildControl(p) : ""}
      ${p.away ? "" : `<label>Running (%) <input type="number" required min="0" max="100" step="1" data-prestige-running value="${state.prestigeRunning}"></label>`}
      <span>Maxed Universe · 2× video · ${multi ? "Fresh legs" : p.away ? "Full habs" : "95% full"}${p.away ? " · Away" : " · " + displayNumber(rows[0].running) + "× avg"}${swap ? " · " + swap + "s swap" : ""}</span></div>
      ${multi ? comparison(rows) : ""}
    </details>
    ${multi && rows.length < 3 ? `<small>No time for ${rows.length + 1} prestiges after rebuilds.</small>` : ""}
    ${state.prestigeCalibration === 1 ? "" : `<small class="preload-calibration">Calibration: ${state.prestigeCalibration}× · Adjust in Settings</small>`}`;
}
