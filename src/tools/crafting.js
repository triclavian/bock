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
function artifactOptions() {
  const groups = [
    ["T4 Artifacts", []],
    ["T3 Artifacts", []],
    ["T2 Artifacts", []],
  ];
  for (const key of plannerRecipes.keys()) {
    const a = catalog.get(key);
    if (a.kind !== "Artifact") continue;
    const idx = a.tier === 4 ? 0 : a.tier === 3 ? 1 : 2;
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
function stoneOptions() {
  const groups = [
    ["Stones", []],
    ["Materials", []],
  ];
  for (const key of plannerRecipes.keys()) {
    const a = catalog.get(key);
    if (a.kind === "Artifact") continue;
    groups[a.kind === "Material" ? 1 : 0][1].push(key);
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
function ownedSummary(farmData, key) {
  const hasRarity = Boolean(plannerRecipes.get(key)?.odds?.length);
  const l = ownedCount(farmData, key, 3);
  const e = ownedCount(farmData, key, 2);
  const r = ownedCount(farmData, key, 1);
  const c = ownedCount(farmData, key, 0);
  if (!hasRarity)
    return c > 0
      ? `<span class="plan-have-item"><b>${number(c)}</b> owned</span>`
      : '<span class="plan-have-empty">None owned</span>';
  const items = [];
  if (l > 0)
    items.push(
      `<span class="plan-have-item"><b class="Legendary">${number(l)}</b> Legendary</span>`,
    );
  if (e > 0)
    items.push(
      `<span class="plan-have-item"><b class="Epic">${number(e)}</b> Epic</span>`,
    );
  if (r > 0)
    items.push(
      `<span class="plan-have-item"><b class="Rare">${number(r)}</b> Rare</span>`,
    );
  if (c > 0)
    items.push(
      `<span class="plan-have-item"><b>${number(c)}</b> Common</span>`,
    );
  return items.length
    ? items.join("")
    : '<span class="plan-have-empty">None owned</span>';
}
function formatPct(p) {
  if (p > 0.99995) return "&gt;99.99%";
  if (p < 0.00005) return "&lt;0.01%";
  return (100 * p).toFixed(2) + "%";
}
function formatLevel(prog) {
  if (!prog) return "Unknown";
  if (!prog.required) return `Lv ${prog.level} (Max)`;
  const pct = Math.min(99, Math.floor((100 * prog.earned) / prog.required));
  return `Lv ${prog.level} (${pct}%)`;
}
function stateStrip(step) {
  const geTitle = `${number(step.geBefore)} → ${number(step.geAfter)} GE`;
  const geDelta =
    step.ge > 0
      ? `<small class="plan-delta">−${displayNumber(step.ge)}</small>`
      : '<small class="plan-delta">0 GE</small>';
  const knownLevel = Boolean(step.levelBefore && step.levelAfter);
  const leveledUp =
    knownLevel && step.levelAfter.level > step.levelBefore.level;
  const levelBody = knownLevel
    ? `<span class="plan-flow-val">${formatLevel(step.levelBefore)} <span class="plan-arrow" aria-hidden="true">→</span> <strong${leveledUp ? ' class="plan-level-up"' : ""}>${formatLevel(step.levelAfter)}</strong></span>${step.xp > 0 ? `<small class="plan-delta">+${displayNumber(step.xp)} XP</small>` : ""}${leveledUp ? `<span class="plan-tag plan-tag-target">Level ${step.levelAfter.level}</span>` : ""}`
    : '<span class="plan-have-empty">Level unknown</span>';
  const xpTitle = step.xp > 0 ? ` title="+${esc(number(step.xp))} XP"` : "";
  return `<div class="plan-state">
  <div class="plan-flow" title="${esc(geTitle)}">
   <span class="plan-col-label">Golden Eggs</span>
   <div class="plan-flow-line"><span class="plan-flow-val">${displayNumber(step.geBefore)} <span class="plan-arrow" aria-hidden="true">→</span> <strong>${displayNumber(step.geAfter)}</strong></span>${geDelta}</div>
  </div>
  <div class="plan-flow${leveledUp ? " plan-flow-levelup" : ""}"${xpTitle}>
   <span class="plan-col-label">Crafting level</span>
   <div class="plan-flow-line">${levelBody}</div>
  </div>
 </div>`;
}
function afterBlock(step, farmData) {
  const { key, count, role } = step;
  if (count === 0)
    return '<span class="plan-have-empty">0 crafts planned</span>';
  const odds = plannerRecipes.get(key)?.odds ?? [];
  if (!odds.length) {
    if (role === "prep")
      return `<div class="plan-after-stat"><strong>+${number(count)}</strong><span>for targets below</span></div>`;
    const before = ownedCount(farmData, key, 0);
    return `<div class="plan-after-stat"><strong>+${number(count)}</strong><span>→ <b>${number(before + count)}</b> total</span></div>`;
  }
  const hasR = odds.some(([r]) => r === 1);
  const hasE = odds.some(([r]) => r === 2);
  const hasL = odds.some(([r]) => r === 3);
  const items = [];
  for (const [show, field, name, cls] of [
    [hasR, "rare", hasE || hasL ? "Rare+" : "Rare", "Rare"],
    [hasE, "epic", hasL ? "Epic+" : "Epic", "Epic"],
    [hasL, "legendary", "Legendary", "Legendary"],
  ]) {
    if (!show || step[field] == null) continue;
    items.push(
      `<div class="plan-odd plan-odd-${cls.toLowerCase()}"><span class="plan-odd-label">≥1 ${name}</span><strong class="${cls}">${formatPct(step[field])}</strong></div>`,
    );
  }
  if (!items.length)
    return `<div class="plan-after-stat"><strong>+${number(count)}</strong><span>${count === 1 ? "craft" : "crafts"}</span></div>`;
  return `<div class="plan-odds">${items.join("")}</div>`;
}
function lootLink(key) {
  const a = catalog.get(key);
  return `/guides/ship-loot?item=${encodeURIComponent(a.id)}&tier=${encodeURIComponent(a.tier)}#loot-target`;
}
function limitBlock({ locked, missing, ge }, count) {
  if (locked)
    return '<div class="plan-limit"><span class="plan-limit-label">Recipe locked</span></div>';
  const chips = (missing ?? []).map(
    (x) =>
      `<a class="plan-need-chip" href="${lootLink(x.key)}" title="Find ships that drop ${label(x.key)}">${icon(catalog.get(x.key), 20)}<span><b>${number(x.count)} ×</b> ${label(x.key)}</span></a>`,
  );
  if (ge > 0)
    chips.push(
      `<a class="plan-need-chip plan-need-ge" href="/guides/golden-eggs" title="Golden Eggs guide"><span><b>${number(ge)}</b> GE</span></a>`,
    );
  if (!chips.length) return "";
  const heading = count === 0 ? "Needs" : "+1 more needs";
  return `<div class="plan-limit"><span class="plan-limit-label">${heading}</span><div class="plan-needs">${chips.join("")}</div></div>`;
}
function row(key, body, end = "") {
  return `<div class="plan-row">${icon(catalog.get(key), 38)}<div>${body}</div>${end}</div>`;
}
function stepCard(step, index, totalTargets, caps, farmData) {
  const { key, count, role, targetIndex } = step;
  const isTarget = role === "target";
  const isZero = count === 0;
  const hasCap = isTarget && caps[key] != null;
  const canAddMore =
    isTarget &&
    step.capped &&
    !step.limit?.locked &&
    !step.limit?.missing?.length &&
    !(step.limit?.ge > 0);
  const controls = isTarget
    ? `<div class="plan-step-controls">
   <div class="plan-stepper" role="group" aria-label="Crafts for ${label(key)}">
    <button type="button" data-step-key="${key}" data-delta="-1" aria-label="Decrease crafts for ${label(key)}" ${count <= 0 ? "disabled" : ""}>−</button>
    <input class="plan-cap" type="number" min="0" step="1" inputmode="numeric" aria-label="Crafts for ${label(key)}" data-cap="${key}" value="${hasCap ? caps[key] : count}">
    <button type="button" data-step-key="${key}" data-delta="1" aria-label="Increase crafts for ${label(key)}" ${!canAddMore ? "disabled" : ""}>+</button>
    ${hasCap ? `<button type="button" class="plan-max-btn" data-step-key="${key}" data-clear-cap="1" aria-label="Use max crafts for ${label(key)}">Max</button>` : ""}
   </div>
   <div class="plan-actions">${[
     ["↑", "Move up", targetIndex === 0],
     ["↓", "Move down", targetIndex === totalTargets - 1],
     ["×", "Remove", false],
   ]
     .map(
       ([text, action, disabled], actionIdx) =>
         `<button type="button" data-index="${targetIndex}" data-action="${actionIdx}" aria-label="${action} ${label(key)}" ${disabled ? "disabled" : ""}>${text}</button>`,
     )
     .join("")}</div>
  </div>`
    : `<div class="plan-target-count">
   <strong>${number(count)} ${count === 1 ? "craft" : "crafts"}</strong>
   <small>${number(step.ge)} GE</small>
  </div>`;
  const hasOdds = Boolean(plannerRecipes.get(key)?.odds?.length);
  const footer = isTarget
    ? limitBlock(step.limit, count)
    : step.scarce?.length
      ? `<div class="plan-limit"><span class="plan-limit-label">Uses scarce</span><span class="plan-have-empty">${step.scarce.map(label).join(", ")}</span></div>`
      : "";
  return `<div class="plan-step${isTarget ? "" : " plan-step-auto"}${isZero ? " plan-step-zero" : ""}" data-step-role="${role}">
 <div class="plan-step-head">
  <span class="plan-step-num">${index + 1}</span>
  ${icon(catalog.get(key), 42)}
  <div class="plan-target-title">
   <b>${label(key)}</b>
   <span class="plan-tag${isTarget ? " plan-tag-target" : ""}">${ROLE_LABELS[role]}</span>
   ${isTarget && step.capped ? '<span class="plan-tag">Capped</span>' : ""}
  </div>
  ${controls}
 </div>
 ${stateStrip(step)}
 <div class="plan-split">
  <div class="plan-col">
   <span class="plan-col-label">You have</span>
   <div class="plan-have">${ownedSummary(farmData, key)}</div>
  </div>
  <div class="plan-col">
   <span class="plan-col-label">${hasOdds ? "Chances this step" : "After this step"}</span>
   ${afterBlock(step, farmData)}
  </div>
 </div>
 ${footer}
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
 <label id="push-label"><input type="checkbox" id="plan-push" checked> Reach next level first</label>
 <label id="scarce-label"><input type="checkbox" id="plan-scarce" checked> Protect scarce materials</label>
 </div></section>
 <div id="plan-summary" aria-live="polite"></div>
 <section id="plan-workflow-section">
  <div class="bar">
   <h2>Crafting workflow</h2>
   <div class="plan-header-links">
    <a class="plan-guide-link" href="/guides/ship-loot#loot-target">Ship loot ›</a>
    <a class="plan-guide-link" href="/guides/golden-eggs">GE guide ›</a>
   </div>
  </div>
  <div id="plan-workflow" aria-live="polite"></div>
  <div class="plan-add-bar">
   <span class="plan-add-label">Add step</span>
   <div class="plan-adders">
    <select id="plan-add" aria-label="Add artifact"><option value="">+ Add artifact</option>${artifactOptions()}</select>
    <select id="plan-add-stone" aria-label="Add stone or material"><option value="">+ Add stone / material</option>${stoneOptions()}</select>
   </div>
  </div>
 </section>
 <div id="plan-extra" aria-live="polite"></div>`;
  const farm = $("plan-farm"),
    goal = $("plan-goal"),
    budget = $("plan-budget"),
    sale = $("plan-sale"),
    push = $("plan-push"),
    scarce = $("plan-scarce"),
    addArtifact = $("plan-add"),
    addStone = $("plan-add-stone"),
    summaryEl = $("plan-summary"),
    workflowEl = $("plan-workflow"),
    extraEl = $("plan-extra"),
    shareButtons = [...$("report").querySelectorAll("[data-share]")];
  let targets = [],
    caps = {},
    lastWorkflow = [],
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

  function syncAdders() {
    for (const select of [addArtifact, addStone]) {
      for (const option of select.options)
        option.disabled =
          Boolean(option.value) && targets.includes(option.value);
    }
  }

  function render() {
    clearTimeout(timer);
    syncShareButtons();
    syncAdders();
    const activeCap = document.activeElement?.dataset?.cap ?? null;
    const activeRaw = activeCap ? document.activeElement.value : null;
    const maxXP = goal.value === "Max crafting XP";
    const pushVisible = !maxXP && data.xp != null;
    $("push-label").hidden = !pushVisible;
    $("scarce-label").hidden = !maxXP && !(pushVisible && push.checked);
    const amount = budget.valueAsNumber;
    if (!Number.isSafeInteger(amount) || amount < 0) {
      summaryEl.innerHTML =
        '<p class="plan-notice" role="status">Enter a whole GE budget of zero or more.</p>';
      workflowEl.innerHTML = "";
      extraEl.innerHTML = "";
      lastWorkflow = [];
      return;
    }
    const farmData = data.farms[farm.value];
    const { workflow, start, end, ge, xp, ranking } = planSession(data, {
      domain: farm.value,
      targets,
      caps,
      budget: amount,
      sale: sale.checked,
      maxXP,
      push: push.checked,
      protectScarce: scarce.checked,
    });
    lastWorkflow = workflow;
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

    summaryEl.innerHTML = `
 <div class="metrics">${compactMetric("GE spent", ge)}${compactMetric("GE left", amount - ge)}${compactMetric("XP gained", xp)}${compactMetric(levelLabel, end?.required ? end.earned : end ? "Max" : null, end?.required)}</div>
 ${notices.map((n) => `<p class="plan-notice" role="status">${n}</p>`).join("")}`;

    workflowEl.innerHTML =
      workflow
        .map((s, i) => stepCard(s, i, targets.length, caps, farmData))
        .join("") ||
      `<p class="note">${goal.value === "Missing T4Ls" ? "All T4 legendaries owned. Add a step below to plan custom crafts." : maxXP ? "No affordable XP crafts with this budget and inventory." : "Add an artifact or stone below to build your crafting workflow."}</p>`;

    extraEl.innerHTML = maxXP
      ? `<section><div class="bar"><h2>XP per GE</h2><span>${hiddenScarce ? `${number(hiddenScarce)} using scarce materials hidden` : "Add steps above to reserve them before XP crafts"}</span></div>
 <p class="note">Each option uses the remaining pool independently. The workflow above spends it once, highest efficiency first.</p>
 ${shownRanking.map((r) => row(r.key, `<b>${number(r.count)} × ${label(r.key)}</b> · ${r.ratio.toFixed(2)} XP/GE<small>${number(r.xp)} XP · ${number(r.ge)} GE</small>${r.scarce.length ? `<small>Uses ${r.scarce.map(label).join(", ")}</small>` : ""}`)).join("") || '<p class="note">No affordable XP crafts with current filters.</p>'}${visibleRanking.length > shownRanking.length ? `<div class="plan-more"><button type="button" id="plan-more">Show all ${number(visibleRanking.length)} options</button></div>` : ""}</section>`
      : "";

    if (activeCap) {
      const input = workflowEl.querySelector(`[data-cap="${activeCap}"]`);
      if (input) {
        if (activeRaw === "") input.value = "";
        input.focus();
      }
    }
  }

  function scheduleRender() {
    clearTimeout(timer);
    timer = setTimeout(render, 150);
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
  for (const select of [addArtifact, addStone]) {
    select.onchange = () => {
      if (!select.value) return;
      targets.push(select.value);
      select.value = "";
      custom();
    };
  }
  workflowEl.onclick = (e) => {
    const stepBtn = e.target.closest("[data-step-key]");
    if (stepBtn) {
      const key = stepBtn.dataset.stepKey;
      if (stepBtn.dataset.clearCap) {
        delete caps[key];
        render();
        workflowEl.querySelector(`[data-cap="${key}"]`)?.focus();
        return;
      }
      const delta = Number(stepBtn.dataset.delta);
      const current =
        lastWorkflow.find((s) => s.role === "target" && s.key === key)?.count ??
        0;
      caps[key] = Math.max(0, current + delta);
      render();
      const sel = `[data-step-key="${key}"][data-delta="${delta}"]`;
      const alt = `[data-step-key="${key}"][data-delta="${-delta}"]`;
      (
        workflowEl.querySelector(`${sel}:enabled`) ??
        workflowEl.querySelector(`${alt}:enabled`) ??
        workflowEl.querySelector(`[data-cap="${key}"]`)
      )?.focus();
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
    const targetIdx = action === 2 ? Math.min(i, targets.length - 1) : j;
    (
      workflowEl.querySelector(
        `[data-index="${targetIdx}"][data-action="${action}"]:enabled`,
      ) ??
      workflowEl.querySelector(
        `[data-index="${targetIdx}"][data-action="${action === 0 ? 1 : 0}"]:enabled`,
      )
    )?.focus();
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
    else scheduleRender();
  }
  workflowEl.oninput = (e) => {
    const input = e.target.closest("[data-cap]");
    if (input) updateCap(input, false);
  };
  workflowEl.onchange = (e) => {
    const input = e.target.closest("[data-cap]");
    if (input) updateCap(input, true);
  };
  extraEl.onclick = (e) => {
    if (e.target.id === "plan-more") {
      showAllRanking = true;
      render();
    }
  };
  budget.oninput = () => {
    syncShareButtons();
    scheduleRender();
  };
  budget.onchange = sale.onchange = push.onchange = scarce.onchange = render;
  share(90);
  reset();
}
