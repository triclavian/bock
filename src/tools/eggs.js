import { $, esc, EGG_SUFFIXES } from "../ui/display.js";
import { FARM_FACTS } from "../domain/farm.js";
import { eggName, showDetails, timestamp, group } from "./details.js";
import { eggIcon } from "../ui/eggs.js";
import { metric, number } from "./grid.js";

function fmt(n) {
  if (n == null) return "—";
  if (n < 1e6) return number(n);
  let tier = Math.floor(Math.log10(n) / 3);
  let value = +(n / 10 ** (tier * 3)).toFixed(2);
  if (value >= 1000) {
    tier++;
    value /= 1000;
  }
  return EGG_SUFFIXES[tier]
    ? value + " " + EGG_SUFFIXES[tier]
    : n.toExponential(3);
}

const farms = ["Home", "Virtue", "Contracts"];
// Five legacy contract eggs also have custom IDs. Keep their runs together.
export function productionRows(eggs) {
  const byName = new Map();
  for (const { id } of [...FARM_FACTS.eggs, ...FARM_FACTS.customEggs]) {
    const custom = typeof id === "string" ? id : null,
      egg = custom ? 200 : id;
    const name = eggName(egg, custom),
      farm = egg < 50 ? "Home" : egg < 100 ? "Virtue" : "Contracts";
    const key = farm + ":" + name;
    const item = byName.get(key) || {
      name,
      farm,
      egg,
      custom,
      total: null,
      peak: null,
      runs: [],
    };
    const saved = eggs.find(
      (x) => x.egg === egg && (x.custom || null) === custom,
    );
    if (saved?.total != null) item.total = (item.total ?? 0) + saved.total;
    if (saved?.peak != null) item.peak = Math.max(item.peak ?? 0, saved.peak);
    if (saved?.runs) item.runs.push(...saved.runs);
    byName.set(key, item);
  }
  // Keep newly released contract eggs even before the catalog is updated.
  for (const saved of eggs) {
    if (saved.egg < 100) continue;
    const name = eggName(saved.egg, saved.custom);
    const key = "Contracts:" + name;
    if (!byName.has(key))
      byName.set(key, {
        ...saved,
        name,
        farm: "Contracts",
        runs: saved.runs || [],
      });
  }
  return [...byName.values()];
}

export function eggsView({ eggs, source }) {
  const items = productionRows(eggs);
  const total = (farm, rows = items) => {
    const known = rows.filter((x) => x.farm === farm && x.total != null);
    return known.length ? known.reduce((n, x) => n + x.total, 0) : null;
  };
  const thumbnail = (item, size) => {
    const url = eggIcon(item.egg, item.custom);
    return url
      ? `<img loading="lazy" alt="" width="${size}" height="${size}" src="${esc(url)}">`
      : "<span></span>";
  };
  const missing = items.filter((i) => i.total == null);
  $("report").innerHTML =
    `<div class="metrics">${farms.map((farm, i) => metric(["Home eggs laid", "Virtue eggs laid", "Contract deliveries"][i], fmt(total(farm)))).join("")}${metric("Egg types recorded", items.length - missing.length, items.length)}</div>
 <section><div class="bar"><h2>Production by egg</h2><button id="copy">Copy totals</button></div>
 <div class="filters egg-filters"><input type="search" id="search" placeholder="Search eggs" aria-label="Search eggs"><select id="farm-filter" aria-label="Farm"><option value="">All farms</option>${farms.map((f) => `<option>${f}</option>`).join("")}</select><select id="order" aria-label="Sort eggs"><option>Egg order</option><option>Most eggs</option><option>Peak population</option></select></div>
 <div id="egg-list"></div></section>`;
  let list;
  function render() {
    const key = [null, "total", "peak"][$("order").selectedIndex];
    const query = $("search").value.toLowerCase().trim();
    list = [];
    $("egg-list").innerHTML =
      farms
        .map((farm) => {
          if ($("farm-filter").value && $("farm-filter").value !== farm)
            return "";
          const rows = items.filter(
            (x) => x.farm === farm && x.name.toLowerCase().includes(query),
          );
          if (!rows.length) return "";
          if (key) rows.sort((a, b) => (b[key] ?? -1) - (a[key] ?? -1));
          const base = items.filter((x) => x.farm === farm);
          const max = Math.max(...base.map((x) => x.total || 0)),
            peak = Math.max(...base.map((x) => x.peak || 0));
          const contracts = farm === "Contracts";
          return `<div class="egg-table"><div class="bar"><h3>${farm}</h3><span>${fmt(total(farm, rows))} ${contracts ? "delivered" : "laid"} · ${rows.filter((x) => x.total != null).length}/${rows.length} recorded</span></div>
      ${contracts ? `<p class="note">Your deliveries of contract-only eggs · ${source === "archive" ? "Backup + archive" : source === "unavailable" ? "Archive unavailable · backup only" : "Backup only"}</p>` : ""}
      <div class="egg-line columns"><span>Egg</span><span>${contracts ? "Eggs delivered" : "Eggs laid"}</span><span>Peak chickens</span></div>
      ${rows
        .map((x) => {
          const i = list.push(x) - 1;
          return `<div class="egg-line line"><div class="item">${thumbnail(x, 32)}<button class="row-link" aria-haspopup="dialog" data-egg="${i}">${esc(x.name)}</button></div><span>${fmt(x.total)}${max && x.total != null ? `<progress max="${max}" value="${x.total}" aria-label="Eggs"></progress>` : ""}</span><span>${fmt(x.peak)}${peak && x.peak != null ? `<progress aria-label="Peak chickens" max="${peak}" value="${x.peak}"></progress>` : ""}</span></div>`;
        })
        .join("")}</div>`;
        })
        .join("") || '<p class="empty">No matching eggs.</p>';
    $("copy").disabled = !list.length;
    $("copy").textContent = "Copy totals";
  }
  $("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(
        [
          "Farm\tEgg\tEggs laid or delivered\tPeak chickens",
          ...list.map((x) =>
            [
              x.farm,
              x.name.replace(/[\t\r\n]+/g, " ").replace(/^([=+@-])/, "'$1"),
              x.total,
              x.peak,
            ].join("\t"),
          ),
        ].join("\n"),
      );
      $("copy").textContent = "Copied";
    } catch {
      $("copy").textContent = "Clipboard unavailable";
    }
  };
  $("egg-list").onclick = (e) => {
    const b = e.target.closest("[data-egg]");
    if (!b) return;
    const x = list[b.dataset.egg],
      farmTotal = total(x.farm);
    showDetails(
      x.name,
      x.farm,
      `<div class="mission-hero">${thumbnail(x, 96)}${fmt(x.total)} ${x.farm === "Contracts" ? "delivered" : "laid"}</div>` +
        group("Recorded totals", {
          [x.farm === "Contracts" ? "Eggs delivered" : "Eggs laid"]: number(
            x.total,
          ),
          "Peak chickens": number(x.peak),
          ["Share of recorded " + x.farm + " total"]:
            farmTotal && x.total != null
              ? ((x.total / farmTotal) * 100).toFixed(2) + "%"
              : null,
          "Saved runs": x.runs.length || null,
        }) +
        x.runs
          .map((r) =>
            group(r.name, {
              Accepted: timestamp(r.accepted),
              "Eggs delivered": number(r.amount),
              "Peak chickens": number(r.peak),
            }),
          )
          .join(""),
    );
  };
  for (const id of ["search", "order", "farm-filter"]) $(id).oninput = render;
  render();
}
