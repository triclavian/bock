import { missionAt, lootOdds } from "../domain/guide-loot.js";
import { assetUrl } from "../ui/asset-url.js";
import { esc } from "./render.js";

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
 <div class="loot-line"><strong id="loot-level"></strong><span id="loot-cap"></span></div>
 <div id="loot-scale"></div>
 <input type="range" min="0" step="1" name="stars" aria-label="Ship stars">
 <div class="loot-options">
 <label><input name="target" type="checkbox"> Target each row</label>
 <label><input name="double" type="checkbox"> 2× capacity</label>
 </div>
 <div id="loot-note"></div>
 <div class="loot-toolbar">
 <div>Artifact tier${segments("tier", [1, 2, 3, 4], "Artifact tier")}</div>
 <div>Launches${segments("launches", [1, 3, 10, 30, 100], "Launches")}</div>
 </div>
 <div id="loot-heading" aria-live="polite"></div>
 <div class="loot-key">Tap odds to compare stars. <span>— Unavailable &nbsp; ··· Limited data</span></div>
 <div id="loot-hint"></div>
 <table aria-labelledby="loot-heading"></table>
 <div class="loot-method"><strong>How to read the odds</strong>
 <div>Each cell estimates at least one drop of that exact tier and rarity. Different drops can arrive together. Bars compare chances within each column.</div>
 <div>We divide matching drops by all items reported for that mission, star level and target, then treat each cargo slot as an independent draw. Estimates require at least five matches and 20 ships’ worth of items. Small samples can fluctuate between stars.</div>
 <div>For Path of Virtue, try Lunar Totem and Puzzle Cube for earnings and research. These community reports don’t separate Humility missions.</div>
 <div>Retrieved ${esc(data.retrieved)} from <a href="https://github.com/wasmegg-carpet/egg/tree/${esc(data.revision)}/wasmegg/artifact-explorer/data">wasmegg’s mission reports</a> (Menno’s drop data) and <a href="https://github.com/wasmegg-carpet/egg/tree/${esc(data.revision)}/wasmegg/_common/eiafx">quality tables</a>.</div></div>`;
}
function chart(data, state, row, r) {
  const artifact = data.artifacts[row];
  const mission = missionAt(data, state);
  const points = mission.voyage.levels.map((_, s) =>
    lootOdds(missionAt(data, state, s), artifact, row, state.tier, r),
  );
  const current = points[state.stars];
  const peak = Math.max(...points.map((p) => p.chance || 0));
  const label = `T${state.tier}${rarities[r][0]} ${esc(artifact.name)}`;
  return `<div class="loot-detail rarity-${r}">
 <div class="loot-line"><strong>${label} · ${state.launches} launch${state.launches === 1 ? "" : "es"}</strong><button data-close aria-label="Close chart">×</button></div>
 <div class="loot-chart">${points
   .map((p, s) => {
     const value =
       p.reason === "Limited data" ? "···" : p.reason ? "—" : percent(p.chance);
     return `<button data-star="${s}" aria-pressed="${s === state.stars}" aria-label="${s} stars, ${esc(p.reason || value)}">
 <span>${esc(value)}</span><i style="height:${p.chance ? Math.max(2, (78 * p.chance) / peak) : 0}px"></i>${s}★</button>`;
   })
   .join("")}</div>
 <div class="loot-metrics">${current.reason ? current.reason : `<span><b>${esc(percent(current.single))}</b> per launch</span><span><b>${num(current.median)} launch${current.median === 1 ? "" : "es"}</b> for a 50% chance</span>`}</div>
 <div>${current.total ? `${num(current.count)} matching drops in ${num(current.total)} reported items` : "No usable sample"} · Quality ${artifact.tiers[state.tier - 1].quality} · Ship max ${mission.maxQuality}</div>
 </div>`;
}

function table(data, state, selected) {
  const mission = missionAt(data, state);
  const columns = rarities.slice(0, [0, 1, 3, 4, 4][state.tier]);
  const rows = data.artifacts.map((a, i) =>
    columns.map((_, r) => lootOdds(mission, a, i, state.tier, r)),
  );
  const peaks = columns.map((_, r) =>
    Math.max(...rows.map((row) => row[r].chance || 0)),
  );
  return `<thead><tr><th scope="col">Artifact</th>${columns.map((name, r) => `<th scope="col" class="rarity-${r}">${name}</th>`).join("")}</tr></thead>
 <tbody>${rows
   .map((row, i) => {
     const a = data.artifacts[i];
     const image = assetUrl("/assets/" + a.tiers[state.tier - 1].icon);
     const reason = row[0].reason;
     const cells =
       reason && reason !== "Limited data"
         ? `<td colspan="${columns.length}">${reason}</td>`
         : row
             .map((p, r) => {
               if (p.reason === "No such rarity")
                 return '<td aria-label="No such rarity">—</td>';
               const value = p.reason ? "···" : percent(p.chance);
               return `<td><button class="rarity-${r}" data-odd="${i}-${r}" aria-expanded="${selected === i + "-" + r}" aria-label="${esc(a.name)} ${columns[r]}, ${esc(p.reason || value)}">${esc(value)}
 ${p.chance ? `<i style="width:${(84 * p.chance) / peaks[r]}%"></i>` : ""}</button></td>`;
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
    double: false,
  };
  let selected = null;
  root.innerHTML = controls(data);
  const find = (q) => root.querySelector(q);
  const slider = find('[name="stars"]');
  function draw() {
    const ship = data.ships[state.ship];
    const max = ship.voyages[state.duration].levels.length - 1;
    state.stars = Math.min(max, state.stars);
    const mission = missionAt(data, state);
    slider.max = max;
    slider.value = state.stars;
    slider.hidden = !max;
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
    find("#loot-level").textContent = max
      ? `${state.stars} / ${max} ★`
      : "No star upgrades";
    find("#loot-cap").textContent = `${mission.capacity} items per launch`;
    const focus = root.ownerDocument.activeElement;
    const scale = find("#loot-scale");
    const inScale = scale.contains(focus);
    const chartStar = focus?.closest(".loot-chart") && focus.dataset.star;
    const activeOdd =
      focus?.dataset.odd ||
      (focus?.hasAttribute("data-close") &&
        focus
          .closest("tr")
          .previousElementSibling.querySelector("[aria-expanded=true]")?.dataset
          .odd);
    scale.innerHTML = max
      ? Array.from(
          { length: max + 1 },
          (_, i) =>
            `<button data-star="${i}" aria-label="${i} stars" aria-pressed="${i === state.stars}" class="${i <= state.stars ? "filled" : ""}">${i ? "★" : "0"}</button>`,
        ).join("")
      : "";
    find("#loot-note").textContent = mission.target
      ? "Each row assumes a separate mission targeting that family."
      : ship.canTarget
        ? ""
        : "Targeting starts with Quintillion Chicken.";
    for (const b of root.querySelectorAll("[data-choice]"))
      b.setAttribute(
        "aria-pressed",
        state[b.dataset.choice] === Number(b.value),
      );
    find("#loot-heading").textContent =
      `T${state.tier} odds in ${state.launches} launch${state.launches === 1 ? "" : "es"} · ${state.stars}★`;

    find("table").innerHTML = table(data, state, selected);
    if (inScale || chartStar)
      find(
        `${inScale ? "#loot-scale" : ".loot-chart"} [data-star="${state.stars}"]`,
      )?.focus({ preventScroll: true });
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
