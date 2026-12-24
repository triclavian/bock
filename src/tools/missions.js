import { shipImage } from "../ui/ship-flights.js";
import { eggIcon } from "../ui/eggs.js";
import { catalog } from "../ui/inventory-export.js";
import { CATALOG, gearCode, RARITIES } from "../domain/catalog.js";
import { icon } from "./inventory.js";
import { $, esc, displayNumber } from "../ui/display.js";
import { targetName } from "../domain/ship-flights.js";
import { missionPoints } from "../domain/shared.js";
import { duration, eggName, group, showDetails, timestamp } from "./details.js";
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

export function missionDetails(m, savedAt) {
  const launch = m.startTimeDerived >= 1e9 ? m.startTimeDerived : null;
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
      Capacity: m.capacity,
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
export function lootGrid(stacks) {
  const items = stacks
    .map((x) => ({ ...x, a: catalog.get(x.key) }))
    .sort(
      (x, y) =>
        (y.a?.rarity ?? 0) - (x.a?.rarity ?? 0) ||
        (y.a?.tier ?? 0) - (x.a?.tier ?? 0) ||
        y.quantity - x.quantity,
    );
  const total = items.reduce((n, x) => n + x.quantity, 0);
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
    )}</div></div><div class="loot-grid">${items.map(({ a, quantity, key }) => `<div>${a ? icon(a, 36) : "<span></span>"}<span>${esc(a?.name || "Item " + key)}<small class="${RARITIES[a?.rarity] || ""}">${a ? gearCode(a) + (a.rarity ? " · " + RARITIES[a.rarity] : "") : ""}</small></span><b>×${number(quantity)}</b></div>`).join("")}</div>`;
}

export function mountMissions({ missions, ships, savedAt, flights }, loadLoot) {
  const rewards = new Map();
  const names = new Map(ships.map((s) => [s.id, s.name]));
  const name = (m) => names.get(m.ship) || "Ship " + m.ship;
  const ordered = missions.toSorted(
    (a, b) => (b.startTimeDerived || 0) - (a.startTimeDerived || 0),
  );
  function open(m) {
    const dialog = showDetails(
      name(m),
      [voyage(m), farm(m), timestamp(m.startTimeDerived)]
        .filter(Boolean)
        .join(" · "),
      (completed(m)
        ? '<div data-loot role="status"></div>'
        : `<div class="mission-hero">${shipImage(name(m), 72)}${esc(status(m))}${m.status === 15 || m.status === 16 ? " · Loot available after collection" : ""}</div>`) +
        missionDetails(m, savedAt),
    );
    if (!completed(m)) return;
    const outlet = dialog.querySelector("[data-loot]");
    async function load() {
      outlet.textContent = "Loading returned items…";
      try {
        const stacks = rewards.get(m) || (await loadLoot(m));
        if (stacks?.length) {
          rewards.set(m, stacks);
          outlet.innerHTML = lootGrid(stacks);
          return;
        }
        outlet.textContent = "No loot record for this flight. ";
      } catch {
        outlet.textContent = "Couldn’t load returned items. ";
      }
      const retry = document.createElement("button");
      retry.textContent = "Retry";
      retry.onclick = load;
      outlet.append(retry);
    }
    void load();
  }
  for (const button of document.querySelectorAll("[data-flight]"))
    button.onclick = () =>
      open(missions[flights[button.dataset.flight].missionIndex]);
  const log = $("mission-log");
  const options = (label, items) =>
    `<option value="">All ${label}</option>` +
    [...new Set(items)]
      .sort()
      .map((x) => `<option>${esc(x)}</option>`)
      .join("");
  log.innerHTML = `<div class="bar"><h2 tabindex="-1" id="log-title">Individual missions</h2></div>
  <div class="filters">
    <select id="ship-filter" aria-label="Ship">${options("ships", ordered.map(name))}</select>
    <select id="farm-filter" aria-label="Farm">${options("farms", ordered.map(farm))}</select>
    <select id="voyage-filter" aria-label="Voyage">${options("voyages", ordered.map(voyage))}</select>
    <select id="target-filter" aria-label="Target">${options(
      "targets",
      ordered.map((m) => targetName(m) || "No recorded target"),
    )}</select>
    <select id="state-filter" aria-label="Mission status">${options("statuses", ordered.map(status))}</select>
  </div>
  <div class="note" id="summary"></div><div class="bar pages"><span id="page-count" aria-live="polite"></span>
    <button id="prev-page">Previous</button><button id="next-page">Next</button>
  </div><div id="mission-results"></div>`;
  const filters = [
    $("ship-filter"),
    $("farm-filter"),
    $("voyage-filter"),
    $("state-filter"),
    $("target-filter"),
  ];
  const columns = [
    name,
    farm,
    voyage,
    status,
    (m) => targetName(m) || "No recorded target",
  ];
  let page = 0;
  function render() {
    const matches = ordered.filter((m) =>
      filters.every((s, i) => !s.value || columns[i](m) === s.value),
    );
    const finished = matches.filter(completed);
    $("summary").textContent =
      number(finished.length) +
      " completed · " +
      number(finished.filter((m) => targetName(m)).length) +
      " targeted · " +
      (finished.length && finished.every((m) => m.capacity != null)
        ? number(finished.reduce((n, m) => n + m.capacity, 0)) + " total slots"
        : "Capacity unavailable");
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
        <span class="ship-name">${shipImage(name(m), 32)}<span><b>${esc(name(m))}</b><small>${esc(timestamp(m.startTimeDerived) || "Launch date unavailable")}</small></span></span>
        <span>${esc(voyage(m))}<small>${esc(farm(m))} · ${completed(m) ? '<b class="inventory-link">View loot</b>' : esc(status(m))}</small></span>
        <span>${esc(targetName(m) || "—")}<small>Capacity · ${number(m.capacity)}</small></span>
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
  for (const filter of filters)
    filter.onchange = () => {
      page = 0;
      render();
    };
  render();
  for (const button of document.querySelectorAll("[data-ship-log]")) {
    button.onclick = () => {
      for (const filter of filters) filter.selectedIndex = 0;
      $("ship-filter").value = button.dataset.shipLog;
      page = 0;
      render();

      $("log-title").focus({ preventScroll: true });
      log.scrollIntoView({ block: "start" });
    };
  }
}
