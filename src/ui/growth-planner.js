import {
  growthPlannerContext,
  compareGrowthPlans,
} from "../domain/growth-planner.js";
import { RARITIES } from "../domain/catalog.js";
import { bonusPercent, displayNumber, esc, image } from "./display.js";

function setHtml(items) {
  return items.length
    ? '<ul class="growth-set-list">' +
        items
          .map(
            (a) =>
              `<li>${image(a)}<span><b>T${a.tier} ${esc(RARITIES[a.rarity])} ${esc(a.family)}</b><small>${a.stones.length ? a.stones.map((s) => "T" + s.tier + " " + esc(s.family)).join(" · ") : "No stones set"}</small></span></li>`,
          )
          .join("") +
        "</ul>"
    : '<p class="growth-plan-note">No artifacts needed.</p>';
}
function growthDuration(minutes) {
  const seconds = Math.max(1, Math.round(minutes * 60));
  return [
    Math.floor(seconds / 3600) ? Math.floor(seconds / 3600) + " hr" : "",
    Math.floor((seconds % 3600) / 60)
      ? Math.floor((seconds % 3600) / 60) + " min"
      : "",
    seconds < 3600 && seconds % 60 ? (seconds % 60) + " sec" : "",
  ]
    .filter(Boolean)
    .join(" ");
}
function boostHtml(row, type) {
  const parts = row.parts.filter((p) => p.type === type);
  return parts.length
    ? parts
        .map(
          (p) =>
            `<div class="growth-boost growth-${type}"><b>${type === "prism" || p.count > 1 ? `<span class="growth-boost-qty">${p.count} × </span>` : ""}${esc(displayNumber(p.value))}×</b> <span class="growth-boost-duration">${row.existing ? "" : "for "}${esc(growthDuration(p.minutes))}${row.existing ? " left" : ""}</span></div>`,
        )
        .join("")
    : "None" +
        (type === "prism"
          ? `<small>for ${esc(growthDuration(row.minutes))}</small>`
          : "");
}
export function growthResultsHtml(rows) {
  if (!rows)
    return '<p class="growth-plan-note">Load a farm with saved habitats and equipment.</p>';
  const usesTokens = rows.some((row) => row.usesTokens);
  return (
    `<table class="growth-comparison${usesTokens ? " growth-with-tokens" : ""}" aria-label="Boost mixes, Golden Egg cost${usesTokens ? ", tokens" : ""} and total chickens"><colgroup><col class="growth-tachyon-col"><col class="growth-boost-col"><col class="growth-cost-col">${usesTokens ? '<col class="growth-token-col">' : ""}<col class="growth-total-col"></colgroup><thead><tr><th scope="col">Tachyon</th><th scope="col">Boost</th><th scope="col" class="growth-plan-cost" title="Regular shop cost for the Tachyons and Boost, before bulk discounts.">GE</th>${usesTokens ? '<th scope="col" class="growth-plan-tokens" title="Boost tokens needed to start this run.">Tokens</th>' : ""}<th scope="col">Total chickens</th></tr></thead><tbody>` +
    rows
      .map((row) => {
        const full = row.population >= row.capacity * (1 - 1e-8);
        const cost =
          row.goldenEggs >= 1000
            ? displayNumber(row.goldenEggs / 1000) + "k"
            : displayNumber(row.goldenEggs);
        return `<tr data-growth-row="${esc(row.id)}"><td>${boostHtml(row, "prism")}</td><td>${boostHtml(row, "beacon")}</td><td class="growth-plan-cost" title="${esc(displayNumber(row.goldenEggs))} GE at regular shop prices">${esc(cost)}</td>${usesTokens ? `<td class="growth-plan-tokens">${row.tokens}</td>` : ""}<td class="growth-plan-total${full ? " growth-plan-full" : ""}" title="${esc(displayNumber(row.population))} total chickens, including ${esc(displayNumber(row.gained))} new chickens"><b>${esc(displayNumber(row.population))}</b>${full ? '<small class="growth-full-label">Habs full</small>' : ""}</td></tr>`;
      })
      .join("") +
    "</tbody></table>"
  );
}

export function mountGrowthPlanner(dialog) {
  const find = (id) => dialog.querySelector("#" + id);
  const inputs = {
    away: find("growth-plan-away"),
    hatchery: find("growth-plan-hatchery"),
    dilithium: find("growth-plan-dilithium"),
    resocket: find("growth-plan-stones"),
    window: find("growth-plan-window"),
  };
  let profile, farm;
  const contexts = new Map();
  function render() {
    const resocket = inputs.resocket.checked;
    if (!contexts.has(resocket))
      contexts.set(resocket, growthPlannerContext(farm, profile, resocket));
    const context = contexts.get(resocket);
    inputs.dilithium.disabled = !context?.canBoost;
    const rows = compareGrowthPlans(context, {
      away: inputs.away.checked,
      hatchery: inputs.hatchery.checked,
      dilithium: inputs.dilithium.checked,
      window: Number(inputs.window.value),
    });
    const result = find("growth-plan-results");
    result.innerHTML = growthResultsHtml(rows);
    find("growth-plan-method").textContent =
      `Compared by chickens, GE, ${context?.usesTokens ? "tokens and " : "and "}duration. GE excludes bulk discounts.`;
    inputs.dilithium.parentElement.hidden = !context?.canBoost;
    find("growth-plan-start").textContent = context
      ? `${displayNumber(context.stats.population)} now · up to ${displayNumber(Math.max(context.stats.capacity, ...rows.map((r) => r.capacity)))} chickens`
      : "Saved farm data unavailable";
    find("growth-plan-stone-note").textContent = resocket
      ? "May require moving or setting stones."
      : "Uses stones already set in your artifacts.";
    const fresh = rows?.find((r) => !r.existing);
    const growing = fresh || rows?.[0];
    const durationNote = find("growth-plan-duration-note");
    durationNote.hidden =
      !fresh || !context?.canBoost || !inputs.dilithium.checked;
    durationNote.textContent = durationNote.hidden
      ? ""
      : context.durationFactor > 1
        ? `Dilithium adds ${bonusPercent(context.durationFactor).replace(/^\+/, "")} duration to new boosts.`
        : resocket
          ? "No Dilithium duration bonus is available for this set."
          : "No Dilithium duration bonus with the current sockets. To include loose stones, enable Allow stone changes.";
    find("growth-plan-sets").innerHTML = !context
      ? ""
      : (context.canBoost && fresh
          ? "<h3>Before new boosts</h3>" +
            setHtml(
              inputs.dilithium.checked ? context.duration : context.current,
            )
          : "") +
        (fresh ? "<h3>During new boosts</h3>" : "<h3>While growing</h3>") +
        setHtml(growing?.items || context.current);
  }
  dialog.addEventListener("change", render);
  dialog.addEventListener("click", (event) => {
    if (event.target.closest("[data-close-growth-planner]")) dialog.close();
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      )
        dialog.close();
    }
  });
  return (p, f) => {
    profile = p;
    farm = f;
    contexts.clear();
    inputs.away.checked = true;
    inputs.hatchery.checked = true;
    inputs.dilithium.checked = true;
    inputs.resocket.checked = false;
    inputs.window.value = "30";
    find("growth-plan-title").textContent = "Chicken growth planner";
    find("growth-plan-options").open = false;
    render();
    dialog.showModal();
  };
}
