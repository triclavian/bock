import { povTimers } from "../domain/pov.js";
import {
  displayNumber,
  durationMinutes,
  esc,
  eventTime,
  metricPair,
} from "./display.js";

function siloStatus(siloMinutes, siloLeft, now) {
  if (!siloMinutes) return "No silos";
  if (siloLeft === null) return "Silo time unavailable";
  if (siloLeft === 0) return "Silos are empty";
  return "Silos empty · " + eventTime(now + siloLeft * 60, now);
}

export function timersHtml(farm, profile, model, now = Date.now() / 1000) {
  const { away, running, siloLeft } = povTimers(farm, profile, model, now);
  const row = (label, mode, isAway = false) => {
    const cell = (key) => {
      const minutes = mode[key];
      const shared =
        (minutes === 0 || !Number.isFinite(minutes)) &&
        away[key] === running[key];
      if (shared && !isAway) return "";
      let value =
        minutes === 0
          ? "Full"
          : Number.isFinite(minutes)
            ? durationMinutes(minutes)
            : key === "shipping" &&
                model.stats.shipping >=
                  model.stats.capacity * model.stats.layingPerChicken
              ? "Enough"
              : "No growth";
      if (
        isAway &&
        !model.siloMinutes &&
        minutes > 0 &&
        Number.isFinite(minutes)
      )
        value = "Needs silo";
      return `<td${shared ? ' rowspan="2"' : ""}>${value}</td>`;
    };
    return `<tr><th scope="row">${label}</th><td>${displayNumber(mode.growth)}</td>${cell("habs")}${cell("shipping")}</tr>`;
  };
  const silo = siloStatus(model.siloMinutes, siloLeft, now);
  return `<p class="pov-silo-status">${esc(silo)}</p>
  <table class="pov-shop pov-times"><thead><tr><th>From save</th><th>Chickens/min</th><th>Habs full</th><th>Shipping caps</th></tr></thead><tbody>${row("Away", away, true)}${row("Running", running)}</tbody></table>`;
}

export function goalHtml(goal, eggId) {
  if (!goal.target) return "";
  const rate = (n) => displayNumber(n * 60) + " eggs/hr";
  const goalMetrics = `<dl class="metric-pairs">
    ${metricPair("Laying at full habs", rate(goal.target), "With current research")}
    ${goal.gap ? metricPair("Shipping shortfall", rate(goal.gap)) : ""}
  </dl>`;
  const plan = eggId === 54 ? goal.fleet : eggId === 50 ? goal.research : null;
  if (!goal.gap || !plan) return `<div class="pov-stop">${goalMetrics}</div>`;
  const pieces = plan.items.map((t) =>
    t.level ? t.name + " Lv " + t.level : t.count + " × " + t.name,
  );
  return `<div class="pov-stop">${goalMetrics}
    <details><summary>${eggId === 54 ? "Vehicles needed" : "Research needed"}</summary>
      <dl class="metric-pairs">
        ${metricPair("Buy", pieces.join(" + "))}
        ${metricPair("Cost", displayNumber(plan.price) + " gems")}
      </dl>
    </details>
  </div>`;
}
