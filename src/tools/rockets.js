import { filterShipHistory, starForecast } from "../domain/rocket-report.js";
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

function shipLabel({ name, stars }, available = false) {
  const label = available
    ? `<button class="row-link" data-ship-log="${esc(name)}">${esc(name)}</button>`
    : esc(name);
  const rating = stars
    ? `<span class="rocket-rating" role="img" aria-label="${stars.stars} of ${stars.max} stars"><span aria-hidden="true">${"★".repeat(stars.stars)}<span>${"★".repeat(stars.max - stars.stars)}</span></span>${stars.stars} / ${stars.max}</span>`
    : "";
  return `<b class="ship-name">${shipImage(name)}<span>${label}${rating}</span></b>`;
}

function starRow(ship, voyage, slots, ftl) {
  const forecast = starForecast(ship, voyage, slots, ftl);
  if (!forecast) return `<div class="line">${shipLabel(ship)}</div>`;
  const { required, next, maximum } = forecast;
  const fraction = ship.stars.next;
  const goal = (label, { flights, wait }) =>
    `<div class="star-goal"><small>${label}</small><strong>${wait ? flightTime(wait) : "Now"}</strong><span>${number(flights)} ${flights === 1 ? "launch" : "launches"}</span></div>`;
  return `<div class="star-row line">${shipLabel(ship)}
    <div class="star-track">${number(fraction * required)} / ${required} pts<strong>${Math.min(99, Math.round(fraction * 100))}%</strong>
    <progress aria-label="Progress to next star" max="1" value="${fraction}"></progress></div>
    ${goal("Next star", next)}${goal("Max stars", maximum)}</div>`;
}

function starSection(ships) {
  const fleet = ships.filter((s) => s.stars).toReversed();
  const sum = (key) => fleet.reduce((n, s) => n + s.stars[key], 0);
  const maxed = fleet.filter((s) => s.stars.stars === s.stars.max);
  const controls = (id, label, options) =>
    `<div class="scope-tabs" role="group" aria-label="${label}">${options.map(([value, text], i) => `<button type="button" data-${id}="${value}" aria-pressed="${i === options.length - 1}">${text}</button>`).join("")}</div>`;
  return `<section id="rocket-stars">
    <div class="bar"><h2>Ship stars</h2><b>${sum("stars")} / ${sum("max")}</b>
    ${
      maxed.length === fleet.length
        ? ""
        : `${controls("voyage", "Mission length", [
            [0, "Short"],
            [1, "Standard"],
            [2, "Extended"],
          ])}
    ${controls("slots", "Ships at a time", [
      [1, "1 ship"],
      [3, "3 ships"],
    ])}`
    }</div>
    ${
      maxed.length === fleet.length
        ? ""
        : `<div class="star-row columns"><span>Ship</span><span>Next star progress</span><span>Next star</span><span>Max stars</span></div>
    <div id="star-estimates"></div>`
    }
    ${maxed.length ? `<details><summary>${maxed.length} maxed ${maxed.length === 1 ? "ship" : "ships"}</summary>${maxed.map((s) => `<div class="line">${shipLabel(s)}</div>`).join("")}</details>` : ""}
  </section>`;
}

function mountStars(ships, ftl) {
  const target = $("star-estimates");
  if (!target) return;
  const section = $("rocket-stars");
  function update() {
    const selected = (key) =>
      Number(
        section.querySelector(`[data-${key}][aria-pressed="true"]`).dataset[
          key
        ],
      );
    const voyage = selected("voyage"),
      slots = selected("slots");
    target.innerHTML =
      ships
        .filter((s) => s.stars && s.stars.stars < s.stars.max)
        .toReversed()
        .map((s) => starRow(s, voyage, slots, ftl))
        .join("") +
      `<p class="note">Time to launch with ${slots} open ${slots === 1 ? "slot" : "slots"}, immediate relaunches and ${ftl}% FTL.</p>`;
  }
  section.onclick = (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    for (const b of button.parentElement.children)
      b.setAttribute("aria-pressed", String(b === button));
    update();
  };
  update();
}

function historyRow(s, available, maxCompleted) {
  const { counts } = s;
  const share =
    maxCompleted > 0 && s.completed > 0
      ? `<progress class="ship-share" aria-hidden="true" max="${maxCompleted}" value="${s.completed}"></progress>`
      : "";
  return `<div class="ship line">
    ${shipLabel(s, available)}
    ${counts.map((n, i) => `<span class="duration"><small>${["Short", "Standard", "Extended", "Tutorial"][i]}</small>${number(n)}</span>`).join("")}
    <strong class="total">${number(s.completed)}${share}</strong>
    <span class="points"><small>Points</small>${number(s.points)}</span>
    <span class="capacity"><small>Total slots</small>${number(s.capacity)}</span>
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
      <div><div class="rocket-research-head"><b>Zero-G Quantum Containment</b><span>${zeroG} / 10 · +${zeroG * 5}% slots</span></div>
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
  ${starSection(ships)}
  <section id="mission-history">
    <div class="bar"><h2>Mission history</h2>
      <div class="scope-tabs" role="group" aria-label="Mission history farm">
        <button type="button" data-history-scope="both" aria-pressed="true">Both</button>
        <button type="button" data-history-scope="home" aria-pressed="false">Home</button>
        <button type="button" data-history-scope="virtue" aria-pressed="false">Virtue</button>
      </div>
      <a class="inventory-link" href="/guides/legendary-luck">Luck ›</a>
    </div>
    <div class="ship columns"><span>Ship</span><span>Short</span><span>Standard</span><span>Extended</span><span>Tutorial</span><span>Total</span><span>Points</span><span>Total slots</span><span>Flight time</span></div>
    <div id="ship-history-rows"></div>
    <p class="note">Slots and flight time are totals for completed flights. Stars include all launches.</p>
  </section>
  <section id="mission-log"></section>`;

  mountStars(ships, research?.ftl ?? 0);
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
