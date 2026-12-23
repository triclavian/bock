import {
  $,
  displayNumber,
  statIcon,
  numberMarkup,
  esc,
} from "../ui/display.js";
import { state } from "../browser/state.js";
import { defaultCardName } from "./completion-png.js";

import { earningsBonus } from "../domain/shared.js";

function ebTips() {
  const bonus = (factor) => "+" + displayNumber((factor - 1) * 100) + "%";
  return {
    prophecy: bonus((1 + state.profile.prophecyBase) ** state.profile.pe),
    truth:
      "Home EB/IHR " +
      bonus(1.01 ** (state.profile.te || 0)) +
      "\nPoV EB/IHR " +
      bonus(1.1 ** (state.profile.te || 0)),
  };
}
function statLabel(key, label) {
  if (key === "earnings")
    return '<a class="compare-soul" href="/guides/enlightenment-diamond#gusset-eb-table" target="_blank" rel="noopener" aria-label="Compare base EB with your Diamond target">Base EB ↗</a>';
  if (key === "soul") {
    const { pe, se, te } = state.profile;
    const fragment = new URLSearchParams({ pe, se });
    if (Number.isInteger(te)) fragment.set("te", te);
    return `<a class="compare-soul" href="/guides/soul-eggs#${esc(fragment.toString())}" target="_blank" rel="noopener" aria-label="Compare your Soul Eggs" title="Compare your Soul Eggs">Soul eggs ↗</a>`;
  }
  const short = { prophecy: "PE", truth: "TE", gold: "GE" }[key];
  return short
    ? `<span class="egg-label">${label}</span><abbr class="egg-code" title="${label}" aria-label="${label}">${short}</abbr>`
    : label;
}

function overallStats() {
  const eb = earningsBonus(state.profile);
  const stats = [
    ["soul", "Soul eggs", displayNumber(state.profile.se), state.profile.se],
    [
      "prophecy",
      "Prophecy eggs",
      displayNumber(state.profile.pe),
      state.profile.pe,
    ],
    [
      "truth",
      "Truth eggs",
      displayNumber(state.profile.te ?? 0),
      state.profile.te ?? 0,
    ],
    ["earnings", "Base EB", displayNumber(eb) + "%", eb],
    [
      "gold",
      "Golden eggs",
      displayNumber(state.profile.gold ?? 0),
      state.profile.gold ?? 0,
    ],
    [
      "prestige",
      "Prestiges",
      displayNumber(state.profile.prestiges ?? 0),
      state.profile.prestiges ?? 0,
    ],
  ];
  const tips = ebTips();
  $("overall-stats").innerHTML =
    stats
      .map(
        ([key, label, value, raw]) =>
          '<div class="stat" data-stat="' +
          key +
          '"' +
          (raw === 0 ? ' data-zero="true"' : "") +
          (tips[key]
            ? ' tabindex="0" aria-describedby="stat-tip-' + key + '"'
            : "") +
          '><div class="stat-label"' +
          (key === "earnings" ? ' title="Base earnings bonus"' : "") +
          ">" +
          statLabel(key, label) +
          '</div><div class="stat-value"><span class="stat-icon ' +
          (["gold", "prophecy"].includes(key) ? "secondary-accent" : "") +
          '">' +
          statIcon(key) +
          '</span><span class="stat-number">' +
          numberMarkup(value) +
          "</span></div>" +
          (tips[key]
            ? '<div class="stat-tooltip" role="tooltip" id="stat-tip-' +
              key +
              '">' +
              esc(tips[key]) +
              "</div>"
            : "") +
          "</div>",
      )
      .join("") + completionTile();
  renderCompletion();
}
function completionTile() {
  const c = state.profile.completion,
    value = c ? displayNumber(c.score) + "%" : "—";
  return (
    '<button type="button" class="stat completion-stat" id="completion-open" aria-haspopup="dialog" aria-label="Game completion ' +
    esc(value) +
    '" title="View milestone breakdown"><span class="stat-label">Completion <span aria-hidden="true">↗</span></span><span class="stat-value"><span class="stat-icon">' +
    statIcon("artifacts") +
    '</span><span class="stat-number">' +
    value +
    '</span></span><span class="completion-track" aria-hidden="true"><span style="width:' +
    (c?.score || 0) +
    '%"></span></span></button>'
  );
}
function completionRemaining(r) {
  if (r.key === "prophecy")
    return r.known
      ? displayNumber(r.total - r.done) + " PEs remaining"
      : "Tracked rewards";
  const labels = {
    artifacts: "Legendaries remaining",
    truth: "eggs to finish",
    trophies: "Diamond trophies left",
    research: "upgrades remaining",
    ships: "ships to finish",
    stones: "stone types remaining",
    colleggtibles: "eggs to finish",
  };
  return r.known ? r.remaining.length + " " + labels[r.key] : "Tracked goals";
}
function colleggtibleDetails(tiers) {
  const outstanding = tiers?.filter(({ tier }) => tier !== 4);
  if (!outstanding?.length) return "";
  return `<details><summary>Egg tiers</summary>
    <table class="completion-tiers"><thead><tr><th scope="col">Egg</th><th scope="col">Tier</th></tr></thead>
    <tbody>${outstanding.map(({ name, tier }) => `<tr><th scope="row">${esc(name)}</th><td>${tier == null ? "Unconfirmed" : tier + " / 4"}</td></tr>`).join("")}</tbody></table>
  </details>`;
}

let syncedNameProfile = null;
function renderCompletion() {
  const c = state.profile.completion;
  $("completion-value").textContent = c ? displayNumber(c.score) + "%" : "—";
  const exportBar = $("completion-export");
  if (exportBar) exportBar.classList.toggle("hidden", !c);
  if (state.profile !== syncedNameProfile) {
    syncedNameProfile = state.profile;
    const input = $("completion-card-name");
    if (input) input.value = defaultCardName(state.profile);
    const status = $("completion-export-status");
    if (status) status.textContent = "";
  }
  $("completion-breakdown").innerHTML = c
    ? c.rows
        .map((r) => {
          const colleggtibles = r.key === "colleggtibles";
          const tiers = colleggtibles ? c.colleggtibleTiers : null;
          const unconfirmed =
            tiers?.filter(({ tier }) => tier == null).length || 0;
          const percent =
            (colleggtibles && !r.known ? "≥" : "") +
            displayNumber(r.progress * 100) +
            "%";
          const count = displayNumber(r.done) + " / " + displayNumber(r.total);
          const note = r.known
            ? ""
            : `<p class="completion-missing">${unconfirmed ? unconfirmed + (unconfirmed === 1 ? " tier" : " tiers") + " unconfirmed" : "Data unavailable in this save."}</p>`;
          const details = !r.remaining.length
            ? '<p class="completion-done">Complete</p>'
            : colleggtibles
              ? colleggtibleDetails(tiers)
              : `<details><summary>${esc(completionRemaining(r))}</summary><p>${r.remaining.map(esc).join(" · ")}</p></details>`;
          return `<div class="completion-row"><div class="completion-row-head">
        <div><h3>${esc(r.name)}</h3><span>${count} ${colleggtibles && !r.known ? "confirmed maxed" : esc(r.unit)}</span></div>
        <div class="completion-row-score">
          ${colleggtibles ? '<span class="completion-score-label">Tier progress</span>' : ""}
          <b>${percent}</b>
          <small>${colleggtibles ? "Score weight · " + r.weight + "%" : r.weight + "% of score"}</small>
        </div>
        </div><div class="completion-track" aria-hidden="true"><span style="width:${r.progress * 100}%"></span></div>
        ${note}${details}</div>`;
        })
        .join("")
    : "<p>No milestone data in this save.</p>";
}
export { overallStats, renderCompletion };
