import { mountMissions } from "./missions.js";
import { $, esc } from "../ui/display.js";
import {
  shipImage,
  shipRow,
  updateShipCountdowns,
} from "../ui/ship-flights.js";
import { metric, number } from "./grid.js";

function history(s, available) {
  const { stars, counts } = s;
  return `<div class="ship line">
    <b class="ship-name">${shipImage(s.name)}${available ? `<button class="row-link" data-ship-log="${esc(s.name)}">${esc(s.name)}</button>` : esc(s.name)}</b>
    <span class="level">${stars ? `${stars.stars}/${stars.max} ★<progress aria-label="Stars" max="${stars.max}" value="${stars.progress}"></progress>` : "—"}</span>
    ${counts.map((n, i) => `<span class="duration"><small>${["Short", "Standard", "Extended", "Tutorial"][i]}</small>${number(n)}</span>`).join("")}
    <strong class="total">${number(s.completed)}</strong>
    <span class="points"><small>Points</small>${number(s.points)}</span>
    <span class="capacity"><small>Capacity</small>${number(s.capacity)}</span>
  </div>`;
}

export function rocketsView(data, loadLoot) {
  const { flights, ships, missions } = data;

  function activeFlight(flight, index) {
    const mission = missions[flight.missionIndex];
    const target =
      flight.target ?? (mission?.targetArtifact === 10000 ? "None" : "—");
    return shipRow({ ...flight, target }, index, true);
  }
  const launches = missions.filter((m) => m.status >= 10 && m.status < 30);
  const available = new Set(missions.map((m) => m.ship));
  const sum = (key) => ships.reduce((n, s) => n + s[key], 0);
  $("report").innerHTML = `<div class="metrics">
    <a class="loot-link" href="#mission-log">${metric("Completed flights", sum("completed"))}<b>View loot ↓</b></a>
    ${metric("Launch points", sum("points"))}
    ${metric("Home missions", launches.filter((m) => m.type === 0).length)}
    ${metric("Virtue missions", launches.filter((m) => m.type === 1).length)}
  </div>
  <section id="ship-flights">
    <div class="bar"><h2>Active missions</h2><span id="ship-flights-count"></span></div>
    ${flights.length ? `<div class="ship-flight-group"><ul>${flights.map(activeFlight).join("")}</ul></div>` : '<p class="empty">No active missions in this save.</p>'}
  </section>
  <section>
    <div class="bar"><h2>Mission history</h2><div>Home + Virtue</div></div>
    <div class="ship columns"><span>Ship</span><span>Stars</span><span>Short</span><span>Standard</span><span>Extended</span><span>Tutorial</span><span>Total</span><span>Points</span><span>Capacity</span></div>
    ${ships
      .toReversed()
      .map((s) => history(s, available.has(s.id)))
      .join("")}
    <p class="note">Counts and capacity cover completed flights. Stars and points include active launches.</p>
  </section>
  <section id="mission-log"></section>`;
  mountMissions(data, loadLoot);
  updateShipCountdowns();
}
