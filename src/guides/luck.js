import { glowIcon } from "../ui/artifact-glow.js";
import { comparisonBars, tickStride } from "./luck-chart.js";
import { craftMisses, downloadLuck } from "./luck-png.js";
import {
  distribution,
  distinctDistribution,
} from "../domain/legendary-distribution.js";
import { assetUrl } from "../ui/asset-url.js";
import { FUN_NAMES } from "../ui/export-name.js";
import { refreshJoke } from "../ui/tooltip-humor.js";
import { nextJoke } from "../ui/tooltip-jokes.js";
import { esc } from "./render.js";

export { FUN_NAMES };

const fmt = (n) => (n > 0 && n < 0.05 ? "<0.1" : n.toFixed(1));
const delta = (n) =>
  Math.abs(n) < 0.05 ? "0.0" : (n > 0 ? "+" : "−") + Math.abs(n).toFixed(1);
const tone = (p) => (p == null ? "" : p >= 70 ? "good" : p <= 30 ? "bad" : "");
function ordinal(rank) {
  const n = Math.max(1, Math.min(99, Math.round(rank)));
  return (
    n +
    ((n >= 11 && n <= 13 ? "th" : { 1: "st", 2: "nd", 3: "rd" }[n % 10]) ||
      "th")
  );
}

function histogramBins(mean, count, dist) {
  const spread = Math.sqrt(mean) * 3;
  const low = Math.max(0, Math.floor(Math.min(mean - spread, count - 2)));
  const high = Math.min(
    Math.ceil(Math.max(mean + spread, count + 2, 6)),
    Math.max(count, dist.max ?? Infinity),
  );
  const step = Math.ceil((high - low + 1) / 52);
  const bins = [];
  for (let i = low; i <= high; i += step) {
    const p = dist.mass(i, i + step);
    bins.push({ i, p });
  }
  const max = Math.max(...bins.map((b) => b.p));
  return bins.map(({ i, p }) => ({
    i,
    p,
    step,
    relative: p / max,
    here: count >= i && count < i + step,
    expected: Math.round(mean) >= i && Math.round(mean) < i + step,
  }));
}

function histogram({ mean, owned: count, bins }) {
  const width = 324 / bins.length;
  const stride = tickStride(bins, 324, 11);
  const markerHalf = 19 + 4 * String(count).length;
  const clampX = (x, half) => Math.max(half, Math.min(340 - half, x));
  const step = bins[0].step,
    low = bins[0].i;
  const expX = Math.max(
    9,
    Math.min(331, 8 + ((mean - low + 0.5) / step) * width),
  );
  const bars = bins
    .map(({ i, p, step: s, relative, here }, j) => {
      const height = Math.max(1, relative * 84),
        x = 8 + j * width;
      return `<rect x="${x + 1}" y="${108 - height}" width="${Math.max(1, width - 2)}" height="${height}" rx="1.6" fill="${here ? "#ffda80" : "#8580ed"}"><title>${i}${s > 1 ? "–" + (i + s - 1) : ""} legendaries · ${(100 * p).toFixed(2)}%</title></rect>
 ${here ? `<path d="M${x + width / 2} 17 V${108 - height}" stroke="#ffda80" stroke-dasharray="2 2"/><text x="${clampX(x + width / 2, markerHalf)}" y="13" fill="#ffda80" font-weight="700">You · ${count}</text>` : ""}
 ${j % stride === 0 ? `<text x="${clampX(x + width / 2, 4 * String(i).length)}" y="125">${i}</text>` : ""}`;
    })
    .join("");
  return `<svg viewBox="0 0 340 130" role="img" aria-label="Estimated distribution of legendary counts, expected ${fmt(mean)}, you own ${count}" text-anchor="middle" font-size="11" fill="#c9c7eb"><path d="M8 108H332 M8 66H332 M8 24H332" stroke="#ffffff22" stroke-dasharray="3 3"/>${bars}<path d="M${expX.toFixed(1)} 19 V108" stroke="#15142c" stroke-opacity="0.45" stroke-width="3.5"/><path class="luck-expected-line" d="M${expX.toFixed(1)} 19 V108" stroke="#e1dbff" stroke-width="1.6" stroke-dasharray="3 2.5"/></svg>`;
}

function highlights(rows) {
  // Rank by rarity of the outcome, not by raw count. Skip differences
  // that round to zero and never label a surplus as unlucky.
  return [1, -1].flatMap((direction) => {
    const r = rows
      .filter((a) => a.rank != null && direction * (a.owned - a.mean) >= 0.05)
      .sort(
        (a, b) =>
          direction *
          (b.rank - a.rank || b.owned - b.mean - (a.owned - a.mean)),
      )[0];
    if (!r) return [];
    const ahead = direction === 1;
    return [
      {
        percentile: r.percentile,
        icon: r.icon,
        name: `T${r.tier}L ${r.name}`,
        title: ahead ? "Biggest win" : "Biggest miss",
        ahead,
        comparison: `${r.owned} owned · ${fmt(r.mean)} expected`,
        gap: `${Math.abs(r.owned - r.mean).toFixed(1)} ${ahead ? "ahead" : "behind"}`,
      },
    ];
  });
}

// For distinct tiers a duplicate shortfall cannot be a miss.
function tierHighlights(rows) {
  const choices = rows
    .filter((r) => r.mean > 0)
    .sort((a, b) => a.mean - b.mean);
  const found = choices.find((r) => r.owned > 0);
  const missing = choices.findLast((r) => !r.owned);
  return [found, missing].filter(Boolean).map((r) => {
    const chance = -100 * Math.expm1(-r.mean);
    return {
      name: `T${r.tier}L ${r.name}`,
      icon: r.icon,
      ahead: r.owned > 0,
      title: r.owned ? "Rarest find" : "Biggest miss",
      comparison: "Chance to find at least one",
      gap: chance > 99.9 ? ">99.9%" : fmt(chance) + "%",
    };
  });
}

function highlightCards(items) {
  if (!items.length) return "";
  return `<div class="luck-highlights">${items.map((h) => `<div>${glowIcon(`<img alt="" src="${assetUrl("/assets/" + esc(h.icon))}">`, 3)}<div><small>${h.title}${h.percentile ? " · " + h.percentile : ""}</small><strong>${esc(h.name)}</strong><span>${esc(h.comparison)}</span></div><b class="${h.ahead ? "good" : "bad"}">${h.gap}</b></div>`).join("")}</div>`;
}

// Use the unrounded percentile and shortfall. Rare drops remain opt-in.
const duplicates = new Set([
  "Ankh",
  "Beak of Midas",
  "Bottle",
  "Brooch",
  "Chalice",
  "Lunar Totem",
  "Martian Dust",
  "Medallion",
  "Mercury's Lens",
  "Necklace",
  "Puzzle Cube",
]);
function likelyDemoted(r) {
  const mean = r.craft + r.ships;
  return (
    duplicates.has(r.name) &&
    mean - r.owned >= 3 &&
    distribution(mean, r.owned).rank < 5
  );
}

export function luckSummary(
  { rows, missions, level },
  excluded = new Set(),
  distinct = false,
) {
  // Indices refer to the immutable farm snapshot, independent of table order.
  const ranked = rows.map((r, index) => {
    const mean = r.craft + r.ships;
    const rank = distribution(mean, r.owned)?.rank;
    return {
      ...r,
      index,
      excluded: excluded.has(index),
      mean,
      rank,
      percentile: rank == null ? null : ordinal(rank),
      tone: tone(rank),
    };
  });
  const included = ranked.filter((r) => !r.excluded);
  const sum = (key) => included.reduce((a, r) => a + r[key], 0);
  const copies = sum("owned");
  const owned = distinct ? included.filter((r) => r.owned > 0).length : copies;
  const craft = sum("craft"),
    ships = sum("ships");
  const dist = distinct
    ? distinctDistribution(
        included.map((r) => r.mean),
        owned,
      )
    : distribution(craft + ships, owned);
  const mean = distinct ? (dist?.expected ?? 0) : craft + ships;
  const rank = dist?.rank;
  const verdict =
    rank >= 70
      ? "Ahead of the odds"
      : rank <= 30
        ? "Behind the odds"
        : "Right on the curve";
  return {
    ranked,
    distinct,
    copies,
    highlights: distinct ? tierHighlights(included) : highlights(included),
    excludedCount: rows.length - included.length,
    emptyMessage:
      !included.length && rows.length
        ? "No artifacts selected for luck."
        : included.length < rows.length
          ? "No legendary opportunities in the selected artifacts."
          : "No legendary opportunities recorded yet.",
    owned,
    mean,
    rank,
    verdict,
    meta: `${level == null ? "" : `Crafting level ${level} · `}${sum("crafts").toLocaleString("en-US")} crafts · ${missions.toLocaleString("en-US")} missions`,
    craft,
    ships,
    craftLabel: fmt(craft),
    shipLabel: fmt(ships),
    expected: fmt(mean),
    difference: delta(owned - mean),
    percentile: dist ? ordinal(rank) + " percentile" : null,
    tone: tone(rank),
    bins: dist ? histogramBins(mean, owned, dist) : [],
  };
}
function comparison(summary) {
  const { owned, expected, difference, percentile } = summary;
  if (!percentile)
    return `<div class="luck-numbers luck-empty"><div>Owned<b>${owned}</b></div><div>Expected<b>${expected}</b></div><div>Difference<b>${difference}</b></div></div>`;

  const { ownedWidth, expectedWidth, craftShare } = comparisonBars(summary);
  const size =
    difference.length <= 4
      ? "short"
      : difference.length <= 6
        ? "medium"
        : "long";
  const gap = (width) =>
    width === 1 || difference === "0.0"
      ? ""
      : `<div class="luck-gap ${summary.tone}" role="img" aria-label="Difference ${difference}"><b class="${size}">${difference}</b></div>`;
  return `<div class="luck-verdict"><strong class="${summary.tone}">${summary.verdict}</strong><span>${percentile}</span></div>
 <div class="luck-numbers">
 <div>Owned<b>${owned}</b></div>
 <div class="luck-bar"><i style="width:${100 * ownedWidth}%"></i>${gap(ownedWidth)}</div>
 <div>Expected<b>${expected}</b></div>
 <div class="luck-bar"><i class="luck-split" style="width:${100 * expectedWidth}%"><i style="width:${100 * craftShare}%"></i></i>${gap(expectedWidth)}</div>
 ${summary.distinct ? `<div class="luck-types">Each tier counts once · ${summary.copies} ${summary.copies === 1 ? "copy" : "copies"}</div>` : `<div class="luck-sources"><span>Crafting <b>${summary.craftLabel}</b></span><span>Ships <b>${summary.shipLabel}</b></span></div>`}
 </div>`;
}

function overview(summary) {
  const { percentile } = summary;
  return `<div class="luck-hero">
 <div class="luck-meta"><strong>${summary.distinct ? "Unique artifacts" : "All copies"}</strong><span>${summary.meta}</span></div>
 <div class="luck-grid"><div class="luck-comparison">${comparison(summary)}
 </div><div class="luck-chart">${percentile ? `<strong>Luck distribution</strong><span class="luck-average">Expected ${summary.expected}</span>${histogram(summary)}` : summary.emptyMessage}</div></div>${highlightCards(summary.highlights)}</div>`;
}

function artifact(r) {
  const { owned, craft, ships, mean, rank } = r;
  return `<tr data-index="${r.index}"><th scope="row"><button type="button" class="luck-name" aria-label="Exclude T${r.tier}L ${esc(r.name)} from overall luck">${glowIcon(`<img class="${owned ? "found" : ""}" alt="" src="${assetUrl("/assets/" + esc(r.icon))}">`, owned ? 3 : 0)}<span>${esc(r.name)}<small>T${r.tier}L<span class="luck-mobile"> · ${r.crafts.toLocaleString("en-US")} crafts</span></small></span></button></th>
 <td class="luck-crafts">${r.crafts.toLocaleString("en-US")}</td><td>${fmt(mean)}<small class="luck-detail"><span>Craft ${fmt(craft)}</span><span>·</span><span>Ships ${fmt(ships)}</span></small></td>
 <td><b>${owned}</b></td><td class="luck-rank ${r.tone}"><strong class="luck-badge">Excluded</strong><div class="luck-result">${rank == null ? "—" : `<b>${delta(owned - mean)}</b> <span>${r.percentile}</span><div class="luck-meter"><i style="left:${rank}%"></i></div>`}</div></td></tr>`;
}

// Use unfiltered lifetime opportunities so discarding duplicates cannot
// switch the default back to a score that depends on keeping them.
const DISTINCT_THRESHOLD = 15;

export function mountLuck(root, farm, saveImage = downloadLuck) {
  if (!farm?.luck) {
    root.innerHTML = `<div class="luck-connect"><h2>${farm ? "History unavailable" : "How lucky is your farm?"}</h2><p>${farm ? "Sync your farm and reload to check for crafting and mission history." : "Enter your Egg ID to compare your legendaries with your craft and mission history."}<em class="tooltip-joke">${esc(nextJoke("legendaryLuck"))}</em></p><button class="g-bock-btn">${farm ? "My farm" : "Enter Egg ID"}</button></div>`;
    root.querySelector("button").onclick = () =>
      document.getElementById("guide-connect").click();
    return;
  }
  const selections = { distinct: new Map(), copies: new Map() };
  farm.luck.rows.forEach((r, i) => {
    if (likelyDemoted(r)) selections.copies.set(i, "auto");
  });
  const expected = farm.luck.rows.reduce(
    (sum, r) => sum + (r.craft + r.ships),
    0,
  );
  let mode = expected >= DISTINCT_THRESHOLD ? "distinct" : "copies";
  let excluded = selections[mode];
  let summary = luckSummary(farm.luck, excluded, mode === "distinct");
  let exportName =
    farm.name && farm.name !== "Your farm" ? String(farm.name).trim() : "";
  const filters = {
    All: () => true,
    Owned: (r) => r.owned > 0,
    Missing: (r) => !r.owned,
    "With crafts": (r) => r.crafts > 0,
  };
  const sorts = {
    "Most expected": (a, b) => b.mean - a.mean,
    "Luckiest first": (a, b) => (b.rank ?? -1) - (a.rank ?? -1),
    "Unluckiest first": (a, b) => (a.rank ?? 101) - (b.rank ?? 101),
    "Most crafts": (a, b) => b.crafts - a.crafts,
  };

  root.innerHTML = `<div class="luck-mode g-segmented" role="group" aria-label="Overall luck">
 <button type="button" data-mode="distinct" aria-pressed="${mode === "distinct"}">Unique artifacts</button>
 <button type="button" data-mode="copies" aria-pressed="${mode === "copies"}">All copies</button></div>
 <div class="luck-overview">${overview(summary)}</div>
 <div class="luck-notice"><span role="status"></span><button type="button">Reset</button></div>
 <div class="luck-actions"><button type="button" class="luck-download" aria-haspopup="dialog" title="Save your summary and full collection without your Egg ID"><svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg><span>Download PNG</span></button>
 <details data-joke-details="legendaryLuck"><summary>How the odds work</summary>
 <p>Expected counts combine each craft’s odds with completed missions. Crafting uses XP at each level and the repeat bonus for each recipe. Ship estimates use saved capacity when available and separate wasmegg drop fits before and after March 14, 2025, plus historical rates for pre-targeting extended Henerprise missions. Contract artifact cases are excluded because saves do not record item sources.</p>
 <p>Below ${DISTINCT_THRESHOLD} expected legendary copies, the calculator starts on All copies. At ${DISTINCT_THRESHOLD} or more, it starts on Unique artifacts and counts each legendary tier once. T3 and T4 Ankhs count separately. Both views include Virtue inventory.</p>
 <p>The All copies score compares your current inventory with lifetime odds. Demoting or consuming duplicates can lower your score. Only this view automatically excludes common artifacts below the 5th percentile with at least 3 fewer copies than expected.</p>
 <p>The table always shows copy counts. Your percentile estimates how often a similar farm would have fewer legendaries, counting half of ties. We use a Poisson model for copies and combine first-copy probabilities for unique artifacts.</p></details><div role="status"></div></div>
 <dialog class="luck-dialog luck-auto-dialog" aria-labelledby="luck-auto-title" aria-describedby="luck-auto-reason">
 <h2 id="luck-auto-title"></h2>
 <p id="luck-auto-reason">These counts are unusually low. We left them out of All copies because you may have demoted or consumed duplicates.</p>
 <ul></ul>
 <div class="farm-actions"><button type="button" class="g-bock-btn luck-include">Include all</button><button type="button" class="g-bock-btn luck-keep" autofocus>Keep exclusions</button></div>
 </dialog>
 <dialog class="luck-dialog luck-export-dialog" aria-labelledby="luck-export-title">
 <form class="luck-export-form">
 <h2 id="luck-export-title">Download PNG</h2>
 <label for="luck-export-name">Name on image</label>
 <div class="luck-export-field"><input id="luck-export-name" type="text" maxlength="32" autocomplete="off" spellcheck="false" placeholder="Optional"><button type="button" class="luck-export-clear" hidden>Clear</button></div>
 <div class="luck-export-presets" role="group" aria-label="Fun names">${FUN_NAMES.map((n) => `<button type="button">${esc(n)}</button>`).join("")}</div>
 <div class="luck-export-misses">
 <label for="luck-misses">Missing legendaries</label>
 <select id="luck-misses">${[10, 25, 50, 75, 100, 1].map((n) => `<option value="${n}"></option>`).join("")}<option value="0">Hide</option></select>
 </div>
 <div class="luck-export-error" role="alert"></div>
 <div class="farm-actions"><button type="button" class="g-bock-btn luck-export-cancel">Cancel</button><button type="submit" class="g-bock-btn luck-export-submit">Download PNG</button></div>
 </form>
 </dialog>
 <div class="luck-table"><header><h2>By artifact <small></small></h2><div class="g-segmented">${Object.keys(
   filters,
 )
   .map((k) => `<button aria-pressed="${k === "All"}">${k}</button>`)
   .join("")}</div>
 <select aria-label="Sort artifacts">${Object.keys(sorts)
   .map((k) => `<option>${k}</option>`)
   .join("")}</select></header>
 <table><thead><tr><th>Artifact</th><th class="luck-crafts">Crafts</th><th>Expected</th><th>Owned</th><th>Luck <span>· percentile</span></th></tr></thead><tbody></tbody></table></div>`;
  const download = root.querySelector(".luck-download"),
    dialog = root.querySelector(".luck-export-dialog"),
    exportForm = dialog.querySelector("form"),
    nameInput = dialog.querySelector("#luck-export-name"),
    misses = dialog.querySelector("#luck-misses"),
    clearName = dialog.querySelector(".luck-export-clear"),
    presets = dialog.querySelectorAll(".luck-export-presets button"),
    exportError = dialog.querySelector(".luck-export-error"),
    exportCancel = dialog.querySelector(".luck-export-cancel"),
    exportSubmit = dialog.querySelector(".luck-export-submit");
  function syncExportName() {
    const val = nameInput.value.trim();
    clearName.hidden = !nameInput.value;
    presets.forEach((chip) =>
      chip.setAttribute("aria-pressed", String(chip.textContent === val)),
    );
  }
  function setExportBusy(busy) {
    nameInput.disabled = busy;
    misses.disabled = busy;
    clearName.disabled = busy;
    exportCancel.disabled = busy;
    exportSubmit.disabled = busy;
    presets.forEach((chip) => (chip.disabled = busy));
    exportSubmit.textContent = busy ? "Saving…" : "Download PNG";
  }
  download.onclick = () => {
    nameInput.value = exportName;
    const missing = craftMisses(summary.ranked, 1);
    misses.parentElement.hidden = !missing.length;
    for (const option of misses.options) {
      const minimum = Number(option.value);
      if (!minimum) continue;
      const label = minimum === 1 ? "Any crafts" : `${minimum}+ crafts`;
      const count = missing.filter((r) => r.crafts >= minimum).length;
      option.textContent = `${label} (${count})`;
    }
    exportError.textContent = "";
    syncExportName();
    dialog.showModal();
    nameInput.focus();
    nameInput.select();
  };
  nameInput.oninput = syncExportName;
  clearName.onclick = () => {
    nameInput.value = "";
    syncExportName();
    nameInput.focus();
  };
  presets.forEach((chip) => {
    chip.onclick = () => {
      nameInput.value = chip.textContent;
      syncExportName();
    };
  });
  exportCancel.onclick = () => dialog.close();
  dialog.onclick = (event) => {
    if (event.target === dialog && !exportSubmit.disabled) dialog.close();
  };
  dialog.oncancel = (event) => {
    if (exportSubmit.disabled) event.preventDefault();
  };
  exportForm.onsubmit = async (event) => {
    event.preventDefault();
    exportName = nameInput.value.trim();
    exportError.textContent = "";
    setExportBusy(true);
    try {
      await saveImage(summary, exportName, Number(misses.value));
      dialog.close();
    } catch {
      exportError.textContent = "Couldn’t save the PNG. Please try again.";
    } finally {
      setExportBusy(false);
    }
  };
  const select = root.querySelector(".luck-table select"),
    buttons = root.querySelectorAll(".luck-table .g-segmented button");
  let filter = "All";
  const table = root.querySelector("tbody"),
    banner = root.querySelector(".luck-notice"),
    notice = banner.querySelector("span"),
    reset = banner.querySelector("button");
  function updateSelection() {
    const auto = [...excluded.values()].filter(
      (reason) => reason === "auto",
    ).length;
    // Keep the hint below the table unless we changed the selection on load.
    if (!auto && banner !== root.lastElementChild) root.append(banner);
    if (
      auto &&
      banner.previousElementSibling !== root.querySelector(".luck-overview")
    )
      root.querySelector(".luck-overview").after(banner);
    const count = summary.excludedCount;
    let message = "Tap an artifact row to exclude it from overall luck.";
    if (count) {
      const reason =
        auto === count
          ? `Auto-excluded ${auto} likely demoted ${auto === 1 ? "artifact" : "artifacts"}`
          : `${count} excluded${auto ? ` · ${auto} likely demoted` : ""}`;
      message = reason + ". Tap a row to adjust.";
    }
    if (notice.textContent !== message) notice.textContent = message;
    reset.hidden = !count;
    for (const row of table.querySelectorAll("tr[data-index]")) {
      const off = excluded.has(Number(row.dataset.index));
      row.classList.toggle("is-excluded", off);
      row.querySelector("button").setAttribute("aria-pressed", String(off));
    }
  }
  function recalculate() {
    summary = luckSummary(farm.luck, excluded, mode === "distinct");
    root.querySelector(".luck-overview").innerHTML = overview(summary);
    updateSelection();
  }
  const autoDialog = root.querySelector(".luck-auto-dialog");
  let notified = false;
  function showExclusions() {
    if (notified || mode !== "copies") return;
    notified = true;
    if (!excluded.size) return;
    autoDialog.querySelector("h2").textContent =
      `${excluded.size} ${excluded.size === 1 ? "tier" : "tiers"} auto-excluded`;
    refreshJoke(autoDialog.querySelector("#luck-auto-reason"), "legendaryLuck");
    autoDialog.querySelector("ul").innerHTML = summary.ranked
      .filter((r) => r.excluded)
      .map(
        (r) =>
          `<li><img alt="" src="${assetUrl("/assets/" + esc(r.icon))}"><div>T${r.tier}L ${esc(r.name)}<small>${r.owned} owned · ${fmt(r.mean)} expected</small></div></li>`,
      )
      .join("");
    autoDialog.showModal();
  }
  function includeAll() {
    excluded.clear();
    recalculate();
  }
  autoDialog.querySelector(".luck-keep").onclick = () => autoDialog.close();
  autoDialog.querySelector(".luck-include").onclick = () => {
    autoDialog.close();
    includeAll();
  };
  const modes = root.querySelectorAll(".luck-mode button");
  for (const button of modes)
    button.onclick = () => {
      mode = button.dataset.mode;
      excluded = selections[mode];
      for (const toggle of modes)
        toggle.setAttribute("aria-pressed", String(toggle === button));
      recalculate();
      showExclusions();
    };
  table.onclick = (event) => {
    const row = event.target.closest("tr[data-index]");
    if (!row) return;
    const index = Number(row.dataset.index);
    if (!excluded.delete(index)) excluded.set(index, "manual");
    recalculate();
  };
  reset.onclick = includeAll;
  function update() {
    const list = summary.ranked
      .filter(filters[filter])
      .sort(sorts[select.value]);
    root.querySelector("header small").textContent = list.length;
    table.innerHTML =
      list.map(artifact).join("") ||
      '<tr><td colspan="5">No matching artifacts</td></tr>';
    updateSelection();
  }
  select.onchange = update;
  buttons.forEach(
    (button) =>
      (button.onclick = () => {
        filter = button.textContent;
        buttons.forEach((b) =>
          b.setAttribute("aria-pressed", String(b === button)),
        );
        update();
      }),
  );
  update();
  showExclusions();
}
