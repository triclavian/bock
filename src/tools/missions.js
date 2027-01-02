import { shipImage, shipStars } from "../ui/ship-flights.js";
import { eggIcon } from "../ui/eggs.js";
import { catalog } from "../ui/inventory-export.js";
import { CATALOG, gearCode, RARITIES } from "../domain/catalog.js";
import { icon } from "./inventory.js";
import { $, esc, displayNumber } from "../ui/display.js";
import { targetName } from "../domain/ship-flights.js";
import { missionPoints } from "../domain/shared.js";
import {
  duration,
  eggName,
  flightTime,
  group,
  showDetails,
  timestamp,
} from "./details.js";
import { number } from "./grid.js";

const statuses = {
  0: "Fueling",
  5: "Preparing",
  10: "Exploring",
  15: "Returned",
  16: "Analyzing",
  20: "Complete",
  25: "Archived",
  30: "Aborted",
};
const voyages = ["Short", "Standard", "Extended", "Tutorial"];
const status = (m) => statuses[m.status] || "Status " + m.status;
const farm = (m) => ["Home", "Virtue"][m.type] || "Farm " + m.type;
const voyage = (m) => voyages[m.durationType] || "Voyage " + m.durationType;
const pageSize = 20;
const targetLabel = (m) =>
  targetName(m) ||
  (m.targetArtifact === 10000 ? "Untargeted" : "Target unavailable");
const launchDate = (m) =>
  m.startTimeDerived >= 1e9 && m.startTimeDerived <= 8.64e12
    ? m.startTimeDerived
    : null;

export function missionDetails(m, savedAt) {
  const launch = launchDate(m);
  const end =
    launch && m.durationSeconds > 0
      ? launch + m.durationSeconds
      : savedAt && m.status === 10 && m.secondsRemaining != null
        ? savedAt + m.secondsRemaining
        : null;
  const target = targetName(m);
  const fuelTotal = m.fuel.reduce((n, f) => n + (f.amount || 0), 0);
  const artwork = CATALOG.findLast(
    (a) => a.id === m.targetArtifact && !a.rarity,
  );
  return (
    (m.status === 10 && m.durationSeconds > 0 && m.secondsRemaining != null
      ? `<small>Flight progress at save</small><progress aria-label="Flight progress" max="${m.durationSeconds}" value="${Math.max(0, m.durationSeconds - m.secondsRemaining)}"></progress>`
      : "") +
    group("Flight", {
      "Status at save": status(m),
      Farm: farm(m),
      "Reset index": m.resetIndex,
      Launch: timestamp(launch),
      Duration: duration(m.durationSeconds),
      "Scheduled return": m.status === 30 ? null : timestamp(end),
      "Remaining at save": duration(m.secondsRemaining),
      "Launch points":
        m.status >= 10 && m.status < 30 && voyages[m.durationType]
          ? missionPoints(m.durationType)
          : null,
    }) +
    group("Payload", {
      "Ship level": m.level != null ? m.level + " ★" : null,
      "Loot slots": m.capacity,
      "Quality bump": m.qualityBump,
      Target: target || (m.targetArtifact === 10000 ? "None" : "—"),
    }) +
    (artwork
      ? `<div class="product">${icon(artwork, 38)}${esc(target)}</div>`
      : "") +
    (m.fuel.length
      ? `<div class="detail-group"><h3>Fuel</h3>${m.fuel
          .map(({ egg, amount }) => {
            const image = eggIcon(egg);
            return `<div class="product">${image ? `<img width="30" src="${esc(image)}" alt="">` : "<span></span>"}<span>${esc(eggName(egg) || "Unknown egg")}${fuelTotal && amount != null ? `<progress aria-label="Share of fuel" value="${amount}" max="${fuelTotal}"></progress>` : ""}</span><b>${displayNumber(amount)}</b></div>`;
          })
          .join("")}</div>`
      : "") +
    (m.missionLog
      ? `<div class="detail-group"><h3>Mission log</h3><p class="log-text">${esc(m.missionLog)}</p></div>`
      : "")
  );
}

const completed = (m) => m.status === 20 || m.status === 25;
function lootItem({ a, key, quantity }) {
  const rarity = RARITIES[a?.rarity];
  const label = a
    ? [gearCode(a), a.name, a.rarity && rarity].filter(Boolean).join(" · ")
    : "Item " + key;
  return `<span class="loot-item ${rarity || ""}" role="img" tabindex="0" aria-label="${esc(label)} ×${number(quantity)}">
    ${a ? icon(a, 40) : "?"}${quantity > 1 ? `<b>${number(quantity)}</b>` : ""}
  </span>`;
}

const kinds = ["Artifact", "Stone", "Material", "Fragment", "Unknown item"];
export function lootGrid(stacks) {
  const items = stacks
    .map((x) => ({ ...x, a: catalog.get(x.key) }))
    .sort(
      (x, y) =>
        (y.a?.rarity ?? 0) - (x.a?.rarity ?? 0) ||
        kinds.indexOf(x.a?.kind || "Unknown item") -
          kinds.indexOf(y.a?.kind || "Unknown item") ||
        (y.a?.tier ?? 0) - (x.a?.tier ?? 0) ||
        y.quantity - x.quantity,
    );
  const total = items.reduce((n, x) => n + x.quantity, 0);
  const breakdown = new Map();
  for (const { a, quantity } of items) {
    const kind = a?.kind || "Unknown item";
    breakdown.set(kind, (breakdown.get(kind) || 0) + quantity);
  }
  const tally = [...breakdown]
    .map(
      ([kind, n]) =>
        number(n) + " " + kind.toLowerCase() + (n === 1 ? "" : "s"),
    )
    .join(" · ");
  return `<div class="goal-heading"><h3>Returned items · ${number(total)}</h3><div class="loot-counts">${[
    3, 2, 1,
  ]
    .map((i) => {
      const n = items.reduce(
        (sum, x) => sum + (x.a?.rarity === i ? x.quantity : 0),
        0,
      );
      return n
        ? `<b class="${RARITIES[i]}">${number(n)} ${RARITIES[i]}</b>`
        : "";
    })
    .join(
      "",
    )}</div></div><div class="loot-grid"><small>${esc(tally)}</small>${items.map(lootItem).join("")}</div>`;
}

export function mountMissions({ missions, ships, savedAt, flights }, loadLoot) {
  const rewards = new Map();
  const names = new Map(ships.map((s) => [s.id, s.name]));
  const name = (m) => names.get(m.ship) || "Ship " + m.ship;
  const ordered = missions.toSorted(
    (a, b) => (launchDate(b) || 0) - (launchDate(a) || 0),
  );
  function open(m) {
    const dialog = showDetails(
      name(m),
      completed(m)
        ? [voyage(m), farm(m), targetLabel(m)].join(" · ")
        : [voyage(m), farm(m), timestamp(launchDate(m))]
            .filter(Boolean)
            .join(" · "),
      completed(m)
        ? `<div data-loot role="status"></div><details class="detail-group"><summary>Flight details</summary>${missionDetails(m, savedAt)}</details>`
        : `<div class="mission-hero">${shipImage(name(m), 72)}${esc(status(m))}${m.status === 15 || m.status === 16 ? " · Loot available after collection" : ""}</div>` +
            missionDetails(m, savedAt),
    );
    if (!completed(m)) return;
    const title = dialog.querySelector("#detail-title");
    title.parentElement.insertAdjacentHTML(
      "beforebegin",
      shipImage(name(m), 52),
    );
    title.insertAdjacentHTML(
      "afterend",
      shipStars({ name: name(m), launchStars: m.level }),
    );
    const outlet = dialog.querySelector("[data-loot]");
    async function load() {
      outlet.textContent = "Loading returned items…";
      try {
        const stacks = rewards.get(m) || (await loadLoot(m));
        if (!outlet.isConnected) return;
        if (stacks?.length) {
          rewards.set(m, stacks);
          outlet.innerHTML = lootGrid(stacks);
          return;
        }
        outlet.textContent = "No loot record for this flight.";
      } catch {
        if (!outlet.isConnected) return;
        outlet.textContent = "Could not load returned items.";
      }
      const retry = document.createElement("button");
      retry.textContent = "Retry";
      retry.onclick = load;
      outlet.append(retry);
    }
    void load();
  }
  for (const button of document.querySelectorAll("[data-flight]"))
    button.onclick = () => {
      const m = missions[flights[button.dataset.flight]?.missionIndex];
      if (m) open(m);
    };
  const log = $("mission-log");
  const options = (label, items) =>
    `<option value="">All ${label}</option>` +
    [...new Set(items)]
      .sort()
      .map((x) => `<option>${esc(x)}</option>`)
      .join("");
  log.innerHTML = `<div class="bar"><h2 tabindex="-1" id="log-title">Missions</h2><select id="mission-order" aria-label="Mission order"><option>Newest first</option><option>Oldest first</option><option>Most loot slots</option><option>Longest duration</option></select><button id="reset-missions">Reset</button></div>
  <div class="filters">
    <select id="ship-filter" aria-label="Ship">${options("ships", ordered.map(name))}</select>
    <select id="farm-filter" aria-label="Farm">${options("farms", ordered.map(farm))}</select>
    <select id="voyage-filter" aria-label="Voyage">${options("voyages", ordered.map(voyage))}</select>
    <select id="target-filter" aria-label="Target">${options(
      "targets",
      ordered.map(targetLabel),
    )}</select>
  </div>
  <div class="note" id="summary"></div><div class="bar pages"><span id="page-count" aria-live="polite"></span>
    <button id="prev-page">Previous</button><button id="next-page">Next</button>
  </div><div id="mission-results"></div>`;
  const filters = [
    $("ship-filter"),
    $("farm-filter"),
    $("voyage-filter"),
    $("target-filter"),
  ];
  const columns = [name, farm, voyage, targetLabel];
  let page = 0;
  function render() {
    const matches = ordered.filter((m) =>
      filters.every((s, i) => !s.value || columns[i](m) === s.value),
    );
    const sort = $("mission-order").selectedIndex;
    if (sort === 1)
      matches.sort(
        (a, b) => (launchDate(a) ?? Infinity) - (launchDate(b) ?? Infinity),
      );
    if (sort > 1) {
      const field = sort === 2 ? "capacity" : "durationSeconds";
      matches.sort((a, b) => (b[field] ?? -1) - (a[field] ?? -1));
    }
    const finished = matches.filter(completed);
    const unknownTargets = finished.filter(
      (m) => m.targetArtifact == null,
    ).length;
    const finishedParts = [
      number(finished.length) + " completed",
      number(finished.filter((m) => targetName(m)).length) + " targeted",
    ];
    if (unknownTargets)
      finishedParts.push(
        number(unknownTargets) +
          (unknownTargets === 1 ? " target unknown" : " targets unknown"),
      );
    if (finished.length) {
      finishedParts.push(
        finished.every((m) => m.capacity != null)
          ? number(finished.reduce((n, m) => n + m.capacity, 0)) +
              " total slots"
          : "loot slots unavailable",
      );
      if (finished.every((m) => m.durationSeconds > 0)) {
        const finishedSeconds = finished.reduce(
          (n, m) => n + m.durationSeconds,
          0,
        );
        finishedParts.push(flightTime(finishedSeconds) + " flight time");
      }
    }
    $("summary").textContent = finishedParts.join(" · ");
    const start = page * pageSize;
    $("page-count").textContent = matches.length
      ? `${start + 1}–${Math.min(start + pageSize, matches.length)} of ${number(matches.length)}`
      : "0 missions";
    $("prev-page").disabled = !page;
    $("next-page").disabled = start + pageSize >= matches.length;
    $("mission-results").innerHTML =
      matches
        .slice(start, start + pageSize)
        .map(
          (m) => `
      <button class="mission line" data-mission="${m.missionIndex}" aria-haspopup="dialog">
        <span class="ship-name">${shipImage(name(m), 32)}<span><b>${esc(name(m))}</b><small>${esc(timestamp(launchDate(m)) || "Launch date unavailable")}</small></span></span>
        <span>${esc(voyage(m))}<small>${esc(farm(m))} · ${completed(m) ? '<b class="inventory-link">Loot ›</b>' : esc(status(m))}</small></span>
        <span>${esc(targetLabel(m))}<small>${number(m.capacity)} slots</small></span>
      </button>`,
        )
        .join("") || '<p class="empty">No matching missions.</p>';
  }
  $("mission-results").onclick = (e) => {
    const button = e.target.closest("[data-mission]");
    if (button) open(missions[button.dataset.mission]);
  };
  $("prev-page").onclick = () => {
    page--;
    render();
  };
  $("next-page").onclick = () => {
    page++;
    render();
  };
  $("reset-missions").onclick = () => {
    for (const filter of filters) filter.selectedIndex = 0;
    $("mission-order").selectedIndex = 0;
    page = 0;
    render();
  };
  for (const filter of [...filters, $("mission-order")])
    filter.onchange = () => {
      page = 0;
      render();
    };
  render();
  return function jumpToShip(shipName, farmName = "") {
    for (const filter of filters) filter.selectedIndex = 0;
    $("ship-filter").value = shipName;
    if (farmName) $("farm-filter").value = farmName;
    page = 0;
    render();
    $("log-title").focus({ preventScroll: true });
    log.scrollIntoView({ block: "start" });
  };
}
