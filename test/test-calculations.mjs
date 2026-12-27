import assert from "node:assert/strict";
import test from "node:test";
import {
  productionAdvice,
  catalogMap,
  farmStats,
  optimize,
  earningsBonus,
  POV_FACTS,
  pendingTruthEggs,
  povCurve,
  curveDelivery,
  curveMinutes,
} from "../src/domain/index.js";
import {
  enlightenmentCapacity,
  nahPlan,
} from "../src/domain/enlightenment-capacity.js";
import enlightenmentPrices from "../src/data/enlightenment-prices.json" with { type: "json" };
import { normalMissionCapacity } from "../src/domain/mission-capacity.js";
import { missionDropChance } from "../src/domain/ship-drops.js";
import { teamShipping } from "../src/domain/contract-shipping.js";
import { projectChickenGrowth } from "../src/domain/growth-planner.js";
import { inferredTruthEggs } from "../src/domain/member-progress.js";
import { researchPlan } from "../src/domain/pov-research-plan.js";
import { povIncome } from "../src/domain/pov-income.js";
import {
  prestigeEstimates,
  prestigeRebuildSeconds,
  soulEggsFromEarnings,
} from "../src/domain/prestige.js";

function near(actual, expected, message = "") {
  assert.ok(
    Number.isFinite(actual) &&
      Math.abs(actual - expected) <= 1e-10 * Math.abs(expected),
    message + " " + actual + " vs " + expected,
  );
}
function gear(key) {
  const item = catalogMap.get(key);
  assert.ok(item, key);
  return { ...item, uid: key, quantity: 1, stones: [] };
}
const farm = {
  eggId: 18,
  habs: [0, 0, 0, 0],
  vehicles: [0],
  numChickens: 100,
  commonResearch: [{ id: "internal_hatchery1", level: 1 }],
};
const base = {
  pe: 100,
  se: 1e15,
  prophecyBase: 0.1,
  soulBase: 1.5,
  rcb: 540,
  feedBoost: true,
  soulBoost: true,
  items: [],
  epic: [],
  collectibles: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 },
};

test("hab ceilings preserve real fractions and exclude floating point noise at full capacity", () => {
  const commonResearch = [
    "hab_capacity1",
    "microlux",
    "grav_plating",
    "wormhole_dampening",
  ].map((id, i) => ({ id, level: [2, 1, 6, 14][i] }));
  // 1.1 × 1.05 × 1.12 × 1.15 = 1.48764. Portal habs also get 1.28.
  const stats = farmStats(
    { ...farm, commonResearch, habs: [2, 11, 17, 18], numChickens: 1334414568 },
    base,
    [gear("8:2:0")],
  );
  assert.deepEqual(stats.habCapacities, [1488, 1487640, 190417920, 1142507520]);
  assert.equal(stats.full, true);
  assert.equal(
    farmStats(
      { ...farm, habs: [0], modifiers: [{ dimension: 6, value: 1.00000001 }] },
      base,
      [],
    ).capacity,
    251,
  );
  assert.equal(normalMissionCapacity("GALEGGTICA", "LONG", 3, 8), 63);
});

test("Truth Egg multipliers, boost expiry and restricted farms", () => {
  for (const te of [0, 1, 20, 100]) {
    const p = { ...base, te };
    near(earningsBonus(p), 1.5e17 * 1.1 ** 100 * 1.01 ** te);
    const boosts = [
      { boostId: "tachyon_prism_blue_v2", timeRemaining: 60 },
      { boostId: "boost_beacon_blue", timeRemaining: 30 },
    ];
    for (const eggId of [18, 19, 50]) {
      const f = { ...farm, eggId, habs: [18, 18, 18, 18] };
      const expected = 8 * (eggId === 50 ? 1.1 : 1.01) ** te;
      near(
        farmStats({ ...f, activeBoosts: boosts }, p, []).growth,
        expected * (eggId === 18 ? 20 : 1),
      );
      // Half a minute at 20x, half at 10x, then one at 1x.
      near(
        projectChickenGrowth(f, p, [], boosts, 2).gained,
        expected * (eggId === 18 ? 16 : 2),
      );
    }
  }
});

test("delivery integrals and time to goal across shipping and housing limits", () => {
  // 100 chickens + 8/min at 2 eggs/min each. Truck caps at 5000/min.
  for (const id of [0, 1, 2, 3]) {
    const curve = povCurve({ ...farm, habs: Array(4).fill(id) }, base, []);
    const capacity = [1000, 2000, 4000, 8000][id];
    for (const t of [1, 100, 112.5, 200, 300, 450, 1200]) {
      const end = Math.min(100 + 8 * t, capacity, 2500);
      const rising = (end - 100) / 8;
      const eggs = (100 + end) * rising + 2 * end * (t - rising);
      const result = curveDelivery(curve, t);
      near(result.population, Math.min(capacity, 100 + 8 * t));
      near(result.eggs, eggs);
      near(curveMinutes(curve, eggs), t);
    }
  }
});

test("production advice isolates fleet, population, housing and equipment changes", () => {
  const items = [gear("24:3:3"), gear("27:3:3"), gear("8:3:3")];
  for (const population of [100, 2400, 3000, 4000])
    for (const teamLay of [1, 1.5])
      for (const unlocks of [0, 2]) {
        const current = {
          ...farm,
          teamLay,
          habs: [2, 2, 2, 2],
          numChickens: population,
          equippedIds: [],
          commonResearch: [
            { id: "vehicle_reliablity", level: unlocks },
            { id: "micro_coupling", level: unlocks },
          ],
        };
        const result = productionAdvice(current, {
          ...base,
          items,
          slots: 4,
          stonePool: [],
        });
        const lay = 2 * population * teamLay;
        near(result.current.delivery, Math.min(lay, 5000));
        near(result.current.blocked, Math.max(0, lay - 5000));
        near(result.current.utilization, Math.min(1, lay / 5000));
        near(result.current.fullness, population / 4000);
        near(result.artifacts.delivery, Math.min(lay * 1.35, 7500));
        near(result.vehicles.shipping, (4 + unlocks) * (5 + unlocks) * 50e6);
        near(result.population.delivery, 5000);
        assert.equal(result.spaceArtifacts.capacity, 5000);
      }
});

test("Virtue wallet, permit, away limit and purchase time use the same units", () => {
  const current = {
    ...farm,
    eggId: 50,
    equippedIds: [],
    commonResearch: [],
    cashEarned: 120,
    cashSpent: 50,
    unclaimedCash: 30,
    silosOwned: 1,
  };
  for (const te of [0, 10, 100])
    for (const slots of [2, 4])
      for (const doubler of [false, true]) {
        const model = povIncome(current, { ...base, te, slots });
        const rate = 200 * 1.1 ** te * (doubler ? 2 : 1);
        const closed = rate * (slots === 2 ? 0.5 : 1);
        assert.equal(model.stats.cash, 100);
        near(model.income(120, "idle", 0, doubler), 120 * rate);
        near(model.income(120, "closed", 0, doubler), 60 * closed);
        near(model.wait(100 + 30 * closed, "closed", 0, doubler), 30);
      }
});

test("co-op backlog stops at the earliest deadline, silo limit or 30 hours", () => {
  for (const age of [0, 90, 4000, 200000])
    for (const left of [0, 600, 200000])
      for (const siloSeconds of [3600, 120000]) {
        const member = {
          rate: 100,
          lastFarmSaveAt: 1e6 - age,
          siloSeconds,
          shipped: 27,
        };
        const summary = teamShipping(
          {
            observedAt: 1e6,
            totalAmount: 23,
            production: [member],
            secondsRemaining: left,
          },
          1e6 + 200000,
        );
        assert.equal(summary.shipped, 27);
        assert.equal(
          summary.pending,
          100 * Math.min(age + left, siloSeconds, 108000),
        );
      }
});

test("Truth Egg thresholds and mission drop probabilities", () => {
  for (const [i, n] of POV_FACTS.thresholds.entries()) {
    assert.equal(pendingTruthEggs(n * (1 - 1e-12), i), 0);
    assert.equal(pendingTruthEggs(n, i), 1);
  }
  for (const rate of [0.0001, 0.01, 0.5, 1])
    for (const n of [1, 4, 100, 249])
      near(missionDropChance(rate, n).percent, 100 * (1 - (1 - rate) ** n));
});

test("preload integrates production and applies prestige bonuses after the curve", () => {
  const p = {
    ...base,
    pe: 0,
    soulBase: 1,
    se: 1e20,
    epic: [{ id: "prestige_bonus", level: 20 }],
  };
  // No epic laying or hatchery research. Four habs grow at 3,720 each/min.
  const average = 11.34e9 * 0.95 + 4 * 3720 * 5;
  const eggs = average * 2772 * 10;
  const earnings = eggs * 1.02764631011328e33 * 2 * p.se * 540 * 10000 * 50000;
  // Net offset from the six completed brackets below 1e60.
  const offset = 155837117430.2757;
  for (const event of [1, 2, 3, 4]) {
    const [row] = prestigeEstimates(p, [], { event, runningPercent: 100 });
    near(row.gain, ((earnings / 1e6) ** 0.21 - offset) * 3 * event);
    near(row.total, p.se + row.gain);
  }
  assert.equal(prestigeEstimates({ ...p, se: 0 }, []), null);
});

test("automatic rebuild estimates fall with base EB and fewer research stops", () => {
  assert.deepEqual(
    [1, 1e17, 1e18, 1e21, 1e22, 1e24, 1e30, 1e36].map(prestigeRebuildSeconds),
    [300, 220, 180, 160, 120, 105, 60, 60],
  );
  const p = { ...base, pe: 0, soulBase: 1, multistige: true };
  const low = prestigeEstimates(p, []);
  const high = prestigeEstimates({ ...p, se: 1e28 }, []);
  assert.equal(low[1].legSeconds, 190);
  assert.equal(high[1].legSeconds, 270);
  assert.equal(low.length, 3);
  assert.equal(high.length, 10);
  assert.equal(prestigeEstimates(p, [], { rebuild: 0 })[2].legSeconds, 200);
  assert.equal(prestigeEstimates(p, [], { rebuild: 0 }).length, 30);
  assert.equal(
    prestigeEstimates({ ...p, se: 1e28 }, [], { seconds: 1511, swap: 5 })
      .length,
    25,
  );
});

test("gear swap costs time once and only active earnings depend on running uptime", () => {
  const p = { ...base, multistige: true };
  const settings = { seconds: 905, swap: 5, rebuild: 90 };
  const [one, , three] = prestigeEstimates(p, [], settings);
  assert.equal(one.legSeconds, 900);
  assert.equal(three.legSeconds, 240);
  near(one.running, 1 + 539 * 0.9);
  const perfect = prestigeEstimates(p, [], {
    ...settings,
    runningPercent: 100,
  })[0];
  assert.ok(perfect.gain > one.gain);
  const idle = prestigeEstimates(p, [], { ...settings, runningPercent: 0 })[0];
  assert.equal(idle.running, 1);
  const away = { ...p, away: true };
  assert.deepEqual(
    prestigeEstimates(away, [], settings),
    prestigeEstimates(away, [], { ...settings, runningPercent: 0 }),
  );
});

test("multistige uses one timer, resets the curve and banks each payout", () => {
  const p = { ...base, pe: 0, soulBase: 1, multistige: true };
  const [one, two, three] = prestigeEstimates(p, [], {
    event: 2,
    rebuild: 120,
    runningPercent: 100,
  });
  assert.deepEqual(
    [one.legSeconds, two.legSeconds, three.legSeconds],
    [600, 240, 120],
  );
  const growth = 4 * 3720 * 1000 * 100;
  const unit = 2772 * 1.02764631011328e33 * 2 * 5000 * 50000;
  const cash = ((growth * 2 ** 2) / 2) * 540 * unit;
  let bank = p.se;
  for (const gain of three.legs) {
    near(gain, 2 * soulEggsFromEarnings(cash * (1 + bank)));
    bank += gain;
  }
  assert.ok(three.legs[2] > three.legs[1] && three.legs[1] > three.legs[0]);
  near(three.total, bank);
  near(three.population, growth * 2);
  // Active running stops when habs fill. Ordinary earnings continue.
  const full = 11.34e9 / growth;
  const weighted = 11.34e9 * ((540 * full) / 2 + (10 - full));
  near(one.gain, 2 * soulEggsFromEarnings(weighted * unit * (1 + p.se)));
  assert.equal(prestigeEstimates(p, [], { rebuild: 300 }).length, 2);
  assert.equal(
    prestigeEstimates(p, [], { seconds: 900, rebuild: 300 }).length,
    3,
  );
});

test("Standard lunar legs use Calm, a prism and a Soul Beacon with limited shipping", () => {
  const p = {
    ...base,
    multistige: true,
    away: true,
    slots: 2,
    te: 10,
    epic: [{ id: "int_hatch_calm", level: 20 }],
    collectibles: { 1: 1.1, 2: 1.2, 3: 1.05, 5: 0.001 },
  };
  const [row] = prestigeEstimates(p, []);
  const growth = 4 * 3720 * 3 * 1000 * 1.01 ** 10 * 1.05;
  near(row.population, growth * 10);
  const cap = (119134368896484.38 / 2.5) * 0.001;
  const eggs = cap * (10 - cap / (growth * 2772) / 2);
  const earnings =
    eggs *
    1.02764631011328e33 *
    2 *
    1.1 *
    1.2 *
    0.5 *
    500 *
    (1 + earningsBonus(p) / 100);
  near(row.gain, soulEggsFromEarnings(earnings));
});

// Enumerate subsets without the optimizer's pruning or stone planner. On a
// regular farm every placement of the same stone multiset has equal value.
function* subsets(list, limit, start = 0) {
  yield [];
  if (!limit) return;
  for (let i = start; i < list.length; i++)
    for (const rest of subsets(list, limit - 1, i + 1))
      yield [list[i], ...rest];
}
function score(goal, parts, p) {
  const add = (...ids) =>
    parts.filter((a) => ids.includes(a.id)).reduce((n, a) => n + a.delta, 0);
  const multiply = (...ids) =>
    parts
      .filter((a) => ids.includes(a.id))
      .reduce((n, a) => n * (1 + a.delta), 1);
  const lay = multiply(24, 1);
  switch (goal) {
    case "delivery":
      return (
        Math.min(p.lay * lay, p.ship * multiply(27, 36)) /
        Math.min(p.lay, p.ship)
      );
    case "growth":
      return p.virtueMode ? multiply(9, 38) : multiply(9, 38, 28);
    case "duration":
      return multiply(31);
    case "drones":
      return (multiply(3, 21) * Math.min(1, 0.3 * multiply(4))) / 0.3;
  }
  const cash =
    (p.virtueMode
      ? multiply(6, 12, 32)
      : multiply(6, 12, 32, 28) *
        (1 + add(34) / p.soulBase) *
        (1 + add(10, 39) / (1 + p.prophecyBase)) ** p.pe) *
    lay *
    (p.away ? multiply(0, 33) : 1 + add(7, 37) / p.rcb);
  if (goal === "wealth") return cash;
  if (goal === "research") return cash / multiply(23);
  return (
    (cash *
      multiply(11, 28) *
      (p.multistige ? multiply(9, 38, 28) : multiply(8))) **
    0.21
  );
}
const cases = {
  wealth: [
    [6, 7, 10, 12, 0, 24, 28],
    [32, 33, 34, 39],
  ],
  research: [
    [6, 23, 10, 12, 0, 24, 28],
    [32, 33, 34, 39],
  ],
  prestige: [
    [6, 7, 8, 9, 10, 11, 0, 28],
    [37, 33, 38, 39],
  ],
  growth: [
    [6, 8, 9, 12, 28],
    [38, 38, 38, 38],
  ],
  duration: [
    [6, 7, 8, 9, 12],
    [31, 31, 31, 31],
  ],
  delivery: [
    [24, 27, 6, 8, 9],
    [1, 1, 36, 36],
  ],
  drones: [[3, 4, 21, 6, 8], []],
};
for (const [goal, [ids, gems]] of Object.entries(cases)) {
  for (const virtueMode of ["duration", "prestige"].includes(goal)
    ? [false]
    : [false, true])
    test(
      (virtueMode ? "Virtue " : "") +
        goal +
        " recommendations match exhaustive search",
      () => {
        const variants = {
          8: "8:2:1",
          9: "9:2:1",
          10: "10:3:2",
          12: "12:2:1",
          28: "28:3:2",
        };
        const items = ids
          .filter((id) => !virtueMode || ![10, 28].includes(id))
          .map((id) => gear(variants[id] ?? id + ":3:1"));
        const available = virtueMode
          ? gems.map((id) => ({ 34: 37, 39: 1 })[id] ?? id)
          : gems;
        for (const slots of [2, 4])
          for (const resocket of [true, false])
            for (let i = 0; i < 4; i++) {
              const stones = available.map((id, j) =>
                gear(id + (j < i ? ":1:0" : ":2:0")),
              );
              const p = {
                ...base,
                virtueMode,
                feedBoost: !virtueMode,
                soulBoost: !virtueMode,
                slots,
                resocket,
                away: !!(i % 2),
                multistige: i > 1,
                lay: 100,
                ship: [65, 97, 105, 160][i],
                pe: [0, 40, 100, 220][i],
                stonePool: stones,
              };
              const inventory = items.map((a, j) => ({
                ...a,
                stones: stones.slice(j, j + 1),
              }));
              let best = 1;
              for (const set of subsets(inventory, slots)) {
                const options = resocket
                  ? subsets(
                      stones,
                      set.reduce((n, a) => n + a.slots, 0),
                    )
                  : [set.flatMap((a) => a.stones)];
                for (const socketed of options)
                  best = Math.max(best, score(goal, [...set, ...socketed], p));
              }
              const plan = optimize(inventory, goal, p);
              const used = plan.items.flatMap((a) => a.stones);
              assert.ok(
                plan.items.length <= slots &&
                  new Set(plan.items.map((a) => a.id)).size ===
                    plan.items.length,
              );
              const remaining = stones.map((s) => s.key);
              for (const a of plan.items) {
                assert.ok(
                  inventory.some((x) => x.key === a.key) &&
                    a.stones.length <= a.slots,
                );
                if (!resocket)
                  assert.deepEqual(
                    a.stones,
                    inventory.find((x) => x.uid === a.uid).stones,
                  );
              }
              for (const s of used) {
                const index = remaining.indexOf(s.key);
                assert.ok(index >= 0);
                remaining.splice(index, 1);
              }
              near(
                score(goal, [...plan.items, ...used], p),
                best,
                [goal, slots, resocket, i].join("/"),
              );
              near(plan.score, best);
            }
      },
    );
}

test("Enlightenment Diamond capacity and minimum Wormhole Dampening with and without a Gusset", () => {
  for (const pegg of [100, 105]) {
    const profile = { ...base, collectibles: { 6: pegg / 100 } };
    assert.equal(nahPlan(profile).target, (19845000000 * pegg) / 100);
    for (const [key, percent, n] of [
      [null, 0, 0],
      ["8:1:2", 12, 2],
      ["8:2:1", 16, 1],
      ["8:3:2", 22, 2],
      ["8:3:3", 25, 3],
    ]) {
      const items = key
        ? [{ ...gear(key), stones: Array(n).fill(gear("40:1:0")) }]
        : [];
      // Four universes after the three earlier housing upgrades. Each T3
      // Clarity activates half the Gusset. All products are exact integers.
      const capacity = (level) =>
        (((((7560000000 * (100 + 2 * level)) / 100) * (200 + percent * n)) /
          200) *
          pegg) /
        100;
      let minimum = 0;
      while (capacity(minimum) < 1e10) minimum++;
      for (let wd = 0; wd <= 25; wd++) {
        const commonResearch = Object.entries(enlightenmentPrices.research).map(
          ([id, levels]) => ({
            id,
            level: id === "wormhole_dampening" ? wd : levels.length,
          }),
        );
        const model = {
          farm: {
            ...farm,
            eggId: 19,
            habs: [18, 18, 18, 18],
            commonResearch,
            equippedIds: items.map((a) => a.uid),
          },
          researchPrice: () => 1,
          wait: (minutes) => minutes,
        };
        const result = enlightenmentCapacity(
          model,
          { ...profile, items },
          [{ name: "Diamond", target: 1e10 }],
          "equipped",
        );
        assert.equal(result.capacity, capacity(wd));
        const plan = result.plans[0];
        assert.equal(Boolean(plan.room), wd >= minimum);
        if (wd < minimum) assert.equal(plan.price, minimum - wd);
      }
    }
  }
});

test("co-op Truth Egg inference recovers each valid count and rejects fractional counts", () => {
  const member = {
    se: 1e15,
    pe: 60,
    rateDetails: {
      research: [
        { id: "soul_eggs", level: 140 },
        { id: "prophecy_bonus", level: 5 },
      ],
    },
    artifacts: [],
  };
  const infer = (te) =>
    inferredTruthEggs({ ...member, eb: 1.5e17 * 1.1 ** 60 * 1.01 ** te }, []);
  for (let te = 0; te <= 490; te++) {
    assert.equal(infer(te), te);
    assert.equal(infer(te + 0.25), null);
  }
});

test("Curiosity ranks five purchases by wait and payback, including a shipping bottleneck", () => {
  // In tier one only nests and supplements can raise idle income.
  const prices = [
    [14.25, 89.31, 179, 293, 429],
    [61.03, 514, 1118, 1907, 2983],
  ];
  for (const population of [100, 2200, 3000])
    for (const sale of [true, false])
      for (const funds of [0, 25, 10000])
        for (const te of [0, 10]) {
          const f = {
            ...farm,
            eggId: 50,
            habs: [8],
            habPopulation: [population],
            numChickens: population,
            commonResearch: [],
            cashEarned: funds,
          };
          const profile = { ...base, te, slots: 4 };
          const { steps } = researchPlan(f, profile, povIncome(f, profile), {
            play: "idle",
            catchRate: 0,
            giftRate: 0,
            video: false,
            sale,
          });
          assert.equal(steps.length, 5);
          const levels = [0, 0];
          let elapsed = 0,
            cash = funds;
          const rate = ([n, s]) =>
            Math.min(5000, population * (2 + 0.2 * n)) *
            (1 + 0.25 * s) *
            1.1 ** te;
          for (const step of steps) {
            const before = rate(levels);
            const choices = prices.map((row, id) => {
              const price = Math.ceil(row[levels[id]] * (sale ? 0.3 : 1));
              const delay = Math.max(0, (price - cash) / before);
              const gain =
                rate(levels.map((n, k) => n + Number(k === id))) - before;
              return { price, delay, gain, id, score: delay + price / gain };
            });
            const best = choices.sort((a, b) => a.score - b.score)[0];
            elapsed += best.delay;
            cash = Math.max(0, cash + before * best.delay - best.price);
            assert.equal(
              step.name,
              ["Comfortable Nests", "Nutritional Supplements"][best.id],
            );
            assert.equal(step.price, best.price);
            levels[best.id]++;
            assert.equal(step.level, levels[best.id]);
            near(step.minutes, elapsed);
            near(step.gain, 60 * best.gain);
          }
        }
});
