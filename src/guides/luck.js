import { distribution } from "../domain/legendary-distribution.js";
import { assetUrl } from "../ui/asset-url.js";
import { esc } from "./render.js";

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

function histogram(mean, count, dist) {
  const spread = Math.sqrt(mean) * 3;
  const low = Math.max(0, Math.floor(Math.min(mean - spread, count - 2)));
  const high = Math.ceil(Math.max(mean + spread, count + 2, 6));
  const step = Math.ceil((high - low + 1) / 52);
  const bins = [];
  for (let i = low; i <= high; i += step) {
    const p = dist.mass(i, i + step);
    bins.push({ i, p });
  }
  const max = Math.max(...bins.map((b) => b.p)),
    width = 324 / bins.length;
  const bars = bins
    .map(({ i, p }, j) => {
      const height = Math.max(1, (p / max) * 84),
        x = 8 + j * width;
      const here = count >= i && count < i + step,
        avg = Math.round(mean) >= i && Math.round(mean) < i + step;
      return `<rect x="${x + 1}" y="${108 - height}" width="${width - 2}" height="${height}" rx="1.6" fill="${here ? "#ffda80" : avg ? "#e1dbff" : "#8580ed"}"><title>${i}${step > 1 ? "–" + (i + step - 1) : ""} legendaries · ${(100 * p).toFixed(2)}%</title></rect>
 ${here ? `<path d="M${x + width / 2} 17 V${108 - height}" stroke="#ffda80" stroke-dasharray="2 2"/><text x="${Math.max(25, Math.min(315, x + width / 2))}" y="13" fill="#ffda80" font-weight="700">You · ${count}</text>` : ""}
 ${j % Math.ceil(bins.length / 6) === 0 ? `<text x="${x + width / 2}" y="125">${i}</text>` : ""}`;
    })
    .join("");
  return `<svg viewBox="0 0 340 130" role="img" aria-label="Estimated distribution of legendary counts, average ${fmt(mean)}, you own ${count}" text-anchor="middle" font-size="11" fill="#c9c7eb"><path d="M8 108H332 M8 66H332 M8 24H332" stroke="#ffffff22" stroke-dasharray="3 3"/>${bars}</svg>`;
}

function overview({ rows, missions, level }) {
  const sum = (key) => rows.reduce((a, r) => a + r[key], 0);
  const owned = sum("owned"),
    craft = sum("craft"),
    ships = sum("ships"),
    mean = craft + ships;
  const dist = distribution(mean, owned),
    rank = dist?.rank;
  const verdict =
    rank >= 70
      ? "Ahead of the odds"
      : rank <= 30
        ? "Behind the odds"
        : "Right on the curve";
  return `<div class="luck-hero">
 <div class="luck-meta"><strong>Overall luck</strong><span>${level == null ? "" : `Craft Lv. ${level} · `}${sum("crafts").toLocaleString("en-US")} crafts · ${missions.toLocaleString("en-US")} missions</span></div>
 <div class="luck-grid"><div>
 <div class="luck-numbers"><div>Owned<b>${owned}</b></div><div>Expected<b>${fmt(mean)}</b></div><div class="luck-diff ${tone(rank)}">Difference<b>${delta(owned - mean)}</b></div></div>
 ${
   dist
     ? `<div class="luck-verdict"><strong class="${tone(rank)}">${verdict}</strong> · ${ordinal(rank)} percentile</div>
 <div class="luck-split"><i style="width:${(100 * craft) / mean}%"></i></div>
 <div class="luck-sources"><span>Crafting <b>${fmt(craft)}</b></span><span>Ships <b>${fmt(ships)}</b></span></div>`
     : ""
 }
 </div><div class="luck-chart">${dist ? `<strong>Luck distribution</strong><span class="luck-average">Avg. ${fmt(mean)}</span>${histogram(mean, owned, dist)}` : "No legendary opportunities recorded yet."}</div></div></div>`;
}

function artifact(r) {
  const { owned, craft, ships, mean, rank } = r;
  return `<tr><th scope="row"><div class="luck-name"><img class="${owned ? "found" : ""}" alt="" src="${assetUrl("/assets/" + esc(r.icon))}"><span>${esc(r.name)}<small>T${r.tier}L<span class="luck-mobile"> · ${r.crafts.toLocaleString("en-US")} crafts</span></small></span></div></th>
 <td class="luck-crafts">${r.crafts.toLocaleString("en-US")}</td><td>${fmt(mean)}<small class="luck-detail"><span>Craft ${fmt(craft)}</span><span>·</span><span>Ships ${fmt(ships)}</span></small></td>
 <td><b>${owned}</b></td><td class="luck-rank ${tone(rank)}">${rank == null ? "—" : `<b>${delta(owned - mean)}</b> <span>${ordinal(rank)}</span><div><i style="left:${rank}%"></i></div>`}</td></tr>`;
}

export function mountLuck(root, farm) {
  if (!farm?.luck) {
    root.innerHTML = `<div class="luck-connect"><h2>${farm ? "History unavailable" : "How lucky is your farm?"}</h2><p>${farm ? "Sync your farm and reload to check for crafting and mission history." : "Enter your Egg ID to compare your legendaries with your craft and mission history."}</p><button class="g-bock-btn">${farm ? "My farm" : "Enter Egg ID"}</button></div>`;
    root.querySelector("button").onclick = () =>
      document.getElementById("guide-connect").click();
    return;
  }
  const rows = farm.luck.rows.map((r) => {
    const mean = r.craft + r.ships;
    return { ...r, mean, rank: distribution(mean, r.owned)?.rank };
  });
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
  root.innerHTML =
    overview(farm.luck) +
    `
 <details><summary>How the odds work</summary>
 <p>Expected counts add up each craft’s odds and the Ship Loot Explorer rates for completed missions. We spread crafts across lifetime XP, use saved capacity when available and adjust other drops for the extra slots taken by targeted loot.</p>
 <p>Owned counts include duplicates and Virtue inventory. Consumed or demoted copies are missing. The save doesn’t identify where each copy came from.</p>
 <p>Your percentile estimates how often a similar farm would have fewer legendaries, counting half of ties. It uses a Poisson model. Past misses don’t guarantee a drop.</p></details>
 <div class="luck-table"><header><h2>By artifact <small></small></h2><div class="g-segmented">${Object.keys(
   filters,
 )
   .map((k) => `<button aria-pressed="${k === "All"}">${k}</button>`)
   .join("")}</div>
 <select aria-label="Sort artifacts">${Object.keys(sorts)
   .map((k) => `<option>${k}</option>`)
   .join("")}</select></header>
 <table><thead><tr><th>Artifact</th><th class="luck-crafts">Crafts</th><th>Expected</th><th>Owned</th><th>Luck <span>· percentile</span></th></tr></thead><tbody></tbody></table></div>`;
  const select = root.querySelector("select"),
    buttons = root.querySelectorAll(".g-segmented button");
  let filter = "All";
  function update() {
    const list = rows.filter(filters[filter]).sort(sorts[select.value]);
    root.querySelector("header small").textContent = list.length;
    root.querySelector("tbody").innerHTML =
      list.map(artifact).join("") ||
      '<tr><td colspan="5">No matching artifacts</td></tr>';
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
}
