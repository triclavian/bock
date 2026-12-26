import { farmSource } from "./farm-source.js";
import { missionAt, lootOdds } from "../domain/guide-loot.js";
import { assetUrl } from "../ui/asset-url.js";
import { esc } from "../ui/display.js";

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
 <div class="loot-method">Odds assume independent drops, fitted to post-March 2025 <a href="https://github.com/wasmegg-carpet/egg/tree/${esc(data.revision)}/wasmegg/artifact-explorer/data">wasmegg drop data</a> and <a href="https://github.com/wasmegg-carpet/egg/tree/${esc(data.revision)}/wasmegg/_common/eiafx">quality tables</a> · Retrieved ${esc(data.retrieved)}</div>`;
}
// Both views use the same absolute 0–100% scale, even for very rare drops.
function expected(n) {
  if (n >= 100) return Math.round(n).toLocaleString("en-US");
  if (n >= 10) return Number(n.toFixed(1)).toLocaleString("en-US");
  if (n >= 0.01) return String(Number(n.toFixed(2)));
  return "<0.01";
}
function probabilityBar(chance, cls = "") {
  return `<i class="loot-track${cls ? " " + cls : ""}" aria-hidden="true" style="--chance:${chance}"></i>`;
}
function metricCells(p, launches) {
  if (p.reason)
    return `<span class="loot-metric-reason">${esc(p.reason)}</span>`;
  const avgLabel = launches === 1 ? "avg / launch" : `avg in ${launches}`;
  return `<span><b>${esc(percent(p.single))}</b> / launch</span><span><b>${esc(expected(p.expected))}</b> ${avgLabel}</span><span><b>${num(p.median)}</b> for 50%</span>`;
}
function chart(data, state, row, r) {
  const artifact = data.artifacts[row];
  const canTarget = data.ships[state.ship].canTarget;
  const mission = missionAt(data, state);
  const idx = launchCounts.indexOf(state.launches);
  const uPoints = launchCounts.map((launches) =>
    lootOdds(
      { ...mission, target: false, launches },
      artifact,
      row,
      state.tier,
      r,
    ),
  );
  const tPoints = canTarget
    ? launchCounts.map((launches) =>
        lootOdds(
          { ...mission, target: true, launches },
          artifact,
          row,
          state.tier,
          r,
        ),
      )
    : null;
  const activePoints = mission.target ? tPoints : uPoints;
  const current = activePoints[idx];
  const item = artifact.tiers[state.tier - 1];
  const label =
    artifact.material || artifact.stone
      ? `T${state.tier} ${esc(artifact.name)}${artifact.stone && state.tier === 1 ? " Fragment" : ""}`
      : `T${state.tier}${rarities[r][0]} ${esc(artifact.name)}`;
  const hasAny = canTarget
    ? !uPoints[idx].reason || !tPoints[idx].reason
    : !current.reason;
  const chartHtml = !hasAny
    ? ""
    : canTarget
      ? `<div class="loot-legend" aria-hidden="true"><span class="is-untargeted">Untargeted</span><span class="is-targeted">Targeted</span></div>
 <div class="loot-chart is-paired" role="group" aria-label="Chance of at least one by number of launches">${launchCounts
   .map((launches, i) => {
     const u = uPoints[i];
     const t = tPoints[i];
     const uVal = u.reason ? "—" : percent(u.chance);
     const tVal = t.reason ? "—" : percent(t.chance);
     return `<button data-choice="launches" value="${launches}" aria-pressed="${launches === state.launches}" aria-label="${launches} launch${launches === 1 ? "" : "es"}: untargeted ${esc(u.reason || uVal)}, targeted ${esc(t.reason || tVal)}">
 <span class="loot-vals"><span class="loot-val-u">${esc(uVal)}</span><span class="loot-val-t">${esc(tVal)}</span></span>
 <span class="loot-bars">${probabilityBar(u.reason ? 0 : u.chance, "is-untargeted")}${probabilityBar(t.reason ? 0 : t.chance, "is-targeted")}</span>${launches}</button>`;
   })
   .join("")}</div>`
      : `<div class="loot-chart" role="group" aria-label="Chance of at least one by number of launches">${uPoints
          .map((p, i) => {
            const launches = launchCounts[i];
            const value = esc(percent(p.chance));
            return `<button data-choice="launches" value="${launches}" aria-pressed="${launches === state.launches}" aria-label="${launches} launch${launches === 1 ? "" : "es"}, ${value}">
 <span>${value}</span>${probabilityBar(p.chance)}${launches}</button>`;
          })
          .join("")}</div>`;
  const metricsHtml = canTarget
    ? `<div class="loot-metrics-rows">
 <div class="loot-metric-row${!mission.target ? " is-active" : ""}"><span class="loot-mode is-untargeted">Untargeted</span>${metricCells(uPoints[idx], state.launches)}</div>
 <div class="loot-metric-row${mission.target ? " is-active" : ""}"><span class="loot-mode is-targeted">Targeted</span>${metricCells(tPoints[idx], state.launches)}</div>
 </div>`
    : `<div class="loot-metrics">${metricCells(current, state.launches)}</div>`;
  const rateParts = canTarget
    ? [
        uPoints[idx].rate
          ? `Untargeted ${esc(percent(uPoints[idx].rate))}`
          : null,
        tPoints[idx].rate
          ? `Targeted ${esc(percent(tPoints[idx].rate))}`
          : null,
      ].filter(Boolean)
    : current.rate
      ? [esc(percent(current.rate))]
      : [];
  const rateLine = rateParts.length
    ? `Est. ${rateParts.join(" · ")} per item`
    : "Out of range";
  return `<div class="loot-detail rarity-${r}" data-mode="${mission.target ? "targeted" : "untargeted"}">
 <div class="loot-line"><strong>${label} · Odds by launch count</strong><button data-close="${row}-${r}" aria-label="Close chart">×</button></div>
 ${chartHtml}
 ${metricsHtml}
 <div>${rateLine} · Quality ${item.quality} · Ship max ${mission.maxQuality}</div>
 </div>`;
}

function table(data, state, selected) {
  const mission = missionAt(data, state);
  const canTarget = data.ships[state.ship].canTarget;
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
     const altAvailable =
       Boolean(reason && canTarget) &&
       !lootOdds({ ...mission, target: !mission.target }, a, i, state.tier, 0)
         .reason;
     const cells = reason
       ? `<td colspan="${columns.length}">${
           altAvailable
             ? `<button class="loot-reason-btn" data-odd="${i}-0" aria-expanded="${selected === i + "-0"}" aria-label="${esc(a.name)}: ${esc(reason)}, compare with ${mission.target ? "untargeted" : "targeted"}">${esc(reason)}</button>`
             : esc(reason)
         }</td>`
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

export function renderLoot(root, data, farm) {
  const savedStars = (ship) => (farm ? (farm.stars[ship] ?? 0) : 5);
  const initialShip = farm ? (farm.ship ?? 0) : 10;
  const state = {
    ship: initialShip,
    stars: savedStars(initialShip),
    research: farm?.research ?? 10,
    duration: 2,
    tier: 4,
    launches: 3,
    target: false,
  };
  let selected = null;
  root.innerHTML = farmSource("loot", farm, true) + controls(data);
  const find = (q) => root.querySelector(q);
  find('[name="ship"]').value = String(state.ship);
  find('[name="research"]').value = String(state.research);
  const slider = find('[name="stars"]');
  function draw() {
    const ship = data.ships[state.ship];
    const max = ship.voyages[state.duration].maxStars;
    state.stars = Math.min(max, state.stars);
    find(".farm-source").outerHTML = farmSource(
      "loot",
      farm,
      state.stars === savedStars(state.ship) &&
        state.research === farm?.research,
    );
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
    if (target.name === "ship" && farm) state.stars = savedStars(target.value);
    state[target.name] =
      target.type === "checkbox" ? target.checked : Number(target.value);
    draw();
  });
  root.addEventListener("click", (event) => {
    const b = event.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-farm-connect")) return;
    if (b.dataset.farmReset) {
      state.stars = savedStars(state.ship);
      state.research = farm.research;
      find('[name="research"]').value = String(state.research);
      draw();
      find('[name="ship"]').focus({ preventScroll: true });
      return;
    }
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
export async function mountLoot(root, farm) {
  try {
    request ??= fetch("/guide-data/ship-loot.json").then((response) => {
      if (!response.ok) throw Error("Loot unavailable");
      return response.json();
    });
    const data = await request;
    if (root.isConnected) renderLoot(root, data, farm);
  } catch {
    request = null;
    root.innerHTML = "Could not load ship drops. <button>Try again</button>";
    root.querySelector("button").onclick = () => mountLoot(root, farm);
  }
}
