import assert from "node:assert/strict";
import { test } from "node:test";
import { catalogMap } from "../src/domain/catalog.js";
import { POV_FACTS, shiftBudget } from "../src/domain/pov.js";
import {
  replayRow,
  researchLabel,
  buildPlayerProfile,
  farm as maxFarm,
} from "../src/domain/pov-model.js";
import {
  assessInventoryNeeds,
  exhenBatchSpec,
  planCustomPost80,
} from "../src/domain/pov-planner.js";
import {
  simulatePersonalPath,
  allocatePersonalRows,
  buildBestEarnings,
  buildBestDelivery,
} from "../src/domain/pov-sim.js";
import { fuelMission } from "../src/domain/fuel-planner.js";
import { povPaths } from "../src/guides/content/pov-paths.js";
import { hydrateRows } from "../src/guides/my-path.js";
import { renderPovRuns } from "../src/guides/render.js";
import completion from "../src/data/completion-facts.json" with { type: "json" };

const maxEpicMap = Object.fromEntries(
  completion.epic.map(({ id, max }) => [id, max]),
);
const maxBuffs = {
  1: 1.05,
  2: 6,
  3: 1.05,
  4: 1.05,
  5: 1.05,
  6: 1.05,
  7: 0.95,
  8: 0.95,
  9: 0.95,
};

const FULL_T4L_INV = {
  "0:3:3": 1,
  "6:3:3": 1,
  "12:2:3": 1,
  "23:3:3": 1,
  "33:2:0": 12,
  "24:3:3": 1,
  "27:3:3": 1,
  "8:3:3": 1,
  "21:3:3": 1,
  "36:2:0": 12,
  "1:2:0": 12,
};

function makeFarm({
  te = 180,
  tank = 500e12,
  inventory = {},
  se = 1e21,
  craftLevel = 25,
} = {}) {
  const perEgg = Math.floor(te / 5);
  const base = perEgg > 0 ? POV_FACTS.thresholds[perEgg - 1] : 0;
  return {
    name: "Planner Farm",
    te,
    se,
    permit: "pro",
    tank,
    loot: {
      ship: 10,
      stars: { 2: 3, 5: 4, 7: 5, 9: 8, 10: 8 },
      research: 10,
      ftl: 60,
    },
    buffs: maxBuffs,
    pov: {
      delivered: { C: base, I: base, H: base, R: base, K: base },
      earned: Array(5).fill(perEgg),
      shifts: 40,
      inventory,
      epic: maxEpicMap,
      hyperloop: true,
      craftLevel,
      craftCounts: {},
      gold: 20e6,
    },
  };
}

test("assessInventoryNeeds skips ExHens for full T4L sets and targets only missing delivery pieces", () => {
  const full = assessInventoryNeeds(FULL_T4L_INV, 0, 25);
  assert.equal(full.exhenShips, 0);
  assert.deepEqual(full.priorities, []);

  // Missing only Compass (T4L): should target strictly Compasses and send far fewer ExHens.
  const onlyCompassInv = { ...FULL_T4L_INV };
  delete onlyCompassInv["27:3:3"];
  onlyCompassInv["27:3:1"] = 1;
  const onlyCompass = assessInventoryNeeds(onlyCompassInv, 0, 25);
  assert.ok(onlyCompass.exhenShips > 0 && onlyCompass.exhenShips <= 20);
  assert.deepEqual(onlyCompass.targetIds, [27]);
  assert.ok(onlyCompass.priorities.includes("T4L Compass"));

  // Missing Metronome + Gusset with low geodes: includes Geodes, Metronome, Gusset, never Compass.
  const missingTwoInv = { ...FULL_T4L_INV };
  delete missingTwoInv["24:3:3"];
  delete missingTwoInv["8:3:3"];
  const missingTwo = assessInventoryNeeds(missingTwoInv, 0, 25);
  assert.ok(missingTwo.targetIds.includes(18));
  assert.ok(missingTwo.targetIds.includes(24));
  assert.ok(missingTwo.targetIds.includes(8));
  assert.equal(missingTwo.targetIds.includes(27), false);

  // Empty inventory needs full baseline ExHens.
  const bare = assessInventoryNeeds({}, 0, 23);
  assert.equal(bare.exhenShips, 84);
  assert.ok(bare.craftTargets.length > 0);
});

test("exhenBatchSpec sizes batches to tank capacity and matches exact Virtue fuel recipes", () => {
  const mission = fuelMission(9, "epic").virtue;
  const cases = [
    [500e12, 7, "175T", "175T", "140T"],
    [300e12, 4, "100T", "100T", "80T"],
    [200e12, 2, "50T", "50T", "40T"],
    [100e12, 1, "25T", "25T", "20T"],
  ];
  for (const [cap, ships, c, k, r] of cases) {
    const spec = exhenBatchSpec(cap);
    assert.equal(spec.fitsTank, true);
    assert.equal(spec.shipsPerBatch, ships);
    assert.deepEqual(spec.bank, { C: c, K: k, R: r });
    assert.equal(spec.carryR, r);
    const totalStored = (parseInt(c) + parseInt(k) + parseInt(r)) * 1e12;
    assert.ok(totalStored <= cap);
    for (const { egg, amount } of mission) {
      if (egg === 52) continue;
      const key = egg === 50 ? "C" : egg === 54 ? "K" : "R";
      assert.ok(parseInt(spec.bank[key]) * 1e12 >= amount * ships);
    }
  }
  const tiny = exhenBatchSpec(50e12);
  assert.equal(tiny.fitsTank, false);
  assert.equal(tiny.shipsPerBatch, 0);
});

test("full T4L inventory skips all ExHen launches and finishes faster with fewer shifts than a bare farm", () => {
  const fullRes = simulatePersonalPath(
    povPaths[0],
    0,
    makeFarm({ te: 180, inventory: FULL_T4L_INV }),
    { seedBase: 42, dayOfWeek: 4, trials: 3 },
  );
  const bareRes = simulatePersonalPath(
    povPaths[0],
    0,
    makeFarm({ te: 180, inventory: {} }),
    { seedBase: 42, dayOfWeek: 4, trials: 3 },
  );

  const fullExHens = fullRes.rows.reduce(
    (sum, r) =>
      sum + r.steps.reduce((n, s) => n + (s.flights?.[0]?.[1] ?? 0), 0),
    0,
  );
  assert.equal(fullExHens, 0);
  assert.equal(fullRes.rows.at(-1).to, 490);
  assert.ok(fullRes.remainingShifts < bareRes.remainingShifts);
  assert.ok(fullRes.totalDays < bareRes.totalDays);
});

test("dynamic targeting only targets missing artifacts and future ExHen runs assume a 500T tank with a note", () => {
  const onlyCompassInv = { ...FULL_T4L_INV };
  delete onlyCompassInv["27:3:3"];
  onlyCompassInv["27:3:1"] = 1;

  const res = simulatePersonalPath(
    povPaths[0],
    0,
    makeFarm({ te: 180, tank: 100e12, inventory: onlyCompassInv }),
    { seedBase: 7, dayOfWeek: 4, trials: 2 },
  );
  const flightSteps = res.rows.flatMap((r) => r.steps.filter((s) => s.flights));
  assert.ok(flightSteps.length > 0);
  for (const step of flightSteps) {
    assert.deepEqual(step.flights, [[9, 7]]);
    assert.equal(step.targetId, 27);
    assert.match(
      step.goal,
      /7 extended Henerprises · Target Interstellar Compass/,
    );
  }
  assert.ok(
    res.notes.some((n) =>
      /100T fuel tank — future ExHen stops assume a 500T tank/i.test(n),
    ),
  );

  // Full T4L farm needs 0 ExHens, so no 500T tank warning is emitted even on a 100T tank.
  const fullSmallTank = simulatePersonalPath(
    povPaths[0],
    0,
    makeFarm({ te: 180, tank: 100e12, inventory: FULL_T4L_INV }),
    { seedBase: 7, dayOfWeek: 4, trials: 1 },
  );
  assert.equal(
    fullSmallTank.notes.some((n) => /500T tank/i.test(n)),
    false,
  );

  // Explicit small-tank planning formats singular "1 ExHen" / "1 extended Henerprise" cleanly.
  const farm180 = makeFarm({
    te: 180,
    tank: 100e12,
    inventory: onlyCompassInv,
  });
  const p = buildPlayerProfile(farm180.pov, "pro", maxBuffs);
  const invMap = new Map(Object.entries(onlyCompassInv));
  const optIn100 = planCustomPost80({
    startTE: 180,
    delivered: farm180.pov.delivered,
    playstyleIndex: 0,
    playerProfile: p,
    inv: invMap,
    baseEarnings: buildBestEarnings(invMap, p),
    baseDelivery: buildBestDelivery(invMap, maxFarm, p),
    tank: 100e12,
    fuels: {},
    ftl: 60,
    maxShip: 10,
    craftLevel: 25,
    affordableShifts: 200,
    assumeFullTank: false,
  });
  for (const row of optIn100.rows) {
    assert.doesNotMatch(row.name, /\b1 ExHens\b/);
    for (const s of row.steps) {
      if (s.goal) assert.doesNotMatch(s.goal, /\b1 extended Henerprises\b/);
    }
  }
});

test("custom DP rows pass replayRow solvency, exact research labels, playstyle shift ordering, and UI rendering", () => {
  const farm120 = makeFarm({
    te: 120,
    inventory: {
      "0:3:2": 1,
      "6:3:2": 1,
      "12:2:3": 1,
      "23:3:1": 1,
      "33:2:0": 8,
      "24:2:2": 1,
      "27:2:1": 1,
      "8:2:2": 1,
      "21:3:2": 1,
      "36:1:0": 6,
      "1:1:0": 4,
    },
  });
  const general = simulatePersonalPath(povPaths[0], 0, farm120, {
    seedBase: 11,
    dayOfWeek: 4,
    trials: 2,
  });
  const lowShift = simulatePersonalPath(povPaths[2], 2, farm120, {
    seedBase: 11,
    dayOfWeek: 4,
    trials: 2,
  });
  assert.equal(general.rows.at(-1).to, 490);
  assert.equal(lowShift.rows.at(-1).to, 490);
  assert.ok(
    lowShift.remainingShifts < general.remainingShifts,
    `expected Low-shift (${lowShift.remainingShifts}) < General (${general.remainingShifts})`,
  );

  // Verify every custom row's research steps match researchLabel(state.commonResearch).
  const playerProfile = buildPlayerProfile(farm120.pov, "pro", maxBuffs);
  const plan = planCustomPost80({
    startTE: 120,
    delivered: farm120.pov.delivered,
    playstyleIndex: 0,
    playerProfile,
    inv: farm120.pov.inventory,
    tank: 500e12,
    fuels: {},
    ftl: 60,
    maxShip: 10,
    craftLevel: 25,
    affordableShifts: 200,
  });
  for (const row of plan.rows) {
    replayRow(row, 0, {
      startClock: 6,
      playerProfile,
      onAfterResearch(s, state) {
        assert.equal(s.goal, researchLabel(state.commonResearch));
      },
    });
  }

  // Hydrate & render custom rows cleanly through the My Path UI pipeline.
  const hydrated = hydrateRows(general);
  const html = renderPovRuns(hydrated);
  assert.match(html, /Craft toward/);
  assert.match(html, /→ 490 TE/);
});

test("bare inventory with 50T tank does not inherit endgame research/delivery performance", () => {
  const bareFarm = makeFarm({ te: 180, tank: 50e12, inventory: {} });
  const fullFarm = makeFarm({ te: 180, tank: 50e12, inventory: FULL_T4L_INV });
  const playerProfile = buildPlayerProfile(bareFarm.pov, "pro", maxBuffs);
  const fullInv = new Map(Object.entries(FULL_T4L_INV));

  const barePlan = planCustomPost80({
    startTE: 180,
    delivered: bareFarm.pov.delivered,
    playstyleIndex: 0,
    playerProfile,
    inv: {},
    baseEarnings: [],
    baseDelivery: [],
    tank: 50e12,
    fuels: {},
    ftl: 60,
    maxShip: 10,
    craftLevel: 25,
    affordableShifts: 200,
    assumeFullTank: false,
  });
  const fullPlan = planCustomPost80({
    startTE: 180,
    delivered: fullFarm.pov.delivered,
    playstyleIndex: 0,
    playerProfile,
    inv: fullInv,
    baseEarnings: buildBestEarnings(fullInv, playerProfile),
    baseDelivery: buildBestDelivery(fullInv, maxFarm, playerProfile),
    tank: 50e12,
    fuels: {},
    ftl: 60,
    maxShip: 10,
    craftLevel: 25,
    affordableShifts: 200,
    assumeFullTank: false,
  });

  assert.equal(barePlan.totalBatches, 0);
  assert.equal(fullPlan.totalBatches, 0);
  assert.ok(
    barePlan.rows[0].build.ceiling < fullPlan.rows[0].build.ceiling,
    `expected bare ceiling (${barePlan.rows[0].build.ceiling}) < full T4L ceiling (${fullPlan.rows[0].build.ceiling})`,
  );
});

test("tight shift budget selects an affordable delivery-only finish instead of an over-budget full-batch route", () => {
  const farm220 = makeFarm({ te: 220, tank: 500e12, inventory: {} });
  const playerProfile = buildPlayerProfile(farm220.pov, "pro", maxBuffs);
  // 10 shifts covers a single direct delivery-only finish, but not the full ExHen batch schedule.
  const tightPlan = planCustomPost80({
    startTE: 220,
    delivered: farm220.pov.delivered,
    playstyleIndex: 0,
    playerProfile,
    inv: {},
    baseEarnings: [],
    baseDelivery: [],
    tank: 500e12,
    fuels: {},
    ftl: 60,
    maxShip: 10,
    craftLevel: 25,
    affordableShifts: 10,
  });

  assert.ok(tightPlan.totalBatches > 0);
  const totalShifts = tightPlan.rows.reduce((n, r) => n + r.shifts, 0);
  assert.ok(
    totalShifts <= 10,
    `expected affordable finish (<= 10 shifts), got ${totalShifts} shifts`,
  );
  assert.equal(tightPlan.rows.at(-1).to, 490);
});

test("owning a higher-tier common artifact never hides a lower-tier legendary or slotted variant", () => {
  // Adding a T4 common Ankh (12:3:0) to a complete T4L+T3L inventory must keep deficit at 0.
  const withT4CAnkh = { ...FULL_T4L_INV, "12:3:0": 1 };
  const needsComplete = assessInventoryNeeds(withT4CAnkh, 0, 25);
  assert.equal(needsComplete.totalDeficit, 0);
  assert.equal(needsComplete.exhenShips, 0);
  assert.deepEqual(needsComplete.priorities, []);

  // Owning only a T4 common Ankh without T3L Ankh must still craft toward T3L Ankh.
  const onlyT4CAnkh = { ...FULL_T4L_INV, "12:3:0": 1 };
  delete onlyT4CAnkh["12:2:3"];
  const needsAnkh = assessInventoryNeeds(onlyT4CAnkh, 0, 25);
  assert.ok(
    needsAnkh.craftTargets.some(
      ([id, lvl, r]) => id === 12 && lvl === 2 && r === 3,
    ),
    "T4C Ankh should not satisfy the T3L Ankh craft target",
  );

  // Adding a T4C Brooch (0 slots) must not hide a T3E Brooch (2 slots).
  const t3eHolder = { ...FULL_T4L_INV, "21:2:2": 1 };
  delete t3eHolder["21:3:3"];
  const withT4CHolder = { ...t3eHolder, "21:3:0": 1 };
  assert.equal(
    assessInventoryNeeds(withT4CHolder, 0, 25).totalDeficit,
    assessInventoryNeeds(t3eHolder, 0, 25).totalDeficit,
  );
});

test("0 TE farms project early Defihent drops into post-80 planning instead of stalling with empty gear", () => {
  const zeroFarm = makeFarm({ te: 0, inventory: {}, craftLevel: 23 });
  const res = simulatePersonalPath(povPaths[0], 0, zeroFarm, {
    seedBase: 1,
    dayOfWeek: 4,
    trials: 2,
  });
  assert.equal(res.rows[0].from, 0);
  assert.equal(res.rows.at(-1).to, 490);
  // The first custom post-80 row must already launch ExHens using projected post-Defihent gear.
  const firstCustom = res.rows.find((r) => r.custom);
  assert.ok(firstCustom);
  assert.ok(
    firstCustom.batches > 0,
    `expected first post-80 row to launch ExHens, got batches=${firstCustom.batches}`,
  );
  assert.ok(
    firstCustom.build.ceiling > 33,
    `expected post-80 ceiling > 33 after Defihent projection, got ${firstCustom.build.ceiling}`,
  );
});

test("Low-shift 25 TE save with a T3 Totem uses a Corvette-only opening instead of repeating Chicken Heavies", () => {
  const low25 = makeFarm({
    te: 25,
    inventory: { "0:2:0": 1, "6:1:0": 1, "12:0:0": 1, "23:1:0": 1 },
    craftLevel: 23,
  });
  const res = simulatePersonalPath(povPaths[2], 2, low25, {
    seedBase: 1,
    dayOfWeek: 4,
    trials: 2,
  });
  const [first] = res.rows;
  assert.equal(first.earlyStage, "corvettes");
  assert.equal(
    first.steps.some((s) => s.flights?.some(([id]) => id === 2)),
    false,
    "should not repeat Chicken Heavies",
  );
  assert.equal(
    first.steps.some((s) => s.flights?.some(([id]) => id === 5)),
    true,
    "should launch Corvettes",
  );
  const [hydrated] = hydrateRows(res);
  assert.match(hydrated.name, /Totem|Corvettes/);
  assert.equal(res.rows.at(-1).to, 490);
});

test("60 TE farms keep Defihents with starter gear and skip straight to ExHens with strong gear", () => {
  const starter60 = makeFarm({
    te: 60,
    inventory: {
      "0:3:0": 1,
      "6:1:0": 1,
      "12:1:0": 1,
      "23:1:2": 1,
      "33:0:0": 2,
    },
    craftLevel: 23,
  });
  const strong60 = makeFarm({
    te: 60,
    inventory: {
      "0:3:3": 1,
      "6:3:2": 1,
      "12:2:3": 1,
      "23:3:2": 1,
      "33:2:0": 8,
      "24:3:2": 1,
      "27:3:1": 1,
      "8:3:2": 1,
      "21:3:2": 1,
      "36:1:0": 6,
      "1:1:0": 6,
    },
    craftLevel: 23,
  });
  const starterRes = simulatePersonalPath(povPaths[0], 0, starter60, {
    seedBase: 1,
    dayOfWeek: 4,
    trials: 2,
  });
  const strongRes = simulatePersonalPath(povPaths[0], 0, strong60, {
    seedBase: 1,
    dayOfWeek: 4,
    trials: 2,
  });

  assert.equal(starterRes.rows[0].templateIndex, 2); // keeps Defihents
  assert.equal(strongRes.rows[0].custom, true); // skips Defihents straight to custom ExHens
  assert.ok(strongRes.rows[0].batches > 0);
  assert.ok(strongRes.remainingShifts < starterRes.remainingShifts);
});

test("shared build optionsCache distinguishes stone tiers and types on identical artifacts", () => {
  const withStones = (keys, stoneKey) =>
    keys.map((k) => {
      const item = catalogMap.get(k);
      return {
        ...item,
        stones: Array(item.slots).fill(catalogMap.get(stoneKey)),
      };
    });
  const earnKeys = ["0:3:3", "6:3:3", "12:2:3", "23:3:3"];
  const delivKeys = ["24:3:3", "27:3:3", "8:3:3", "21:3:3"];
  const farm180 = makeFarm({ te: 180, inventory: FULL_T4L_INV });
  const playerProfile = buildPlayerProfile(farm180.pov, "pro", maxBuffs);
  const sharedCache = new Map();

  // Populate sharedCache with T2 stones first.
  const t2Plan = planCustomPost80({
    startTE: 180,
    delivered: farm180.pov.delivered,
    playstyleIndex: 0,
    playerProfile,
    inv: FULL_T4L_INV,
    baseEarnings: withStones(earnKeys, "33:0:0"),
    baseDelivery: withStones(delivKeys, "1:0:0"),
    tank: 500e12,
    fuels: {},
    ftl: 60,
    maxShip: 10,
    craftLevel: 25,
    affordableShifts: 200,
    optionsCache: sharedCache,
  });

  // Upgrade stones to T4 while keeping identical artifact keys and slot counts.
  const sharedT4 = planCustomPost80({
    startTE: 180,
    delivered: farm180.pov.delivered,
    playstyleIndex: 0,
    playerProfile,
    inv: FULL_T4L_INV,
    baseEarnings: withStones(earnKeys, "33:2:0"),
    baseDelivery: withStones(delivKeys, "1:2:0"),
    tank: 500e12,
    fuels: {},
    ftl: 60,
    maxShip: 10,
    craftLevel: 25,
    affordableShifts: 200,
    optionsCache: sharedCache,
  });
  const freshT4 = planCustomPost80({
    startTE: 180,
    delivered: farm180.pov.delivered,
    playstyleIndex: 0,
    playerProfile,
    inv: FULL_T4L_INV,
    baseEarnings: withStones(earnKeys, "33:2:0"),
    baseDelivery: withStones(delivKeys, "1:2:0"),
    tank: 500e12,
    fuels: {},
    ftl: 60,
    maxShip: 10,
    craftLevel: 25,
    affordableShifts: 200,
  });

  assert.deepEqual(
    sharedT4.rows.map((r) => [r.to, r.build.ceiling]),
    freshT4.rows.map((r) => [r.to, r.build.ceiling]),
  );
  assert.equal(sharedT4.estimatedDays, freshT4.estimatedDays);
  assert.ok(sharedT4.estimatedDays < t2Plan.estimatedDays);
});

test("allocatePersonalRows debits fully banked fuel stops from remaining tank stock", () => {
  const row = {
    from: 60,
    to: 80,
    perEgg: 16,
    steps: [
      { egg: "C", goal: "", fuel: "90T" },
      { egg: "K", goal: "", fuel: "90T" },
      { egg: "R", goal: "", fuel: "140T" },
      {
        egg: "H",
        goal: "Send 7 extended Henerprises",
        flights: [[9, 7]],
        finish: true,
      },
    ],
    route: "CKRH",
    shifts: 3,
  };
  const { rows, stock } = allocatePersonalRows(
    [row],
    { C: 0, I: 0, H: 0, R: 0, K: 0 },
    { C: 90e12, K: 100e12, R: 140e12, H: 50e12 },
  );
  assert.equal(rows[0].steps[0].fuel, undefined);
  assert.equal(rows[0].steps[0].banked, 90e12);
  assert.equal(rows[0].steps[2].fuel, undefined);
  assert.equal(rows[0].steps[2].banked, 140e12);
  assert.equal(stock.C, 0);
  assert.equal(stock.K, 10e12);
  assert.equal(stock.R, 0);
  assert.equal(stock.H, 0);
});

test("under-80 finalist selection returns a route that respects a tight shift budget", () => {
  // Find an SE balance that affords ~45 shifts from 40 prior shifts (enough for a lean
  // custom path skipping Defihents, but not enough for Defihents + full ExHen batches).
  const farm60 = makeFarm({
    te: 60,
    se: 1e14,
    inventory: {
      "0:3:3": 1,
      "6:3:2": 1,
      "12:2:3": 1,
      "23:3:2": 1,
      "33:2:0": 8,
      "24:3:2": 1,
      "27:3:1": 1,
      "8:3:2": 1,
      "21:3:2": 1,
      "36:1:0": 6,
      "1:1:0": 6,
    },
    craftLevel: 23,
  });
  const affordable = shiftBudget(farm60.se, farm60.pov.shifts).affordable;
  const res = simulatePersonalPath(povPaths[0], 0, farm60, {
    seedBase: 1,
    dayOfWeek: 4,
    trials: 2,
  });
  assert.equal(res.rows.at(-1).to, 490);
  assert.ok(
    res.remainingShifts <= affordable,
    `expected returned route shifts (${res.remainingShifts}) <= affordable (${affordable})`,
  );
  assert.equal(res.seSummary.canAffordAll, true);
});
