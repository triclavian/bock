import { filterShipHistory } from "../domain/rocket-report.js";
import { mountMissions } from "./missions.js";
import { assetUrl } from "../ui/asset-url.js";
import { $, esc } from "../ui/display.js";
import {
  shipImage,
  shipRow,
  updateShipCountdowns,
} from "../ui/ship-flights.js";
import { stableJoke } from "../ui/tooltip-humor.js";
import { flightTime } from "./details.js";
import { metric, number } from "./grid.js";
import { tankTierBar, fuelBarsHtml } from "./profile.js";

function historyRow(s, available, maxCompleted) {
  const { stars, counts } = s;
  const share =
    maxCompleted > 0 && s.completed > 0
      ? `<progress class="ship-share" aria-hidden="true" max="${maxCompleted}" value="${s.completed}"></progress>`
      : "";
  return `<div class="ship line">
    <b class="ship-name">${shipImage(s.name)}${available ? `<button class="row-link" data-ship-log="${esc(s.name)}">${esc(s.name)}</button>` : esc(s.name)}</b>
    <span class="level">${stars ? `${stars.stars}/${stars.max} ★<progress aria-label="Stars" max="${stars.max}" value="${stars.progress}"></progress>` : "—"}</span>
    ${counts.map((n, i) => `<span class="duration"><small>${["Short", "Standard", "Extended", "Tutorial"][i]}</small>${number(n)}</span>`).join("")}
    <strong class="total">${number(s.completed)}${share}</strong>
    <span class="points"><small>Points</small>${number(s.points)}</span>
    <span class="capacity"><small>Capacity</small>${number(s.capacity)}</span>
    <span class="flight-time"><small>Flight time</small>${esc(flightTime(s.flightSeconds))}</span>
  </div>`;
}

function researchStrip(research, nextShip) {
  if (!research && !nextShip) return "";
  const cards = [];
  if (research) {
    const ftl = research.ftl ?? 0;
    const zeroG = research.zeroG ?? 0;
    cards.push(`<div class="rocket-research-item">
      <img width="28" height="28" alt="" src="${assetUrl("/assets/r_icon_afx_mission_duration.png")}">
      <div><div class="rocket-research-head"><b>FTL Drive Upgrades</b><span>${ftl} / 60 · -${ftl}% time</span></div>
      <progress class="${ftl >= 60 ? "progress-done" : ""}" max="60" value="${ftl}" aria-label="FTL Drive Upgrades"></progress></div>
    </div>`);
    cards.push(`<div class="rocket-research-item">
      <img width="28" height="28" alt="" src="${assetUrl("/assets/r_icon_afx_mission_capacity.png")}">
      <div><div class="rocket-research-head"><b>Zero-G Quantum Containment</b><span>${zeroG} / 10 · +${zeroG * 5}% cap</span></div>
      <progress class="${zeroG >= 10 ? "progress-done" : ""}" max="10" value="${zeroG}" aria-label="Zero-G Quantum Containment"></progress></div>
    </div>`);
  }
  if (nextShip) {
    const done = Math.min(nextShip.done, nextShip.required);
    cards.push(`<div class="rocket-research-item">
      ${shipImage(nextShip.to, 28)}
      <div><div class="rocket-research-head"><b>Unlock ${esc(nextShip.to)}</b><span>${nextShip.remaining > 0 ? number(nextShip.remaining) + " more " + esc(nextShip.from) : "Ready"}</span></div>
      <progress class="${nextShip.remaining === 0 ? "progress-done" : ""}" max="${nextShip.required}" value="${done}" aria-label="Next ship unlock progress"></progress></div>
    </div>`);
  }
  return `<section class="rocket-research">${cards.join("")}</section>`;
}

function rocketTanksSection(tanks) {
  if (!tanks || (!tanks.normal && !tanks.virtue)) return "";
  const level = tanks.normal?.level ?? tanks.virtue?.level ?? null;
  const inner = tankTierBar(level) + fuelBarsHtml(tanks);
  if (!inner) return "";
  return `<section class="rocket-tanks"><div class="bar"><h2>Fuel tank</h2></div><div class="rocket-tanks-body">${inner}</div></section>`;
}

export function rocketsView(data, loadLoot) {
  const { flights, ships, missions, research, tanks, nextShip } = data;

  function activeFlight(flight, index) {
    const mission = missions[flight.missionIndex];
    const target =
      flight.target ?? (mission?.targetArtifact === 10000 ? "None" : "—");
    return shipRow({ ...flight, target }, index, true);
  }
  const launches = missions.filter((m) => m.status >= 10 && m.status < 30);
  const homeLaunches = launches.filter((m) => m.type === 0).length;
  const virtueLaunches = launches.filter((m) => m.type === 1).length;
  const sum = (key) => ships.reduce((n, s) => n + s[key], 0);
  const totalFlight = ships.every((s) => s.flightSeconds != null)
    ? sum("flightSeconds")
    : null;
  $("report").innerHTML = `<div class="metrics">
    <a class="loot-link" href="#mission-log"><span>Completed flights</span><strong>${number(sum("completed"))}</strong><b>View loot ↓</b></a>
    <div><span>Total flight time</span><strong>${esc(flightTime(totalFlight))}</strong></div>
    ${metric("Launch points", sum("points"))}
    <div><span>Launches</span><strong>${number(launches.length)}</strong><span class="launches-split">Home ${number(homeLaunches)} · Virtue ${number(virtueLaunches)}</span></div>
  </div>
  ${researchStrip(research, nextShip)}
  <section id="ship-flights">
    <div class="bar"><h2>Active missions</h2><span id="ship-flights-count"></span></div>
    ${flights.length ? `<div class="ship-flight-group"><ul>${flights.map(activeFlight).join("")}</ul></div>` : `<p class="empty">No active missions in this save.<em class="tooltip-joke">${esc(stableJoke(data, "idleLaunchpads", "idleLaunchpads"))}</em></p>`}
  </section>
  ${rocketTanksSection(tanks)}
  <section id="mission-history">
    <div class="bar"><h2>Mission history</h2>
      <div class="scope-tabs" role="group" aria-label="Mission history farm">
        <button type="button" data-history-scope="both" aria-pressed="true">Both</button>
        <button type="button" data-history-scope="home" aria-pressed="false">Home</button>
        <button type="button" data-history-scope="virtue" aria-pressed="false">Virtue</button>
      </div>
      <a class="inventory-link" href="/guides/legendary-luck">Luck ›</a>
    </div>
    <div class="ship columns"><span>Ship</span><span>Stars</span><span>Short</span><span>Standard</span><span>Extended</span><span>Tutorial</span><span>Total</span><span>Points</span><span>Capacity</span><span>Flight time</span></div>
    <div id="ship-history-rows"></div>
    <p class="note">Counts and time cover completed flights. Stars include all launches.</p>
  </section>
  <section id="mission-log"></section>`;

  const jumpToShip = mountMissions(data, loadLoot);
  let scope = "both";
  function renderHistory() {
    const scoped = filterShipHistory(ships, missions, scope);
    const available = new Set(
      missions
        .filter(
          (m) => scope === "both" || m.type === (scope === "virtue" ? 1 : 0),
        )
        .map((m) => m.ship),
    );
    const maxCompleted = Math.max(0, ...scoped.map((s) => s.completed));
    $("ship-history-rows").innerHTML = scoped
      .toReversed()
      .map((s) => historyRow(s, available.has(s.id), maxCompleted))
      .join("");
    for (const btn of document.querySelectorAll("[data-history-scope]")) {
      btn.setAttribute(
        "aria-pressed",
        String(btn.dataset.historyScope === scope),
      );
    }
  }
  $("mission-history").onclick = (e) => {
    const tab = e.target.closest("[data-history-scope]");
    if (tab) {
      scope = tab.dataset.historyScope;
      renderHistory();
      return;
    }
    const shipBtn = e.target.closest("[data-ship-log]");
    if (shipBtn) {
      jumpToShip(
        shipBtn.dataset.shipLog,
        scope === "both" ? "" : scope === "virtue" ? "Virtue" : "Home",
      );
    }
  };
  renderHistory();
  updateShipCountdowns();
}
