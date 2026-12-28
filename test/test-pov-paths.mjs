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
  setupDays,
  priceFactor,
  researchCost,
  launchCost,
  atCapacity,
  researchLabel,
} from "../scripts/pov-model.mjs";
import { shopTargets } from "../src/domain/pov-shop.js";
import { FLEET_RESEARCH } from "../src/domain/advice.js";
import { factors } from "../src/domain/engine.js";
import {
  povCurve,
  curveDelivery,
  curveMinutes,
  farmAfterGrowth,
  POV_FACTS,
} from "../src/domain/pov.js";
import { povIncome } from "../src/domain/pov-income.js";
import {
  fuelMission,
  planFuelTank,
  voyageSeconds,
} from "../src/domain/fuel-planner.js";
import shop from "../src/data/pov-shop-facts.json" with { type: "json" };
import { povGuides } from "../src/guides/content/pov.js";

const paths = povGuides
  .find((g) => g.slug === "pov-routes")
  .sections.find((s) => s.id === "milestones")
  .blocks.filter((b) => b.type === "pov-path");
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
        assert.ok(row.name.includes(exhens + " extended Henerprises"));
    }
    assert.deepEqual(bank, {});
    assert.equal(launched, [91, 98, 49][index]);
  }
});

test("every route reaches all five lifetime targets", () => {
  for (const [index, { rows }] of paths.entries()) {
    let previous = 0;
    for (const row of rows) {
      assert.equal(row.from, previous);
      previous = row.to;
      assert.equal(row.shifts, row.route.length - 1);
      assert.equal(row.route[0], "C");
      assert.ok(row.to > row.from && POV_FACTS.thresholds[row.to / 5 - 1]);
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
      [137, 175, 91][index],
    );
  }
  assert.deepEqual(
    paths[1].rows.slice(0, 2).map((r) => r.days),
    [2, 11],
  );
  assert.equal(paths[2].rows[0].route, "CRIKHCIKCIRH");
});

function earnFromState(
  state,
  te,
  gear,
  price,
  activeHours,
  catchFrac,
  siloWindows,
) {
  if (price <= 0) return { days: 0, state };
  const items = gear.map((a, uid) => ({ ...a, uid }));
  const p = { ...profile, te, items };
  let cur = { silosOwned: 1, ...state, equippedIds: items.map((a) => a.uid) };
  let rem = price;
  let elapsed = 0;
  for (let iter = 0; iter < 5000; iter++) {
    const m = povIncome(cur, p);
    const full = (cur.numChickens || 0) >= m.stats.capacity * 0.9999;
    const awayMins = Math.min(1440, m.siloMinutes * siloWindows);
    const awayDay = m.income(awayMins, "closed", 0, true, true);
    const activeMins = activeHours * 60;
    const restMins = Math.min(1440 - activeMins, m.siloMinutes * siloWindows);
    const activeDay =
      m.income(activeMins, "running", catchFrac, true, false, 1) +
      m.income(restMins, "closed", 0, true, true);
    const useActive = activeDay > awayDay;
    const dayIncome = Math.max(awayDay, activeDay);
    if (full) {
      return {
        days: dayIncome > 0 ? elapsed + rem / dayIncome : Infinity,
        state: cur,
      };
    }
    if (dayIncome >= rem) {
      let lo = 0;
      let hi = 1;
      for (let b = 0; b < 30; b++) {
        const mid = (lo + hi) / 2;
        const inc = useActive
          ? m.income(
              Math.min(activeMins, mid * 1440),
              "running",
              catchFrac,
              true,
              false,
              1,
            ) +
            m.income(
              Math.min(restMins, Math.max(0, mid * 1440 - activeMins)),
              "closed",
              0,
              true,
              true,
            )
          : m.income(Math.min(awayMins, mid * 1440), "closed", 0, true, true);
        if (inc >= rem) hi = mid;
        else lo = mid;
      }
      const pops = m.populationAt(hi * 1440, useActive ? "running" : "closed");
      return {
        days: elapsed + hi,
        state: {
          ...cur,
          habPopulation: pops,
          numChickens: pops.reduce((a, b) => a + b, 0),
        },
      };
    }
    rem -= dayIncome;
    elapsed += 1;
    const pops = m.populationAt(
      useActive ? activeMins : awayMins,
      useActive ? "running" : "closed",
    );
    let nextCur = {
      ...cur,
      habPopulation: pops,
      numChickens: pops.reduce((a, b) => a + b, 0),
    };
    if (useActive && restMins > 0) {
      const m2 = povIncome(nextCur, p);
      const pops2 = m2.populationAt(restMins, "closed");
      nextCur = {
        ...nextCur,
        habPopulation: pops2,
        numChickens: pops2.reduce((a, b) => a + b, 0),
      };
    }
    cur = nextCur;
  }
  return { days: Infinity, state: cur };
}

function fuelDays(state, te, gear, eggsNeeded, uptime) {
  if (eggsNeeded <= 0) return { days: 0, state };
  const curve = povCurve(state, { ...profile, te }, gear, { away: true });
  for (const s of curve.segments) s.ship = 1e30;
  const mins = curveMinutes(curve, eggsNeeded);
  const after = curveDelivery(curve, mins);
  return {
    days: mins / (1440 * uptime),
    state: farmAfterGrowth(state, after),
  };
}

// Walk the displayed stops in order. Each shift resets gems and population to
// zero. Price purchases before adding their production and charge fueling time.
// Apply Friday research sales on runs >= 3 days and hab/vehicle sales on runs
// >= 30 days. No credit for unclaimed TE, later artifacts or prior-egg gems.
function priceRoute(row, previous, index) {
  let gear = previous?.next ?? [];
  const uptime = [0.97, 1, 0.92][index];
  const state = {
    eggId: 50,
    habs: [0],
    vehicles: [0],
    trainLength: [1],
    silosOwned: 1,
    commonResearch: researchAt(0),
    numChickens: 0,
    habPopulation: [0],
  };
  const equipment = { ...profile, hyperloop: true, items: [] };
  let funding = 0,
    fueling = 0,
    delivery = 0,
    ceiling = 0;
  const active = [3, 20, 1][index];
  const catchFrac = index === 1 ? 1 : 0.5;
  const siloWindows = index === 1 ? 8 : 3;
  const resSale = index === 1 && row.days <= 2 ? 1 : 0.3;
  const habSale = row.days >= 30 ? 0.2 : 1;
  const vehSale = row.days >= 30 ? 0.25 : 1;

  function charge(price) {
    if (!price) return;
    const res = earnFromState(
      state,
      row.from,
      gear,
      price,
      active,
      catchFrac,
      siloWindows,
    );
    funding += res.days;
    state.numChickens = res.state.numChickens;
    state.habPopulation = res.state.habPopulation;
  }
  function shopAt(eggId, count) {
    return shopTargets(
      { ...state, eggId, equippedIds: [] },
      equipment,
      atCapacity(state, row.from, gear),
      true,
      count,
    );
  }
  for (const s of row.steps) {
    // Shifting resets both flock and gems to zero.
    state.numChickens = 0;
    state.habPopulation = state.habs.map(() => 0);
    const { egg, goal } = s;
    if (s.ceiling) {
      assert.ok(s.ceiling > ceiling);
      while (ceiling < s.ceiling) {
        const next = researchAt((ceiling += 0.25));
        const base =
          (researchCost(next, gear) -
            researchCost(state.commonResearch, gear)) /
          0.3;
        charge(base * resSale);
        state.commonResearch = next;
      }
      assert.equal(goal, researchLabel(state.commonResearch));
    } else if (egg === "I" && goal) {
      const id = shop.habs.findIndex((h) => goal === "4 " + h.name + "s");
      assert.ok(id >= 0, goal);
      for (let j = 0; j < 4; j++) {
        charge(
          shop.habs[id].prices[j] *
            priceFactor("cheaper_contractors", 8) *
            habSale,
        );
        state.habs[j] = id;
        if (state.habPopulation.length <= j) state.habPopulation.push(0);
      }
    } else if (egg === "K" && goal) {
      const count = parseInt(goal);
      const cars = Number(goal.match(/× (\d+)/)?.[1] ?? 1);
      const id =
        cars > 1
          ? 11
          : shop.vehicles.findIndex((v) => goal === count + " " + v.name + "s");
      assert.ok(id >= 0, goal);
      const levels = new Map(state.commonResearch.map((r) => [r.id, r.level]));
      const slots = Object.keys(FLEET_RESEARCH).reduce(
        (n, key) => n + levels.get(key),
        4,
      );
      assert.ok(
        count <= slots && cars <= 5 + levels.get("micro_coupling"),
        goal,
      );
      const owned = state.vehicles.filter((v) => v === id).length;
      for (let j = owned; j < count; j++) {
        charge(
          shop.vehicles[id].prices[j] * priceFactor("bust_unions", 7) * vehSale,
        );
        state.vehicles[j] = id;
        state.trainLength[j] = 1;
      }
      const added = count * cars - state.trainLength.reduce((a, b) => a + b, 0);
      if (added) {
        const upgrade = shopAt(54, added).find(
          (a) => a.name === "Hyperloop train cars",
        );
        assert.equal(upgrade?.count, added, goal);
        charge(upgrade.price * (vehSale / 0.25));
        state.trainLength.fill(cars);
      }
    } else if (egg === "R" && goal?.endsWith("silos")) {
      const n = parseInt(goal);
      charge(shopAt(53, n).find((a) => a.name === "Silo " + n).price);
      state.silosOwned = n;
    } else if (s.flights) {
      charge(launchCost({ steps: [s] }));
      let hFuel = 0;
      for (const [id, n] of s.flights) {
        const fm = fuelMission(id, missionDuration(id)).virtue;
        hFuel += n * (fm.find((f) => f.egg === 52)?.amount || 0);
      }
      const fd = fuelDays(state, row.from, gear, hFuel, uptime);
      fueling += fd.days;
      state.numChickens = fd.state.numChickens;
      state.habPopulation = fd.state.habPopulation;
      if (s.equip) {
        funding += flightDays({ steps: [s] });
        gear = s.equip;
      }
    }
    if (s.fuel) {
      const amount = parseInt(s.fuel) * (s.fuel.endsWith("B") ? 1e9 : 1e12);
      const fd = fuelDays(state, row.from, gear, amount, uptime);
      fueling += fd.days;
      state.numChickens = fd.state.numChickens;
      state.habPopulation = fd.state.habPopulation;
    }
    if (s.finish) {
      delivery += deliveryDays(
        row,
        { ...state, numChickens: 0, habPopulation: state.habs.map(() => 0) },
        row.gear ?? gear,
        uptime,
        // Mid-run flights were already charged when their artifacts were equipped.
        egg === "H" ? flightDays(row.gear ? row : { steps: [s] }) : 0,
        previous?.gear ?? gear,
      );
    }
  }
  if (row.build) {
    assert.equal(ceiling, row.build.ceiling);
    assert.deepEqual(state.habs, farm.habs);
    assert.deepEqual(state.vehicles, Array(row.build.trains).fill(11));
    assert.deepEqual(
      state.trainLength,
      Array(row.build.trains).fill(row.build.cars),
    );
  }
  return { funding: funding + fueling, delivery };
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
    title + " can pay for every stop in order and finish all five eggs",
    () => {
      for (const [i, row] of rows.entries()) {
        if (row.build) checkSplit(snapshot(row.build), row.gear);
        const { funding, delivery } = priceRoute(row, rows[i - 1], index);
        const days = setupDays(row.from, index, funding) + delivery;
        assert.ok(
          days <= row.days,
          title + " at " + row.from + " TE needs " + days + " days",
        );
      }
    },
  );
}

test("flights only overlap H, at the delivery rate available before landing", () => {
  const fast = paths[1].rows;
  const short = fast.find((r) => r.from === 80);
  const state = snapshot(short.build);
  const flights = flightDays(short);
  assert.ok(deliveryDays(short, state, short.gear, 1) < flights);
  assert.equal(deliveryDays(short, state, short.gear, 1, flights), flights);

  const long = fast.find((r) => r.from === 145);
  const fleet = snapshot(long.build);
  const time = deliveryDays(long, fleet, long.gear, 1);
  const wave = flightDays(long);
  assert.ok(
    Math.abs(deliveryDays(long, fleet, long.gear, 1, wave) - time) < 1e-8,
  );
  const oldGear = fast.find((r) => r.to === 145).gear;
  const upgraded = deliveryDays(long, fleet, long.gear, 1, wave, oldGear);
  assert.ok(upgraded > time && upgraded < time + wave);
});

test("stronger earnings are ready for the rebuild after prestige", () => {
  const general = paths[0].rows.find((r) => r.to === 210).next;
  assert.deepEqual(
    general.map((a) => a.code),
    ["T4E", "T4L", "T3L", "T4E"],
  );
  assert.ok(general.flatMap((a) => a.stones).every((s) => s.tier === 4));
  const fast = paths[1].rows;
  const first = fast.find((r) => r.from === 80);
  assert.equal(first.build.cars, 6);
  assert.equal(first.to, 100);
  assert.deepEqual(
    fast.find((r) => r.to === 145).next.map((a) => a.code),
    ["T4L", "T4L", "T3L", "T4L"],
  );
  assert.ok(fast.find((r) => r.to === 220).gear.every((a) => a.code === "T4L"));
  assert.ok(fast.filter((r) => r.from >= 295).every((r) => !r.batches));
});

test("General carries fuel into its final three runs for zero extra shifts", () => {
  const runs = paths[0].rows.filter((row) => row.carry);
  assert.deepEqual(
    runs.map(({ target, gear }) => [target, gear[0].code, gear[1].code]),
    [
      ["Metronomes", "T4E", "T4E"],
      ["Compasses", "T4E", "T4E"],
      ["Compasses and Metronomes", "T4E", "T4E"],
    ],
  );
});

test("late delivery rates and the 325 TE Fast shortcut match the guide", () => {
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
  assert.equal(last.from, 325);
  const { funding } = priceRoute(last, fast.at(-2), 1);
  assert.ok(funding > 5 && funding <= 6);
  assert.equal(setupDays(last.from, 1, funding), funding);
  assert.equal(setupDays(last.from, 1, 1), 4);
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
