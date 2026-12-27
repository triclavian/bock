// node scripts/plan-pov.mjs — optimize the Fast route for calendar time.
import assert from "node:assert/strict";
import { catalogMap } from "../src/domain/catalog.js";
import {
  POV_FACTS,
  curveMinutes,
  povCurve,
  shiftBudget,
} from "../src/domain/pov.js";
import { povPaths } from "../src/guides/content/pov-paths.js";
import { builds, profile, flightDays, launchCost } from "./pov-model.mjs";

const fast = povPaths[1].rows;
const opening = fast.slice(0, 3);
const runs = fast.slice(3);
const oldStops = [100, 125, 160, 200, 250, 285, 330, 365, 490];
const lifetime = (te) => POV_FACTS.thresholds[te / 5 - 1];
const firstDelivery = runs.findIndex((r) => !r.batches);
function legendary(ids, stone) {
  return ids.map((id) => {
    const item = catalogMap.get(id + ":3:3");
    return {
      ...item,
      stones: Array(item.slots).fill(catalogMap.get(stone + ":2:0")),
    };
  });
}

function tune(state, gear) {
  const slots = gear.flatMap((a) => a.stones).length;
  let best;
  for (let quantum = 0; quantum <= slots; quantum++) {
    let used = 0;
    const set = gear.map((a) => ({
      ...a,
      stones: a.stones.map((s) =>
        catalogMap.get((used++ < quantum ? "36:" : "1:") + s.level + ":0"),
      ),
    }));
    const { stats } = povCurve(state, profile, set);
    const rate = Math.min(
      stats.capacity * stats.layingPerChicken,
      stats.shipping,
    );
    if (!best || rate > best.rate * (1 + 1e-12)) best = { rate, set, quantum };
  }
  return best;
}

// The next gear set depends on the ship batches already completed, even
// when an ascension moves earlier. After the last batch, gear stays fixed.
const cache = new Map();
function options(index, from, ideal) {
  const trains = from < 250 ? 16 : 15;
  const key = [ideal ? "legendary" : index, trains].join("/");
  if (!cache.has(key)) {
    const row = runs[index];
    const earnings = ideal
      ? legendary([0, 6, 12, 23], 33)
      : fast[opening.length + index - 1].next;
    const gear = ideal ? legendary([24, 27, 8, 9], 1) : row.gear;
    const list = Array.from(
      builds(earnings, trains, ideal ? 0 : launchCost(row)),
      (b) => ({ ...b, ...tune(b.state, gear) }),
    );
    cache.set(key, list);
  }
  return cache.get(key);
}

// Dynamic program over current TE and completed runs. Paths with the same
// remaining gear and no run limit can share a single best arrival time.
function search({
  fixed = false,
  keepCount = false,
  ideal = false,
  legendaryAfterShips = false,
  rapid = false,
} = {}) {
  const states = new Map();
  for (let te = 80; te <= 490; te += 5) states.set(te, new Map());
  states
    .get(80)
    .set(0, { days: opening.reduce((n, r) => n + r.days, 0), steps: [] });
  for (const [from, arrivals] of states) {
    if (from === 490) break;
    for (const [k, prev] of arrivals) {
      const index = ideal ? firstDelivery : Math.min(k, firstDelivery);
      const template =
        index < firstDelivery
          ? runs[index]
          : runs.find(
              (r) => !r.batches && (from < 250 ? r.from < 250 : r.from >= 250),
            );
      const { shifts } = template;
      const flights = flightDays(template);
      const targets = fixed
        ? [oldStops[k]]
        : [...states.keys()].filter((to) => to > from);
      const next =
        fixed || keepCount
          ? k + 1
          : ideal
            ? 0
            : Math.min(index + 1, firstDelivery);
      for (const { ceiling, state, funding, set, quantum } of options(
        index,
        from,
        ideal || (legendaryAfterShips && index === firstDelivery),
      )) {
        const cost = funding / 1.1 ** from;
        const setup = rapid ? Math.max(1, cost) : Math.max(7, 2 + cost);
        const curve = povCurve(state, { ...profile, te: from }, set);
        for (const to of targets) {
          if (to === 490 && index < firstDelivery) continue;
          if (keepCount && (to === 490) !== (next === oldStops.length))
            continue;
          const delivery =
            (curveMinutes(curve, lifetime(to) - lifetime(from)) * 5) / 1440;
          const duration = setup + flights + delivery;
          const days = prev.days + duration;
          const dest = states.get(to);
          if (days >= (dest.get(next)?.days ?? Infinity)) continue;

          dest.set(next, {
            days,
            steps: [
              ...prev.steps,
              { to, ceiling, quantum, days: Math.ceil(duration), shifts },
            ],
          });
        }
      }
    }
  }
  return [...states.get(490).values()].sort((a, b) => a.days - b.days)[0];
}

const scenarios = {
  original: { fixed: true },
  "same count": { keepCount: true },
  fast: {},
  rapid: { rapid: true },
  "legendaries after ships": { legendaryAfterShips: true, rapid: true },
  "instant legendaries": { ideal: true, rapid: true },
};
for (const [name, params] of Object.entries(scenarios)) {
  const { days: total, steps } = search(params);
  const count = [...opening, ...steps].reduce((n, r) => n + r.shifts, 0);
  const balance = shiftBudget(1e21, 0).points[count - 1];
  console.log(
    name,
    total.toFixed(1),
    "days,",
    steps.length + opening.length,
    "runs,",
    count,
    "shifts,",
    ((100 * balance.after) / 1e21).toFixed(2) + "% SE left",
    steps.map((s) => s.to).join(" → "),
  );
  if (name === "fast") {
    console.table(steps);
    assert.deepEqual(
      steps,
      runs.map(({ to, build, gear, days, shifts }) => ({
        to,
        ceiling: build.ceiling,
        quantum: gear.flatMap((a) => a.stones).filter((s) => s.id === 36)
          .length,
        days,
        shifts,
      })),
    );
  }
}
