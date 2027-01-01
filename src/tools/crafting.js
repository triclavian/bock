import { planSession } from "../domain/crafting-planner.js";
import { $ } from "../ui/display.js";
import {
  goalPresets,
  initialTargets,
  sharedGoals,
} from "./crafting-presets.js";
import {
  craftingShellHtml,
  extraHtml,
  summaryHtml,
  workflowHtml,
} from "./crafting-cards.js";

export function craftingView(data) {
  $("report").innerHTML = craftingShellHtml(data);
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

    summaryEl.innerHTML = summaryHtml({ amount, ge, xp, start, end, data });

    const xpKeys = workflow.filter((s) => s.role === "xp").map((s) => s.key);
    const preset = goal.value !== "Custom" && !maxXP;
    const visible = workflow.filter(
      (step) => !preset || step.count || caps[step.key] != null,
    );
    visibleTargets = visible
      .filter((step) => step.role === "target")
      .map((step) => step.key);
    syncAdders();
    workflowEl.innerHTML = workflowHtml({
      amount,
      start,
      workflow,
      visible,
      visibleTargets,
      xpKeys,
      caps,
      farmData,
      targets,
      goalName: goal.value,
      maxXP,
    });
    extraEl.innerHTML = extraHtml({
      maxXP,
      ranking,
      hideScarce: scarce.checked,
      showAllRanking,
      caps,
      targets,
    });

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
    targets = initialTargets(
      goal.value,
      presets[goal.value],
      data.farms[farm.value],
    );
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
    presets = goalPresets(virtue);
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
