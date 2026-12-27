import assert from "node:assert/strict";
import { test } from "node:test";
import { catalogMap } from "../src/domain/catalog.js";
import {
  profile,
  farm,
  researchAt,
  flightDays,
  priceFactor,
  researchCost,
  launchCost,
  atCapacity,
  researchLabel,
} from "../scripts/pov-model.mjs";
import { shopTargets } from "../src/domain/pov-shop.js";
import { FLEET_RESEARCH } from "../src/domain/advice.js";
import { factors } from "../src/domain/engine.js";
import { povCurve, curveMinutes, POV_FACTS } from "../src/domain/pov.js";
import { SHIP_UNLOCK_LAUNCHES } from "../src/domain/rocket-report.js";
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

function daysPerEgg(row, f, gear) {
  const lifetime = (te) => POV_FACTS.thresholds[te / 5 - 1] ?? 0;
  const curve = povCurve(f, { ...profile, te: row.from }, gear);
  return curveMinutes(curve, lifetime(row.to) - lifetime(row.from)) / 1440;
}

test("every tank covers the planned launches in unlock order", () => {
  const eggId = { C: 50, I: 51, R: 53, K: 54 };
  for (const { rows } of paths) {
    const launched = Array(10).fill(0);
    for (const row of rows) {
      let bank = {};
      const before = launched[9];
      for (const { egg, fuel, flights } of row.steps) {
        if (fuel) {
          assert.match(fuel, /^\d+[BT]$/);
          bank[eggId[egg]] = parseInt(fuel) * (fuel.endsWith("B") ? 1e9 : 1e12);
        }
        if (!flights) continue;
        assert.equal(egg, "H");
        const total = Object.values(bank).reduce((sum, n) => sum + n, 0);
        assert.ok(total <= (row.from < 50 ? 100 : 500) * 1e12);
        for (const [id, n] of flights) {
          if (id) assert.ok(launched[id - 1] >= SHIP_UNLOCK_LAUNCHES[id - 1]);
          const mission = fuelMission(id, id === 9 ? "epic" : "short");
          for (const { egg: key, amount } of mission.virtue) {
            if (key === 52) continue; // Direct from Humility
            bank[key] -= n * amount;
            assert.ok(
              bank[key] >= 0,
              "Insufficient " + key + " for ship " + id,
            );
          }
          launched[id] += n;
        }
        // Allow a small rounding buffer. No carry-over needed at the next visit.
        assert.ok(
          Object.values(bank).reduce((sum, n) => sum + n, 0) <= total * 0.02,
        );
        bank = {};
      }
      assert.deepEqual(bank, {});
      const exhens = launched[9] - before;
      assert.equal(exhens, 7 * row.batches - (row.from === 80 ? 1 : 0));
      if (exhens) assert.ok(row.name.includes(exhens + " ExHens"));
    }
    assert.deepEqual(launched.slice(0, 9), SHIP_UNLOCK_LAUNCHES.slice(0, 9));
    assert.equal(launched[9], rows === paths[2].rows ? 34 : 69);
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
      [137, 196, 96][index],
    );
  }
  assert.deepEqual(
    paths[1].rows.slice(0, 2).map((r) => r.days),
    [1, 8],
  );
  assert.equal(paths[2].rows[0].route, "CRIKCIRH");
});

// Walk the displayed stops in order. Price purchases before adding their
// production. No credit for unclaimed TE, later artifacts or prior cash.
function priceRoute(row, gear, index) {
  const state = {
    eggId: 50,
    habs: [0],
    vehicles: [0],
    trainLength: [1],
    silosOwned: 1,
    commonResearch: researchAt(0),
  };
  const equipment = { ...profile, hyperloop: true, items: [] };
  let funding = 0,
    delivery = 0,
    ceiling = 0,
    credit = 0,
    overlap = 0;
  const active = [3, 20, 1][index];
  function charge(price) {
    const spend = Math.min(price, credit);
    credit -= spend;
    price -= spend;
    if (!price) return;
    const model = atCapacity(state, row.from, gear);
    const away = model.income(
      Math.min(1440, model.siloMinutes * (index === 1 ? 8 : 3)),
      "closed",
      0,
      true,
      true,
    );
    const drones =
      model.income(
        active * 60,
        "running",
        index === 1 ? 1 : 0.5,
        true,
        false,
        1,
      ) +
      model.income(
        Math.min(1440 - active * 60, model.siloMinutes * (index === 1 ? 8 : 3)),
        "closed",
        0,
        true,
        true,
      );
    funding += price / Math.max(away, drones);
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
    const { egg, goal } = s;
    if (s.ceiling) {
      assert.ok(s.ceiling > ceiling);
      while (ceiling < s.ceiling) {
        const next = researchAt((ceiling += 0.25));
        charge(
          researchCost(next, gear) - researchCost(state.commonResearch, gear),
        );
        state.commonResearch = next;
      }
      assert.equal(goal, researchLabel(state.commonResearch));
    } else if (egg === "I" && goal) {
      const id = shop.habs.findIndex((h) => goal === "4 " + h.name + "s");
      assert.ok(id >= 0, goal);
      for (let j = 0; j < 4; j++) {
        charge(
          shop.habs[id].prices[j] * priceFactor("cheaper_contractors", 8) * 0.2,
        );
        state.habs[j] = id;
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
          shop.vehicles[id].prices[j] * priceFactor("bust_unions", 7) * 0.25,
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
        charge(upgrade.price);
        state.trainLength.fill(cars);
      }
    } else if (egg === "R" && goal?.endsWith("silos")) {
      const n = parseInt(goal);
      charge(shopAt(53, n).find((a) => a.name === "Silo " + n).price);
      state.silosOwned = n;
    } else if (s.flights) charge(launchCost({ steps: [s] }));
    if (s.finish) {
      const time = daysPerEgg(row, state, row.gear ?? gear);
      delivery += time;
      if (!row.gear) {
        const model = atCapacity(state, row.from, gear);
        const stats = model.stats;
        const rate = Math.min(
          stats.capacity * stats.layingPerChicken,
          stats.shipping,
        );
        const amount =
          POV_FACTS.thresholds[row.to / 5 - 1] -
          (POV_FACTS.thresholds[row.from / 5 - 1] ?? 0);
        // Bank the proceeds of the required deliveries on this egg.
        credit += (amount * model.income(1, "closed", 0, true)) / rate;
        if (egg === "H") overlap = Math.min(time, flightDays(row));
      }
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
  return { funding, delivery, overlap };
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
        const { funding, delivery, overlap } = priceRoute(
          row,
          rows[i - 1]?.next ?? [],
          index,
        );
        const setup = Math.max(
          row.from >= 50 ? [15, 7, 25][index] : 0,
          funding,
        );
        const days =
          setup + delivery / [0.97, 1, 0.92][index] + flightDays(row) - overlap;
        assert.ok(
          days <= row.days,
          title + " at " + row.from + " TE needs " + days + " days",
        );
      }
    },
  );
}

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
