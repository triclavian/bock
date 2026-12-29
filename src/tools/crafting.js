import { planSession, plannerRecipes } from "../domain/crafting-planner.js";
import { $, esc, displayNumber } from "../ui/display.js";
import { catalog } from "../ui/inventory-export.js";
import { icon } from "./inventory.js";
import { number } from "./grid.js";

const T4L_PRIORITY = [
  "8:3:0",
  "24:3:0",
  "27:3:0",
  "9:3:0",
  "11:3:0",
  "26:3:0",
  "10:3:0",
  "28:3:0",
  "5:3:0",
  "25:3:0",
  "0:3:0",
  "29:3:0",
  "12:3:0",
  "6:3:0",
  "23:3:0",
  "7:3:0",
  "21:3:0",
  "3:3:0",
  "30:3:0",
  "22:3:0",
  "4:3:0",
];
const t4lRank = (key) => {
  const i = T4L_PRIORITY.indexOf(key);
  return i === -1 ? T4L_PRIORITY.length : i;
};

const presets = {
  Contracts: ["8:3:0", "24:3:0", "27:3:0", "26:3:0"],
  Enlightenment: ["8:3:0", "9:3:0", "40:2:0"],
  Prestige: ["11:3:0", "10:3:0", "28:3:0", "0:3:0"],
  "Missing T4Ls": [...plannerRecipes.values()]
    .filter(
      (t) => catalog.get(t.key).tier === 4 && t.odds?.some(([r]) => r === 3),
    )
    .map((t) => t.key)
    .sort((a, b) => t4lRank(a) - t4lRank(b)),
  "Max crafting XP": [],
  Custom: [],
};
const ROLE_LABELS = {
  prep: "Prerequisite",
  push: "Level push",
  xp: "XP",
  target: "Target",
};
const RANKING_LIMIT = 20;

function label(key) {
  const a = catalog.get(key);
  return esc("T" + a.tier + " " + (a.family ?? a.name));
}
function compactMetric(title, value, total) {
  const text =
    typeof value === "number" ? displayNumber(value) : esc(value ?? "—");
  const exact =
    typeof value === "number"
      ? number(value) + (total != null ? " / " + number(total) : "")
      : "";
  return `<div${exact ? ` title="${esc(exact)}"` : ""}>
  <span>${esc(title)}</span>
  <strong>${text}${total != null ? `<small> / ${displayNumber(total)}</small>` : ""}</strong>
  ${total > 0 && Number.isFinite(value) ? `<progress aria-label="${esc(title)}" value="${value}" max="${total}"></progress>` : ""}
</div>`;
}
function targetOptions() {
  const groups = [
    ["T4 Artifacts", []],
    ["T3 Artifacts", []],
    ["T2 Artifacts", []],
    ["Stones & Materials", []],
  ];
  for (const key of plannerRecipes.keys()) {
    const a = catalog.get(key);
    const idx =
      a.kind !== "Artifact" ? 3 : a.tier === 4 ? 0 : a.tier === 3 ? 1 : 2;
    groups[idx][1].push(key);
  }
  return groups
    .filter(([, keys]) => keys.length)
    .map(
      ([name, keys]) =>
        `<optgroup label="${esc(name)}">${keys
          .sort((a, b) => label(a).localeCompare(label(b)))
          .map((k) => `<option value="${k}">${label(k)}</option>`)
          .join("")}</optgroup>`,
    )
    .join("");
}
function ownedCount(farmData, key, rarity) {
  const full = key.slice(0, -1) + rarity;
  if (farmData.ownedCounts) return farmData.ownedCounts[full] ?? 0;
  return farmData.owned?.includes(full) ? 1 : 0;
}
function ownedBadges(farmData, key) {
  const hasRarity = Boolean(plannerRecipes.get(key)?.odds?.length);
  const l = ownedCount(farmData, key, 3);
  const e = ownedCount(farmData, key, 2);
  const r = ownedCount(farmData, key, 1);
  const c = ownedCount(farmData, key, 0);
  if (!hasRarity)
    return c > 0
      ? `<span class="plan-owned">Owned: <b>${number(c)}</b></span>`
      : '<span class="plan-owned">None owned</span>';
  const parts = [];
  if (l > 0) parts.push(`<b class="Legendary">${number(l)}L</b>`);
  if (e > 0) parts.push(`<b class="Epic">${number(e)}E</b>`);
  if (r > 0) parts.push(`<b class="Rare">${number(r)}R</b>`);
  if (parts.length)
    return `<span class="plan-owned${l > 0 ? " plan-owned-legendary" : ""}">Owned: ${parts.join(" · ")}</span>`;
  return c > 0
    ? `<span class="plan-owned">Owned: ${number(c)} common · no shinies</span>`
    : '<span class="plan-owned">None owned</span>';
}
function formatPct(p) {
  if (p > 0.99995) return "&gt;99.99%";
  if (p < 0.00005) return "&lt;0.01%";
  return (100 * p).toFixed(2) + "%";
}
function oddsBlock(target) {
  const items = [];
  for (const [field, name, cls] of [
    ["legendary", "Legendary", "Legendary"],
    ["epic", "Epic+", "Epic"],
  ]) {
    const p = target[field];
    if (p == null) continue;
    items.push(
      `<div class="plan-odd plan-odd-${cls.toLowerCase()}"><span class="plan-odd-label">≥1 ${name}</span><strong class="${cls}">${formatPct(p)}</strong></div>`,
    );
  }
  return items.length ? `<div class="plan-odds">${items.join("")}</div>` : "";
}
function lootLink(key) {
  const a = catalog.get(key);
  return `/guides/ship-loot?item=${encodeURIComponent(a.id)}&tier=${encodeURIComponent(a.tier)}#loot-target`;
}
function limitBlock({ locked, missing, ge }, count, capped) {
  if (locked)
    return `<div class="plan-limit"><span class="plan-limit-label">Recipe locked</span><a class="plan-guide-link" href="/guides/crafting">Crafting guide ›</a></div>`;
  const chips = (missing ?? []).map(
    (x) =>
      `<a class="plan-need-chip" href="${lootLink(x.key)}" title="Find ships that drop ${label(x.key)}">${icon(catalog.get(x.key), 22)}<span><b>${number(x.count)} ×</b> ${label(x.key)}</span></a>`,
  );
  if (ge)
    chips.push(
      `<a class="plan-need-chip plan-need-ge" href="/guides/golden-eggs" title="Golden Eggs guide"><span><b>${number(ge)}</b> GE</span></a>`,
    );
  if (!chips.length) return "";
  const heading = count === 0 ? "Missing to craft 1" : "Next craft needs";
  const guideHref = missing?.length
    ? lootLink(missing[0].key)
    : "/guides/golden-eggs";
  const guideLabel = missing?.length
    ? "How to get materials ›"
    : "Golden Eggs guide ›";
  return `<div class="plan-limit">
 <span class="plan-limit-label">${capped ? `Capped at ${number(count)} · ` : ""}${heading}</span>
 <div class="plan-needs">${chips.join("")}</div>
 <a class="plan-guide-link" href="${guideHref}">${guideLabel}</a>
</div>`;
}
function row(key, body, end = "") {
  return `<div class="plan-row">${icon(catalog.get(key), 38)}<div>${body}</div>${end}</div>`;
}
function targetRow(target, i, all, caps, farmData) {
  const { key, count, ge, capped } = target;
  const cap = caps[key] ?? "";
  return `<div class="plan-target${count === 0 ? " plan-target-zero" : ""}">
 <div class="plan-target-head">
  ${icon(catalog.get(key), 44)}
  <div class="plan-target-title">
   <div class="plan-target-name"><b>${i + 1}. ${label(key)}</b> ${ownedBadges(farmData, key)}</div>
   <div class="plan-target-meta">${number(count)} ${count === 1 ? "craft" : "crafts"} · ${number(ge)} GE</div>
  </div>
  <div class="plan-actions"><input class="plan-cap" type="number" min="0" step="1" inputmode="numeric" placeholder="Max" aria-label="Max crafts for ${label(key)}" data-cap="${key}" value="${cap}">${[
    ["↑", "Raise priority", i === 0],
    ["↓", "Lower priority", i === all.length - 1],
    ["×", "Remove", false],
  ]
    .map(
      ([text, action, disabled], index) =>
        `<button type="button" data-index="${i}" data-action="${index}" aria-label="${action} ${label(key)}" ${disabled ? "disabled" : ""}>${text}</button>`,
    )
    .join("")}</div>
 </div>
 ${oddsBlock(target)}
 ${limitBlock(target.limit, count, capped)}
</div>`;
}

export function craftingView(data) {
  $("report").innerHTML = `<section class="plan">
 <div class="bar"><h2>Session</h2><select id="plan-farm" aria-label="Farm"><option value="normal">Home</option>${data.farms.virtue ? '<option value="virtue">Virtue</option>' : ""}</select></div>
 <div class="plan-controls">
 <label>GE budget <input id="plan-budget" type="number" min="0" step="1" inputmode="numeric"></label>
 ${data.ge == null ? "" : `<div class="plan-actions">${[50, 90, 100].map((n) => `<button type="button" data-share="${n}" aria-pressed="false">${n === 100 ? "All" : n + "%"}</button>`).join("")}</div><small>${number(data.ge)} GE available</small>`}
 <label><input id="plan-sale" type="checkbox" checked> 30% crafting sale</label>
 </div>
 <div class="plan-controls">
 <select id="plan-goal" aria-label="Goal">${Object.keys(presets)
   .map((name) => `<option>${name}</option>`)
   .join("")}</select>
 <select id="plan-add" aria-label="Add priority target"><option value="">+ Add target</option>${targetOptions()}</select>
 <label id="push-label"><input type="checkbox" id="plan-push" checked> Reach next level first</label>
 <label id="scarce-label"><input type="checkbox" id="plan-scarce" checked> Protect scarce materials</label>
 </div></section>
 <div id="plan-output" aria-live="polite"></div>`;
  const farm = $("plan-farm"),
    goal = $("plan-goal"),
    budget = $("plan-budget"),
    sale = $("plan-sale"),
    push = $("plan-push"),
    scarce = $("plan-scarce"),
    add = $("plan-add"),
    output = $("plan-output"),
    shareButtons = [...$("report").querySelectorAll("[data-share]")];
  let targets = [],
    caps = {},
    showAllRanking = false,
    timer = 0;

  function syncShareButtons() {
    if (data.ge == null) return;
    for (const button of shareButtons) {
      const n = Number(button.dataset.share);
      const expected = String(Math.floor((data.ge * n) / 100));
      button.setAttribute("aria-pressed", String(budget.value === expected));
    }
  }

  function render() {
    clearTimeout(timer);
    syncShareButtons();
    const maxXP = goal.value === "Max crafting XP";
    const pushVisible = !maxXP && data.xp != null;
    $("push-label").hidden = !pushVisible;
    $("scarce-label").hidden = !maxXP && !(pushVisible && push.checked);
    for (const option of add.options)
      option.disabled = Boolean(option.value) && targets.includes(option.value);
    const amount = budget.valueAsNumber;
    if (!Number.isSafeInteger(amount) || amount < 0) {
      output.innerHTML =
        '<p class="plan-notice" role="status">Enter a whole GE budget of zero or more.</p>';
      return;
    }
    const farmData = data.farms[farm.value];
    const { results, steps, start, end, ge, xp, ranking } = planSession(data, {
      domain: farm.value,
      targets,
      caps,
      budget: amount,
      sale: sale.checked,
      maxXP,
      push: push.checked,
      protectScarce: scarce.checked,
    });
    const levelLabel = !start
      ? "Level unknown"
      : start.level === end.level
        ? `Level ${start.level}`
        : `Level ${start.level} → ${end.level}`;
    const notices = [];
    if (data.ge != null && amount > data.ge)
      notices.push("Budget exceeds your wallet.");
    if (data.xp == null)
      notices.push("Save XP unavailable. Level and shiny odds are unknown.");
    const visibleRanking = scarce.checked
      ? ranking.filter((r) => !r.scarce.length)
      : ranking;
    const hiddenScarce = ranking.length - visibleRanking.length;
    const shownRanking = showAllRanking
      ? visibleRanking
      : visibleRanking.slice(0, RANKING_LIMIT);

    output.innerHTML = `
 <div class="metrics">${compactMetric("GE spent", ge)}${compactMetric("GE left", amount - ge)}${compactMetric("XP gained", xp)}${compactMetric(levelLabel, end?.required ? end.earned : end ? "Max" : null, end?.required)}</div>
 ${notices.map((n) => `<p class="plan-notice" role="status">${n}</p>`).join("")}
 ${results.length || !maxXP ? `<section><div class="bar"><h2>Priority targets</h2><span>Owned legendaries deprioritized in presets · GE includes prerequisites</span></div>${results.map((t, i, all) => targetRow(t, i, all, caps, farmData)).join("") || `<p class="note">${goal.value === "Missing T4Ls" ? "All T4 legendaries owned. " : ""}Choose a target above.</p>`}</section>` : ""}
 <section><div class="bar"><h2>Craft in order</h2><span>Uses unequipped common items · Assumes common ingredients</span></div>
 ${steps.map((s, i) => row(s.key, `<b>${i + 1}. ${number(s.count)} × ${label(s.key)}</b>${s.role ? ` <span class="plan-tag${s.role === "target" ? " plan-tag-target" : ""}">${ROLE_LABELS[s.role]}</span>` : ""}<small>${number(s.ge)} GE · +${number(s.xp)} XP</small>${s.scarce?.length ? `<small>Uses ${s.scarce.map(label).join(", ")}</small>` : ""}${s.level ? `<strong>Level ${s.level} reached</strong>` : ""}`)).join("") || '<p class="note">No crafts planned with this budget and inventory.</p>'}</section>
 ${
   maxXP
     ? `<section><div class="bar"><h2>XP per GE</h2><span>${hiddenScarce ? `${number(hiddenScarce)} using scarce materials hidden` : "Add targets above to reserve them first"}</span></div>
 <p class="note">Each option uses the remaining pool independently. The order above spends it once, highest efficiency first.</p>
 ${shownRanking.map((r) => row(r.key, `<b>${number(r.count)} × ${label(r.key)}</b> · ${r.ratio.toFixed(2)} XP/GE<small>${number(r.xp)} XP · ${number(r.ge)} GE</small>${r.scarce.length ? `<small>Uses ${r.scarce.map(label).join(", ")}</small>` : ""}`)).join("") || '<p class="note">No affordable XP crafts with current filters.</p>'}${visibleRanking.length > shownRanking.length ? `<div class="plan-more"><button type="button" id="plan-more">Show all ${number(visibleRanking.length)} options</button></div>` : ""}</section>`
     : ""
 }`;
  }
  function scheduleRender(refocusCap = null) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      render();
      if (refocusCap) {
        const input = output.querySelector(`[data-cap="${refocusCap}"]`);
        if (input) {
          input.focus();
          const len = input.value.length;
          input.setSelectionRange?.(len, len);
        }
      }
    }, 150);
  }
  function reset() {
    const farmData = data.farms[farm.value];
    const list = presets[goal.value];
    if (goal.value === "Missing T4Ls") {
      targets = list.filter((k) => ownedCount(farmData, k, 3) === 0);
    } else {
      // Deprioritize artifacts where a Legendary is already owned on this farm.
      const unowned = list.filter((k) => ownedCount(farmData, k, 3) === 0);
      const owned = list.filter((k) => ownedCount(farmData, k, 3) > 0);
      targets = [...unowned, ...owned];
    }
    caps = {};
    showAllRanking = false;
    render();
  }
  function custom() {
    if (goal.value !== "Max crafting XP") goal.value = "Custom";
    render();
  }
  function share(n) {
    budget.value =
      data.ge == null ? "" : String(Math.floor((data.ge * n) / 100));
  }
  for (const button of shareButtons)
    button.onclick = () => {
      share(Number(button.dataset.share));
      render();
    };
  goal.onchange = reset;
  farm.onchange = () =>
    goal.value === "Custom" || goal.value === "Max crafting XP"
      ? render()
      : reset();
  add.onchange = () => {
    if (!add.value) return;
    targets.push(add.value);
    add.value = "";
    custom();
  };
  output.onclick = (e) => {
    if (e.target.id === "plan-more") {
      showAllRanking = true;
      render();
      return;
    }
    const button = e.target.closest("[data-index]");
    if (!button) return;
    const i = Number(button.dataset.index),
      action = Number(button.dataset.action);
    const [key] = targets.splice(i, 1);
    const j = action === 0 ? i - 1 : i + 1;
    if (action !== 2) targets.splice(j, 0, key);
    else delete caps[key];
    custom();
    output
      .querySelector(
        `[data-index="${action === 2 ? Math.min(i, targets.length - 1) : j}"][data-action="${action}"]:enabled`,
      )
      ?.focus();
  };
  function updateCap(input, immediate) {
    const key = input.dataset.cap;
    const val = input.value.trim();
    if (val === "") delete caps[key];
    else if (
      Number.isSafeInteger(input.valueAsNumber) &&
      input.valueAsNumber >= 0
    )
      caps[key] = input.valueAsNumber;
    else return;
    if (immediate) render();
    else scheduleRender(key);
  }
  output.oninput = (e) => {
    const input = e.target.closest("[data-cap]");
    if (input) updateCap(input, false);
  };
  output.onchange = (e) => {
    const input = e.target.closest("[data-cap]");
    if (input) updateCap(input, true);
  };
  budget.oninput = () => {
    syncShareButtons();
    scheduleRender();
  };
  budget.onchange = sale.onchange = push.onchange = scarce.onchange = render;
  share(90);
  reset();
}
