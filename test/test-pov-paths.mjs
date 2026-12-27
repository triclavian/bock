import assert from "node:assert/strict";
import { test } from "node:test";
import { catalogMap } from "../src/domain/catalog.js";
import {
  builds,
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
      [150, 194, 99][index],
    );
  }
  assert.deepEqual(
    paths[1].rows.slice(0, 2).map((r) => r.days),
    [1, 8],
  );
  assert.equal(paths[2].rows[0].route, "CRIKCIRH");
});

// Charge the Low-shift opening in order, before crediting any new gear, hab,
// truck or research band. The delivery budget separately starts at zero birds.
test("Low-shift can fund both opening runs with the gear available on arrival", () => {
  const [first, second] = paths[2].rows;
  for (const row of [first, second]) {
    const initial = row === first;
    const gear = initial ? [] : first.next;
    const stop = (egg) =>
      row.steps.filter((s) => s.egg === egg).map((s) => s.goal);
    const [early, late] = initial ? [15, 18] : [17, 23];
    const [h, v, n, H, V, N] = initial
      ? [9, 6, 7, 10, 6, 7]
      : [12, 8, 9, 15, 9, 12];
    const purchases = initial
      ? ["7 Double Semis"]
      : ["9 Mega Semis", "12 Hover Semis"];
    assert.equal(row.route, initial ? "CRIKCIRH" : "CRIKCIKRH");
    assert.deepEqual(stop("K"), purchases);
    assert.deepEqual(
      stop("I"),
      [h, H].map((id) => "4 " + shop.habs[id].name + "s"),
    );
    assert.deepEqual(
      stop("C"),
      [early, late].map((e) => researchLabel(researchAt(e))),
    );
    assert.equal(stop("R")[0], "3 silos");
    let days = 0;
    const state = {
      eggId: 50,
      habs: [0],
      vehicles: [0],
      silosOwned: 1,
      commonResearch: researchAt(0),
    };
    function charge(price) {
      const model = atCapacity(state, row.from, gear);
      // One hour catching half of drones and one gift, three silo windows.
      const daily =
        model.income(60, "running", 0.5, true, false, 1) +
        model.income(
          Math.min(1380, 3 * model.siloMinutes),
          "closed",
          0,
          true,
          true,
        );
      days += price / daily;
    }
    function research(start, end) {
      for (let e = start + 0.25; e <= end; e += 0.25) {
        const next = researchAt(e);
        charge(
          researchCost(next, gear) - researchCost(state.commonResearch, gear),
        );
        state.commonResearch = next;
      }
    }
    function buy(kind, id, count, discount) {
      for (let i = 0; i < count; i++) {
        charge(shop[kind][id].prices[i] * discount);
        state[kind][i] = id;
      }
    }
    research(0, early);
    charge(1e8 * (1 + 2 ** 21));
    state.silosOwned = 3;
    const housing = priceFactor("cheaper_contractors", 8) * 0.2;
    const trucks = priceFactor("bust_unions", 7) * 0.25;
    buy("habs", h, 4, housing);
    buy("vehicles", v, n, trucks);
    if (initial) days += daysPerEgg(row, state, []); // K finishes before the second C.
    research(early, late);
    days += daysPerEgg(row, state, []);
    buy("habs", H, 4, housing);
    days += daysPerEgg(row, state, []);
    if (!initial) {
      buy("vehicles", V, N, trucks);
      charge(1e8 * (3 ** 24 + 4 ** 27));
      state.silosOwned = 5;
    }
    charge(launchCost(row));
    days += (initial ? 2 : 3) * daysPerEgg(row, state, []) + flightDays(row);
    assert.ok(
      days <= row.days,
      "Low-shift " + row.from + " → " + row.to + " needs " + days + " days",
    );
  }
});

test("opening fleets can deliver within the planned times before the first gear swap", () => {
  for (const { rows } of paths.slice(0, 2))
    for (const row of rows.filter((r) => r.to <= 50)) {
      const first = row.to === 20;
      const d = (hab, vehicle, n) =>
        daysPerEgg(
          row,
          {
            ...farm,
            commonResearch: researchAt(first ? 18 : 25),
            habs: Array(4).fill(hab),
            vehicles: Array(n).fill(vehicle),
            trainLength: Array(n).fill(1),
          },
          [],
        );
      // Last C uses both early purchases. Last I still has the early trucks.
      const days = first
        ? d(9, 6, 7) + d(10, 6, 7) + 3 * d(10, 6, 10)
        : d(13, 8, 10) + d(15, 8, 10) + 3 * d(15, 9, 12);
      assert.ok(days + flightDays(row) < row.days);
    }
});

function snapshot({ ceiling, trains, cars, research }) {
  const commonResearch = researchAt(ceiling);
  const levels = new Map(commonResearch.map(({ id, level }) => [id, level]));
  assert.equal(research, researchLabel(commonResearch));
  assert.equal(cars, 5 + levels.get("micro_coupling"));
  const slots = [
    "vehicle_reliablity",
    "excoskeletons",
    "traffic_management",
    "egg_loading_bots",
    "autonomous_vehicles",
  ];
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

// Check affordability against the fleet already in place at the final C.
// This is a necessary income bound, not a simulation of individual purchases.
function fundingDays(row, f, gear, fast) {
  const k = row.steps.filter((s) => s.egg === "K" && s.goal).at(-2);
  const n = parseInt(k.goal);
  if (fast && row.from >= 80) {
    const budget = builds(gear, n, launchCost(row)).find(
      (b) => b.ceiling === row.build.ceiling,
    );
    assert.deepEqual(budget.state, f);
    return 2 + budget.funding / 1.1 ** row.from;
  }
  const before = {
    ...f,
    vehicles: Array(n).fill(11),
    trainLength: Array(n).fill(5),
  };
  const income = (state) =>
    atCapacity(state, row.from, gear).income(1, "closed", 0, true) * 1440;
  return (
    researchCost(f.commonResearch, gear) / income(before) +
    launchCost(row) / income(f)
  );
}

test("all three schedules allow for research, ship waves, growth and delivery with their own optimized stones", () => {
  for (const [index, { rows, title }] of paths.entries()) {
    for (const [i, row] of rows.entries()) {
      if (!row.build) continue;
      const f = snapshot(row.build);
      checkSplit(f, row.gear);
      const uptime = [0.97, 1, 0.92][index];
      const delivery = (5 * daysPerEgg(row, f, row.gear)) / uptime;
      const flights = flightDays(row);
      const setup = Math.max(
        [15, 7, 25][index],
        fundingDays(row, f, rows[i - 1].next, index === 1),
      );
      const days = delivery + flights + setup;
      assert.ok(
        days <= row.days,
        title + " at " + row.from + " TE needs " + days + " days",
      );
    }
  }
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
