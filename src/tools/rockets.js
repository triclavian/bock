import { tankLaunchCounts } from "../domain/fuel-planner.js";
import { eggIcon } from "../ui/eggs.js";
import { group, showDetails } from "./details.js";
import { CATALOG, RARITIES } from "../domain/catalog.js";
import { outcomes, equipmentRows, icon } from "./inventory.js";
import { mountMissions } from "./missions.js";
import { $, esc, displayNumber } from "../ui/display.js";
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

function tile(t) {
  const rarity = RARITIES[t.rarity] || "";
  const info = t.quantity
    ? rarity + " · " + number(t.quantity) + " owned"
    : t.found
      ? "Discovered"
      : "Missing";
  return `<button data-tier="${esc(t.key)}" aria-label="${esc(t.family)} T${t.tier} · ${info}" class="tier ${rarity}" title="${esc(t.family)} T${t.tier} · ${info}">
    ${icon(t, 30)}
    ${t.quantity ? number(t.quantity) : t.found ? "✓" : "—"}
  </button>`;
}

export function rocketsView(data) {
  const { flights, ships, missions } = data;
  let tiers = data.tiers;
  const available = new Set(missions.map((m) => m.ship));
  const sum = (key) => ships.reduce((n, s) => n + s[key], 0);
  $("report").innerHTML = `<div class="metrics">
    ${metric("Completed flights", sum("completed"))}
    ${metric("Launch points", sum("points"))}
    ${metric("Home missions", missions.filter((m) => m.type === 0).length)}
    ${metric("Virtue missions", missions.filter((m) => m.type === 1).length)}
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
  ${Object.entries(data.tanks || {})
    .map(([k, t]) => (t ? tankView(t, k === "virtue") : ""))
    .join("")}
  ${data.loadouts?.length ? `<section><div class="bar"><h2>Equipped artifacts</h2><a class="inventory-link" href="/tools/inventory">Full inventory</a></div><div class="loadouts">${data.loadouts.map((l) => `<details class="fold" open><summary>${esc(l.name)} · ${l.gear.length}</summary>${equipmentRows(l.gear)}</details>`).join("")}</div></section>` : ""}
  <section>
    <div class="bar"><h2>Artifact collection</h2><select id="collection-farm" aria-label="Collection farm"><option>Home</option>${data.virtueTiers?.length ? "<option>Virtue</option>" : ""}</select><span>${data.craftingLevel ? "Level " + data.craftingLevel + " · " : ""}${number(data.craftingXp)} crafting XP</span></div>
    <div id="collection-totals" aria-live="polite"></div>
    <p class="note">Copies owned · ✓ Previously found · — Missing · Best rarity &nbsp; <b class="Rare">Rare</b> / <b class="Epic">Epic</b> / <b class="Legendary">Legendary</b></p>
    <div class="collection"></div>
  </section>`;
  const selector = $("collection-farm");
  function renderCollection() {
    tiers = selector.value === "Virtue" ? data.virtueTiers : data.tiers;
    const families = new Map();
    for (const t of tiers) {
      if (!families.has(t.family)) families.set(t.family, []);
      families.get(t.family).push(t);
    }
    const owned = tiers.filter((t) => t.quantity).length;
    const found = tiers.filter((t) => t.found).length;
    $("collection-totals").innerHTML =
      `<b>${selector.value} · ${owned}/${tiers.length} tiers owned</b> · ${found} discovered · ${number(tiers.reduce((n, t) => n + t.quantity, 0))} artifacts<progress aria-label="Tiers owned" value="${owned}" max="${tiers.length}"></progress>`;
    document.querySelector(".collection").innerHTML = `
    ${'<div class="family tier-labels"><span>Artifact</span><span>Tier 1</span><span>Tier 2</span><span>Tier 3</span><span>Tier 4</span></div>'.repeat(2)}
    ${[...families].map(([family, items]) => `<div class="family"><b>${esc(family)}</b>${items.map(tile).join("")}</div>`).join("")}`;
  }
  selector.onchange = renderCollection;
  renderCollection();
  document.querySelector(".collection").onclick = (e) => {
    const button = e.target.closest("[data-tier]");
    if (!button) return;
    const tier = tiers.find((t) => t.key === button.dataset.tier);
    const variants = CATALOG.filter((a) => a.image === tier.image);
    const base = variants.find((a) => !a.rarity);
    if (!base) return;
    const copies = (data.inventory || []).filter(
      (x) => x.farm === selector.value,
    );
    showDetails(
      base.name,
      selector.value + " · " + tier.family + " · T" + tier.tier,
      group("Collection", {
        Discovered: tier.found,
        Owned: tier.quantity,
        "Lifetime crafts": tier.crafts,
        "Recipe discovered": tier.recipeDiscovered,
      }) +
        `<div class="detail-group"><h3>Rarities</h3>` +
        variants
          .map((a) => {
            const matching = copies.filter((x) => x.key === a.key);
            const odds = tier.odds?.find((o) => o.rarity === a.rarity);
            const n = matching.reduce((total, x) => total + x.quantity, 0);
            return `<div class="product">${icon(a, 40)}<div><b class="${RARITIES[a.rarity]}">${RARITIES[a.rarity]}</b> · ${esc(a.effect)}<small>${a.slots} stone slot${a.slots === 1 ? "" : "s"}${odds ? " · Next craft " + Number(odds.percent.toPrecision(4)) + "%" : ""}</small></div><b>${number(n)} owned</b></div>`;
          })
          .join("") +
        "</div>" +
        equipmentRows(
          copies.filter(
            (x) => x.stones.length && variants.some((a) => a.key === x.key),
          ),
        ) +
        outcomes(base.key),
    );
  };
  mountMissions(data);
  updateShipCountdowns();
}

function tankView(t, virtue) {
  const counts = tankLaunchCounts(t, virtue);
  return `<section><div class="bar"><h2>${virtue ? "Virtue" : "Home"} fuel tank</h2><b>${displayNumber(t.total)} / ${displayNumber(t.capacity)} eggs</b></div>
 <div class="tank">${t.capacity ? `<progress value="${t.total}" max="${t.capacity}" aria-label="Tank fill"></progress>` : ""}
 ${t.fuels.map((f) => `<div class="product"><img width="28" src="${eggIcon(f.egg)}" alt="">${esc(f.name)}<b>${displayNumber(f.amount)}${f.limit ? " / " + displayNumber(f.limit) : ""}</b></div>`).join("")}
 <details class="fold"><summary>Launches from stored fuel</summary>
 <div class="launch-grid"><b>Ship</b><b>Short</b><b>Standard</b><b>Extended</b>${counts.map((s) => `<span>${esc(s.name)}</span>${["short", "long", "epic"].map((id) => `<span>${number(s.voyages.find((v) => v.id === id)?.count)}</span>`).join("")}`).join("")}</div></details></div></section>`;
}
