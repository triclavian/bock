import { plannerRecipes } from "../domain/crafting-planner.js";
import { esc, displayNumber } from "../ui/display.js";
import { catalog } from "../ui/inventory-export.js";
import { assetUrl } from "../ui/asset-url.js";
import { icon } from "./inventory.js";
import { number } from "./grid.js";
import {
  RANKING_LIMIT,
  ROLE_LABELS,
  artifactOptions,
  availableTiers,
  formatPct,
  label,
  ownedCount,
  stoneOptions,
} from "./crafting-presets.js";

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

export function craftingShellHtml(data) {
  return `<section class="plan">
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
}

export function summaryHtml({ amount, ge, xp, start, end, data }) {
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
  return `
 <div class="metrics">${compactMetric("GE spent", ge)}${compactMetric("GE left", amount - ge)}${compactMetric("XP gained", xp)}${compactMetric(levelLabel, end?.required ? end.earned : end ? "Max" : null, end?.required)}</div>
 ${notices.map((n) => `<p class="plan-notice" role="status">${n}</p>`).join("")}`;
}

export function workflowHtml({
  amount,
  start,
  workflow,
  visible,
  visibleTargets,
  xpKeys,
  caps,
  farmData,
  targets,
  goalName,
  maxXP,
}) {
  const blocks = [checkpointBar(amount, start, { initial: true })];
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
      : goalName === "Missing T4Ls"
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
  return blocks.join("");
}

export function extraHtml({
  maxXP,
  ranking,
  hideScarce,
  showAllRanking,
  caps,
  targets,
}) {
  const visibleRanking = hideScarce
    ? ranking.filter((r) => !r.scarce.length)
    : ranking;
  const hiddenScarce = ranking.length - visibleRanking.length;
  const shownRanking = showAllRanking
    ? visibleRanking
    : visibleRanking.slice(0, RANKING_LIMIT);
  let html = maxXP
    ? `<section><div class="bar"><h2>XP per GE</h2><span>${hiddenScarce ? `${number(hiddenScarce)} using rare materials hidden` : "Add steps above to reserve them before XP crafts"}</span></div>
 <p class="note">Each option uses the remaining pool independently. The workflow spends it once in the shown order.</p>
 ${shownRanking.map((r) => row(r.key, `<b>${number(r.count)} × ${label(r.key)}</b> · ${r.ratio.toFixed(2)} XP/GE<small>${number(r.xp)} XP · ${number(r.ge)} GE</small>${r.scarce.length ? `<small>Uses ${r.scarce.map(label).join(", ")}</small>` : ""}`)).join("") || '<p class="note">No affordable XP crafts with current filters.</p>'}${visibleRanking.length > shownRanking.length ? `<div class="plan-more"><button type="button" id="plan-more">Show all ${number(visibleRanking.length)} options</button></div>` : ""}</section>`
    : "";
  if (Object.values(caps).includes(0)) {
    const skipped = Object.keys(caps).filter(
      (key) => caps[key] === 0 && !targets.includes(key),
    );
    if (skipped.length)
      html += `<div class="plan-actions"><button type="button" id="plan-restore">Restore skipped XP crafts (${skipped.length})</button></div>`;
  }
  return html;
}
