import assert from "node:assert/strict";
import { test } from "node:test";
import { catalogMap } from "../src/domain/catalog.js";
import {
  profile,
  farm,
  researchAt,
  missionDuration,
  flightDays,
  deliveryDays,
  researchLabel,
  DEFAULT_CALENDAR,
  awayClock,
  doubleCapacityShips,
  replayRow,
} from "../scripts/pov-model.mjs";
import { FLEET_RESEARCH } from "../src/domain/advice.js";
import { factors } from "../src/domain/engine.js";
import { povCurve, POV_FACTS } from "../src/domain/pov.js";
import {
  fuelMission,
  planFuelTank,
  voyageSeconds,
} from "../src/domain/fuel-planner.js";
import shop from "../src/data/pov-shop-facts.json" with { type: "json" };
import { povPaths as paths } from "../src/guides/content/pov-paths.js";
import examples from "../src/data/pov-worked-routes.json" with { type: "json" };
import { runCoupledTrial } from "../scripts/sim-pov-paths.mjs";

test("published checkpoints, times and sockets replay from one empty inventory per path", () => {
  for (const [i, example] of examples.entries()) {
    const result = runCoupledTrial(paths[i], i, {
      seed: example.seed,
      craftLevel: i === 1 ? 30 : 23,
      priorCrafts: i === 1 ? 350 : 75,
      time2x: true,
      record: true,
    });
    assert.deepEqual(result.rows, example.rows);
    assert.equal(result.rows.at(-1).te, 490);
  }
});

test("offline production stops at silo expiry and resumes at check-in", () => {
  const clock = awayClock(0, 3, 180, 1);
  assert.equal(clock.minutes(7 / 24), 180);
  assert.equal(clock.days(180), 3 / 24);
  assert.equal(clock.days(240), 9 / 24);
  const expired = awayClock(5 / 24, 3, 180, 1);
  assert.equal(expired.minutes(2 / 24), 0);
  assert.equal(expired.days(60), 4 / 24);
});
test("only waves launched inside the capacity event receive double cargo", () => {
  const event = { offset: 0, window: 2, period: 35 };
  assert.equal(doubleCapacityShips(0, 7, 1.6, event), 6);
  assert.equal(doubleCapacityShips(1, 7, 1.6, event), 3);
  assert.equal(doubleCapacityShips(2, 7, 1.6, event), 0);
  assert.equal(doubleCapacityShips(32, 7, 1.6, event), 1);
});

test("all paths give legal next-run goals and finish with delivery only", () => {
  for (const { rows } of paths) {
    let previous = 0;
    for (const { from, to, next, gear } of rows) {
      assert.equal(Boolean(gear), from >= 50);
      assert.equal(Boolean(next), to < 490);
      for (const set of [next, gear].filter(Boolean)) {
        assert.equal(set.length, profile.slots);
        assert.equal(new Set(set.map((a) => a.id)).size, profile.slots);
        for (const a of set) {
          assert.equal(a.stones.length, catalogMap.get(a.key).slots);
          for (const stone of a.stones) {
            assert.equal(stone.type, 1);
            assert.ok(
              set === next ? stone.id === 33 : [1, 36].includes(stone.id),
            );
          }
        }
      }
      if (next) {
        assert.deepEqual(
          next.map((a) => a.id),
          [0, 6, 12, 23],
        );
        const { egg, away, cost } = factors(next);
        const buyingPower = (egg * away) / cost;
        assert.ok(buyingPower >= previous);
        previous = buyingPower;
      }
    }
  }
});

// On these research and fleet snapshots, compare every split of the same tier.
function checkSplit(f, gear) {
  const stones = gear.flatMap((a) => a.stones);
  const rate = (set) => {
    const { stats } = povCurve(f, profile, set);
    return Math.min(stats.capacity * stats.layingPerChicken, stats.shipping);
  };
  const actual = rate(gear);
  const { level } = stones[0];
  for (let quantum = 0; quantum <= stones.length; quantum++) {
    let used = 0;
    const other = gear.map((a) => ({
      ...a,
      stones: a.stones.map(() =>
        catalogMap.get((used++ < quantum ? "36:" : "1:") + level + ":0"),
      ),
    }));
    assert.ok(actual >= rate(other) * (1 - 1e-12));
  }
}

test("pre-unlocked ships fit each tank and every ExHen batch is full", () => {
  const eggId = { C: 50, I: 51, R: 53, K: 54 };
  for (const [index, { rows }] of paths.entries()) {
    let launched = 0;
    let bank = {};
    for (const row of rows) {
      assert.deepEqual(bank, row.carry ? { 53: 140e12 } : {});
      const before = launched;
      for (const { egg, fuel, flights } of row.steps) {
        if (fuel) {
          assert.match(fuel, /^\d+[BT]$/);
          assert.equal(bank[eggId[egg]], undefined);
          bank[eggId[egg]] = parseInt(fuel) * (fuel.endsWith("B") ? 1e9 : 1e12);
        }
        if (!flights) continue;
        assert.equal(egg, "H");
        const total = Object.values(bank).reduce((sum, n) => sum + n, 0);
        assert.ok(total <= (row.from < 50 ? 100 : 500) * 1e12);
        for (const [id, n] of flights) {
          if (row.from >= 80) assert.deepEqual([id, n], [9, 7]);
          else assert.ok(id < 8);
          const mission = fuelMission(id, missionDuration(id));
          for (const { egg: key, amount } of mission.virtue) {
            if (key === 52) continue; // Direct from Humility
            bank[key] -= n * amount;
            assert.ok(
              bank[key] >= 0,
              "Insufficient " + key + " for ship " + id,
            );
          }
          if (id === 9) launched += n;
        }
        // Discard only rounding surplus. Fuel banked after H survives prestige.
        assert.ok(
          Object.values(bank).reduce((sum, n) => sum + n, 0) <= total * 0.02,
        );
        bank = {};
      }
      const exhens = launched - before;
      assert.equal(exhens, 7 * row.batches);
      if (exhens)
        assert.ok(
          row.name.includes(
            row.build.cars + "-car trains · " + exhens + " ExHens",
          ),
        );
    }
    assert.deepEqual(bank, {});
    assert.equal(launched, [84, 98, 49][index]);
  }
});

test("every route reaches all five lifetime targets", () => {
  for (const [index, { rows }] of paths.entries()) {
    let previous = 0;
    for (const row of rows) {
      assert.equal(row.from, previous);
      assert.equal(row.days, undefined);
      previous = row.to;
      assert.equal(row.shifts, row.route.length - 1);
      assert.equal(row.route[0], "C");
      assert.ok(row.to > row.from && POV_FACTS.thresholds[row.perEgg - 1]);
      assert.deepEqual(
        row.steps.filter((s) => s.finish).map((s) => s.egg),
        [
          ...(row.gear
            ? "HKCIR"
            : index === 2 && !row.from
              ? "KCIRH"
              : "CIKRH"),
        ],
      );
      for (const step of row.steps)
        assert.ok(step.goal || step.fuel || step.finish);
      if (row.gear) assert.ok(row.route.endsWith("HKCIR"));
    }
    assert.equal(previous, 490);
    assert.equal(
      rows.reduce((n, r) => n + r.shifts, 0),
      [133, 155, 88][index],
    );
  }
  assert.equal(paths[2].rows[0].route, "CRIKHCIKCIRH");
});

// Replay each stop against an explicit calendar clock with visit-scoped flock
// retention (resetting flock & gems only on shifts), carrying actual per-egg
// lifetime totals across ascensions and asserting solvency before every debit.
function replayAndCheckRow(
  row,
  previous,
  index,
  startClock,
  delivered = null,
  calendar = DEFAULT_CALENDAR,
) {
  const res = replayRow(row, index, {
    startClock,
    calendar,
    delivered,
    earningsGear: previous?.next ?? [],
    priorDeliveryGear: previous?.gear ?? [],
    rowDeliveryGear: row.gear ?? null,
    onStep(s, ctx) {
      const { egg, goal } = s;
      if (s.ceiling) {
        assert.ok(s.ceiling > ctx.ceiling);
      } else if (egg === "I" && goal) {
        const id = shop.habs.findIndex((h) => goal === "4 " + h.name + "s");
        assert.ok(id >= 0, goal);
      } else if (egg === "K" && goal) {
        const count = parseInt(goal);
        const cars = Number(goal.match(/× (\d+)/)?.[1] ?? 1);
        const id =
          cars > 1
            ? 11
            : shop.vehicles.findIndex(
                (v) => goal === count + " " + v.name + "s",
              );
        assert.ok(id >= 0, goal);
        const levels = new Map(
          ctx.state.commonResearch.map((r) => [r.id, r.level]),
        );
        const slots = Object.keys(FLEET_RESEARCH).reduce(
          (n, key) => n + levels.get(key),
          4,
        );
        assert.ok(
          count <= slots && cars <= 5 + levels.get("micro_coupling"),
          goal,
        );
      }
    },
    onAfterResearch(s, state) {
      assert.equal(s.goal, researchLabel(state.commonResearch));
    },
  });
  if (row.build) {
    assert.equal(res.ceiling, row.build.ceiling);
    assert.deepEqual(res.state.habs, farm.habs);
    assert.deepEqual(res.state.vehicles, Array(row.build.trains).fill(11));
    assert.deepEqual(
      res.state.trainLength,
      Array(row.build.trains).fill(row.build.cars),
    );
  }
  return res;
}

function snapshot({ ceiling, trains, cars, research }) {
  const commonResearch = researchAt(ceiling);
  const levels = new Map(commonResearch.map(({ id, level }) => [id, level]));
  assert.equal(research, researchLabel(commonResearch));
  assert.equal(cars, 5 + levels.get("micro_coupling"));
  const slots = Object.keys(FLEET_RESEARCH);
  assert.equal(
    trains,
    slots.reduce((n, id) => n + levels.get(id), 4),
  );
  return {
    ...farm,
    commonResearch,
    vehicles: Array(trains).fill(11),
    trainLength: Array(trains).fill(cars),
  };
}

for (const [index, { rows, title }] of paths.entries()) {
  test(
    title +
      " can pay for every stop on the sale calendar and finish all five eggs",
    () => {
      // Carry one continuous calendar clock and persistent per-egg totals from
      // Thursday opening through 490 TE. Every debit asserts wallet solvency.
      let clock = 6;
      let delivered = { C: 0, I: 0, K: 0, R: 0, H: 0 };
      let claimed = 0;
      for (const [i, row] of rows.entries()) {
        if (row.build) checkSplit(snapshot(row.build), row.gear);
        const res = replayAndCheckRow(
          row,
          rows[i - 1],
          index,
          clock,
          delivered,
        );
        clock = res.clock;
        delivered = res.delivered;
        claimed = res.claimedTE;
        for (const eggs of Object.values(delivered))
          assert.ok(eggs >= POV_FACTS.thresholds[row.perEgg - 1]);
        assert.ok(Number.isFinite(res.days) && res.days > 0);
      }
      assert.equal(claimed, 490);
    },
  );
}

test("selective research snapshots are strictly monotone across price ceilings", () => {
  let prev = researchAt(0);
  for (let c = 0.25; c <= 55; c += 0.25) {
    const cur = researchAt(c);
    for (let i = 0; i < cur.length; i++) {
      assert.ok(
        cur[i].level >= prev[i].level,
        `${cur[i].id} dropped at ceiling ${c}: ${prev[i].level} -> ${cur[i].level}`,
      );
    }
    prev = cur;
  }
});

test("calendar clock enforces Thursday/Friday opening alignment on General 0→20", () => {
  const opening = paths[0].rows[0];
  const thu = replayRow(opening, 0, { startClock: 6 });
  const sat = replayRow(opening, 0, { startClock: 1 });
  assert.equal(Math.round(thu.days), 6);
  assert.ok(sat.days > thu.days + 0.5);
});

test("multi-tank H visits reset flock per refill and take longer than one uninterrupted stay", () => {
  const fast = paths[1].rows;
  const idx = fast.findIndex((r) => r.from === 80);
  const row = fast[idx];
  const prev = fast[idx - 1];
  const separate = replayRow(row, 1, {
    startClock: 0,
    earningsGear: prev.next,
    priorDeliveryGear: prev.gear,
    rowDeliveryGear: row.gear,
  });

  // Hypothetical merged single 19.2-day Humility visit with all 28 ExHens at once.
  const firstH = row.steps.findIndex((s) => s.flights);
  const lastH = row.steps.findLastIndex((s) => s.flights);
  const mergedSteps = [
    ...row.steps.slice(0, firstH),
    {
      ...row.steps[lastH],
      flights: [[9, 28]],
    },
    ...row.steps.slice(lastH + 1),
  ];
  const merged = replayRow({ ...row, steps: mergedSteps }, 1, {
    startClock: 0,
    earningsGear: prev.next,
    priorDeliveryGear: prev.gear,
    rowDeliveryGear: row.gear,
  });

  assert.equal(row.steps.filter((s) => s.flights).length, 4);
  assert.ok(
    separate.days > merged.days + 2,
    `expected 4 separate H visits (${separate.days.toFixed(2)}d) to exceed 1 merged stay (${merged.days.toFixed(2)}d) by >2d`,
  );
});

test("eggs shipped while funding upgrades permanently reduce remaining deliveries", () => {
  // General 220->260 spends ~30+ days funding Relativity Optimization on C;
  // those Curiosity deliveries must count toward C's lifetime threshold so the
  // final C finish stop delivers strictly less than the full 220->260 delta.
  const general = paths[0].rows;
  const idx = general.findIndex((r) => r.from === 220);
  const row = general[idx];
  const prev = general[idx - 1];
  const baseEggs = POV_FACTS.thresholds[row.from / 5 - 1];
  let cDeliveredBeforeFinish = 0;
  const res = replayRow(row, 0, {
    startClock: 0,
    earningsGear: prev.next,
    priorDeliveryGear: prev.gear,
    rowDeliveryGear: row.gear,
    onBeforeFinish(s, ctx) {
      if (s.egg === "C") cDeliveredBeforeFinish = ctx.delivered.C - baseEggs;
    },
  });
  const fullDelta = POV_FACTS.thresholds[row.to / 5 - 1] - baseEggs;
  assert.ok(
    cDeliveredBeforeFinish > fullDelta * 0.1,
    `expected >10% of C deliveries during research funding, got ${((100 * cDeliveredBeforeFinish) / fullDelta).toFixed(1)}%`,
  );
  assert.equal(res.delivered.C, POV_FACTS.thresholds[row.to / 5 - 1]);
});

test("flights only overlap H, at the delivery rate available before landing", () => {
  const fast = paths[1].rows;
  const short = fast.find((r) => r.from === 80);
  const state = snapshot(short.build);
  const flights = flightDays(short);
  assert.ok(deliveryDays(short, state, short.gear, 1) < flights);
  assert.equal(deliveryDays(short, state, short.gear, 1, flights), flights);

  const long = fast.find((r) => r.from === 146);
  const fleet = snapshot(long.build);
  const time = deliveryDays(long, fleet, long.gear, 1);
  const wave = flightDays(long);
  assert.ok(
    Math.abs(deliveryDays(long, fleet, long.gear, 1, wave) - time) < 1e-8,
  );
  const oldGear = fast.find((r) => r.to === 146).gear;
  const upgraded = deliveryDays(long, fleet, long.gear, 1, wave, oldGear);
  assert.ok(upgraded > time && upgraded < time + wave);
});

test("stronger earnings are ready for the rebuild after prestige", () => {
  const general = paths[0].rows.find((r) => r.to === 220).next;
  assert.deepEqual(
    general.map((a) => a.code),
    ["T4E", "T4L", "T3L", "T4E"],
  );
  assert.ok(general.flatMap((a) => a.stones).every((s) => s.tier === 4));
  const fast = paths[1].rows;
  const first = fast.find((r) => r.from === 80);
  assert.equal(first.build.cars, 6);
  assert.equal(first.to, 103);
  assert.deepEqual(
    fast.find((r) => r.to === 220).next.map((a) => a.code),
    ["T4L", "T4L", "T3L", "T4L"],
  );
  assert.ok(fast.find((r) => r.to === 305).gear.every((a) => a.code === "T4L"));
  assert.ok(
    fast.filter((r) => r.from >= 80 && r.to < 490).every((r) => r.carry),
  );
  assert.equal(fast.at(-1).carry, undefined);
  assert.equal(paths[0].rows.at(-1).carry, undefined);
  assert.equal(paths[2].rows.at(-1).carry, "140T");
});

test("all paths carry 140T R into every Henerprise run for zero extra shifts", () => {
  for (const { rows } of paths) {
    for (const row of rows) {
      if (row.from >= 80 && row.batches) assert.equal(row.carry, "140T");
    }
  }
  const lateGeneral = paths[0].rows.slice(-3);
  assert.deepEqual(
    lateGeneral.map(({ target, gear }) => [target, gear[0].code, gear[1].code]),
    [
      ["Metronomes", "T4E", "T4E"],
      ["Compasses", "T4E", "T4E"],
      [undefined, "T4E", "T4E"],
    ],
  );
  assert.equal(paths[0].rows.at(-1).name, "Deliver with 10-car trains");
  assert.equal(paths[1].rows.at(-1).name, "Deliver with 10-car trains");
});

test("late delivery rates and the 305 TE Fast finale match the guide", () => {
  for (const [i, { rows }] of paths.entries()) {
    const { build, gear } = rows.at(-1);
    const { stats } = povCurve(snapshot(build), profile, gear);
    const rate =
      (Math.min(stats.capacity * stats.layingPerChicken, stats.shipping) * 60) /
      1e15;
    assert.equal(rate.toFixed(2), ["10.74", "12.00", "10.74"][i]);
  }
  const fast = paths[1].rows;
  const last = fast.at(-1);
  assert.equal(last.from, 305);
  const res = replayAndCheckRow(last, fast.at(-2), 1, 0);
  assert.ok(res.days > 0 && res.days < 460);
});

test("500T PoV fuel and max-FTL flight budget with direct Humility fueling", () => {
  const tank = (ship) =>
    planFuelTank({
      capacity: 500e12,
      ship,
      duration: "epic",
      activeEgg: 52,
      virtue: true,
    });
  assert.equal(tank(10).count, 3);
  const exhen = tank(9);
  assert.equal(exhen.count, 7);
  assert.deepEqual(
    Object.fromEntries(exhen.fuels.map((f) => [f.egg, f.required])),
    { 50: 175e12, 54: 175e12, 53: 140e12, 52: 0 },
  );
  assert.equal(
    (Math.ceil(exhen.count / 3) * voyageSeconds(9, "epic", 60)) / 86400,
    4.8,
  );
  assert.equal(shop.shipPrices[9], 310e33);
});
