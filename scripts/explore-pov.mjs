// Sensitivity study for Fast, separate from the guide's fixed ship schedule.
// node scripts/explore-pov.mjs
import {
  POV_FACTS,
  curveMinutes,
  povCurve,
  shiftBudget,
} from "../src/domain/pov.js";
import assert from "node:assert/strict";
import { povPaths } from "../src/guides/content/pov-paths.js";
import {
  fastStudyRows,
  atCapacity,
  builds,
  flightDays,
  launchCost,
  profile,
  tune,
} from "./pov-model.mjs";

const rows = fastStudyRows();
const first = 2; // Preserve the two observed runs through 50 TE.
const done = rows.findIndex((row) => row.from >= 80 && !row.batches);
const lifetime = (te) => POV_FACTS.thresholds[te / 5 - 1];
const scenarios = [
  { minimum: 7, extra: 2 },
  { minimum: 7, extra: 2, trainStop: true },
  { minimum: 1, extra: 0 },
  { minimum: 1, extra: 0, trainStop: true },
];

// On delivery runs, test one C → K → C detour at each fleet unlock.
// Move the unlocked part of the final train purchase forward. Use the
// original fleet to pay for every level through the point of the detour.
function earlyTrains(options, earnings) {
  const variants = [];
  const income = (state) =>
    atCapacity(state, 0, earnings).income(1, "closed", 0, true) * 1440;
  let size = 0;
  for (const o of options) {
    o.early = o.funding;
    for (const v of variants) {
      v.cost += (o.price - v.price) / v.daily;
      v.daily = income({ ...v.state, commonResearch: o.state.commonResearch });
      v.price = o.price;
      if (v.cost < o.early) {
        o.early = v.cost;
        o.via = v.ceiling;
      }
    }
    const cars = o.state.trainLength.reduce((n, a) => n + a, 0);
    if (cars > size)
      variants.push({
        state: o.state,
        ceiling: o.ceiling,
        cost: o.funding,
        price: o.price,
        daily: income(o.state),
      });
    size = cars;
  }
}

// 'start' and 'end' index the next unpaid group of missions before and
// after the run. Combine adjacent groups or prestige without launching.
// Every refill beyond the first requires four extra shifts.
const cache = new Map();
function choices(start, end, from) {
  const trains = from === 50 || from >= 250 ? 15 : 16;
  const key = [start, end, trains].join("/");
  if (!cache.has(key)) {
    const earnings = rows[start - 1].next;
    const price = rows.slice(start, end).reduce((n, r) => n + launchCost(r), 0);
    const options = Array.from(builds(earnings, trains, price), (b) => ({
      ...b,
      ...tune(b.state, rows[end - 1].gear),
    }));
    if (start === done) earlyTrains(options, earnings);
    cache.set(key, options);
  }
  return cache.get(key);
}

function* edges(from, start, end) {
  const missions = rows.slice(start, end);
  const flights = missions.reduce((n, r) => n + flightDays(r), 0);
  const visits = missions.reduce((n, r) => n + (r.batches || 1), 0);
  const shifts = (from >= 250 ? 10 : 13) + 4 * Math.max(0, visits - 1);
  const bonus = 1.1 ** from;
  const options = choices(start, end, from)
    .filter((b) => from !== 50 || b.ceiling >= 32)
    .map((b) => ({
      ...b,
      curve: povCurve(b.state, { ...profile, te: from }, b.set),
    }));
  for (let to = from + 5; to <= 490; to += 5) {
    if (to === 490 && end !== done) continue;
    const best = scenarios.map(() => ({ days: Infinity }));
    for (const b of options) {
      const delivery =
        (curveMinutes(b.curve, lifetime(to) - lifetime(from)) * 5) / 1440;
      for (const [i, { minimum, extra, trainStop }] of scenarios.entries()) {
        // The first rebuild still needs Planet Portals and Chicken Universes.
        const floor = from === 50 ? 7 : minimum;
        const normal = Math.max(floor, extra + b.funding / bonus);
        const early =
          trainStop && b.via
            ? Math.max(floor, extra + b.early / bonus)
            : Infinity;
        const days = delivery + flights + Math.min(normal, early);
        if (days >= best[i].days) continue;
        best[i] = {
          from,
          to,
          visits,
          ceiling: b.ceiling,
          quantum: b.quantum,
          via: early < normal ? b.via : 0,
          shifts: shifts + (early < normal ? 2 : 0),
          days,
        };
      }
    }
    yield { to, best };
  }
}

// Keep the fastest arrival for each TE, gear stage, scenario and run count.
const states = Array.from({ length: 99 }, () =>
  Array.from({ length: done + 1 }, () => scenarios.map(() => new Map())),
);
const opening = rows.slice(0, first);
for (const map of states[10][first])
  map.set(first, {
    days: opening.reduce((n, r) => n + r.days, 0),
    shifts: opening.reduce((n, r) => n + r.shifts, 0),
    path: [],
  });
for (let from = 50; from < 490; from += 5) {
  for (let start = first; start <= done; start++) {
    const arrivals = states[from / 5][start];
    if (!arrivals[0].size) continue;
    // The first visit through Voyegger supplies the initial delivery set.
    for (let end = Math.max(first + 1, start); end <= done; end++) {
      for (const { to, best } of edges(from, start, end)) {
        for (const [i, step] of best.entries()) {
          const dest = states[to / 5][end][i];
          for (const [count, prev] of arrivals[i]) {
            const days = prev.days + step.days;
            if (days >= (dest.get(count + 1)?.days ?? Infinity)) continue;
            dest.set(count + 1, {
              days,
              shifts: prev.shifts + step.shifts,
              path: [...prev.path, step],
            });
          }
        }
      }
    }
  }
}

const budget = shiftBudget(1e21, 0).points;
for (const [i, answers] of states[98][done].entries()) {
  const fastest = [...answers.values()].sort((a, b) => a.days - b.days)[0];
  if (scenarios[i].minimum === 7 && scenarios[i].trainStop) {
    const guide = povPaths[1].rows;
    assert.equal(
      fastest.shifts,
      guide.reduce((n, r) => n + r.shifts, 0),
    );
    assert.deepEqual(
      fastest.path.map((s) => [s.to, s.ceiling, s.quantum, s.visits]),
      guide
        .slice(first)
        .map((r) => [
          r.to,
          r.build.ceiling,
          r.gear.flatMap((a) => a.stones).filter((s) => s.id === 36).length,
          r.batches || Number(r.from === 50),
        ]),
    );
  }
  console.log(scenarios[i]);
  console.table(
    [...answers]
      .filter(([n]) => n >= 10 && n <= 25)
      .map(([runs, { days, shifts }]) => ({
        runs,
        shifts,
        days: days.toFixed(2),
        remaining: budget[shifts - 1]?.affordable
          ? (budget[shifts - 1].after / 1e19).toFixed(4) + "%"
          : "unaffordable",
      })),
  );
  console.log(
    "Fastest",
    fastest.days.toFixed(2),
    "days,",
    fastest.shifts,
    "shifts",
  );
  console.table(
    fastest.path.map((step) => ({ ...step, days: step.days.toFixed(2) })),
  );
}
