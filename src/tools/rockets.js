import { glowIcon } from "../ui/artifact-glow.js";
import { mountMissions } from "./missions.js";
import { $, esc } from "../ui/display.js";
import { shipRow, updateShipCountdowns } from "../ui/ship-flights.js";
import { assetUrl } from "../ui/asset-url.js";
import { metric, number } from "./grid.js";

function history(s, available) {
  const { stars, counts } = s;
  return `<div class="ship line">
    <b>${available ? `<button class="row-link" data-ship-log="${esc(s.name)}">${esc(s.name)}</button>` : esc(s.name)}</b>
    <span class="level">${stars ? `${stars.stars}/${stars.max} ★` : "—"}</span>
    ${counts.map((n, i) => `<span class="duration"><small>${["Short", "Standard", "Extended", "Tutorial"][i]}</small>${number(n)}</span>`).join("")}
    <strong class="total">${number(s.completed)}</strong>
    <span class="points"><small>Points</small>${number(s.points)}</span>
    <span class="capacity"><small>Capacity</small>${number(s.capacity)}</span>
  </div>`;
}

function tile(t) {
  const rarity = ["Common", "Rare", "Epic", "Legendary"][t.rarity] || "";
  const info = t.quantity
    ? rarity + " · " + number(t.quantity) + " owned"
    : t.found
      ? "Discovered"
      : "Missing";
  return `<div class="tier ${rarity}" title="${esc(t.family)} T${t.tier} · ${info}">
    ${glowIcon(`<img width="30" height="30" loading="lazy" src="${esc(assetUrl(t.image))}" alt="T${t.tier} ${info}">`, t.rarity)}
    ${t.quantity ? number(t.quantity) : t.found ? "✓" : "—"}
  </div>`;
}

export function rocketsView(data) {
  const { flights, ships, tiers, missions } = data;
  const available = new Set(missions.map((m) => m.ship));
  const families = new Map();
  for (const t of tiers) {
    if (!families.has(t.family)) families.set(t.family, []);
    families.get(t.family).push(t);
  }
  const sum = (key) => ships.reduce((n, s) => n + s[key], 0);
  const found = tiers.filter((t) => t.found).length;
  const owned = tiers.filter((t) => t.quantity > 0).length;
  $("report").innerHTML = `<div class="metrics">
    ${metric("Completed flights", sum("completed"))}
    ${metric("Launch points", sum("points"))}
    ${metric("Discovered", found, tiers.length)}
    ${metric("Tiers owned", owned, tiers.length)}
  </div>
  <section id="ship-flights">
    <div class="bar"><h2>Active missions</h2><span id="ship-flights-count"></span></div>
    ${flights.length ? `<div class="ship-flight-group"><ul>${flights.map((f, i) => shipRow(f, i, true)).join("")}</ul></div>` : '<p class="empty">No active missions in this save.</p>'}
  </section>
  <section>
    <div class="bar"><h2>Mission history</h2><div>Home + Virtue ${missions.length ? '<button class="view-log" data-ship-log="">View all missions</button>' : ""}</div></div>
    <div class="ship columns"><span>Ship</span><span>Stars</span><span>Short</span><span>Standard</span><span>Extended</span><span>Tutorial</span><span>Total</span><span>Points</span><span>Capacity</span></div>
    ${ships
      .toReversed()
      .map((s) => history(s, available.has(s.id)))
      .join("")}
    <p class="note">Counts and capacity cover completed flights. Stars and points include active launches.</p>
  </section>
  <section hidden id="mission-log"></section>
  <section>
    <div class="bar"><h2>Artifact collection</h2><span>Home farm</span></div>
    <p class="note">Copies owned · ✓ Previously found · — Missing · Best rarity &nbsp; <b class="Rare">Rare</b> / <b class="Epic">Epic</b> / <b class="Legendary">Legendary</b></p>
    <div class="collection">
    ${'<div class="family tier-labels"><span>Artifact</span><span>Tier 1</span><span>Tier 2</span><span>Tier 3</span><span>Tier 4</span></div>'.repeat(2)}
    ${[...families].map(([family, items]) => `<div class="family"><b>${esc(family)}</b>${items.map(tile).join("")}</div>`).join("")}</div>
  </section>`;
  mountMissions(data);
  updateShipCountdowns();
}
