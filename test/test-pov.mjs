import assert from "node:assert/strict";
import {
  normalize,
  farmStats,
  POV_FACTS,
  povAnalysis,
  povCurve,
  curveDelivery,
  curveMinutes,
  shiftCost,
  value,
  CATALOG,
} from "../src/domain/index.js";
const near = (got, want) =>
  assert.ok(
    Math.abs(got - want) <= Math.max(1e-8, Math.abs(want) * 1e-10),
    `${got} == ${want}`,
  );
const item = (id, name, level = 3, rarity = 0) => ({
  itemId: id,
  quantity: 1,
  artifact: { spec: { name, level, rarity }, stones: [] },
});
const raw = {
  game: {
    permitLevel: 1,
    currentFarm: 0,
    soulEggsD: 1e15,
    epicResearch: [{ id: "int_hatch_sharing", level: 10 }],
  },
  virtue: {
    eovEarned: [2, 1, 0, 0, 0],
    eggsDelivered: [7e10, 1e9, 0, 0, 0],
    shiftCount: 120,
  },
  farms: [
    {
      eggType: 50,
      farmType: 2,
      numChickens: 100,
      habs: [0],
      habPopulation: [100],
      vehicles: [0],
      trainLength: [1],
      silosOwned: 1,
      lastStepTime: 1000,
      commonResearch: [{ id: "internal_hatchery1", level: 1 }],
    },
    { eggType: 18, farmType: 2, numChickens: 100, habs: [0], vehicles: [0] },
  ],
  artifactsDb: {
    inventoryItems: [item(7, 6)],
    activeArtifactSets: [
      { slots: [] },
      { slots: [{ occupied: true, itemId: 7 }] },
    ],
    virtueAfxDb: {
      inventoryItems: [item(7, 9)],
      activeArtifacts: { slots: [{ occupied: true, itemId: 7 }] },
    },
  },
};
let p = normalize(raw),
  farm = p.farms[0];
assert.equal(p.items.length, 2);
assert.deepEqual(
  p.items.map((a) => a.uid),
  ["7", "v:7"],
);
assert.equal(farm.eggName, "Curiosity");
assert.deepEqual(farm.equippedIds, ["v:7"]);
assert.deepEqual(p.farms[1].equippedIds, ["7"]);
assert.equal(farm.equipmentKnown, true);
assert.equal(farmStats(farm, p).equipped[0].id, 9);
let a = povAnalysis(farm, p, { now: 1000, insights: false });
assert.equal(a.locked, 3);
assert.equal(a.pending, 3);
assert.deepEqual(
  a.rows.map((r) => r.pending),
  [2, 1, 0, 0, 0],
);
assert.equal(a.targets.length, POV_FACTS.thresholds.length - 4);
assert.equal(a.targets[0].te, 5);
assert.equal(a.targets[0].target, 5e11);
near(a.bonus, 1.331);
near(a.afterBonus, 1.771561);
near(a.prestigeGain, 33.1);
near(a.homeGain, 3.0301);
near(a.nextShift, shiftCost(1e15, 120));
near(a.shiftPercent, (100 * a.nextShift) / 1e15);
assert.ok(a.affordable);
near(farmStats(farm, p).hatcheryPerHab, 2 * 1.331 * 1.3);
near(farmStats(p.farms[1], p).hatcheryPerHab, 0);
// A bare one-hab farm grows from 100 at 2 chickens/min; integrate at 2 eggs/chicken/min.
p = {
  ...p,
  te: 0,
  items: [],
  epic: [],
  virtue: {
    ...raw.virtue,
    eovEarned: [0, 0, 0, 0, 0],
    eggsDelivered: [0, 0, 0, 0, 0],
  },
};
farm = { ...farm, equippedIds: [] };
let c = povCurve(farm, p);
near(curveDelivery(c, 10).eggs, 2200);
near(curveDelivery(c, 85).eggs, 31250);
near(curveMinutes(c, 31250), 85);
near(curveDelivery(c, 85).population, 250);
// Shipping saturation within a growth phase: 200/min -> 300/min after 25 min.
const synthetic = {
  segments: [
    { duration: Infinity, population: 100, growth: 2, lay: 2, ship: 300 },
  ],
};
near(curveMinutes(synthetic, 10000), 37.5);
assert.equal(
  curveMinutes(
    {
      segments: [
        { duration: Infinity, population: 0, growth: 0, lay: 2, ship: 300 },
      ],
    },
    1,
  ),
  Infinity,
);
assert.equal(curveMinutes(c, 0), 0);
// Sharing redirects all four hatcheries through unequal habs without losing growth.
const uneven = {
  ...farm,
  numChickens: 440,
  habs: [0, 1],
  habPopulation: [240, 200],
};
c = povCurve(uneven, { ...p, epic: [{ id: "int_hatch_sharing", level: 10 }] });
near(c.segments[0].growth, 8);
near(c.segments[0].duration, 2.5);
near(c.segments[1].growth, 8);
near(curveDelivery(c, 38.75).population, 750);
a = povAnalysis(farm, p, { now: 1000 + 10 * 3600, insights: false });
near(a.creditedAge, 60);
near(a.estimatedDelivered, curveDelivery(povCurve(farm, p), 60).eggs);
assert.equal(a.pending, 0, "only saved production is confirmed");
// Pending TE is never double counted, and per-egg ceiling is respected.
const capped = {
  ...p,
  te: 490,
  virtue: {
    eovEarned: Array(5).fill(98),
    eggsDelivered: Array(5).fill(POV_FACTS.thresholds.at(-1)),
    shiftCount: 0,
  },
};
a = povAnalysis(farm, capped, { now: 1000, insights: false });
assert.equal(a.pending, 0);
assert.equal(a.targets.length, 0);
assert.equal(a.locked, 490);
assert.equal(
  povAnalysis(farm, { ...p, virtue: null }, { insights: false }).missing,
  true,
);
const zero = { ...p, se: 0 };
a = povAnalysis(farm, zero, { now: 1000, insights: false });
assert.equal(a.shiftPercent, null);
assert.equal(a.affordable, false);
assert.equal(a.nextShift, 1e11);
// Normal EB effects do not leak into PoV set rankings.
const book = {
  ...CATALOG.find((artifact) => artifact.key === "10:2:0"),
  stones: [],
};
assert.ok(
  value([book], "wealth", {
    ...p,
    virtueMode: false,
    away: true,
    feedBoost: false,
    soulBase: 1,
    prophecyBase: 0.1,
    pe: 100,
    rcb: 540,
  }) > 1,
);
near(
  value([book], "wealth", {
    ...p,
    virtueMode: true,
    away: true,
    feedBoost: false,
    soulBase: 1,
    prophecyBase: 0.1,
    pe: 100,
    rcb: 540,
  }),
  1,
);
const insight = povAnalysis(farm, p, {
  now: 1000,
  available: [],
  stonePool: [],
});
assert.ok(insight.weaknesses.every((w) => w.saving > 0 && w.minutes >= 0));
const crossing = {
  ...p,
  virtue: {
    ...p.virtue,
    eovEarned: [0, 0, 0, 0, 0],
    eggsDelivered: [5e7 - 100, 0, 0, 0, 0],
  },
};
const estimated = povAnalysis(farm, crossing, { now: 1060, insights: false });
assert.equal(estimated.pending, 0);
assert.equal(
  estimated.pendingEstimate,
  1,
  "estimated away progress stays separate from confirmed pending",
);
console.log(
  "PoV checks pass: separate inventories, TE thresholds/pending/prestige, shift costs, exact growth integration, sharing, shipping, silo limits, ceilings and Virtue-only earnings.",
);
export { raw as povFixture };

const { povIncome } = await import("../src/domain/pov-income.js");
const { shopTargets } = await import("../src/domain/pov-shop.js");
const plannerProfile = {
  ...p,
  te: 0,
  epic: [],
  collectibles: {},
  slots: 4,
  items: [],
};
const plannerFarm = {
  ...farm,
  eggId: 51,
  numChickens: 100,
  habs: [0],
  habPopulation: [100],
  cashEarned: 100,
  cashSpent: 0,
  unclaimedCash: 0,
  commonResearch: [],
  equippedIds: [],
  vehicles: [0],
  silosOwned: 1,
};
const income = povIncome(plannerFarm, plannerProfile);
const eventIncome = povIncome(plannerFarm, plannerProfile, {
  droneEvent: true,
});
for (const mode of ["idle", "running", "closed"]) {
  for (const minutes of [60, 1440]) {
    const baseline = income.income(minutes, mode, 0, true, false, 0.5);
    const regular = income.income(minutes, mode, 0.75, true, false, 0.5);
    const boosted = eventIncome.income(minutes, mode, 0.75, true, false, 0.5);
    near(boosted - baseline, 4 * (regular - baseline));
    near(eventIncome.income(minutes, mode, 0, true, false, 0.5), baseline);
    if (mode !== "closed")
      near(eventIncome.wait(100 + boosted, mode, 0.75, true, 0.5), minutes);
  }
}
near(income.income(60, "idle"), 12000);
near(income.income(1440, "closed", 1), 12000);
near(income.income(60, "closed", 1), income.income(60, "closed", 0));
near(income.income(60, "closed", 0, true), 24000);
near(
  povIncome(plannerFarm, { ...plannerProfile, slots: 2 }).income(60, "closed"),
  6000,
);
near(income.runMinutes, 150 / 180);
near(income.wait(24100, "closed"), 120);
near(income.wait(100, "running"), 0);
near(income.wait(12100, "idle"), 60);
near(income.wait(100 + income.income(60, "running", 0.5), "running", 0.5), 60);
near(income.income(120, "running") - income.income(60, "running"), 30000);
assert.ok(income.income(60, "idle", 0.5) > income.income(60, "idle"));
const full = povIncome(
  { ...plannerFarm, numChickens: 250, habPopulation: [250] },
  plannerProfile,
);
near(full.income(1440, "running", 1), full.income(1440, "idle", 1));
const earningsResearch = povIncome(
  { ...plannerFarm, commonResearch: [{ id: "bigger_eggs", level: 2 }] },
  { ...plannerProfile, te: 2 },
);
near(earningsResearch.income(60, "idle"), 12000 * 4 * 1.1 ** 2);
const secondShack = { ...plannerFarm, habs: [1, 0, 0, 0] };
const habitatRows = shopTargets(
  secondShack,
  plannerProfile,
  povIncome(secondShack, plannerProfile),
);
const shack = habitatRows.find((row) => row.name === "Shack");
assert.deepEqual([shack.price, shack.slot, shack.capacity], [1211, 2, 250]);
assert.ok(!habitatRows.some((row) => row.name === "Coop"));
for (const [eggId, first] of [
  [50, "Comfortable Nests"],
  [51, "Coop"],
  [52, "Chicken One"],
  [53, "Silo 2"],
  [54, "Trike"],
]) {
  const onEgg = { ...plannerFarm, eggId };
  assert.equal(
    shopTargets(onEgg, plannerProfile, povIncome(onEgg, plannerProfile))[0]
      .name,
    first,
  );
}
const mixedFleet = { ...plannerFarm, eggId: 54, vehicles: [0, 1, 4] };
const fleetModel = povIncome(mixedFleet, plannerProfile);
const vans = (qty, sale = false) =>
  shopTargets(mixedFleet, plannerProfile, fleetModel, sale, qty).find(
    (t) => t.name === "Transit Van",
  );
assert.deepEqual(
  [vans(1).price, vans(Infinity).count, vans(Infinity).price],
  [3842, 2, 3842 + 4551],
);
assert.equal(vans(2, true).price, Math.floor(3842 / 4) + Math.floor(4551 / 4));
assert.ok(vans(2).shipping > vans(1).shipping);
assert.ok(
  fleetModel.wait(vans(2).price, "idle") >=
    fleetModel.wait(vans(1).price, "idle"),
);
const multiShack = shopTargets(
  secondShack,
  plannerProfile,
  povIncome(secondShack, plannerProfile),
  false,
  Infinity,
).find((t) => t.name === "Shack");
assert.deepEqual(
  [multiShack.count, multiShack.price, multiShack.capacity],
  [3, 1211 + 1528 + 1869, 750],
);
const resilience = { ...plannerFarm, eggId: 53 };
assert.deepEqual(
  shopTargets(resilience, { ...plannerProfile, slots: 2 }, income).map(
    (t) => t.price,
  ),
  [1e8],
);
const closedAtZero = povIncome(
  { ...plannerFarm, silosOwned: 0 },
  plannerProfile,
);
assert.equal(closedAtZero.income(60, "closed"), 0);
assert.equal(closedAtZero.wait(101, "closed"), Infinity);

const giftsOnly =
  income.income(60, "idle", 0, false, false, 0.75) - income.income(60, "idle");
near(giftsOnly, income.giftPerMinute * 45);
assert.ok(giftsOnly > 0);
near(
  income.income(60, "closed", 0, false, false, 1),
  income.income(60, "closed"),
);
const withGifts = income.income(60, "running", 0.75, false, false, 0.5);
near(
  income.wait(income.stats.cash + withGifts, "running", 0.75, false, 0.5),
  60,
);

near(
  income.giftPerMinute,
  1.5 *
    povIncome(plannerFarm, plannerProfile, { giftValuePercent: 1 })
      .giftPerMinute,
);

const growingFarm = {
  ...plannerFarm,
  commonResearch: [{ id: "internal_hatchery1", level: 1 }],
};
for (const level of [0, 10, 20]) {
  const profile = {
    ...plannerProfile,
    epic: [{ id: "int_hatch_calm", level }],
  };
  const active = povCurve(growingFarm, profile, undefined, { away: false })
    .segments[0];
  const away = povCurve(growingFarm, profile).segments[0];
  near(away.growth, active.growth * (1 + level / 10));
  const model = povIncome(growingFarm, profile);
  near(
    model.income(1, "closed"),
    (away.population + away.growth / 2) * away.lay,
  );
}

const { researchPlan } = await import("../src/domain/pov-research-plan.js");
const options = {
  play: "idle",
  catchRate: 0,
  giftRate: 0,
  video: false,
  sale: false,
};
const curiosity = { ...plannerFarm, eggId: 50, cashEarned: 15 };
const planFor = (f, controls = options) =>
  researchPlan(f, plannerProfile, povIncome(f, plannerProfile), controls);
const early = planFor(curiosity);
assert.equal(early.steps.length, 5);
assert.equal(early.steps[0].reason, "Laying rate");
assert.equal(early.steps[0].minutes, 0);
assert.ok(early.steps[1].minutes > 0);
assert.ok(
  early.steps.every(
    (s, i) => i === 0 || s.minutes >= early.steps[i - 1].minutes,
  ),
);
const priceCut = planFor(curiosity, { ...options, sale: true });
assert.ok(priceCut.steps[0].price < early.steps[0].price);
const cappedFarm = {
  ...curiosity,
  habs: [8],
  habPopulation: [10000],
  numChickens: 10000,
};
const shippingPlan = planFor(cappedFarm);
assert.match(shippingPlan.limits.join(" "), /Shipping caps sales/);
assert.equal(shippingPlan.steps[0].reason, "Egg value");
assert.ok(shippingPlan.steps.every((s) => s.reason !== "Laying rate"));
assert.match(
  planFor({ ...curiosity, habPopulation: [250], numChickens: 250 }).limits.join(
    " ",
  ),
  /Habs full/,
);
assert.deepEqual(
  planFor(
    { ...curiosity, cashEarned: 0, silosOwned: 0 },
    { ...options, play: "closed" },
  ).steps,
  [],
);
const { default: shopFacts } = await import("../src/data/pov-shop-facts.json", {
  with: { type: "json" },
});
function onlyRemaining(sourceFarm, id) {
  return {
    ...sourceFarm,
    cashEarned: 1e100,
    commonResearch: shopFacts.research.map((r) => ({
      id: r.id,
      level: r.id === id ? 0 : r.prices.length,
    })),
  };
}
const shippingResearch = planFor(
  onlyRemaining(
    { ...cappedFarm, habs: [18], numChickens: 1e8, habPopulation: [1e8] },
    "leafsprings",
  ),
);
assert.equal(shippingResearch.steps[0].reason, "Shipping capacity");
const habFarm = onlyRemaining(
  { ...curiosity, habs: [0], vehicles: [11], trainLength: [10] },
  "hab_capacity1",
);
const habCap = farmStats(habFarm, plannerProfile).capacity;
habFarm.numChickens = habCap;
habFarm.habPopulation = [habCap];
assert.equal(
  planFor(habFarm, { ...options, play: "running" }).steps[0].reason,
  "Habitat capacity",
);
const unlock = planFor({
  ...curiosity,
  cashEarned: 1e7,
  numChickens: 0,
  habPopulation: [0],
});
assert.equal(unlock.steps[0].reason, "Toward tier 2");

const forecastProfile = {
  ...p,
  te: 0,
  epic: [{ id: "int_hatch_calm", level: 20 }],
  virtue: {
    ...p.virtue,
    eovEarned: [0, 0, 0, 0, 0],
    eggsDelivered: [POV_FACTS.thresholds[0] - 10000, 0, 0, 0, 0],
  },
};
const forecastFarm = { ...farm, habs: [-1, 8], habPopulation: [0, 100] };
const forecast = (away, f = forecastFarm) =>
  povAnalysis(f, forecastProfile, {
    away,
    now: f.savedAt + 60,
    insights: false,
  });
const here = forecast(false),
  awayForecast = forecast(true);
assert.ok(here.estimatedDelivered < awayForecast.estimatedDelivered);
near(
  here.targets[0].minutes,
  curveMinutes(
    povCurve(forecastFarm, forecastProfile, undefined, { away: false }),
    10000,
  ) - 1,
);
near(awayForecast.forecastGrowth, 3 * here.forecastGrowth);
const alreadyCapped = {
  ...forecastFarm,
  habs: [18],
  habPopulation: [1e6],
  numChickens: 1e6,
};
near(forecast(false, alreadyCapped).shippingCapMinutes, 0);
near(
  forecast(false, alreadyCapped).targets[0].minutes,
  forecast(true, alreadyCapped).targets[0].minutes,
);
assert.ok(here.shippingCapMinutes > awayForecast.shippingCapMinutes);
assert.ok(awayForecast.targets[0].minutes < here.targets[0].minutes);
near(
  awayForecast.targets[0].minutes,
  curveMinutes(povCurve(forecastFarm, forecastProfile), 10000) - 1,
);
assert.equal(
  forecast(true, { ...forecastFarm, silosOwned: 0 }).targets[0].minutes,
  Infinity,
);

const { povTimers } = await import("../src/domain/pov.js");
const { shippingGoal } = await import("../src/domain/pov-shop.js");
const timersAt = (age, f = forecastFarm) =>
  povTimers(
    f,
    forecastProfile,
    povIncome(f, forecastProfile),
    forecastFarm.savedAt + age * 60,
  );
const timers = timersAt(15);
near(timers.siloLeft, 45);
near(timers.away.growth, 3 * timers.here.growth);
near(timers.here.habs, 3 * timers.away.habs);
assert.ok(timers.running.habs < timers.here.habs);
assert.ok(timers.here.shipping > timers.away.shipping);
assert.equal(timersAt(90).siloLeft, 0);
near(timersAt(90).here.habs, timersAt(60).here.habs);
assert.equal(timersAt(0, { ...forecastFarm, savedAt: 0 }).siloLeft, null);
assert.equal(timersAt(0, alreadyCapped).away.shipping, 0);
assert.equal(
  timersAt(0, {
    ...forecastFarm,
    habs: [0],
    habPopulation: [250],
    numChickens: 250,
  }).running.habs,
  0,
);

assert.equal(shippingGoal(plannerFarm, plannerProfile, income).gap, 0);
for (const id of [4, 5, 6, 7, 8, 9]) {
  const f = { ...plannerFarm, eggId: 54, habs: [id] };
  const m = povIncome(f, plannerProfile);
  const g = shippingGoal(f, plannerProfile, m);
  near(g.target, m.stats.capacity * m.stats.layingPerChicken);
  assert.equal(g.research, undefined);
  const vehicles = [0, -1, -1, -1];
  let price = 0;
  let last;
  for (const { name, count } of g.fleet.items) {
    const current = { ...f, vehicles };
    const row = shopTargets(
      current,
      plannerProfile,
      povIncome(current, plannerProfile),
      false,
      count,
    ).find((v) => v.name === name);
    price += row.price;
    for (let n = 0; n < count; n++) {
      const slot = vehicles.indexOf(Math.min(...vehicles));
      assert.ok(vehicles[slot] < row.vehicleId);
      last = vehicles.slice();
      vehicles[slot] = row.vehicleId;
    }
  }
  const after = farmStats({ ...f, vehicles }, plannerProfile).shipping;
  near(g.fleet.gain, (after - m.stats.shipping) * 60);
  near(g.fleet.price, price);
  assert.ok(after >= g.target);
  assert.ok(
    farmStats({ ...f, vehicles: last }, plannerProfile).shipping < g.target,
  );
  if (id === 6) {
    assert.equal(g.fleet.items.length, 2);
    assert.ok(price < 11602);
  }
  assert.ok(
    shippingGoal(f, plannerProfile, m, true).fleet.price < g.fleet.price,
  );
}
const researchFarm = {
  ...curiosity,
  habs: [1, 0],
  commonResearch: [
    { id: "comfy_nests", level: 40 },
    { id: "nutritional_sup", level: 40 },
  ],
};
const goal = shippingGoal(
  researchFarm,
  plannerProfile,
  povIncome(researchFarm, plannerProfile),
);
assert.deepEqual(goal.research.items, [
  { name: "Improved Leafsprings", level: 10 },
]);
assert.ok(
  shippingGoal(
    researchFarm,
    plannerProfile,
    povIncome(researchFarm, plannerProfile),
    true,
  ).research.price < goal.research.price,
);

// A recent Kindness save with 5% hab usage and 16% shipping usage.
// Normal-farm boosts in a backup must not fast-forward a Virtue flock.
const kindnessProfile = {
  ...forecastProfile,
  te: 20,
  collectibles: {
    4: 717.6e9 / (10.9e6 * 60 * 2),
    5: 4.43e12 / (4 * 5e7 * 60),
    6: 1.1025,
  },
  epic: [
    ...forecastProfile.epic,
    { id: "epic_internal_incubators", level: 20 },
  ],
};
const kindnessFarm = {
  ...plannerFarm,
  eggId: 54,
  habs: [16, 16, 16, 16],
  habPopulation: Array(4).fill(2725000),
  numChickens: 10900000,
  vehicles: [10, 10, 10, 10],
  silosOwned: 3,
  commonResearch: [{ id: "neural_linking", level: 25 }],
  activeBoosts: [
    { boostId: "tachyon_prism_orange", timeRemaining: 3600 },
    { boostId: "boost_beacon_orange", timeRemaining: 3600 },
  ],
};
const km = povIncome(kindnessFarm, kindnessProfile);
near(km.stats.capacity, 220500000);
near(km.stats.laying * 60, 717.6e9);
near(km.stats.shipping * 60, 4.43e12);
const kindnessAt = (age) =>
  povTimers(kindnessFarm, kindnessProfile, km, kindnessFarm.savedAt + age * 60);
const recent = kindnessAt(1);
near(recent.siloLeft, 179);
near(recent.away.growth, 4 * 1250 * 2 * 3 * 1.1 ** 20);
for (const mode of ["here", "away", "running"]) {
  assert.ok(recent[mode].growth > 0);
  assert.ok(
    recent[mode].shipping > 0 && recent[mode].shipping < recent[mode].habs,
  );
  assert.deepEqual(kindnessAt(180)[mode], recent[mode]);
}
const { timersHtml } = await import("../src/ui/pov-timers.js");
assert.doesNotMatch(timersHtml(kindnessFarm, kindnessProfile, km), />Full</);
const smallHabFarm = { ...forecastFarm, habs: [0], habPopulation: [100] };
const passed = timersAt(60, smallHabFarm);
assert.ok(passed.away.habs > 0 && passed.away.habs < 60);
assert.ok(passed.here.growth > 0);
const siloAfterHabFill = timersHtml(
  smallHabFarm,
  forecastProfile,
  povIncome(smallHabFarm, forecastProfile),
  smallHabFarm.savedAt + 26 * 60,
);
assert.match(siloAfterHabFill, /Silos empty at /);
assert.doesNotMatch(
  siloAfterHabFill,
  /Check in|Vehicles on Kindness|Habs on Integrity/,
);

// A twelve-slot fleet at the reported rates. Eleven transporters plus a
// hover semi fall short. No hypothetical CR levels can enter this route.
const twelve = {
  ...kindnessFarm,
  vehicles: Array(12).fill(8),
  commonResearch: [
    "vehicle_reliablity",
    "excoskeletons",
    "traffic_management",
    "egg_loading_bots",
  ].map((id) => ({ id, level: 2 })),
};
const twelveProfile = {
  ...kindnessProfile,
  hyperloop: false,
  epic: [{ id: "bust_unions", level: 10 }],
  collectibles: {
    ...kindnessProfile.collectibles,
    5: 4.43e12 / (12 * 15e6 * 60),
  },
};
const twelveGoal = shippingGoal(
  twelve,
  twelveProfile,
  povIncome(twelve, twelveProfile),
);
assert.deepEqual(twelveGoal.fleet.items, [
  { name: "Quantum Transporter", count: 12 },
]);
assert.equal(twelveGoal.research, undefined);
near(twelveGoal.fleet.price, 150.4259485e24);
assert.ok(
  farmStats({ ...twelve, vehicles: [9, ...Array(11).fill(10)] }, twelveProfile)
    .shipping < twelveGoal.target,
);
assert.ok(
  farmStats({ ...twelve, vehicles: Array(12).fill(10) }, twelveProfile)
    .shipping >= twelveGoal.target,
);
