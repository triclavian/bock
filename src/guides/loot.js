import { farmSource } from "./farm-source.js";
import {
  MISSION_SLOTS,
  lootOdds,
  missionAt,
  targetCandidates,
} from "../domain/guide-loot.js";
import { assetUrl } from "../ui/asset-url.js";
import { esc } from "../ui/display.js";

const launchCounts = [1, 3, 10, 30, 100];
const rarities = ["Common", "Rare", "Epic", "Legendary"];
const durationNames = ["Short", "Standard", "Extended"];
const DAYS_PER_MONTH = 365.25 / 12;
const DAYS_PER_YEAR = 365.25;
const shipIcons = {
  CHICKEN_ONE: "chicken_1",
  CHICKEN_NINE: "chicken_9",
  CHICKEN_HEAVY: "chicken_heavy",
  BCR: "bcr",
  MILLENIUM_CHICKEN: "millenium_chicken",
  CORELLIHEN_CORVETTE: "corellihen_corvette",
  GALEGGTICA: "galeggtica",
  CHICKFIANT: "defihent",
  VOYEGGER: "voyegger",
  HENERPRISE: "henerprise",
  ATREGGIES: "atreggies",
};
const num = (n) => n.toLocaleString("en-US");
function percent(p) {
  const v = p * 100;
  if (v >= 99.95) return ">99.9%";
  if (v < 0.001) return "<0.001%";
  return Number(v.toFixed(v >= 10 ? 1 : v >= 1 ? 2 : 3)) + "%";
}
function formatRateValue(n) {
  if (n >= 100) return Math.round(n).toLocaleString("en-US");
  if (n >= 1) return Number(n.toFixed(1)).toLocaleString("en-US");
  if (n >= 0.01) return n.toFixed(2);
  return "<0.01";
}
function formatSpan(days) {
  if (days < 44.5) {
    const v = days >= 10 ? Math.round(days) : Number(days.toFixed(1));
    return `${v} ${v === 1 ? "day" : "days"}`;
  }
  const months = days / DAYS_PER_MONTH;
  if (months < 24) {
    const v = months >= 10 ? Math.round(months) : Number(months.toFixed(1));
    return `${v} mo`;
  }
  const years = days / DAYS_PER_YEAR;
  const v =
    years >= 10
      ? Math.round(years).toLocaleString("en-US")
      : Number(years.toFixed(1));
  return `${v} yr`;
}
function formatFlight(seconds) {
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h < 24) return h < 20 && m ? `${h}h ${m}m` : `${h}h`;
  const d = Math.floor(h / 24);
  const rh = h % 24;
  return rh ? `${d}d ${rh}h` : `${d}d`;
}
function segments(name, values, label) {
  return `<div class="loot-switch" role="group" aria-label="${label}">${values.map((n) => `<button data-choice="${name}" value="${n}">${name === "tier" ? "T" : ""}${n}</button>`).join("")}</div>`;
}
function controls(data) {
  return `<div class="loot-fields">
 <label>Ship<select name="ship">${data.ships
   .map((s, i) => `<option value="${i}">${esc(s.name)}</option>`)
   .reverse()
   .join("")}</select></label>
 <label>Mission<select name="duration"><option value="2">Extended</option><option value="1">Standard</option><option value="0">Short</option></select></label>
 <label>Zero-G level<select name="research">${Array.from({ length: 11 }, (_, i) => `<option value="${10 - i}">${10 - i} (+${(10 - i) * 5}%)</option>`).join("")}</select></label>
 </div>
 <div class="loot-options">
 <label><input name="target" type="checkbox"> Target each row</label>
 <span id="loot-cap"></span>
 </div>
 <div id="loot-note"></div>
 <div class="loot-toolbar">
 <div>Tier${segments("tier", [1, 2, 3, 4], "Tier")}</div>
 <div>Launches${segments("launches", launchCounts, "Launches")}</div>
 </div>
 <div id="loot-hint"></div>
 <div class="loot-results">
 <div class="loot-stars">
 <div id="loot-scale"></div>
 <input type="range" min="0" step="1" name="stars" aria-label="Ship stars">
 </div>
 <table></table>
 </div>
 <div class="loot-method">Odds assume independent drops, fitted to post-March 2025 <a href="https://github.com/wasmegg-carpet/egg/tree/${esc(data.revision)}/wasmegg/artifact-explorer/data">wasmegg drop data</a> and <a href="https://github.com/wasmegg-carpet/egg/tree/${esc(data.revision)}/wasmegg/_common/eiafx">quality tables</a> · Retrieved ${esc(data.retrieved)}</div>`;
}
function starOptions(max, selected) {
  return Array.from(
    { length: max + 1 },
    (_, i) =>
      `<option value="${i}"${i === selected ? " selected" : ""}>${i}★</option>`,
  ).join("");
}
function targetShell(data) {
  const groups = [
    ["Materials", (a) => a.material],
    ["Artifacts", (a) => !a.material && !a.stone],
    ["Stones", (a) => a.stone],
  ];
  const itemOptions = groups
    .map(
      ([label, match]) =>
        `<optgroup label="${label}">${data.artifacts
          .map((a, i) =>
            match(a) ? `<option value="${i}">${esc(a.name)}</option>` : "",
          )
          .join("")}</optgroup>`,
    )
    .join("");
  const fleetShips = data.ships
    .map((s, i) => ({ s, i, max: s.voyages[2].maxStars }))
    .filter((entry) => entry.max > 0)
    .reverse()
    .map(
      ({ s, i, max }) =>
        `<label class="target-fleet-ship"><span>${esc(s.name)}</span><select data-fleet-stars="${i}" aria-label="${esc(s.name)} stars">${starOptions(max, 0)}</select></label>`,
    )
    .join("");
  return `<div class="target-picker">
 <label class="target-item-field">Target<div class="target-item-wrap"><img id="target-item-icon" alt=""><select name="goalItem">${itemOptions}</select></div></label>
 <div id="target-tiers"></div>
 <div id="target-rarities"></div>
 </div>
 <div id="target-results" aria-live="polite"></div>
 <div class="target-foot" id="target-foot"></div>
 <details class="target-fleet">
 <summary>Ship stars &amp; research</summary>
 <div class="target-fleet-body">
 <div class="target-fleet-research">
 <label>Zero-G level<select name="targetResearch">${Array.from({ length: 11 }, (_, i) => `<option value="${10 - i}">${10 - i} (+${(10 - i) * 5}%)</option>`).join("")}</select></label>
 <label>FTL Drive<select name="ftl">${Array.from({ length: 61 }, (_, i) => `<option value="${60 - i}">${60 - i} (−${60 - i}%)</option>`).join("")}</select></label>
 </div>
 <div class="target-fleet-ships">${fleetShips}</div>
 </div>
 </details>`;
}
// Both views use the same absolute 0–100% scale, even for very rare drops.
function expected(n) {
  if (n >= 100) return Math.round(n).toLocaleString("en-US");
  if (n >= 10) return Number(n.toFixed(1)).toLocaleString("en-US");
  if (n >= 0.01) return String(Number(n.toFixed(2)));
  return "<0.01";
}
function probabilityBar(chance, cls = "") {
  return `<i class="loot-track${cls ? " " + cls : ""}" aria-hidden="true" style="--chance:${chance}"></i>`;
}
function metricCells(p, launches) {
  if (p.reason)
    return `<span class="loot-metric-reason">${esc(p.reason)}</span>`;
  const avgLabel = launches === 1 ? "avg / launch" : `avg in ${launches}`;
  return `<span><b>${esc(percent(p.single))}</b> / launch</span><span><b>${esc(expected(p.expected))}</b> ${avgLabel}</span><span><b>${num(p.median)}</b> for 50%</span>`;
}
function chart(data, state, row, r) {
  const artifact = data.artifacts[row];
  const canTarget = data.ships[state.ship].canTarget;
  const mission = missionAt(data, state);
  const idx = launchCounts.indexOf(state.launches);
  const uPoints = launchCounts.map((launches) =>
    lootOdds(
      { ...mission, target: false, launches },
      artifact,
      row,
      state.tier,
      r,
    ),
  );
  const tPoints = canTarget
    ? launchCounts.map((launches) =>
        lootOdds(
          { ...mission, target: true, launches },
          artifact,
          row,
          state.tier,
          r,
        ),
      )
    : null;
  const activePoints = mission.target ? tPoints : uPoints;
  const current = activePoints[idx];
  const item = artifact.tiers[state.tier - 1];
  const label =
    artifact.material || artifact.stone
      ? `T${state.tier} ${esc(artifact.name)}${artifact.stone && state.tier === 1 ? " Fragment" : ""}`
      : `T${state.tier}${rarities[r][0]} ${esc(artifact.name)}`;
  const hasAny = canTarget
    ? !uPoints[idx].reason || !tPoints[idx].reason
    : !current.reason;
  const chartHtml = !hasAny
    ? ""
    : canTarget
      ? `<div class="loot-legend" aria-hidden="true"><span class="is-untargeted">Untargeted</span><span class="is-targeted">Targeted</span></div>
 <div class="loot-chart is-paired" role="group" aria-label="Chance of at least one by number of launches">${launchCounts
   .map((launches, i) => {
     const u = uPoints[i];
     const t = tPoints[i];
     const uVal = u.reason ? "—" : percent(u.chance);
     const tVal = t.reason ? "—" : percent(t.chance);
     return `<button data-choice="launches" value="${launches}" aria-pressed="${launches === state.launches}" aria-label="${launches} launch${launches === 1 ? "" : "es"}: untargeted ${esc(u.reason || uVal)}, targeted ${esc(t.reason || tVal)}">
 <span class="loot-vals"><span class="loot-val-u">${esc(uVal)}</span><span class="loot-val-t">${esc(tVal)}</span></span>
 <span class="loot-bars">${probabilityBar(u.reason ? 0 : u.chance, "is-untargeted")}${probabilityBar(t.reason ? 0 : t.chance, "is-targeted")}</span>${launches}</button>`;
   })
   .join("")}</div>`
      : `<div class="loot-chart" role="group" aria-label="Chance of at least one by number of launches">${uPoints
          .map((p, i) => {
            const launches = launchCounts[i];
            const value = esc(percent(p.chance));
            return `<button data-choice="launches" value="${launches}" aria-pressed="${launches === state.launches}" aria-label="${launches} launch${launches === 1 ? "" : "es"}, ${value}">
 <span>${value}</span>${probabilityBar(p.chance)}${launches}</button>`;
          })
          .join("")}</div>`;
  const metricsHtml = canTarget
    ? `<div class="loot-metrics-rows">
 <div class="loot-metric-row${!mission.target ? " is-active" : ""}"><span class="loot-mode is-untargeted">Untargeted</span>${metricCells(uPoints[idx], state.launches)}</div>
 <div class="loot-metric-row${mission.target ? " is-active" : ""}"><span class="loot-mode is-targeted">Targeted</span>${metricCells(tPoints[idx], state.launches)}</div>
 </div>`
    : `<div class="loot-metrics">${metricCells(current, state.launches)}</div>`;
  const rateParts = canTarget
    ? [
        uPoints[idx].rate
          ? `Untargeted ${esc(percent(uPoints[idx].rate))}`
          : null,
        tPoints[idx].rate
          ? `Targeted ${esc(percent(tPoints[idx].rate))}`
          : null,
      ].filter(Boolean)
    : current.rate
      ? [esc(percent(current.rate))]
      : [];
  const rateLine = rateParts.length
    ? `Est. ${rateParts.join(" · ")} per item`
    : "Out of range";
  return `<div class="loot-detail rarity-${r}" data-mode="${mission.target ? "targeted" : "untargeted"}">
 <div class="loot-line"><strong>${label} · Odds by launch count</strong><button data-close="${row}-${r}" aria-label="Close chart">×</button></div>
 ${chartHtml}
 ${metricsHtml}
 <div>${rateLine} · Quality ${item.quality} · Ship max ${mission.maxQuality}</div>
 </div>`;
}

function table(data, state, selected) {
  const mission = missionAt(data, state);
  const canTarget = data.ships[state.ship].canTarget;
  const columns = rarities.slice(0, [0, 1, 3, 4, 4][state.tier]);
  const rows = data.artifacts.map((a, i) =>
    a.tiers[state.tier - 1]
      ? columns.map((_, r) => lootOdds(mission, a, i, state.tier, r))
      : null,
  );
  return `<thead><tr><th scope="col">Item</th>${columns.map((name, r) => `<th scope="col" class="rarity-${r}">${name}</th>`).join("")}</tr></thead>
 <tbody>${rows
   .map((row, i) => {
     if (!row) return "";
     const a = data.artifacts[i];
     const image = assetUrl("/assets/" + a.tiers[state.tier - 1].icon);
     const reason = row[0].reason;
     const altAvailable =
       Boolean(reason && canTarget) &&
       !lootOdds({ ...mission, target: !mission.target }, a, i, state.tier, 0)
         .reason;
     const cells = reason
       ? `<td colspan="${columns.length}">${
           altAvailable
             ? `<button class="loot-reason-btn" data-odd="${i}-0" aria-expanded="${selected === i + "-0"}" aria-label="${esc(a.name)}: ${esc(reason)}, compare with ${mission.target ? "untargeted" : "targeted"}">${esc(reason)}</button>`
             : esc(reason)
         }</td>`
       : row
           .map((p, r) => {
             if (p.reason === "No such rarity")
               return '<td aria-label="No such rarity">—</td>';
             const value = p.reason ? "···" : percent(p.chance);
             return `<td><button class="rarity-${r}" data-odd="${i}-${r}" aria-expanded="${selected === i + "-" + r}" aria-label="${esc(a.name)} ${columns[r]}, ${esc(p.reason || value)}">${esc(value)}
 ${p.reason ? "" : probabilityBar(p.chance)}</button></td>`;
           })
           .join("");
     return `<tr><th scope="row"><div><img src="${esc(image)}" alt="">${esc(a.name)}</div></th>${cells}</tr>${selected?.startsWith(i + "-") ? `<tr><td colspan="${columns.length + 1}">${chart(data, state, i, Number(selected.split("-")[1]))}</td></tr>` : ""}`;
   })
   .join("")}</tbody>`;
}

function mountTimeline(panel, row, isBest) {
  // All ships return together. Round up to the first fleet return reaching each threshold.
  const logMiss = MISSION_SLOTS * row.capacity * Math.log1p(-row.rate);
  const returnsFor = (p) =>
    Math.max(1, Math.ceil(Math.log1p(-p / 100) / logMiss));
  const chance = (n) => (n ? -Math.expm1(n * logMiss) : 0);
  const time = (n) => {
    const seconds = n * row.seconds;
    return seconds < 86400
      ? formatFlight(seconds)
      : formatSpan(seconds / 86400);
  };
  const max = 4 * Math.ceil(returnsFor(99) / 4);
  // Bound SVG size even for extremely rare drops.
  const samples = Math.min(max, 240);
  let path = "M0 100";
  for (let i = 1; i <= samples; i++) {
    const x = ((100 * i) / samples).toFixed(3);
    const y = (100 * (1 - chance((max * i) / samples))).toFixed(3);
    path += max <= samples ? `H${x}V${y}` : `L${x} ${y}`;
  }
  function marker(n, label) {
    return `<span class="target-marker" style="left:${(100 * n) / max}%;height:${100 * chance(n)}%"><span>${label} · ${time(n)}</span></span>`;
  }
  // Mark the first return with one expected drop, distinct from the median.
  const average = Math.ceil(1 / (MISSION_SLOTS * row.perLaunch));
  const markers =
    max >= 100
      ? marker(returnsFor(50), "50%") +
        marker(average, `Avg ${Math.round(100 * chance(average))}%`)
      : "";
  panel.innerHTML = `<div class="target-chance-head">
    <div><strong></strong> <span></span></div>
    <div class="target-presets">${[50, 75, 90, 95].map((p) => `<button type="button" value="${p}" aria-label="At least ${p}% chance">${p}%</button>`).join("")}</div>
  </div>
  <div class="target-time">
    <div class="target-plot" aria-hidden="true">
      ${[100, 50, 0].map((p) => `<div class="target-grid" style="bottom:${p}%"><span>${p}%</span></div>`).join("")}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d="${path} V100 Z" fill="currentColor" opacity=".1"/>
        <path d="${path}" fill="none" stroke="currentColor" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
      </svg>
      ${markers}<i></i>
    </div>
    <input type="range" min="0" max="${max}" step="1" aria-label="Time flying ${esc(row.shipName)}">
    <div class="target-ticks">${[0, 1, 2, 3, 4].map((i) => `<span>${i ? time((max * i) / 4) : 0}</span>`).join("")}</div>
  </div>
  <div class="target-caption"><span>Chance of at least one drop</span>${isBest ? "" : `<span>Speed vs. #1 · ${Number(row.share.toFixed(2))}×</span>`}</div>`;
  const slider = panel.querySelector("input");
  const buttons = panel.querySelectorAll("button");
  function update(n, preset) {
    const p = chance(n);
    const label = `${n ? percent(p) : "0%"} chance in ${n ? time(n) : "0m"}`;
    const count = `${num(n * MISSION_SLOTS)} launches`;
    slider.value = String(n);
    slider.setAttribute("aria-valuetext", `${label}, ${count}`);
    panel.querySelector("strong").textContent = label;
    panel.querySelector(".target-chance-head span").textContent = count;
    panel.style.setProperty("--elapsed", `${(100 * n) / max}%`);
    panel.style.setProperty("--chance", `${100 * p}%`);
    for (const button of buttons)
      button.setAttribute("aria-pressed", String(button.value === preset));
  }
  slider.addEventListener("input", () => update(Number(slider.value)));
  for (const button of buttons)
    button.addEventListener("click", () =>
      update(returnsFor(Number(button.value)), button.value),
    );
  update(returnsFor(90), "90");
}

function targetResultsHtml(data, state, result) {
  if (result.status === "craft-only") {
    return '<div class="target-empty">Craft only — does not drop from ships.</div>';
  }
  if (result.status === "unflown") {
    return '<div class="target-empty">No drops from ships flown so far.</div>';
  }
  if (result.status === "needs-stars") {
    const hint = result.unlock
      ? ` Unlocks at ${result.unlock.stars}★ ${durationNames[result.unlock.duration]} ${esc(result.unlock.shipName)}.`
      : "";
    return `<div class="target-empty"><span>No drops at current ship stars.${hint}</span><button type="button" class="target-action-btn" data-target-max>Preview max ★</button></div>`;
  }
  if (!result.rows.length) {
    return '<div class="target-empty">No ship drops available for this item.</div>';
  }
  const { mode, rows } = result;
  return `<ol class="target-list rarity-${state.goalRarity}" data-mode="${mode}">${rows
    .map((row, idx) => {
      const ship = data.ships[row.ship];
      const iconFile = shipIcons[row.shipKey];
      const iconHtml = iconFile
        ? `<img class="target-ship-icon" src="${esc(assetUrl("/assets/afx_ship_" + iconFile + ".png"))}" alt="">`
        : "";
      const primary =
        mode === "per-day"
          ? `${formatRateValue(row.perDay)} / day`
          : mode === "per-week"
            ? `${formatRateValue(row.perDay * 7)} / wk`
            : `${formatSpan(row.daysPerItem)} / drop`;
      const secondary =
        mode === "per-item"
          ? `${num(Math.max(1, Math.round(1 / row.single)))} launches · 50% in ${formatSpan(row.medianDays)}`
          : `${expected(row.perLaunch)} / launch · ${formatFlight(row.seconds)}`;
      const starControl =
        row.maxStars > 0
          ? `<select class="target-star-select" data-ship-stars="${row.ship}" data-row-idx="${idx}" aria-label="${esc(row.shipName)} stars">${starOptions(row.maxStars, row.stars)}</select>`
          : "";
      const modeTag = ship.canTarget
        ? `<span class="loot-mode ${row.target ? "is-targeted" : "is-untargeted"}">${row.target ? "Targeted" : "Untargeted"}</span>`
        : "";
      return `<li data-index="${idx}" class="target-row${idx === 0 ? " is-best" : ""}">
 <div class="target-summary">
 <span class="target-rank" aria-hidden="true">${idx + 1}</span>
 ${iconHtml}
 <div class="target-ship">
  <div class="target-ship-head"><strong>${esc(row.shipName)}</strong>${starControl}</div>
  <div class="target-meta"><span>${durationNames[row.duration]}</span>${modeTag}${row.ship > state.flownThrough ? "<span>Unflown</span>" : ""}</div>
 </div>
 <div class="target-stat">
  <strong class="target-rate">${esc(primary)}</strong>
  <span class="target-sub">${esc(secondary)}</span>
 </div>
 <button type="button" class="target-toggle" aria-label="Drop chance over time for ${esc(row.shipName)}, ${durationNames[row.duration]}, ${row.target ? "targeted" : "untargeted"}" aria-expanded="false" aria-controls="target-time-${idx}">▸</button>
 ${probabilityBar(row.share, "target-bar")}
 </div>
 <div class="target-timeline" id="target-time-${idx}" hidden></div>
</li>`;
    })
    .join("")}</ol>`;
}

export function renderLoot(root, data, farm, targetRoot = null) {
  const maxStarsFor = (ship) => data.ships[ship].voyages[2].maxStars;
  const savedStars = (ship) =>
    Math.min(maxStarsFor(ship), farm ? (farm.stars[ship] ?? 0) : 5);
  const savedResearch = farm?.research ?? 10;
  const savedFtl = farm?.ftl ?? 60;
  const initialShip = farm ? (farm.ship ?? 0) : 10;
  const goldIndex = Math.max(
    0,
    data.artifacts.findIndex((a) => a.id === 17),
  );
  const query =
    typeof location !== "undefined"
      ? new URLSearchParams(location.search)
      : null;
  const reqId = query?.has("item") ? Number(query.get("item")) : NaN;
  const reqTier = query?.has("tier") ? Number(query.get("tier")) : NaN;
  const reqIndex = Number.isInteger(reqId)
    ? data.artifacts.findIndex((a) => a.id === reqId)
    : -1;
  const initialGoal = reqIndex >= 0 ? reqIndex : goldIndex;
  const initialGoalTier =
    reqIndex >= 0 && Number.isInteger(reqTier)
      ? Math.max(1, Math.min(data.artifacts[initialGoal].tiers.length, reqTier))
      : Math.min(3, data.artifacts[initialGoal].tiers.length);
  const state = {
    ship: initialShip,
    flownThrough: farm ? (farm.ship ?? -1) : data.ships.length - 1,
    includeUnflown: false,
    starsByShip: data.ships.map((_, i) => savedStars(i)),
    stars: savedStars(initialShip),
    research: savedResearch,
    ftl: savedFtl,
    duration: 2,
    tier: 4,
    launches: 3,
    target: false,
    goalItem: initialGoal,
    goalTier: initialGoalTier,
    goalRarity: 0,
  };
  let selected = null;
  root.innerHTML = farmSource("loot", farm, true) + controls(data);
  const find = (q) => root.querySelector(q);
  find('[name="ship"]').value = String(state.ship);
  find('[name="research"]').value = String(state.research);
  const slider = find('[name="stars"]');

  if (targetRoot) {
    targetRoot.innerHTML = targetShell(data);
    targetRoot.querySelector('[name="goalItem"]').value = String(
      state.goalItem,
    );
  }
  const tFind = (q) => targetRoot?.querySelector(q);

  const matchesFarm = () =>
    Boolean(farm) &&
    !state.includeUnflown &&
    state.research === savedResearch &&
    state.ftl === savedFtl &&
    data.ships.every((_, i) => state.starsByShip[i] === savedStars(i));
  const allMaxStars = () =>
    data.ships.every((_, i) => state.starsByShip[i] === maxStarsFor(i));

  function syncGoalBounds() {
    const art = data.artifacts[state.goalItem];
    state.goalTier = Math.max(1, Math.min(art.tiers.length, state.goalTier));
    const item = art.tiers[state.goalTier - 1];
    if (!item.rarities.includes(state.goalRarity)) {
      state.goalRarity =
        item.rarities.filter((r) => r <= state.goalRarity).at(-1) ??
        item.rarities[0];
    }
  }

  function restoreFarm() {
    if (!farm) return;
    state.starsByShip = data.ships.map((_, i) => savedStars(i));
    state.stars = state.starsByShip[state.ship];
    state.includeUnflown = false;
    state.research = savedResearch;
    state.ftl = savedFtl;
    find('[name="research"]').value = String(state.research);
  }

  function setMaxAllStars() {
    state.includeUnflown = state.flownThrough < data.ships.length - 1;
    state.starsByShip = data.ships.map((_, i) => maxStarsFor(i));
    state.stars = state.starsByShip[state.ship];
  }

  let targetRows;
  function drawTarget() {
    if (!targetRoot) return;
    syncGoalBounds();
    const doc = targetRoot.ownerDocument;
    const active = doc.activeElement;
    const activeRowShip = active?.dataset?.shipStars;
    const activeRowIdx = active?.dataset?.rowIdx;
    const activeGoalTier = active?.dataset?.targetTier;
    const activeGoalRarity = active?.dataset?.targetRarity;
    const activeMax = active?.hasAttribute("data-target-max");
    const activeReset = active?.hasAttribute("data-target-reset");

    const art = data.artifacts[state.goalItem];
    const item = art.tiers[state.goalTier - 1];
    const icon = tFind("#target-item-icon");
    if (icon) icon.src = assetUrl("/assets/" + item.icon);
    tFind('[name="goalItem"]').value = String(state.goalItem);
    tFind('[name="targetResearch"]').value = String(state.research);
    tFind('[name="ftl"]').value = String(state.ftl);
    for (const sel of targetRoot.querySelectorAll("[data-fleet-stars]")) {
      const s = Number(sel.dataset.fleetStars);
      sel.value = String(state.starsByShip[s]);
    }

    const tiersEl = tFind("#target-tiers");
    tiersEl.innerHTML = `<div class="target-group-label">Tier<div class="loot-switch" role="group" aria-label="Target tier">${art.tiers
      .map(
        (_, i) =>
          `<button type="button" data-target-tier="${i + 1}" aria-pressed="${state.goalTier === i + 1}">T${i + 1}</button>`,
      )
      .join("")}</div></div>`;

    const raritiesEl = tFind("#target-rarities");
    raritiesEl.innerHTML =
      item.rarities.length > 1
        ? `<div class="target-group-label">Rarity<div class="loot-switch target-rarity-switch" role="group" aria-label="Target rarity">${item.rarities
            .map(
              (r) =>
                `<button type="button" class="rarity-${r}" data-target-rarity="${r}" aria-pressed="${state.goalRarity === r}">${rarities[r]}</button>`,
            )
            .join("")}</div></div>`
        : "";

    const result = targetCandidates(data, {
      artifactIndex: state.goalItem,
      maxShip: state.includeUnflown ? undefined : state.flownThrough,
      tier: state.goalTier,
      rarity: state.goalRarity,
      starsByShip: state.starsByShip,
      research: state.research,
      ftl: state.ftl,
    });
    targetRows = result.rows;
    tFind("#target-results").innerHTML = targetResultsHtml(data, state, result);
    for (const sel of targetRoot.querySelectorAll("[data-ship-stars]")) {
      const s = Number(sel.dataset.shipStars);
      sel.value = String(state.starsByShip[s]);
    }

    const actions = [];
    if (state.flownThrough < data.ships.length - 1) {
      actions.push(
        `<button type="button" class="target-link-btn" data-toggle-unflown>${state.includeUnflown ? "Hide" : "Include"} unflown ships</button>`,
      );
    }
    if (!allMaxStars()) {
      actions.push(
        '<button type="button" class="target-link-btn" data-target-max>Max all ★</button>',
      );
    }
    if (farm && !matchesFarm()) {
      actions.push(
        '<button type="button" class="target-link-btn" data-target-reset>Restore farm</button>',
      );
    } else if (!farm) {
      actions.push(
        '<button type="button" class="target-link-btn" data-farm-connect>Enter Egg ID</button>',
      );
    }
    tFind("#target-foot").innerHTML =
      `<span>${MISSION_SLOTS} ships · Zero-G ${state.research} (+${state.research * 5}%) · FTL ${state.ftl} (−${state.ftl}%)</span>` +
      (actions.length
        ? `<div class="target-actions">${actions.join("")}</div>`
        : "");

    if (activeRowShip !== undefined) {
      const sel =
        tFind(
          `[data-ship-stars="${activeRowShip}"][data-row-idx="${activeRowIdx}"]`,
        ) || tFind(`[data-ship-stars="${activeRowShip}"]`);
      sel?.focus({ preventScroll: true });
    } else if (activeGoalTier) {
      tFind(`[data-target-tier="${activeGoalTier}"]`)?.focus({
        preventScroll: true,
      });
    } else if (activeGoalRarity) {
      tFind(`[data-target-rarity="${activeGoalRarity}"]`)?.focus({
        preventScroll: true,
      });
    } else if (activeMax) {
      (tFind("[data-target-reset]") || tFind('[name="goalItem"]'))?.focus({
        preventScroll: true,
      });
    } else if (activeReset) {
      (tFind("[data-target-max]") || tFind('[name="goalItem"]'))?.focus({
        preventScroll: true,
      });
    }
  }

  function draw() {
    const ship = data.ships[state.ship];
    const max = ship.voyages[state.duration].maxStars;
    state.stars = Math.min(max, state.starsByShip[state.ship]);
    state.starsByShip[state.ship] = state.stars;
    find('[name="research"]').value = String(state.research);
    find(".farm-source").outerHTML = farmSource("loot", farm, matchesFarm());
    const mission = missionAt(data, state);
    slider.max = max;
    slider.value = state.stars;
    find(".loot-stars").hidden = !max;
    find('[name="target"]').disabled = !ship.canTarget;
    find('[name="target"]').checked = mission.target;
    const available = [1, 2, 3, 4].filter((tier) =>
      data.artifacts.some((a, i) => lootOdds(mission, a, i, tier, 0).chance),
    );
    find("#loot-hint").textContent =
      available.length && !available.includes(state.tier)
        ? "No reliable T" +
          state.tier +
          " odds here. Try " +
          available.map((t) => "T" + t).join(" or ") +
          "."
        : "";
    find("#loot-cap").textContent = `${mission.capacity} items per launch`;
    const focus = root.ownerDocument.activeElement;
    const scale = find("#loot-scale");
    const inScale = scale.contains(focus);
    const chartChoice = focus?.closest(".loot-chart") && focus.value;
    const activeOdd = focus?.dataset.odd || focus?.dataset.close;
    scale.innerHTML = max
      ? Array.from(
          { length: max + 1 },
          (_, i) =>
            `<button data-star="${i}" aria-label="${i} stars" aria-pressed="${i === state.stars}" class="${i <= state.stars ? "filled" : ""}">${i ? "★" : "0"}</button>`,
        ).join("")
      : "";
    find("#loot-note").textContent = ship.canTarget
      ? ""
      : "Targeting starts with Quintillion Chicken.";
    for (const b of root.querySelectorAll("[data-choice]"))
      b.setAttribute(
        "aria-pressed",
        state[b.dataset.choice] === Number(b.value),
      );
    find("table").setAttribute(
      "aria-label",
      `T${state.tier} odds in ${state.launches} launch${state.launches === 1 ? "" : "es"}`,
    );

    find("table").innerHTML = table(data, state, selected);
    if (inScale)
      find(`#loot-scale [data-star="${state.stars}"]`)?.focus({
        preventScroll: true,
      });
    if (chartChoice)
      find(`.loot-chart [value="${chartChoice}"]`)?.focus({
        preventScroll: true,
      });
    if (activeOdd)
      find(`[data-odd="${activeOdd}"]`)?.focus({ preventScroll: true });

    drawTarget();
  }

  slider.addEventListener("input", () => {
    state.starsByShip[state.ship] = Number(slider.value);
    state.stars = state.starsByShip[state.ship];
    draw();
  });
  root.addEventListener("change", ({ target }) => {
    if (target === slider) return;
    if (target.name === "ship") {
      state.ship = Number(target.value);
      state.stars = state.starsByShip[state.ship];
    } else {
      state[target.name] =
        target.type === "checkbox" ? target.checked : Number(target.value);
    }
    draw();
  });
  root.addEventListener("click", (event) => {
    const b = event.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-farm-connect")) return;
    if (b.dataset.farmReset) {
      restoreFarm();
      draw();
      find('[name="ship"]').focus({ preventScroll: true });
      return;
    }
    const { choice, odd, star, close } = b.dataset;
    if (choice) {
      state[choice] = Number(b.value);
      if (choice === "tier") selected = null;
    } else if (star !== undefined) {
      state.starsByShip[state.ship] = Number(star);
      state.stars = state.starsByShip[state.ship];
    } else if (odd) selected = selected === odd ? null : odd;
    else if (close !== undefined) selected = null;
    draw();
    if (odd && selected) {
      const detail = find(".loot-detail");
      if (detail && detail.getBoundingClientRect().bottom > window.innerHeight)
        detail.scrollIntoView?.({ block: "nearest" });
    }
  });

  if (targetRoot) {
    targetRoot.addEventListener("change", ({ target }) => {
      if (target.name === "goalItem") {
        state.goalItem = Number(target.value);
        drawTarget();
        return;
      }
      if (target.name === "targetResearch") {
        state.research = Number(target.value);
        draw();
        return;
      }
      if (target.name === "ftl") {
        state.ftl = Number(target.value);
        draw();
        return;
      }
      const shipAttr = target.dataset.shipStars ?? target.dataset.fleetStars;
      if (shipAttr !== undefined) {
        const s = Number(shipAttr);
        state.starsByShip[s] = Number(target.value);
        if (s === state.ship) state.stars = state.starsByShip[s];
        draw();
      }
    });
    targetRoot.addEventListener("click", (event) => {
      const summary = event.target.closest(".target-summary");
      if (summary && !event.target.closest("select")) {
        const toggle = summary.querySelector(".target-toggle");
        const panel = summary.nextElementSibling;
        if (!panel.firstChild) {
          const index = Number(summary.parentElement.dataset.index);
          mountTimeline(panel, targetRows[index], index === 0);
        }
        panel.hidden = !panel.hidden;
        toggle.setAttribute("aria-expanded", String(!panel.hidden));
        return;
      }
      const b = event.target.closest("button");
      if (!b || b.hasAttribute("data-farm-connect")) return;
      if (b.dataset.targetTier) {
        state.goalTier = Number(b.dataset.targetTier);
        drawTarget();
        return;
      }
      if (b.dataset.targetRarity) {
        state.goalRarity = Number(b.dataset.targetRarity);
        drawTarget();
        return;
      }
      if (b.hasAttribute("data-toggle-unflown")) {
        state.includeUnflown = !state.includeUnflown;
        draw();
        tFind("[data-toggle-unflown]").focus({ preventScroll: true });
        return;
      }
      if (b.hasAttribute("data-target-max")) {
        setMaxAllStars();
        draw();
        return;
      }
      if (b.hasAttribute("data-target-reset")) {
        restoreFarm();
        draw();
      }
    });
  }

  draw();
}

let request;
export async function mountLoot(root, farm, targetRoot = null) {
  try {
    request ??= fetch("/guide-data/ship-loot.json").then((response) => {
      if (!response.ok) throw Error("Loot unavailable");
      return response.json();
    });
    const data = await request;
    if (root.isConnected) renderLoot(root, data, farm, targetRoot);
  } catch {
    request = null;
    root.innerHTML = "Could not load ship drops. <button>Try again</button>";
    root.querySelector("button").onclick = () =>
      mountLoot(root, farm, targetRoot);
    if (targetRoot?.isConnected)
      targetRoot.textContent = "Could not load loot target.";
  }
}
