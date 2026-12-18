import { shiftBudget } from "../pov.js";
import { refreshJoke } from "./tooltip-humor.js";
import { read } from "../farm.js";
import { displayNumber, esc, fmt } from "./display.js";

const W = 720,
  H = 260,
  L = 46,
  R = 18,
  T = 18,
  B = 36;
const whole = (n) => n.toLocaleString("en-US");

const chartX = (step, length) =>
  L + ((step - 1) / Math.max(1, length - 1)) * (W - L - R);
// Keep the affordable curve readable; the blocked shift sits at 100%+.
const chartY = (percent) =>
  H - B - (Math.min(100, percent ?? 100) / 100) * (H - B - T);
function shiftBudgetTicks(plan) {
  const first = plan.count + 1;
  const last = plan.count + plan.points.length;
  if (first === last) return [first];
  const step = [1, 2, 5, 10, 25, 50, 100].find((n) => (last - first) / n <= 6);
  const ticks = [];
  for (let n = Math.ceil(first / step) * step; n <= last; n += step)
    ticks.push(n);
  return ticks;
}
function shiftBudgetChart(plan) {
  const last = plan.points.at(-1);
  const x = (step) => chartX(step, plan.points.length);
  const y = chartY;
  const coord = (p) => `${x(p.step).toFixed(2)},${y(p.percent).toFixed(2)}`;
  const paid = plan.points.filter((p) => p.affordable);
  const line = paid.map((p, i) => `${i ? "L" : "M"}${coord(p)}`).join(" ");
  const area = paid.length
    ? `${line} L${x(paid.at(-1).step)},${H - B} L${L},${H - B} Z`
    : "";
  const ticks = shiftBudgetTicks(plan);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Shift cost as a percent of your remaining Soul Eggs. Maximum ${whole(plan.count + plan.affordable)} total shifts.">
    <defs><linearGradient id="shift-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="currentColor" stop-opacity=".18"/><stop offset="100%" stop-color="currentColor" stop-opacity=".02"/></linearGradient><clipPath id="shift-reveal"><rect width="${W}" height="${H}" class="shift-chart-reveal"/></clipPath></defs>
    ${[0, 25, 50, 75, 100].map((v) => `<line class="shift-grid${v === 100 ? " shift-limit" : ""}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 9}" y="${y(v) + 4}" text-anchor="end">${v}%${v === 100 ? "+" : ""}</text>`).join("")}
    ${ticks.map((n) => `<text class="shift-x-tick" x="${x(n - plan.count)}" y="${H - 12}" text-anchor="middle">${whole(n)}</text>`).join("")}
    <g clip-path="url(#shift-reveal)"><path class="shift-area" d="${area}"/><path class="shift-line" d="${line}"/>${paid.length ? `<path class="shift-blocked-line" d="M${coord(paid.at(-1))} L${coord(last)}"/>` : ""}</g>
    <circle class="shift-blocked-point" cx="${x(last.step)}" cy="${y(last.percent)}" r="4"/>
    <line class="shift-cursor" x1="${L}" x2="${L}" y1="${T}" y2="${H - B}"/>
    <circle class="shift-selected-point" cx="${L}" cy="${y(plan.points[0].percent)}" r="5"/>
  </svg>`;
}

function shiftBudgetHtml(plan) {
  const milestones = [50, 10, 1]
    .map((percent) => {
      const at = plan.points.find(
        (p) => p.affordable && p.after <= (plan.se * percent) / 100,
      );
      return `<div><span>${percent}% SE left</span><b>${at ? "Shift " + whole(at.totalShifts) : "Not reached"}</b></div>`;
    })
    .join("");
  return `<div class="shift-budget-summary"><div class="shift-budget-total"><strong>${whole(plan.count + plan.affordable)}</strong><span>Maximum shifts</span></div><div><span>Starting balance</span><b>${esc(displayNumber(plan.se))} SE</b></div></div>
    <div class="shift-chart-heading"><span>Cost / remaining SE</span><span><i></i> Next shift unaffordable</span></div>
    <div class="shift-budget-chart">${shiftBudgetChart(plan)}</div>
    <div class="shift-chart-axis">Total shifts</div>
    <label class="shift-inspect" for="shift-budget-range"><span>Shift <b id="shift-budget-selected"></b></span><small id="shift-budget-lifetime"></small></label>
    <input id="shift-budget-range" type="range" min="${plan.count + 1}" max="${plan.count + plan.points.length}" value="${plan.count + 1}" step="1"${plan.points.length === 1 ? " disabled" : ""}>
    <div class="shift-budget-detail" aria-live="polite" aria-atomic="true"><div><span>Shift cost</span><b id="shift-budget-cost"></b></div><div><span>Of remaining SE</span><b id="shift-budget-percent"></b></div><div><span id="shift-budget-after-label">SE after shift</span><b id="shift-budget-after"></b></div></div>
    <div class="shift-budget-milestones">${milestones}</div>`;
}

function mountShiftBudget(dialog) {
  let plan = null;
  const find = (id) => dialog.querySelector("#" + id);
  function select(totalShifts) {
    const point =
      plan.points[
        Math.max(
          0,
          Math.min(
            plan.points.length - 1,
            Math.round(totalShifts) - plan.count - 1,
          ),
        )
      ];
    find("shift-budget-range").value = point.totalShifts;
    find("shift-budget-selected").textContent = whole(point.totalShifts);
    find("shift-budget-lifetime").textContent =
      "+" + whole(point.step) + " from now";
    find("shift-budget-cost").textContent = displayNumber(point.cost) + " SE";
    find("shift-budget-percent").textContent =
      point.percent === null ? "—" : fmt(point.percent) + "%";
    find("shift-budget-after-label").textContent = point.affordable
      ? "SE after shift"
      : "Not enough SE";
    find("shift-budget-after").textContent = displayNumber(point.after) + " SE";
    find("shift-budget-after").classList.toggle(
      "is-blocked",
      !point.affordable,
    );
    const svg = dialog.querySelector("svg");
    const x = chartX(point.step, plan.points.length);
    const y = chartY(point.percent);
    svg.querySelector(".shift-cursor").setAttribute("x1", x);
    svg.querySelector(".shift-cursor").setAttribute("x2", x);
    const dot = svg.querySelector(".shift-selected-point");
    dot.setAttribute("cx", x);
    dot.setAttribute("cy", y);
    dot.classList.toggle("is-blocked", !point.affordable);
  }
  dialog.addEventListener("click", (event) => {
    if (event.target.closest("[data-close-shifts]")) dialog.close();
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        dialog.close();
    }
  });
  return (profile) => {
    const count = read(profile.virtue, "shiftCount", "shift_count", null);
    plan = shiftBudget(profile.se, count);
    if (!plan) return;
    find("shift-budget-content").innerHTML = shiftBudgetHtml(plan);
    const range = find("shift-budget-range");
    range.oninput = () => select(Number(range.value));
    const svg = dialog.querySelector("svg");
    const inspect = (event) => {
      const rect = svg.getBoundingClientRect();
      if (!rect.width) return;
      const x = ((event.clientX - rect.left) * W) / rect.width;
      select(
        plan.count + 1 + ((x - L) / (W - L - R)) * (plan.points.length - 1),
      );
    };
    svg.onpointermove = inspect;
    svg.onpointerdown = inspect;
    select(plan.count + 1);
    refreshJoke(find("shift-budget-assumption"), "shiftBudget");
    dialog.showModal();
  };
}

export {
  shiftBudgetTicks,
  shiftBudgetChart,
  shiftBudgetHtml,
  mountShiftBudget,
};
