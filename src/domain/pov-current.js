// Decisions before prestige use the saved build and claimed TE. A shift
// preserves upgrades and artifacts but resets cash and the flock.
import { catalogMap } from "./catalog.js";
import {
  POV_FACTS,
  farmAfterGrowth,
  povCurve,
  curveMinutes,
  curveDelivery,
} from "./pov.js";
import { povIncome } from "./pov-income.js";
import { shopTargets } from "./pov-shop.js";
import {
  awayClock,
  DEFAULT_CALENDAR,
  waitToSale,
  eggTE,
  teForDelivered,
  missionDuration,
  stepLaunchCost,
} from "./pov-model.js";
import { fuelMission, FUEL_SHIPS, voyageSeconds } from "./fuel-planner.js";

const eggs = "CIHRK";
function shift(build, egg) {
  return {
    ...build,
    eggId: 50 + eggs.indexOf(egg),
    numChickens: 0,
    habPopulation: [],
    cashEarned: 0,
  };
}

export function currentContext(current, profile, te, style, startClock) {
  const items = current.equipment.map(([key, ...stones], uid) => ({
    ...catalogMap.get(key),
    uid,
    stones: stones.map((k) => catalogMap.get(k)),
  }));
  const player = { ...profile, te, items };
  const build = { ...current.build, equippedIds: items.map((a) => a.uid) };
  const minutesPerSilo =
    60 + 6 * (player.epic.find((r) => r.id === "silo_capacity")?.level ?? 0);
  const clock = (state) =>
    awayClock(
      0,
      [3, 8, 3][style],
      state.silosOwned * minutesPerSilo,
      [0.97, 1, 0.92][style],
    );
  return {
    ...current,
    build,
    player,
    clock,
    startClock,
    stay: povCurve(build, player),
    shift: povCurve(shift(build, "C"), player),
  };
}

// Wait for a purchase using away earnings. Eggs sold during that wait
// count towards the delivery goal, while eggs routed to fuel do not.
function fund(state, player, model, price) {
  const wait = model.wait(price, "closed");
  if (!Number.isFinite(wait)) return null;
  const growth = curveDelivery(povCurve(state, player), wait);
  return {
    wait,
    eggs: growth.eggs,
    state: {
      ...farmAfterGrowth(state, growth),
      cashEarned: Math.max(
        0,
        model.stats.cash + model.income(wait, "closed", 0, false, true) - price,
      ),
    },
  };
}

function applyPurchase(state, item, model) {
  if (item.id) {
    const level = model.level(item.id) + item.count;
    return {
      ...state,
      commonResearch: [
        ...state.commonResearch.filter((r) => r.id !== item.id),
        { id: item.id, level },
      ],
    };
  }
  if (item.habs) return { ...state, habs: item.habs };
  if (item.silosOwned) return { ...state, silosOwned: item.silosOwned };
  return {
    ...state,
    vehicles: item.fleet ?? state.vehicles,
    trainLength: item.lengths,
  };
}

function deliveryDays(ctx, state, amount) {
  return ctx
    .clock(state)
    .days(curveMinutes(povCurve(state, ctx.player), amount));
}

// Reprice each purchase on the updated farm. Stop when the next batch
// would take longer to fund than it saves on this stop.
function planStop(ctx, state, amount, elapsed) {
  const purchases = [];
  let spentDays = 0;
  let days = deliveryDays(ctx, state, amount);
  for (let i = 0; i < 3 && state.eggId !== 52; i++) {
    const model = povIncome(state, ctx.player);
    const sale =
      state.eggId === 50 &&
      waitToSale(
        ctx.startClock + elapsed + spentDays,
        DEFAULT_CALENDAR.research,
      ) === 0;
    let best = null;
    for (const qty of state.eggId === 53 ? [1] : [1, 5]) {
      for (const item of shopTargets(state, ctx.player, model, sale, qty)) {
        if (!Number.isFinite(item.price) || (qty > 1 && item.count === 1))
          continue;
        const paid = fund(state, ctx.player, model, item.price);
        if (!paid || paid.eggs >= amount) continue;
        const delay = ctx.clock(state).days(paid.wait);
        if (delay >= days) continue;
        if (
          sale &&
          Math.floor(ctx.startClock + elapsed + spentDays + delay) !==
            Math.floor(ctx.startClock + elapsed + spentDays)
        )
          continue;
        const after = applyPurchase(paid.state, item, model);
        const left = amount - paid.eggs;
        const rest = deliveryDays(ctx, after, left);
        if (
          !Number.isFinite(rest) ||
          delay + rest >= (best?.total ?? days) - 1 / 1440
        )
          continue;
        const name = item.id
          ? item.name + " to level " + (model.level(item.id) + item.count)
          : item.count
            ? item.count + " × " + item.name
            : item.name;
        best = {
          after,
          left,
          rest,
          total: delay + rest,
          purchase: { name, price: item.price, delay, sale },
        };
      }
    }
    if (!best) break;
    state = best.after;
    amount = best.left;
    days = best.rest;
    spentDays += best.purchase.delay;
    purchases.push(best.purchase);
  }
  if (state.eggId === 53 && Number.isFinite(days)) {
    const curve = povCurve(state, ctx.player);
    state = farmAfterGrowth(
      state,
      curveDelivery(curve, curveMinutes(curve, amount)),
    );
  }
  return { state, days: spentDays + days, purchases };
}

export function withPurchases(ctx, delivered, option) {
  let state = ctx.build,
    days = 0;
  let resilience;
  const steps = option.steps.map((step) => {
    if (step.shift) state = shift(state, step.egg);
    const stop = planStop(ctx, state, step.target - delivered[step.egg], days);
    state = stop.state;
    if (step.egg === "R") resilience = state;
    days += stop.days;
    return { ...step, days: stop.days, purchases: stop.purchases };
  });
  return { ...option, steps, days, resilience };
}

function fuelTime(state, player, amount) {
  const curve = povCurve(state, player);
  for (const segment of curve.segments) segment.ship = Number.MAX_VALUE;
  return { curve, minutes: curveMinutes(curve, amount) };
}

// The next run may otherwise need a separate R shift just to fuel ships.
export function bankBeforePrestige(ctx, option, tank, required) {
  const state = option.resilience ?? ctx.build;
  if (state.eggId !== 53 || option.to <= ctx.player.te || option.launch)
    return null;
  const bank = required - (tank.R ?? 0);
  const free =
    (ctx.capacity ?? 0) - Object.values(tank).reduce((sum, n) => sum + n, 0);
  if (bank <= 0 || bank > free) return null;
  const { minutes } = fuelTime(state, ctx.player, bank);
  if (!Number.isFinite(minutes)) return null;
  const extra = ctx.clock(state).days(minutes);
  const steps = option.steps.slice();
  const i = steps.findIndex((s) => s.egg === "R");
  if (steps.slice(i + 1).some((s) => s.purchases?.some((p) => p.sale)))
    return null;
  if (i === -1) steps.unshift({ egg: "R", shift: 0, days: extra, bank });
  else steps[i] = { ...steps[i], days: steps[i].days + extra, bank };
  return {
    ...option,
    steps,
    days: option.days + extra,
    tank: { ...tank, R: required },
  };
}

// Top up only missing non-H fuels, starting on the player's current egg.
// Never assume space in a full tank or discard unrelated stored fuel.
function bankFuel(ctx, tank, stored, count) {
  let free =
    (ctx.capacity ?? 0) - Object.values(tank).reduce((sum, n) => sum + n, 0);
  const steps = [];
  let shifts = 0;
  const needs = stored
    .map((f) => ({ egg: eggs[f.egg - 50], amount: f.amount * count }))
    .sort((a, b) => Number(b.egg === ctx.egg) - Number(a.egg === ctx.egg));
  for (const { egg, amount } of needs) {
    const bank = amount - (tank[egg] ?? 0);
    if (bank <= 0) continue;
    if (bank > free) return null;
    free -= bank;
    const state = egg === ctx.egg ? ctx.build : shift(ctx.build, egg);
    const { minutes } = fuelTime(state, ctx.player, bank);
    if (!Number.isFinite(minutes)) return null;
    if (egg !== ctx.egg) shifts++;
    steps.push({
      egg,
      shift: shifts,
      bank,
      days: ctx.clock(state).days(minutes),
    });
  }
  return steps;
}

// Book each launch on the next available slot. A return during setup
// frees a slot without adding waiting time to the Humility stop.
function flightSchedule(slots, ready, count, duration) {
  const free = slots.map((t) => Math.max(t, ready));
  const wait = Math.min(...free) - ready;
  let finish = ready;
  for (let i = 0; i < count; i++) {
    const slot = free.indexOf(Math.min(...free));
    free[slot] += duration;
    finish = Math.max(finish, free[slot]);
  }
  return { days: finish - ready, wait };
}

// Test a single wave, what the tank already supports and the stage batch.
export function launchOptions(ctx, delivered, tank, ships, limit) {
  const slots = [...Array(ctx.slots).fill(0), ...(ctx.slotReturns ?? [])].slice(
    0,
    3,
  );
  if (!slots.length) return [];
  const options = [];
  for (const { id, max, target, stage, targetName } of ships) {
    const duration = missionDuration(id);
    const mission = fuelMission(id, duration);
    const stored = mission.virtue.filter((f) => f.egg !== 52);
    const available = Math.min(
      max,
      ...stored.map((f) =>
        Math.floor((tank[eggs[f.egg - 50]] ?? 0) / f.amount),
      ),
    );
    for (const count of new Set([
      Math.min(slots.length, max),
      available,
      max,
    ])) {
      if (!count) continue;
      const steps = bankFuel(ctx, tank, stored, count);
      if (!steps) continue;
      const shifts = steps.length
        ? steps.at(-1).shift + 1
        : Number(ctx.egg !== "H");
      const state = shifts ? shift(ctx.build, "H") : ctx.build;
      const model = povIncome(state, ctx.player);
      const clock = ctx.clock(state);
      const price = stepLaunchCost({ flights: [[id, count]] });
      const paid = fund(state, ctx.player, model, price);
      if (!paid) continue;
      const direct = Math.max(
        0,
        count * (mission.virtue.find((f) => f.egg === 52)?.amount ?? 0) -
          (tank.H ?? 0),
      );
      const { curve, minutes } = fuelTime(paid.state, ctx.player, direct);
      if (!Number.isFinite(minutes)) continue;
      const ready = farmAfterGrowth(paid.state, curveDelivery(curve, minutes));
      const setup = clock.days(paid.wait + minutes);
      const readyAt = setup + steps.reduce((sum, s) => sum + s.days, 0);
      const voyage =
        voyageSeconds(id, duration, model.level("afx_mission_time")) / 86400;
      const flights = flightSchedule(slots, readyAt, count, voyage);
      let days = setup + flights.days;
      const progress = curveDelivery(
        povCurve(ready, ctx.player),
        clock.minutes(flights.days),
      );
      const balances = {
        ...delivered,
        H: delivered.H + paid.eggs + progress.eggs,
      };
      let finish;
      if (teForDelivered(balances) <= ctx.player.te) {
        finish = POV_FACTS.thresholds[eggTE(balances.H)];
        if (!finish) continue;
        days += deliveryDays(
          ctx,
          farmAfterGrowth(ready, progress),
          finish - balances.H,
        );
        balances.H = finish;
      }
      const to = teForDelivered(balances);
      if (to > limit || to <= ctx.player.te || !Number.isFinite(days)) continue;
      const leftover = { ...tank };
      for (const fuel of mission.virtue) {
        const egg = eggs[fuel.egg - 50];
        leftover[egg] = Math.max(0, (tank[egg] ?? 0) - count * fuel.amount);
      }
      const launch = {
        id,
        count,
        duration,
        target,
        targetName,
        price,
        direct,
        slots: slots.length,
        wait: flights.wait,
        name: FUEL_SHIPS.find((s) => s.id === id).name,
      };
      steps.push({
        egg: "H",
        target: finish,
        days,
        shift: shifts,
        gain: eggTE(balances.H) - eggTE(delivered.H),
        launch,
      });
      const option = {
        days: steps.reduce((n, s) => n + s.days, 0),
        steps,
        shifts,
        delivered: balances,
        to,
        launch: { ...launch, stage },
        tank: leftover,
      };
      options.push(option);
      if (count === max && stage && !finish) {
        const complete = finishStage(
          ctx,
          option,
          farmAfterGrowth(ready, progress),
          limit,
        );
        if (complete) options.push(complete);
      }
    }
  }
  return options;
}

// A full batch can replace an entire guide row if the current build can
// also finish its delivery targets. Keep H's flock until the first shift.
function finishStage(ctx, option, afterFlight, limit) {
  const target = POV_FACTS.thresholds[option.launch.stage.perEgg - 1];
  const delivered = { ...option.delivered };
  const steps = option.steps.slice();
  let { days, shifts } = option;
  let state = afterFlight;
  for (const egg of "HCIKR") {
    const amount = target - delivered[egg];
    if (amount <= 0) continue;
    const gain = eggTE(target) - eggTE(delivered[egg]);
    if (egg === "H") {
      const extra = deliveryDays(ctx, state, amount);
      const h = steps.at(-1);
      steps[steps.length - 1] = {
        ...h,
        target,
        gain: h.gain + gain,
        days: h.days + extra,
      };
      days += extra;
    } else {
      const stop = planStop(ctx, shift(state, egg), amount, days);
      state = stop.state;
      days += stop.days;
      steps.push({
        egg,
        shift: ++shifts,
        target,
        gain,
        days: stop.days,
        purchases: stop.purchases,
      });
    }
    if (!Number.isFinite(days)) return null;
    delivered[egg] = target;
  }
  const to = teForDelivered(delivered);
  return to > limit || to === option.to
    ? null
    : { ...option, to, delivered, steps, days, shifts };
}
