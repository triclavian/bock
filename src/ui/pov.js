import { renderPovPlanner } from "./pov-planner.js";
import { cachedPovAnalysis } from "../browser/analysis.js";
import { assetUrl } from "../asset-url.js";
import {
  approximateDurationMinutes,
  bonusPercent,
  durationMinutes,
  esc,
  eventTime,
  displayNumber,
  fmt,
  metricPair,
  $,
} from "./display.js";
import { state } from "../browser/state.js";
import { read, numeric } from "../farm.js";
import {
  POV_FACTS,
  pendingTruthEggs,
  passedTruthThresholds,
  isPov,
  shiftCost,
} from "../pov.js";
import { farmItems, farmStones } from "../browser/selectors.js";
// PoV presentation uses the existing saved-progress and growth calculations.
function povStat(label, value, sub, claim = false, action = false) {
  const tag = action ? "button" : "div";
  const attrs = action
    ? ' type="button" data-pov-shifts aria-haspopup="dialog" aria-controls="shift-budget-dialog"'
    : "";
  return `<${tag} class="pov-stat${claim ? " has-claim" : ""}${action ? " pov-shift-trigger" : ""}"${attrs}><span>${esc(label)}</span><b>${esc(value)}</b><small>${esc(sub)}</small></${tag}>`;
}
function povClock(minutes, now = Date.now() / 1000) {
  if (!Number.isFinite(minutes)) return "No delivery";
  if (approximateDurationMinutes(minutes)) return "";
  return eventTime(now + minutes * 60, now);
}
function povProgressRows() {
  const v = state.profile.virtue;
  const earned = read(v, "eovEarned", "eov_earned", null);
  const delivered = read(v, "eggsDelivered", "eggs_delivered", null);
  const known = Array.isArray(earned) && Array.isArray(delivered);
  return {
    known,
    rows: POV_FACTS.eggs.map((egg, i) => ({
      ...egg,
      locked: Math.max(0, numeric(earned?.[i])),
      delivered: Math.max(0, numeric(delivered?.[i])),
      pending: pendingTruthEggs(
        numeric(delivered?.[i]),
        Math.max(0, numeric(earned?.[i])),
      ),
    })),
  };
}
function povEggTiles(rows, known = true, currentId = null) {
  return (
    '<div class="pov-eggs">' +
    rows
      .map((r) => {
        const delivered = r.estimatedDelivered ?? r.delivered;
        const count = Math.max(r.locked, passedTruthThresholds(delivered));
        const next = POV_FACTS.thresholds[count];
        const percent = next ? Math.min(100, (100 * delivered) / next) : 100;
        const pending = r.estimatedPending ?? r.pending;
        return `<article class="pov-egg${r.id === currentId ? " is-current" : ""}">
      <div class="pov-egg-heading"><img src="${assetUrl(`/assets/egg_${r.name.toLowerCase()}.png`)}" alt="" width="36" height="40"><div><h3>${esc(r.name)}</h3><small class="pov-purpose">${esc(r.purpose)}</small></div></div>
      <div class="pov-egg-count">${known ? displayNumber(r.locked) : "—"}<small> / ${POV_FACTS.thresholds.length}</small>${known && pending > 0 ? `<span class="pov-ready">+${displayNumber(pending)}${r.estimatedPending !== undefined && pending !== r.pending ? " est." : ""}</span>` : ""}</div>
      <div class="pov-progress" role="progressbar" aria-label="${esc(r.name)} progress toward next Truth Egg" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${known ? percent : 0}"><span style="width:${known ? percent : 0}%"></span></div>
      <div class="pov-egg-target"><span>${known ? (next ? displayNumber(delivered) + " of " + displayNumber(next) : "Complete") : "—"}</span>${known && next ? `<b>TE ${count + 1} · ${fmt(percent)}%</b>` : ""}</div>
    </article>`;
      })
      .join("") +
    "</div>"
  );
}
function truthEggStat(label, count, claim = false) {
  const value =
    count == null
      ? "—"
      : (claim && count > 0 ? "+" : "") + displayNumber(count);
  const bonuses =
    !claim || !count
      ? ""
      : `<small>PoV EB &amp; IHR <strong>${bonusPercent(1.1 ** count)}</strong> · Home EB &amp; IHR <strong>${bonusPercent(1.01 ** count)}</strong></small>`;
  return `<div class="pov-stat${claim && count > 0 ? " has-claim" : ""}"><span>${esc(label)}</span><b>${esc(value)}</b>${bonuses}</div>`;
}
const forecastKey = "pov-te-forecast";
let forecastAway = false;
try {
  forecastAway = localStorage.getItem(forecastKey) === "away";
} catch {
  // The selector still works for the current page without browser storage.
}

export function setForecastAway(away) {
  forecastAway = away;
  try {
    localStorage.setItem(forecastKey, away ? "away" : "here");
  } catch {
    // Browser storage is optional.
  }
}
function povTargets(a) {
  if (!a.targets.length)
    return (
      '<p class="muted">All ' +
      POV_FACTS.thresholds.length +
      " thresholds reached on this egg.</p>"
    );
  const moreOpen = document.querySelector?.("#pov-content .pov-more")?.open;
  const cutoff = a.targets.findIndex((t) => t.minutes >= 7 * 24 * 60);
  const visible = cutoff === -1 ? a.targets.length : cutoff;
  const now = Date.now() / 1000;
  const rows = a.targets.slice(0, visible + 2).map((t, i) => {
    const count = a.pendingEstimate + i + 1;
    const percent = Math.min(100, (100 * (t.target - t.remaining)) / t.target);
    const needsSilo = a.away && !a.siloMinutes;
    const clock = needsSilo ? "" : povClock(t.minutes, now);
    return `<div class="pov-target${i === 0 ? " is-next" : ""}"><div class="pov-target-progress"><b>TE ${t.te}</b><small>${displayNumber(t.target)} eggs</small><div class="pov-progress"><span style="width:${percent}%"></span></div><small>${displayNumber(t.remaining)} to go</small></div><div class="pov-target-time"><b>${needsSilo ? "Needs a silo" : durationMinutes(t.minutes)}</b>${clock ? `<small>${esc(clock)}</small>` : ""}</div><div class="pov-target-claim"><small>On prestige</small><b>+${displayNumber(count)} TEs</b><span>PoV EB & IHR ${bonusPercent(1.1 ** count)} · Home EB & IHR ${bonusPercent(1.01 ** count)}</span></div></div>`;
  });
  return (
    '<section class="pov-targets"><div class="pov-target-heading"><h3>Truth Egg forecast</h3></div>' +
    (visible
      ? rows.slice(0, visible).join("")
      : '<p class="muted">None due in the next 7 days.</p>') +
    (visible < rows.length
      ? '<details class="pov-more"' +
        (moreOpen ? " open" : "") +
        "><summary>Later · " +
        (rows.length - visible) +
        "</summary>" +
        rows.slice(visible).join("") +
        "</details>"
      : "") +
    `<div class="pov-eta-note"><label>Forecast <select data-forecast-mode><option value="here"${a.away ? "" : " selected"}>Here</option><option value="away"${a.away ? " selected" : ""}>Away</option></select></label><small>Current upgrades · No fueling</small></div></section>`
  );
}
function renderShiftStats(locked = null, pending = null, active = false) {
  const profile = state.profile;
  const saved = read(profile.virtue, "shiftCount", "shift_count", null);
  const total = saved == null ? null : numeric(saved);
  const ascension = active
    ? (profile.ascensionShifts ?? (total === 0 ? 0 : null))
    : null;
  const shifts = [];
  if (locked !== null && pending !== null) {
    if (ascension > 0) {
      shifts.push(
        metricPair(
          "TE/shift this ascension",
          fmt(pending / ascension),
          "Saved Truth Eggs to claim per shift this ascension",
        ),
      );
    } else if (total > 0) {
      shifts.push(
        metricPair(
          "TE/shift overall",
          fmt((locked + pending) / total),
          "Locked and pending Truth Eggs per total shift",
        ),
      );
    }
  }
  if (ascension !== null)
    shifts.push(metricPair("Shifts this ascension", displayNumber(ascension)));
  if (total !== null)
    shifts.push(metricPair("Total shifts", displayNumber(total)));
  $("pov-shifts").innerHTML = shifts.join("");
  return total !== null;
}

function renderPoV(farm) {
  renderPovPlanner(isPov(farm) ? farm : null, state.profile);
  $("pov-panel").classList.toggle("hidden", !isPov(farm));
  if (!isPov(farm)) return;
  if (farm.snapshotOnly) {
    renderPoVProgress();
    return;
  }
  $("pov-caption").textContent = "";
  const a = cachedPovAnalysis(
    farm,
    state.profile,
    {
      away: forecastAway,
      available: farmItems(farm),
      stonePool: farmStones(farm),
    },
    Math.floor(Date.now() / 30000),
  );
  if (a.missing) {
    renderShiftStats(null, null, true);
    $("pov-content").innerHTML =
      '<div class="empty-state">Virtue progress missing. Sync and reload.</div>';
    return;
  }

  const hasShiftCount = renderShiftStats(a.locked, a.pending, true);
  const summary =
    truthEggStat("Locked Truth Eggs", a.locked) +
    truthEggStat(
      a.pending ? "TE ready to claim" : "TE on prestige",
      a.pending,
      true,
    ) +
    povStat(
      "Next shift",
      displayNumber(a.nextShift) + " SE",
      a.shiftPercent === null
        ? "No Soul Eggs"
        : fmt(a.shiftPercent) +
            "% of SE" +
            (a.affordable ? "" : " · not enough"),
      false,
      hasShiftCount,
    );
  const weaknesses = a.weaknesses.length
    ? `<section class="pov-weaknesses"><h3>Suggested sets</h3><ul class="pov-actions">
        ${a.weaknesses
          .map(
            (w) => `<li class="pov-action">
          <b>${esc(w.name)}</b>
          <dl class="metric-pairs">
            ${metricPair("Time saved", durationMinutes(w.saving))}
            ${metricPair("ETA reduction", fmt(w.percent) + "%")}
          </dl>
          <button type="button" data-pov-goal="${esc(w.goal)}">View set</button>
        </li>`,
          )
          .join("")}
      </ul></section>`
    : "";

  $("pov-content").innerHTML =
    '<div class="pov-summary pov-active-summary">' +
    summary +
    "</div>" +
    povTargets(a) +
    povEggTiles(a.rows, true, farm.eggId) +
    weaknesses +
    (!farm.equipmentKnown
      ? '<div class="pov-assumptions">Equipped artifacts unknown.</div>'
      : "");
}
function renderPoVProgress() {
  const { known, rows } = povProgressRows();
  $("pov-caption").textContent = known ? "Saved progress" : "No saved progress";
  const locked = rows.reduce((n, r) => n + r.locked, 0),
    pending = rows.reduce((n, r) => n + r.pending, 0);
  renderShiftStats(known ? locked : null, known ? pending : null);
  if (!known) {
    $("pov-content").innerHTML =
      '<p class="pov-note">Sync after playing Path of Virtue to see your progress.</p>';
    return;
  }
  const cost = shiftCost(
    state.profile.se,
    numeric(read(state.profile.virtue, "shiftCount", "shift_count")),
  );
  const summary =
    truthEggStat("Locked Truth Eggs", locked) +
    truthEggStat(
      pending ? "TE ready to claim" : "TE on prestige",
      pending,
      true,
    ) +
    povStat(
      "Next shift",
      displayNumber(cost) + " SE",
      state.profile.se > 0
        ? fmt((100 * cost) / state.profile.se) + "% of SE"
        : "",
      false,
      read(state.profile.virtue, "shiftCount", "shift_count", null) !== null,
    );
  $("pov-content").innerHTML =
    '<div class="pov-summary pov-active-summary">' +
    summary +
    "</div>" +
    povEggTiles(rows);
}

export {
  povStat,
  povClock,
  povProgressRows,
  povEggTiles,
  povTargets,
  renderPoV,
  renderPoVProgress,
};
