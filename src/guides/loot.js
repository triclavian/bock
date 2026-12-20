import { missionAt, lootOdds } from "../domain/guide-loot.js";
import { assetUrl } from "../ui/asset-url.js";
import { esc } from "./render.js";

const launchCounts = [1, 3, 10, 30, 100];
const rarities = ["Common", "Rare", "Epic", "Legendary"];
const num = (n) => n.toLocaleString("en-US");
function percent(p) {
  const v = p * 100;
  if (v >= 99.95) return ">99.9%";
  if (v < 0.001) return "<0.001%";
  return Number(v.toFixed(v >= 10 ? 1 : v >= 1 ? 2 : 3)) + "%";
}
function segments(name, values, label) {
  return `<div class="loot-switch" role="group" aria-label="${label}">${values.map((n) => `<button data-choice="${name}" value="${n}">${name === "tier" ? "T" : ""}${n}</button>`).join("")}</div>`;
}
function controls(data) {
  return `<div class="loot-fields">
 <label>Ship<select name="ship">${data.ships
   .map((s, i) => `<option value="${i}">${esc(s.name)}</option>`)
   .reverse()
   .join("")}</select></label>
 <label>Mission<select name="duration"><option value="2">Extended</option><option value="1">Standard</option><option value="0">Short</option></select></label>
 <label>Zero-G level<select name="research">${Array.from({ length: 11 }, (_, i) => `<option value="${10 - i}">${10 - i} (+${(10 - i) * 5}%)</option>`).join("")}</select></label>
 </div>
 <div class="loot-options">
 <label><input name="target" type="checkbox"> Target each row</label>
 <span id="loot-cap"></span>
 </div>
 <div id="loot-note"></div>
 <div class="loot-toolbar">
 <div>Tier${segments("tier", [1, 2, 3, 4], "Tier")}</div>
 <div>Launches${segments("launches", launchCounts, "Launches")}</div>
 </div>
 <div id="loot-hint"></div>
 <div class="loot-results">
 <div class="loot-stars">
 <div id="loot-scale"></div>
 <input type="range" min="0" step="1" name="stars" aria-label="Ship stars">
 </div>
 <table></table>
 </div>
 <div class="loot-method">Odds assume independent drops, fitted to <a href="https://github.com/wasmegg-carpet/egg/tree/${esc(data.revision)}/wasmegg/artifact-explorer/data">wasmegg drop data</a> and <a href="https://github.com/wasmegg-carpet/egg/tree/${esc(data.revision)}/wasmegg/_common/eiafx">quality tables</a> · Retrieved ${esc(data.retrieved)}</div>`;
}
// Both views use the same absolute 0–100% scale, even for very rare drops.
function probabilityBar(chance) {
  return `<i class="loot-track" aria-hidden="true" style="--chance:${chance}"></i>`;
}
function chart(data, state, row, r) {
  const artifact = data.artifacts[row];
  const mission = missionAt(data, state);
  const points = launchCounts.map((launches) =>
    lootOdds({ ...mission, launches }, artifact, row, state.tier, r),
  );
  const current = points[launchCounts.indexOf(state.launches)];
  const item = artifact.tiers[state.tier - 1];
  const label =
    artifact.material || artifact.stone
      ? `T${state.tier} ${esc(artifact.name)}${artifact.stone && state.tier === 1 ? " Fragment" : ""}`
      : `T${state.tier}${rarities[r][0]} ${esc(artifact.name)}`;
  return `<div class="loot-detail rarity-${r}">
 <div class="loot-line"><strong>${label} · Odds by launch count</strong><button data-close="${row}-${r}" aria-label="Close chart">×</button></div>
 ${
   current.reason
     ? ""
     : `<div class="loot-chart" role="group" aria-label="Chance of at least one by number of launches">${points
         .map((p, i) => {
           const launches = launchCounts[i];
           const value = esc(percent(p.chance));
           return `<button data-choice="launches" value="${launches}" aria-pressed="${launches === state.launches}" aria-label="${launches} launch${launches === 1 ? "" : "es"}, ${value}">
 <span>${value}</span>${probabilityBar(p.chance)}${launches}</button>`;
         })
         .join("")}</div>`
 }
 <div class="loot-metrics">${current.reason ? current.reason : `<span><b>${esc(percent(current.single))}</b> per launch</span><span><b>${num(current.median)} launch${current.median === 1 ? "" : "es"}</b> for a 50% chance</span>`}</div>
 <div>${current.rate ? `Est. ${esc(percent(current.rate))} per item` : "Out of range"} · Quality ${item.quality} · Ship max ${mission.maxQuality}</div>
 </div>`;
}

function table(data, state, selected) {
  const mission = missionAt(data, state);
  const columns = rarities.slice(0, [0, 1, 3, 4, 4][state.tier]);
  const rows = data.artifacts.map((a, i) =>
    a.tiers[state.tier - 1]
      ? columns.map((_, r) => lootOdds(mission, a, i, state.tier, r))
      : null,
  );
  return `<thead><tr><th scope="col">Item</th>${columns.map((name, r) => `<th scope="col" class="rarity-${r}">${name}</th>`).join("")}</tr></thead>
 <tbody>${rows
   .map((row, i) => {
     if (!row) return "";
     const a = data.artifacts[i];
     const image = assetUrl("/assets/" + a.tiers[state.tier - 1].icon);
     const reason = row[0].reason;
     const cells = reason
       ? `<td colspan="${columns.length}">${reason}</td>`
       : row
           .map((p, r) => {
             if (p.reason === "No such rarity")
               return '<td aria-label="No such rarity">—</td>';
             const value = p.reason ? "···" : percent(p.chance);
             return `<td><button class="rarity-${r}" data-odd="${i}-${r}" aria-expanded="${selected === i + "-" + r}" aria-label="${esc(a.name)} ${columns[r]}, ${esc(p.reason || value)}">${esc(value)}
 ${p.reason ? "" : probabilityBar(p.chance)}</button></td>`;
           })
           .join("");
     return `<tr><th scope="row"><div><img src="${esc(image)}" alt="">${esc(a.name)}</div></th>${cells}</tr>${selected?.startsWith(i + "-") ? `<tr><td colspan="${columns.length + 1}">${chart(data, state, i, Number(selected.split("-")[1]))}</td></tr>` : ""}`;
   })
   .join("")}</tbody>`;
}

export function renderLoot(root, data) {
  const state = {
    ship: 10,
    duration: 2,
    stars: 5,
    research: 10,
    tier: 4,
    launches: 3,
    target: false,
  };
  let selected = null;
  root.innerHTML = controls(data);
  const find = (q) => root.querySelector(q);
  const slider = find('[name="stars"]');
  function draw() {
    const ship = data.ships[state.ship];
    const max = ship.voyages[state.duration].maxStars;
    state.stars = Math.min(max, state.stars);
    const mission = missionAt(data, state);
    slider.max = max;
    slider.value = state.stars;
    find(".loot-stars").hidden = !max;
    find('[name="target"]').disabled = !ship.canTarget;
    find('[name="target"]').checked = mission.target;
    const available = [1, 2, 3, 4].filter((tier) =>
      data.artifacts.some((a, i) => lootOdds(mission, a, i, tier, 0).chance),
    );
    find("#loot-hint").textContent =
      available.length && !available.includes(state.tier)
        ? "No reliable T" +
          state.tier +
          " odds here. Try " +
          available.map((t) => "T" + t).join(" or ") +
          "."
        : "";
    find("#loot-cap").textContent = `${mission.capacity} items per launch`;
    const focus = root.ownerDocument.activeElement;
    const scale = find("#loot-scale");
    const inScale = scale.contains(focus);
    const chartChoice = focus?.closest(".loot-chart") && focus.value;
    const activeOdd = focus?.dataset.odd || focus?.dataset.close;
    scale.innerHTML = max
      ? Array.from(
          { length: max + 1 },
          (_, i) =>
            `<button data-star="${i}" aria-label="${i} stars" aria-pressed="${i === state.stars}" class="${i <= state.stars ? "filled" : ""}">${i ? "★" : "0"}</button>`,
        ).join("")
      : "";
    find("#loot-note").textContent = ship.canTarget
      ? ""
      : "Targeting starts with Quintillion Chicken.";
    for (const b of root.querySelectorAll("[data-choice]"))
      b.setAttribute(
        "aria-pressed",
        state[b.dataset.choice] === Number(b.value),
      );
    find("table").setAttribute(
      "aria-label",
      `T${state.tier} odds in ${state.launches} launch${state.launches === 1 ? "" : "es"}`,
    );

    find("table").innerHTML = table(data, state, selected);
    if (inScale)
      find(`#loot-scale [data-star="${state.stars}"]`)?.focus({
        preventScroll: true,
      });
    if (chartChoice)
      find(`.loot-chart [value="${chartChoice}"]`)?.focus({
        preventScroll: true,
      });
    if (activeOdd)
      find(`[data-odd="${activeOdd}"]`)?.focus({ preventScroll: true });
  }
  slider.addEventListener("input", () => {
    state.stars = Number(slider.value);
    draw();
  });
  root.addEventListener("change", ({ target }) => {
    if (target === slider) return;
    state[target.name] =
      target.type === "checkbox" ? target.checked : Number(target.value);
    draw();
  });
  root.addEventListener("click", (event) => {
    const b = event.target.closest("button");
    if (!b) return;
    const { choice, odd, star, close } = b.dataset;
    if (choice) {
      state[choice] = Number(b.value);
      if (choice === "tier") selected = null;
    } else if (star !== undefined) state.stars = Number(star);
    else if (odd) selected = selected === odd ? null : odd;
    else if (close !== undefined) selected = null;
    draw();
    if (odd && selected) {
      const detail = find(".loot-detail");
      if (detail && detail.getBoundingClientRect().bottom > window.innerHeight)
        detail.scrollIntoView?.({ block: "nearest" });
    }
  });
  draw();
}

let request;
export async function mountLoot(root) {
  try {
    request ??= fetch("/guide-data/ship-loot.json").then((response) => {
      if (!response.ok) throw Error("Loot unavailable");
      return response.json();
    });
    const data = await request;
    if (root.isConnected) renderLoot(root, data);
  } catch {
    request = null;
    root.innerHTML = "Could not load ship drops. <button>Try again</button>";
    root.querySelector("button").onclick = () => mountLoot(root);
  }
}
