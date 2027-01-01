import { bindDialogClose } from "./dialog.js";
import { displayNumber, esc } from "./display.js";
import { eggIcon } from "./eggs.js";
import { BUYING_SPEEDS, optimizeRebuildPath } from "../domain/rebuild-path.js";

function clock(seconds) {
  const whole = Math.max(0, Math.round(seconds));
  if (whole < 60) return whole + "s";
  return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
}

function eggBadge(egg) {
  const src = eggIcon(egg.id);
  const icon = src
    ? `<img src="${src}" alt="" width="20" height="20" class="rebuild-egg-icon">`
    : "";
  return `<span class="rebuild-egg">${icon}<span>${esc(egg.name)}</span></span>`;
}

function stepAction(step) {
  if (step.type === "blind") {
    return `<span class="rebuild-tag">Blind jump</span>`;
  }
  if (step.type === "universe") {
    return `4 Chicken Universes · Hyperloops · Max research`;
  }
  const parts = [];
  if (step.habName) parts.push(`1 ${esc(step.habName)}`);
  if (step.tier > 0) {
    parts.push(
      `Research to Tier ${step.tier}` +
        (step.note ? ` (${esc(step.note)})` : ""),
    );
  }
  return parts.join(" · ");
}

export function rebuildPathHtml(plan) {
  if (!plan) {
    return `<p class="rebuild-path-empty">Load a profile with Soul Eggs to plan a rebuild path.</p>`;
  }
  if (!plan.reachable) {
    return `<p class="rebuild-path-empty">EB (${esc(displayNumber(plan.ebPercent))}%) is too low for a fast multistige rebuild to Universe.</p>`;
  }

  const stopLabel =
    plan.stops === 0
      ? "Direct"
      : plan.stops === 1
        ? "1 stop"
        : `${plan.stops} stops`;

  const rows = plan.steps
    .map((step) => {
      const target =
        step.type === "universe"
          ? `<span class="rebuild-done">Ready</span>`
          : `→ ${eggBadge(step.toEgg)}`;
      return `<tr class="rebuild-step rebuild-step-${esc(step.type)}">
        <td>${eggBadge(step.fromEgg)}</td>
        <td>${stepAction(step)}</td>
        <td class="rebuild-target">${target}</td>
        <td class="rebuild-time">${esc(clock(step.seconds))}</td>
      </tr>`;
    })
    .join("");

  return `<div class="preload-stats rebuild-summary">
      <div><span>Total rebuild</span><b>${esc(clock(plan.totalSeconds))}</b></div>
      <div><span>To Universe</span><b>${esc(clock(plan.toUniverseSeconds))}</b></div>
      <div><span>Universe setup</span><b>${esc(clock(plan.universeSetupSeconds))}</b></div>
      <div><span>Research stops</span><b>${esc(stopLabel)}</b></div>
    </div>
    <table class="rebuild-steps" aria-label="Multistige rebuild path to Universe Egg">
      <thead>
        <tr>
          <th scope="col">Egg</th>
          <th scope="col">Action</th>
          <th scope="col">Unlocks</th>
          <th scope="col">Est.</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}

export function mountRebuildPath(dialog, onApplyRebuild) {
  const find = (id) => dialog.querySelector("#" + id);
  const speedSelect = find("rebuild-path-speed");
  const ebLabel = find("rebuild-path-eb");
  const applyButton = find("rebuild-path-apply");
  const body = find("rebuild-path-body");

  let profile = null;
  let items = [];
  let currentPlan = null;

  speedSelect.innerHTML = Object.values(BUYING_SPEEDS)
    .map(
      ({ id, label }) =>
        `<option value="${esc(id)}"${id === "medium" ? " selected" : ""}>${esc(label)}</option>`,
    )
    .join("");

  function render() {
    currentPlan = profile
      ? optimizeRebuildPath(profile, items, { speed: speedSelect.value })
      : null;
    ebLabel.textContent = currentPlan
      ? `EB ${displayNumber(currentPlan.ebPercent)}%`
      : "";
    body.innerHTML = rebuildPathHtml(currentPlan);
    const canApply = Boolean(
      currentPlan?.reachable && currentPlan.totalSeconds,
    );
    applyButton.hidden = !canApply;
    if (canApply) {
      applyButton.textContent = `Use ${currentPlan.totalSeconds}s in estimate`;
    }
  }

  speedSelect.addEventListener("change", render);
  applyButton.addEventListener("click", () => {
    if (!currentPlan?.reachable || !currentPlan.totalSeconds) return;
    onApplyRebuild?.(currentPlan.totalSeconds);
    dialog.close();
  });
  bindDialogClose(dialog, "[data-close-rebuild-path]");

  return (p, activeItems = []) => {
    profile = p;
    items = activeItems;
    render();
    dialog.showModal();
  };
}
