import { researchCost, researchSpent } from "../domain/epic-research.js";
import { esc } from "../ui/display.js";
import { number } from "./grid.js";
import { rewardIcon } from "./contract-details.js";

const ge = (value) => (value == null ? "—" : number(value) + " GE");

function choice({ id, name, level, max }) {
  const options = Array.from({ length: max - level }, (_, i) => {
    const target = level + i + 1;
    return `<option value="${target}"${target === max ? " selected" : ""}>${target === max ? "Max" : "To Lv. " + target}</option>`;
  });
  return `<div class="research-choice">
    <label>
      <input type="checkbox" aria-describedby="cost-${esc(id)}" aria-label="${esc(name)}">
      ${rewardIcon({ rewardType: 5, rewardSubType: id })}
      <span>${esc(name)}<small>${level} / ${max}</small>
      <progress aria-label="${esc(name)}" value="${level}" max="${max}"></progress></span>
    </label>
    <b id="cost-${esc(id)}"></b>
    <select aria-describedby="cost-${esc(id)}" aria-label="${esc(name)} target level">${options.join("")}</select>
  </div>`;
}

export function mountResearch(root, research, balance, previous) {
  const remaining = research.filter((r) => r.level < r.max);
  const maxed = research.filter((r) => r.level >= r.max);
  const spent = researchSpent(research);
  root.innerHTML = `<div class="bar"><h2>Epic Research</h2><span>${maxed.length} / ${research.length} maxed · ${ge(spent)} spent at full price${remaining.length ? "" : " · 0 GE remaining"}</span></div>
    ${
      remaining.length
        ? `<div class="research-plan">
      <div class="research-toolbar">
        <button aria-pressed="false" id="research-sale" aria-label="Epic Research 35% off sale">35% off sale</button>
        <button id="research-all">Select all</button>
        <button id="research-clear">Clear</button>
      </div>
      <div class="research-totals" role="status">
        <div>All remaining<strong id="research-total"></strong></div>
        <div>Balance<strong>${ge(balance)}</strong></div>
        <div>Selected<strong id="research-selected"></strong></div>
        <div>Still to save<strong id="research-save"></strong></div>
      </div>
    </div>
    <div class="research-options">${remaining.map(choice).join("")}</div>`
        : ""
    }
    ${
      maxed.length
        ? `<details${remaining.length ? "" : " open"}><summary>Completed · ${maxed.length}</summary>
      <div class="research-grid">${maxed.map((r) => `<div><span>${esc(r.name)}</span><b>${r.level} / ${r.max}</b></div>`).join("")}</div></details>`
        : ""
    }`;
  if (!remaining.length) return;

  const sale = root.querySelector("#research-sale");
  const rows = Array.from(
    root.querySelectorAll(".research-choice"),
    (el, i) => ({
      item: remaining[i],
      box: el.querySelector("input"),
      target: el.querySelector("select"),
      price: el.querySelector("b"),
    }),
  );
  // Only a same-farm refresh carries a plan forward. Drop completed targets
  // and reprice the rest from the new levels and spendable balance.
  const plan = { sale: previous?.sale ?? false, targets: new Map() };
  sale.setAttribute("aria-pressed", String(plan.sale));
  for (const { item, box, target } of rows) {
    const saved = previous?.targets.get(item.id);
    if (saved && saved.level > item.level && saved.level <= item.max) {
      target.value = String(saved.level);
      box.checked = saved.checked;
    }
  }
  function update() {
    const discounted = sale.getAttribute("aria-pressed") === "true";
    plan.sale = discounted;
    let total = 0,
      selected = 0;
    for (const { item, box, target, price } of rows) {
      plan.targets.set(item.id, { level: +target.value, checked: box.checked });
      const full = researchCost(item, item.max, discounted);
      const cost =
        +target.value === item.max
          ? full
          : researchCost(item, +target.value, discounted);
      total += full;
      if (box.checked) selected += cost;
      price.textContent = ge(cost);
    }
    root.querySelector("#research-total").textContent = ge(total);
    root.querySelector("#research-selected").textContent = ge(selected);
    root.querySelector("#research-save").textContent = ge(
      balance == null || !selected ? null : Math.max(0, selected - balance),
    );
  }
  sale.onclick = () => {
    sale.setAttribute(
      "aria-pressed",
      String(sale.getAttribute("aria-pressed") !== "true"),
    );
    update();
  };
  for (const { box, target } of rows) {
    box.onchange = update;
    target.onchange = () => {
      box.checked = true;
      update();
    };
  }
  root.querySelector("#research-all").onclick = () => {
    for (const { box } of rows) box.checked = true;
    update();
  };
  root.querySelector("#research-clear").onclick = () => {
    for (const { box, target, item } of rows) {
      box.checked = false;
      target.value = String(item.max);
    }
    update();
  };
  update();
  return plan;
}
