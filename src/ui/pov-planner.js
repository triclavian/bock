import { researchPlan } from "../domain/pov-research-plan.js";
import { DEFAULT_GIFT_PERCENT, povIncome } from "../domain/pov-income.js";
import { timersHtml, goalHtml } from "./pov-timers.js";
import { shopTargets, POV_ACTIONS, shippingGoal } from "../domain/pov-shop.js";
import { POV_FACTS } from "../domain/pov.js";
import {
  $,
  esc,
  displayNumber,
  durationMinutes,
  metricPair,
} from "./display.js";

const money = displayNumber;
const modes = {
  idle: "Open · idle",
  running: "Run chickens",
  closed: "App closed",
};
let lastProfile, lastFarm, refreshTimers;
let play = "running",
  catchRate = 0,
  giftRate = 0,
  giftsPerHour = 1,
  giftValuePercent = DEFAULT_GIFT_PERCENT,
  videoEarnings = false,
  droneRewardsEvent = false;
const saleByEgg = new Set();
const shares = [0, 0.25, 0.5, 0.75, 1];
const shareOptions = shares
  .map((n) => `<option value="${n}">${100 * n}%</option>`)
  .join("");
try {
  const prefs = JSON.parse(localStorage.getItem("pov-income-play") || "{}");
  if (Object.hasOwn(modes, prefs.play)) play = prefs.play;
  if (shares.includes(prefs.giftRate)) giftRate = prefs.giftRate;
  if (Number.isFinite(prefs.giftsPerHour) && prefs.giftsPerHour >= 0)
    giftsPerHour = prefs.giftsPerHour;
  if (
    (prefs.giftModel === 2 || prefs.giftValuePercent !== 1) &&
    Number.isFinite(prefs.giftValuePercent) &&
    prefs.giftValuePercent >= 0 &&
    prefs.giftValuePercent <= 100
  )
    giftValuePercent = prefs.giftValuePercent;
  if (shares.includes(prefs.catchRate)) catchRate = prefs.catchRate;
  videoEarnings = prefs.videoEarnings === true;
  droneRewardsEvent = prefs.droneRewardsEvent === true;
  for (const egg of Object.keys(POV_ACTIONS)) {
    if (prefs.sales?.[egg] === true) saleByEgg.add(Number(egg));
  }
} catch {
  /* Storage is optional. */
}

export function renderPovPlanner(farm, profile) {
  const panel = $("pov-planner");
  panel.hidden = !farm || farm.snapshotOnly;
  if (panel.hidden) {
    lastFarm = null;
    return;
  }
  if (lastFarm === farm && lastProfile === profile) {
    refreshTimers();
    return;
  }
  lastFarm = farm;
  lastProfile = profile;
  let model = povIncome(farm, profile, {
    giftsPerHour,
    giftValuePercent,
    droneEvent: droneRewardsEvent,
  });
  let manualQuantity = "1";
  const policy = POV_ACTIONS[farm.eggId];
  panel.innerHTML = `<section data-timers aria-label="Farm timers"></section><div data-shipping-goal></div>
  <div class="pov-plan-title"><h3>Earnings &amp; upgrades</h3></div>
  <div class="pov-play-controls"><label>Play style<select data-play>${Object.entries(
    modes,
  )
    .map(([id, label]) => `<option value="${id}">${label}</option>`)
    .join("")}</select></label>
  <label>Drones<select aria-label="Drones caught" data-catch>${shareOptions}</select></label>
  <label>Gifts<select aria-label="Gifts collected" data-gift>${shareOptions}</select></label>
  <label class="pov-check"><input type="checkbox" data-pov-drone-event> 4× drones</label>
  <label class="pov-check"><input type="checkbox" data-double> 2× video</label>
  ${policy.sale ? `<label class="pov-check" title="${policy.sale}"><input type="checkbox" data-sale aria-label="${policy.saleLabel}, ${Math.round(100 * (1 - policy.discount))}% off"> ${policy.saleLabel}</label>` : ""}</div>
  <div data-plan-results aria-live="polite">
    <div data-plan-income></div>
    <div class="pov-shop-head">
      <h4>${farm.eggId === 50 ? "Research prices" : policy.shop}</h4>
      ${[50, 51, 54].includes(farm.eggId) ? `<div class="pov-shop-controls"><label>Qty <input data-quantity type="number" min="1" max="500" step="1" value="1"></label><label class="pov-check"><input type="checkbox" data-all ${farm.eggId === 54 ? "checked" : ""}> ${farm.eggId === 50 ? "All remaining" : "All eligible"}</label></div>` : ""}
    </div>
    <div data-plan-shop></div>
  </div>
  <details class="pov-plan-rules"><summary>Planner settings</summary>
  ${policy.sale ? `<p>${policy.sale}</p>` : ""}
  <div class="pov-play-controls"><label>Running bonus (×)<input type="number" data-rcb min="1" max="${model.maxRCB}" step="any" value="${model.rcb}"></label><label>Chickens/sec<input type="number" data-hatch min="0.01" max="${model.refill}" step="any" value="${model.hatchRate}"></label></div>
  <div class="pov-play-controls"><label>Gem gifts/hr<input type="number" data-gifts-hour min="0" step="any" value="${giftsPerHour}"></label><label>Average gift (% of farm value)<input type="number" data-gift-value min="0" max="100" step="any" value="${giftValuePercent}"></label></div></details>`;
  const mode = panel.querySelector("[data-play]"),
    catches = panel.querySelector("[data-catch]");
  const gifts = panel.querySelector("[data-gift]");
  const droneEvent = panel.querySelector("[data-pov-drone-event]");
  const videoToggle = panel.querySelector("[data-double]");
  const saleToggle = panel.querySelector("[data-sale]");
  videoToggle.checked = videoEarnings;
  droneEvent.checked = droneRewardsEvent;
  if (saleToggle) saleToggle.checked = saleByEgg.has(farm.eggId);
  gifts.value = String(giftRate);
  mode.value = play;
  catches.value = String(catchRate);
  refreshTimers = () => {
    panel.querySelector("[data-timers]").innerHTML = timersHtml(
      farm,
      profile,
      model,
    );
  };
  let lastSale;
  function update() {
    play = mode.value;
    catchRate = Number(catches.value);
    giftRate = Number(gifts.value);
    droneEvent.disabled = gifts.disabled = catches.disabled = play === "closed";
    const video = videoToggle.checked;
    const sale = saleToggle?.checked || false;
    refreshTimers();
    if (sale !== lastSale) {
      const section = panel.querySelector("[data-shipping-goal]");
      const open = section.querySelector("details")?.open;
      section.innerHTML = goalHtml(
        shippingGoal(farm, profile, model, sale),
        farm.eggId,
      );
      if (open && section.querySelector("details"))
        section.querySelector("details").open = true;
      lastSale = sale;
    }
    const results = panel.querySelector("[data-plan-results]");
    const expanded = results.querySelector("[data-other]")?.open || false;
    const distantOpen = results.querySelector("[data-distant]")?.open || false;
    const amount = (m, t, drone = 0, gift = 0) =>
      model.income(t, m, drone, video, false, gift);
    const stats = Object.entries(modes)
      .map(
        ([id, label]) =>
          `<div class="${id === play ? "pov-selected-mode" : ""}"><span>${label}</span><strong>${money(amount(id, 60))}</strong></div>`,
      )
      .join("");
    const active = play !== "closed";
    function rewardCard(label, fraction, bonus) {
      const pct = active ? fraction * 100 : 0;
      return `<div class="pov-reward${pct > 0 ? " pov-reward-on" : ""}" style="--reward-fill:${pct}%"><span>${label} · ${active ? pct + "%" : "App closed"}</span><strong>+${money(active ? bonus : 0)}</strong></div>`;
    }
    const rewards =
      rewardCard(
        "Drones",
        catchRate,
        amount(play, 60, catchRate) - amount(play, 60),
      ) + rewardCard("Gifts", giftRate, model.giftPerMinute * 60 * giftRate);
    const batches = farm.eggId === 54 || farm.eggId === 51;
    const waits = new Map();
    const waitFor = (price) => {
      if (!waits.has(price))
        waits.set(price, model.wait(price, play, catchRate, video, giftRate));
      return waits.get(price);
    };
    const elapsed = (price) => {
      const wait = waitFor(price);
      if (wait === 0) return farm.eggId === 52 ? "Gems ready" : "Ready";
      if (!Number.isFinite(wait)) return "No gem income";
      if (batches && wait > 365 * 1440) return "&gt;1 yr";
      if (batches && wait > 30 * 1440) return "&gt;30 days";
      return durationMinutes(wait);
    };
    const qty = panel.querySelector("[data-quantity]");
    const all = panel.querySelector("[data-all]")?.checked;
    if (qty && !all && qty.disabled && qty.type === "text") {
      qty.type = "number";
      qty.value = manualQuantity;
    }
    if (qty && !all) manualQuantity = qty.value;
    if (qty) qty.disabled = all;
    const quantity = all
      ? Infinity
      : Math.max(1, Math.min(500, Math.floor(Number(qty?.value) || 1)));
    const targets = shopTargets(farm, profile, model, sale, quantity).sort(
      (a, b) => a.price - b.price,
    );
    if (qty && all) {
      const counts = targets.map((t) => t.count);
      const min = counts.length ? Math.min(...counts) : 0;
      const max = counts.length ? Math.max(...counts) : 0;
      qty.type = "text";
      qty.value = min === max ? String(max) : min + "–" + max;
      qty.title = "Eligible quantity by target";
    } else if (qty) qty.title = "";
    const firstUnfunded = targets.findIndex((t) => t.price > model.stats.cash);
    const start = Math.max(
      0,
      (firstUnfunded === -1 ? targets.length : firstUnfunded) - 1,
    );
    const singles =
      batches && quantity > 1
        ? new Map(
            shopTargets(farm, profile, model, sale, 1).map((t) => [t.name, t]),
          )
        : new Map();
    const checkpoints = targets.flatMap((t) =>
      t.count > 1 && singles.has(t.name) ? [singles.get(t.name), t] : [t],
    );
    const distant = batches
      ? checkpoints.filter((t) => waitFor(t.price) > 30 * 1440)
      : [];
    const featured = batches
      ? checkpoints.filter((t) => !distant.includes(t))
      : targets.slice(start, start + 4);
    const other = batches ? [] : targets.filter((t) => !featured.includes(t));
    function table(rows) {
      return `<table class="pov-shop"><thead><tr><th>Target</th><th>Total gems</th><th>Time to afford</th></tr></thead><tbody>${rows
        .map((t) => {
          let detail =
            t.capacity != null
              ? `${t.count === 1 ? "Slot " + t.slot : t.count + " slots"} · +${displayNumber(t.capacity)} chickens`
              : t.minutes != null
                ? `${durationMinutes(t.minutes)} away`
                : t.voyage != null
                  ? t.detail + " · " + durationMinutes(t.voyage)
                  : t.detail;
          if (t.shipping != null)
            detail +=
              (detail ? " · +" : "+") + displayNumber(t.shipping) + " eggs/hr";
          if (t.fuelNeeded?.length)
            detail +=
              " · " +
              t.fuelNeeded
                .map(
                  (f) =>
                    displayNumber(f.amount) +
                    " " +
                    POV_FACTS.eggs.find((e) => e.id === f.egg)?.name,
                )
                .join(", ");
          return `<tr><th scope="row">${esc(t.name)}${t.count != null && (quantity > 1 || batches) ? " × " + t.count : ""}<small>${esc(detail)}</small></th><td>${money(t.price)}</td><td>${elapsed(t.price)}</td></tr>`;
        })
        .join("")}</tbody></table>`;
    }
    let purchasePlan = "";
    if (farm.eggId === 50) {
      const { steps } = researchPlan(farm, profile, model, {
        play,
        catchRate,
        video,
        giftRate,
        sale,
      });
      purchasePlan =
        "<h4>Research purchase order</h4>" +
        (steps.length
          ? `<table class="pov-shop"><thead><tr><th>Next level</th><th>Gems</th><th>Cumulative time</th><th>Gain in 1h</th></tr></thead><tbody>${steps.map((s, i) => `<tr><th scope="row">${i + 1}. ${esc(s.name)} · Lv ${s.level}<small>${esc(s.reason)}</small></th><td>${money(s.price)}</td><td>${s.minutes === 0 ? "Now" : durationMinutes(s.minutes)}</td><td>${s.gain > 0 ? "+" + money(s.gain) : "—"}</td></tr>`).join("")}</tbody></table>`
          : '<p class="pov-plan-note">No further reachable earnings upgrade.</p>');
    }
    panel.querySelector("[data-plan-income]").innerHTML =
      `<h4>Gems in one hour</h4><div class="pov-hourly">${stats}${rewards}</div>
      <dl class="metric-pairs pov-plan-total">
        ${active && (catchRate || giftRate) ? metricPair("1-hour total", money(amount(play, 60, catchRate, giftRate)) + " gems") : ""}
        ${metricPair("24-hour total", money(amount(play, 1440, catchRate, giftRate)) + " gems")}
      </dl>
      ${purchasePlan}`;
    panel.querySelector("[data-plan-shop]").innerHTML =
      `${featured.length ? table(featured) : distant.length ? "" : '<p class="pov-plan-note">Fully upgraded.</p>'}
      ${distant.length ? `<details data-distant class="pov-plan-rules" ${distantOpen ? "open" : ""}><summary>Over 30 days · ${distant.length}</summary>${table(distant)}</details>` : ""}
      ${other.length ? `<details data-other class="pov-plan-rules" ${expanded ? "open" : ""}><summary>${other.length} other targets</summary>${table(other)}</details>` : ""}`;
  }
  panel.onchange = (event) => {
    videoEarnings = videoToggle.checked;
    droneRewardsEvent = droneEvent.checked;
    if (saleToggle) {
      if (saleToggle.checked) saleByEgg.add(farm.eggId);
      else saleByEgg.delete(farm.eggId);
    }
    if (event.target === droneEvent) {
      model = povIncome(farm, profile, {
        ...model.runningSettings,
        droneEvent: droneEvent.checked,
      });
    }
    if (
      event.target.matches(
        "[data-rcb], [data-hatch], [data-gifts-hour], [data-gift-value]",
      )
    ) {
      const rcb = panel.querySelector("[data-rcb]"),
        hatch = panel.querySelector("[data-hatch]");
      if (
        !rcb.value ||
        !hatch.value ||
        !rcb.reportValidity() ||
        !hatch.reportValidity()
      )
        return;
      const freq = panel.querySelector("[data-gifts-hour]"),
        value = panel.querySelector("[data-gift-value]");
      if (
        !freq.value ||
        !value.value ||
        !freq.reportValidity() ||
        !value.reportValidity()
      )
        return;
      giftsPerHour = Number(freq.value);
      giftValuePercent = Number(value.value);
      model = povIncome(farm, profile, {
        giftsPerHour,
        giftValuePercent,
        droneEvent: droneEvent.checked,
        rcb: rcb.valueAsNumber,
        hatchRate: hatch.valueAsNumber,
      });
    }
    update();
    try {
      localStorage.setItem(
        "pov-income-play",
        JSON.stringify({
          giftModel: 2,
          play,
          catchRate,
          giftRate,
          giftsPerHour,
          giftValuePercent,
          videoEarnings,
          droneRewardsEvent,
          sales: Object.fromEntries([...saleByEgg].map((egg) => [egg, true])),
        }),
      );
    } catch {
      /* Optional. */
    }
  };
  update();
}
