import { planSession, plannerRecipes } from "../domain/crafting-planner.js";
import { $, esc } from "../ui/display.js";
import { catalog } from "../ui/inventory-export.js";
import { icon } from "./inventory.js";
import { metric, number } from "./grid.js";

const presets = {
  Contracts: ["8:3:0", "24:3:0", "27:3:0", "26:3:0"],
  Enlightenment: ["8:3:0", "9:3:0", "40:2:0"],
  Prestige: ["11:3:0", "10:3:0", "28:3:0", "0:3:0"],
  "Missing T4Ls": [...plannerRecipes.values()]
    .filter(
      (t) => catalog.get(t.key).tier === 4 && t.odds?.some(([r]) => r === 3),
    )
    .map((t) => t.key),
  "Max crafting XP": [],
  Custom: [],
};
function label(key) {
  const a = catalog.get(key);
  return esc("T" + a.tier + " " + (a.family ?? a.name));
}
function limitText({ locked, missing, ge }) {
  if (locked) return "Recipe locked";
  const parts =
    missing?.map((x) => number(x.count) + " × " + label(x.key)) ?? [];
  if (ge) parts.push(number(ge) + " GE");
  return "For 1 more · " + parts.join(" + ");
}
function odds(target) {
  const parts = [];
  for (const [field, name] of [
    ["legendary", "Legendary"],
    ["epic", "Epic+"],
  ]) {
    const p = target[field];
    if (p == null) continue;
    const pct =
      p > 0.99995
        ? "&gt;99.99"
        : p < 0.00005
          ? "&lt;0.01"
          : (100 * p).toFixed(2);
    parts.push(pct + "% " + name);
  }
  return parts.length ? "At least one · " + parts.join(" · ") : "";
}
function row(key, body, end = "") {
  return `<div class="plan-row">${icon(catalog.get(key), 38)}<div>${body}</div>${end}</div>`;
}
function targetRow(target, i, all) {
  const { key, count, ge } = target;
  return row(
    key,
    `<b>${i + 1}. ${label(key)}</b> · ${number(count)} crafts · ${number(ge)} GE
 <small>${odds(target)}</small><small>${limitText(target.limit)}</small>`,
    `<div class="plan-actions">${[
      ["↑", "Raise priority", i === 0],
      ["↓", "Lower priority", i === all.length - 1],
      ["×", "Remove", false],
    ]
      .map(
        ([text, action, disabled], index) =>
          `<button data-index="${i}" data-action="${index}" aria-label="${action} ${label(key)}" ${disabled ? "disabled" : ""}>${text}</button>`,
      )
      .join("")}</div>`,
  );
}

export function craftingView(data) {
  const options = [...plannerRecipes.keys()].sort((a, b) =>
    label(a).localeCompare(label(b)),
  );
  $("report").innerHTML = `<section class="plan">
 <div class="bar"><h2>Session</h2><select id="plan-farm" aria-label="Farm"><option value="normal">Home</option>${data.farms.virtue ? '<option value="virtue">Virtue</option>' : ""}</select></div>
 <div class="plan-controls">
 <label>GE budget <input id="plan-budget" type="number" min="0" step="1" inputmode="numeric"></label>
 ${data.ge == null ? "" : `<div class="plan-actions">${[50, 90, 100].map((n) => `<button data-share="${n}">${n === 100 ? "All" : n + "%"}</button>`).join("")}</div><small>${number(data.ge)} GE available</small>`}
 <label><input id="plan-sale" type="checkbox" checked> 30% crafting sale</label>
 </div>
 <div class="plan-controls">
 <select id="plan-goal" aria-label="Goal">${Object.keys(presets)
   .map((name) => `<option>${name}</option>`)
   .join("")}</select>
 <select id="plan-add" aria-label="Add priority target"><option value="">+ Add target</option>${options.map((k) => `<option value="${k}">${label(k)}</option>`).join("")}</select>
 <label id="push-label"><input type="checkbox" id="plan-push" checked> Use spare GE to reach the next level first</label>
 </div></section>
 <div id="plan-output" aria-live="polite"></div>`;
  const farm = $("plan-farm"),
    goal = $("plan-goal"),
    budget = $("plan-budget"),
    sale = $("plan-sale"),
    push = $("plan-push"),
    add = $("plan-add"),
    output = $("plan-output");
  let targets = [];
  function render() {
    const maxXP = goal.value === "Max crafting XP";
    $("push-label").hidden = maxXP || data.xp == null;
    for (const option of add.options)
      option.disabled = targets.includes(option.value);
    const amount = budget.valueAsNumber;
    if (!Number.isSafeInteger(amount) || amount < 0) {
      output.textContent = "Enter a whole GE budget of zero or more.";
      return;
    }
    const { results, steps, start, end, ge, xp, ranking } = planSession(data, {
      domain: farm.value,
      targets,
      budget: amount,
      sale: sale.checked,
      maxXP,
      push: push.checked,
    });
    output.innerHTML = `
 <div class="metrics">${metric("GE spent", ge)}${metric("GE left", amount - ge)}${metric("XP gained", xp)}${metric(start ? "Level " + start.level + " → " + end.level : "Level unknown", end?.required ? end.earned : end ? "Max" : null, end?.required)}</div>
 ${data.ge != null && amount > data.ge ? '<p role="status">Budget exceeds your wallet.</p>' : ""}
 ${data.xp == null ? "<p>Save XP unavailable. Level and shiny odds are unknown.</p>" : ""}
 ${results.length || !maxXP ? `<section><div class="bar"><h2>Priority targets</h2><span>GE includes prerequisites</span></div>${results.map(targetRow).join("") || `<p class="note">${goal.value === "Missing T4Ls" ? "All T4 legendaries owned. " : ""}Choose a target above.</p>`}</section>` : ""}
 <section><div class="bar"><h2>Craft in order</h2><span>Uses unequipped common items · Assumes common ingredients</span></div>
 ${steps.map((s, i) => row(s.key, `<b>${i + 1}. ${number(s.count)} × ${label(s.key)}</b><small>${number(s.ge)} GE · +${number(s.xp)} XP</small>${s.level ? `<strong>Level ${s.level} reached</strong>` : ""}`)).join("") || '<p class="note">No crafts planned with this budget and inventory.</p>'}</section>
 ${
   maxXP
     ? `<section><div class="bar"><h2>XP per GE</h2><span>Add targets above to reserve them first</span></div>
 <p class="note">Each option uses the remaining pool independently. The order above spends it once, highest efficiency first.</p>
 ${ranking.map((r) => row(r.key, `<b>${number(r.count)} × ${label(r.key)}</b> · ${r.ratio.toFixed(2)} XP/GE<small>${number(r.xp)} XP · ${number(r.ge)} GE</small>${r.scarce.length ? `<small>Uses ${r.scarce.map(label).join(", ")}</small>` : ""}`)).join("")}</section>`
     : ""
 }`;
  }
  function reset() {
    const owned = data.farms[farm.value].owned;
    targets = presets[goal.value].filter(
      (k) =>
        goal.value !== "Missing T4Ls" || !owned.includes(k.slice(0, -1) + "3"),
    );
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
  for (const button of $("report").querySelectorAll("[data-share]"))
    button.onclick = () => {
      share(Number(button.dataset.share));
      render();
    };
  goal.onchange = reset;
  farm.onchange = () => (goal.value === "Missing T4Ls" ? reset() : render());
  add.onchange = () => {
    if (!add.value) return;
    targets.push(add.value);
    add.value = "";
    custom();
  };
  output.onclick = (e) => {
    const button = e.target.closest("[data-index]");
    if (!button) return;
    const i = Number(button.dataset.index),
      action = Number(button.dataset.action);
    const [key] = targets.splice(i, 1);
    const j = action === 0 ? i - 1 : i + 1;
    if (action !== 2) targets.splice(j, 0, key);
    custom();
    output
      .querySelector(
        `[data-index="${action === 2 ? Math.min(i, targets.length - 1) : j}"][data-action="${action}"]:enabled`,
      )
      ?.focus();
  };
  budget.oninput = sale.onchange = push.onchange = render;
  share(90);
  reset();
}
