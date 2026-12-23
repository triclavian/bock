import { $, esc, displayNumber as fmt } from "../ui/display.js";
import { FARM_FACTS } from "../domain/farm.js";
import { eggName, showDetails, timestamp, group } from "./details.js";
import { eggIcon } from "../ui/eggs.js";
import { metric, number } from "./grid.js";

export function eggsView({ eggs, source }) {
  const items = [...FARM_FACTS.eggs, ...FARM_FACTS.customEggs].map(({ id }) => {
    const custom = typeof id === "string" ? id : null,
      egg = custom ? 200 : id;
    const saved = eggs.find(
      (x) => x.egg === egg && (x.custom || null) === custom,
    );
    return {
      egg,
      custom,
      ...saved,
      name: eggName(egg, custom),
      farm: egg < 50 ? "Home" : egg < 100 ? "Virtue" : "Contracts",
    };
  });
  const total = (farm) => {
    const known = items.filter((x) => x.farm === farm && x.total != null);
    return known.length ? fmt(known.reduce((n, x) => n + x.total, 0)) : "—";
  };
  const thumbnail = (item, size) => {
    const url = eggIcon(item.egg, item.custom);
    return url
      ? `<img alt="" width="${size}" height="${size}" src="${esc(url)}">`
      : "";
  };
  const top = (farm) => {
    const best = items
      .filter((i) => i.farm === farm && i.total > 0)
      .sort((a, b) => b.total - a.total)[0];
    return best ? thumbnail(best, 26) : "";
  };
  $("report").innerHTML =
    `<div class="metrics">${metric("Home eggs", total("Home"), null, top("Home"))}${metric("Virtue eggs", total("Virtue"), null, top("Virtue"))}${metric("Contract deliveries", total("Contracts"), null, top("Contracts"))}${metric("Eggs recorded", items.filter((i) => i.total != null).length, items.length)}</div>
 <section><div class="bar"><h2>Production by egg</h2><button id="copy">Copy totals</button></div>
 <div class="filters"><input type="search" id="search" placeholder="Search eggs" aria-label="Search eggs"><select id="farm-filter" aria-label="Farm"><option value="">All farms</option><option>Home</option><option>Virtue</option><option>Contracts</option></select><select id="order" aria-label="Sort eggs"><option>Egg order</option><option>Most eggs</option><option>Peak population</option></select></div>
 <p class="note">Contract eggs use recorded personal deliveries · ${source === "archive" ? "Backup + archive" : "Backup only"}. Bars compare visible totals. Dashes indicate missing records.</p>
 <div class="egg-line columns"><span>Egg</span><span>Eggs</span><span>Peak chickens</span></div><div id="egg-list"></div></section>`;
  let list;
  function render() {
    list = items.filter(
      (x) =>
        (!$("farm-filter").value || x.farm === $("farm-filter").value) &&
        x.name.toLowerCase().includes($("search").value.toLowerCase().trim()),
    );
    const key = [null, "total", "peak"][$("order").selectedIndex];
    if (key) list.sort((a, b) => (b[key] ?? -1) - (a[key] ?? -1));
    const max = Math.max(...list.map((x) => x.total || 0));
    const peak = Math.max(...list.map((x) => x.peak || 0));
    $("egg-list").innerHTML =
      list
        .map((x, i) => {
          const icon = eggIcon(x.egg, x.custom);
          return `<div class="egg-line line"><div class="item">${icon ? `<img alt="" width="30" loading="lazy" src="${esc(icon)}">` : "<span></span>"}<button class="row-link" data-egg="${i}">${esc(x.name)}<small>${x.farm}</small></button></div><span>${fmt(x.total)}${max && x.total != null ? `<progress max="${max}" value="${x.total}" aria-label="Eggs"></progress>` : ""}</span><span>${fmt(x.peak)}${peak && x.peak != null ? `<progress aria-label="Peak chickens" max="${peak}" value="${x.peak}"></progress>` : ""}</span></div>`;
        })
        .join("") || '<p class="empty">No matching eggs.</p>';
    $("copy").textContent = "Copy totals";
  }
  $("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(
        [
          "Egg\tEggs\tPeak chickens",
          ...list.map((x) =>
            [x.name, number(x.total), number(x.peak)].join("\t"),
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
    const x = list[b.dataset.egg];
    showDetails(
      x.name,
      x.farm,
      `<div class="mission-hero">${thumbnail(x, 68)}${esc(x.name)}</div>` +
        group("Recorded totals", {
          Eggs: number(x.total),
          "Peak chickens": number(x.peak),
        }) +
        (x.runs || [])
          .map((r) =>
            group(r.name, {
              Accepted: timestamp(r.accepted),
              Delivered: number(r.amount),
              Chickens: number(r.peak),
            }),
          )
          .join(""),
    );
  };
  for (const id of ["search", "order", "farm-filter"]) $(id).oninput = render;
  render();
}
