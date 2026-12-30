import { planSession, plannerRecipes } from "../domain/crafting-planner.js";
import { $, esc, displayNumber } from "../ui/display.js";
import { catalog } from "../ui/inventory-export.js";
import { assetUrl } from "../ui/asset-url.js";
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

const homeGoals = {
  Contracts: ["8:3:0", "24:3:0", "27:3:0", "26:3:0"],
  Enlightenment: ["8:3:0", "9:3:0", "40:2:0"],
  Prestige: ["11:3:0", "10:3:0", "28:3:0", "0:3:0"],
};
const virtueGoals = {
  Delivery: ["8:3:0", "24:3:0", "27:3:0"],
  Earnings: ["6:3:0", "12:3:0", "0:3:0"],
};
const sharedGoals = {
  "Missing T4Ls": [...plannerRecipes.values()]
    .filter(
      (t) => catalog.get(t.key).tier === 4 && t.odds?.some(([r]) => r === 3),
    )
    .map((t) => t.key)
    .sort((a, b) => t4lRank(a) - t4lRank(b)),
  "Max crafting XP": [],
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
function availableTiers(key) {
  const odds = plannerRecipes.get(key)?.odds ?? [];
  return {
    odds,
    hasR: odds.some(([r]) => r === 1),
    hasE: odds.some(([r]) => r === 2),
    hasL: odds.some(([r]) => r === 3),
  };
}
function formatPct(p) {
  if (p <= 0) return "0.00%";
  if (p > 0.99995) return "&gt;99.99%";
  if (p < 0.00005) return "&lt;0.01%";
  return (100 * p).toFixed(2) + "%";
}
function checkpointBar(
  ge,
  prog,
  { geSpent = 0, xpGained = 0, previousLevel, initial = false } = {},
) {
  const geTitle = `${number(ge)} GE${geSpent > 0 ? ` (−${number(geSpent)} GE)` : ""}`;
  const leveledUp = prog?.level > previousLevel;
  const xpTitle = prog
    ? `${number(prog.xp)} total XP${xpGained ? ` (+${number(xpGained)} XP)` : ""}`
    : "";
  const level = prog
    ? `Crafting Level ${leveledUp ? previousLevel + " → " : ""}${prog.level}`
    : "Level unknown";
  return `<div class="plan-checkpoint">
  <div class="plan-cp-ge" title="${esc(geTitle)}">
   <img src="${esc(assetUrl("/assets/icon_golden_egg.png"))}" width="24" height="24" alt="">
   <div><span class="plan-cp-caption">${initial ? "Starting budget" : "Budget left"}</span>
   <strong>${displayNumber(ge)} GE</strong>${geSpent ? ` <small class="plan-delta">−${displayNumber(geSpent)} GE</small>` : ""}</div>
  </div>
  <div class="plan-cp-level" title="${esc(xpTitle)}">
   <strong${leveledUp ? ' class="plan-level-up"' : ""}>${level}</strong>
   ${xpGained ? `<small class="plan-delta">+${displayNumber(xpGained)} XP</small>` : ""}
   ${prog?.required ? `<progress aria-label="Level ${prog.level} progress" value="${prog.earned}" max="${prog.required}"></progress>` : ""}
   ${prog ? `<span class="plan-cp-xp">${prog.required ? `${displayNumber(prog.earned)} / ${displayNumber(prog.required)} XP` : `${displayNumber(prog.xp)} XP · Max level`}</span>` : ""}
  </div>
 </div>`;
}
function beforeAfterTable(step, farmData) {
  const { key, count, role } = step;
  const { odds, hasR, hasE, hasL } = availableTiers(key);
  const c = ownedCount(farmData, key, 0);
  if (!odds.length) {
    const afterCell =
      count === 0
        ? '<span class="plan-ba-muted">0 crafted</span>'
        : role === "prep"
          ? `<span class="plan-ba-muted">Used as ingredients</span><strong>+${number(count)}</strong>`
          : `<span>Crafted</span><strong>+${number(count)}</strong>`;
    return `<div class="plan-ba">
  <div class="plan-ba-head"><span>In inventory</span><span>This batch</span></div>
  <div class="plan-ba-row">
   <div class="plan-ba-cell plan-have${c === 0 ? " plan-ba-zero" : ""}"><span>Owned</span><strong>${number(c)}</strong></div>
   <div class="plan-ba-cell plan-after-stat${count === 0 ? " plan-ba-zero" : ""}">${afterCell}</div>
  </div>
 </div>`;
  }
  const xpKnown = step.levelBefore != null;
  const oddsText = (field) => {
    const p = count === 0 ? 0 : step[field];
    return p == null ? (xpKnown ? "0.00%" : "—") : formatPct(p);
  };
  const rows = [
    `<div class="plan-ba-row">
   <div class="plan-ba-cell plan-have${c === 0 ? " plan-ba-zero" : ""}"><span>Common</span><strong>${number(c)}</strong></div>
   <div class="plan-ba-cell${count === 0 ? " plan-ba-zero" : ""}"><span class="plan-ba-muted">${count === 0 ? "0 crafted" : role === "prep" ? "Used as ingredients" : "Crafted"}</span><strong>${count === 0 ? "—" : `+${number(count)}`}</strong></div>
  </div>`,
  ];
  for (const [show, rarity, field, name] of [
    [hasR, 1, "rare", "Rare"],
    [hasE, 2, "epic", "Epic"],
    [hasL, 3, "legendary", "Legendary"],
  ]) {
    if (!show) continue;
    const owned = ownedCount(farmData, key, rarity);
    const p = count === 0 ? 0 : step[field];
    const zeroOdds = count === 0 || p == null || p <= 0;
    rows.push(`<div class="plan-ba-row">
   <div class="plan-ba-cell plan-have${owned === 0 ? " plan-ba-zero" : ""}"><span class="${name}">${name}</span><strong class="${name}">${number(owned)}</strong></div>
   <div class="plan-ba-cell plan-odd plan-odd-${field}${zeroOdds ? " plan-ba-zero" : ""}"><span class="plan-odd-label">1+ ${name}</span><strong class="${name}">${oddsText(field)}</strong></div>
  </div>`);
  }
  return `<div class="plan-ba">
  <div class="plan-ba-head"><span>In inventory</span><span>This batch</span></div>
  ${rows.join("")}
 </div>`;
}
function lootLink(key) {
  const a = catalog.get(key);
  return `/guides/ship-loot?item=${encodeURIComponent(a.id)}&tier=${encodeURIComponent(a.tier)}#loot-target`;
}
function lockedRecipe(key) {
  const ingredients = plannerRecipes
    .get(key)
    .ingredients.map((item) => `${number(item.count)} × ${label(item.key)}`);
  return `<span class="plan-locked" tabindex="0">Recipe locked<span role="tooltip">${ingredients.join("<br>")}</span></span>`;
}
function limitBlock(key, { locked, missing, ge }, count) {
  if (locked) return `<div class="plan-limit">${lockedRecipe(key)}</div>`;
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
function stepCard(step, index, totalTargets, xpKeys, caps, farmData) {
  const { key, count, role, targetIndex } = step;
  const isTarget = role === "target";
  const isXp = role === "xp";
  const isEditable = isTarget || isXp || role === "push";
  const isZero = count === 0;
  const hasCap = isEditable && caps[key] != null;
  const canAddMore = isTarget
    ? step.capped &&
      !step.limit?.locked &&
      !step.limit?.missing?.length &&
      !(step.limit?.ge > 0)
    : Boolean(step.canAddMore);
  const actionButtons = isTarget
    ? [
        ["↑", "Move up", targetIndex === 0],
        ["↓", "Move down", targetIndex === totalTargets - 1],
        ["×", "Remove", false],
      ]
        .map(
          ([text, action, disabled], actionIdx) =>
            `<button type="button" data-index="${targetIndex}" data-action="${actionIdx}" aria-label="${action} ${label(key)}" ${disabled ? "disabled" : ""}>${text}</button>`,
        )
        .join("")
    : isXp
      ? [
          ["↑", "Move up", xpKeys[0] === key],
          ["↓", "Move down", xpKeys.at(-1) === key],
          ["×", "Skip", false],
        ]
          .map(
            ([text, action, disabled], actionIdx) =>
              `<button type="button" data-xp-key="${key}" data-action="${actionIdx}" aria-label="${action} ${label(key)}" ${disabled ? "disabled" : ""}>${text}</button>`,
          )
          .join("")
      : `<button type="button" data-xp-key="${key}" data-action="2" aria-label="Skip ${label(key)}">×</button>`;
  const controls = isEditable
    ? `<div class="plan-step-controls">
   <div class="plan-stepper" role="group" aria-label="Crafts for ${label(key)}">
    <span class="plan-stepper-label">Craft</span>
    <button type="button" data-step-key="${key}" data-delta="-1" aria-label="Decrease crafts for ${label(key)}" ${count <= 0 ? "disabled" : ""}>−</button>
    <input class="plan-cap" type="number" min="0" step="1" inputmode="numeric" aria-label="Crafts for ${label(key)}" data-cap="${key}" value="${count}">
    <button type="button" data-step-key="${key}" data-delta="1" aria-label="Increase crafts for ${label(key)}" ${!canAddMore ? "disabled" : ""}>+</button>
    ${hasCap ? `<button type="button" class="plan-max-btn" data-step-key="${key}" data-clear-cap="1" aria-label="Use max crafts for ${label(key)}">Max</button>` : ""}
   </div>
   <div class="plan-actions">${actionButtons}</div>
  </div>`
    : `<div class="plan-target-count">
   <strong>${number(count)} ${count === 1 ? "craft" : "crafts"}</strong>
   <small>${number(step.ge)} GE</small>
  </div>`;
  const footer = isTarget
    ? limitBlock(key, step.limit, count)
    : step.scarce?.length
      ? `<div class="plan-limit"><span class="plan-limit-label">Uses scarce</span><span class="plan-have-empty">${step.scarce.map(label).join(", ")}</span></div>`
      : "";
  return `<article class="plan-step${isTarget ? "" : " plan-step-auto"}${isZero ? " plan-step-zero" : ""}" data-step-role="${role}">
 <div class="plan-step-head">
  <span class="plan-step-num">${index + 1}</span>
  ${icon(catalog.get(key), 42)}
  <div class="plan-target-title">
   <b>${label(key)}</b>
   ${isTarget ? "" : `<span class="plan-tag">${ROLE_LABELS[role]}</span>`}
   ${step.capped ? '<span class="plan-tag">Capped</span>' : ""}
  </div>
  ${controls}
 </div>
 ${beforeAfterTable(step, farmData)}
 ${footer}
 ${count ? checkpointBar(step.geAfter, step.levelAfter, { geSpent: step.ge, xpGained: step.xp, previousLevel: step.levelBefore?.level }) : ""}
</article>`;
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
 <label>Goal <select id="plan-goal"></select></label>
 <label id="push-label" title="Craft cheap XP items before your targets if it reaches the next crafting level for higher shiny odds"><input type="checkbox" id="plan-push" checked> Craft XP to level up first</label>
 <label id="scarce-label" title="Avoid spending geodes, titanium, gold meteorites, or books on XP crafts"><input type="checkbox" id="plan-scarce" checked> Skip rare crafting materials</label>
 </div></section>
 <div id="plan-summary" aria-live="polite"></div>
 <div id="plan-workflow-section">
  <div class="plan-workflow-head">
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
 </div>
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
  let presets,
    visibleTargets = [],
    targets = [],
    caps = {},
    xpOrder = [],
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
          Boolean(option.value) && visibleTargets.includes(option.value);
    }
  }

  function render() {
    clearTimeout(timer);
    syncShareButtons();

    const activeCap = document.activeElement?.dataset?.cap ?? null;
    const activeRaw = activeCap ? document.activeElement.value : null;
    const maxXP = goal.value === "Max crafting XP";
    const pushVisible = !maxXP && data.xp != null;
    $("push-label").hidden = !pushVisible;
    $("scarce-label").hidden = !maxXP;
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
      xpOrder,
      push: push.checked,
      protectScarce: maxXP ? scarce.checked : true,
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

    const blocks = [checkpointBar(amount, start, { initial: true })];
    const xpKeys = workflow.filter((s) => s.role === "xp").map((s) => s.key);
    const preset = goal.value !== "Custom" && !maxXP;
    const visible = workflow.filter(
      (step) => !preset || step.count || caps[step.key] != null,
    );
    visibleTargets = visible
      .filter((step) => step.role === "target")
      .map((step) => step.key);
    syncAdders();
    if (visible.length) {
      visible.forEach((step, i) => {
        const targetIndex = visibleTargets.indexOf(step.key);
        blocks.push(
          stepCard(
            { ...step, targetIndex },
            i,
            visibleTargets.length,
            xpKeys,
            caps,
            farmData,
          ),
        );
      });
    } else {
      const message = targets.length
        ? "No crafts available for this goal with your ingredients and budget."
        : goal.value === "Missing T4Ls"
          ? "All T4 legendaries owned."
          : maxXP
            ? "No affordable XP crafts with this budget and inventory."
            : "Add an artifact or stone below to build your crafting workflow.";
      blocks.push(
        `<div class="plan-empty-card"><p class="note">${message}</p></div>`,
      );
    }
    const locked = workflow.filter(
      (step) => step.limit?.locked && !visible.includes(step),
    );
    if (locked.length) {
      blocks.push(
        `<details class="plan-locked-list"><summary>Locked recipes (${locked.length})</summary>${locked.map(({ key }) => `<div>${label(key)} · ${lockedRecipe(key)}</div>`).join("")}</details>`,
      );
    }
    workflowEl.innerHTML = blocks.join("");

    extraEl.innerHTML = maxXP
      ? `<section><div class="bar"><h2>XP per GE</h2><span>${hiddenScarce ? `${number(hiddenScarce)} using rare materials hidden` : "Add steps above to reserve them before XP crafts"}</span></div>
 <p class="note">Each option uses the remaining pool independently. The workflow spends it once in the shown order.</p>
 ${shownRanking.map((r) => row(r.key, `<b>${number(r.count)} × ${label(r.key)}</b> · ${r.ratio.toFixed(2)} XP/GE<small>${number(r.xp)} XP · ${number(r.ge)} GE</small>${r.scarce.length ? `<small>Uses ${r.scarce.map(label).join(", ")}</small>` : ""}`)).join("") || '<p class="note">No affordable XP crafts with current filters.</p>'}${visibleRanking.length > shownRanking.length ? `<div class="plan-more"><button type="button" id="plan-more">Show all ${number(visibleRanking.length)} options</button></div>` : ""}</section>`
      : "";

    if (Object.values(caps).includes(0)) {
      const skipped = Object.keys(caps).filter(
        (key) => caps[key] === 0 && !targets.includes(key),
      );
      if (skipped.length)
        extraEl.insertAdjacentHTML(
          "beforeend",
          `<div class="plan-actions"><button type="button" id="plan-restore">Restore skipped XP crafts (${skipped.length})</button></div>`,
        );
    }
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
    xpOrder = [];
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
  function setGoals() {
    const previous = goal.value;
    const virtue = farm.value === "virtue";
    presets = {
      ...(virtue ? virtueGoals : homeGoals),
      ...sharedGoals,
      Custom: [],
    };
    goal.innerHTML = Object.keys(presets)
      .map(
        (name) =>
          `<option${virtue && name === "Custom" ? " hidden" : ""}>${name}</option>`,
      )
      .join("");
    if (Object.hasOwn(sharedGoals, previous)) goal.value = previous;
    if (goal.value === "Max crafting XP") render();
    else reset();
  }
  farm.onchange = setGoals;
  for (const select of [addArtifact, addStone]) {
    select.onchange = () => {
      if (!select.value) return;
      targets = [...visibleTargets];
      if (!targets.includes(select.value)) {
        if (caps[select.value] === 0) delete caps[select.value];
        targets.push(select.value);
      }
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
        lastWorkflow.find((s) => s.role !== "prep" && s.key === key)?.count ??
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
    const xpBtn = e.target.closest("[data-xp-key]");
    if (xpBtn) {
      const key = xpBtn.dataset.xpKey;
      const action = Number(xpBtn.dataset.action);
      if (action === 2) {
        caps[key] = 0;
        render();
        return;
      }
      const order = [
        ...lastWorkflow.filter((s) => s.role === "xp").map((s) => s.key),
      ];
      const idx = order.indexOf(key);
      if (idx === -1) return;
      const next = action === 0 ? idx - 1 : idx + 1;
      if (next < 0 || next >= order.length) return;
      order.splice(idx, 1);
      order.splice(next, 0, key);
      xpOrder = order;
      render();
      (
        workflowEl.querySelector(
          `[data-xp-key="${key}"][data-action="${action}"]:enabled`,
        ) ?? workflowEl.querySelector(`[data-xp-key="${key}"]:enabled`)
      )?.focus();
      return;
    }
    const button = e.target.closest("[data-index]");
    if (!button) return;
    const i = Number(button.dataset.index),
      action = Number(button.dataset.action);
    targets = [...visibleTargets];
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
    if (e.target.id === "plan-restore") {
      for (const key of Object.keys(caps))
        if (caps[key] === 0 && !targets.includes(key)) delete caps[key];
      render();
    }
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
  setGoals();
}
