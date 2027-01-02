import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { normalize } from "../src/domain/profile.js";
import { guideProfile } from "../src/domain/guide-profile.js";
import { POV_FACTS, shiftBudget, curveMinutes } from "../src/domain/pov.js";
import {
  DEFAULT_CALENDAR,
  replayRow,
  researchAt,
  profile,
  farm as maxBuild,
  startClockForWeekday,
  waitToSale,
} from "../src/domain/pov-model.js";
import {
  PLAYSTYLES,
  hashSeed,
  normalizePlayerDelivered,
  resolveFirstRowCarry,
  personalRows,
  sliceRemainingRows,
  summarizeShiftRetention,
  simulatePersonalPath,
} from "../src/domain/pov-sim.js";
import {
  currentContext,
  withPurchases,
  launchOptions,
} from "../src/domain/pov-current.js";
import { renderCurrentAscension } from "../src/guides/render.js";
import { povPaths } from "../src/guides/content/pov-paths.js";
import completion from "../src/data/completion-facts.json" with { type: "json" };
import worker from "../build/worker.js";
import { POV_WORKER_VERSION } from "../build/pov-worker-version.js";
import { bootPage } from "./helpers/page.mjs";

const item = (name, level, rarity = 0, stones = [], quantity = 1) => ({
  quantity,
  artifact: { spec: { name, level, rarity }, stones },
});

const maxEpicList = completion.epic.map(({ id, max }) => ({ id, level: max }));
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

function makeGuideFarm(overrides = {}) {
  const te = overrides.te ?? 80;
  const perEgg = Math.floor(te / 5);
  const baseEggs = perEgg > 0 ? POV_FACTS.thresholds[perEgg - 1] : 0;
  return {
    name: "Synthetic Farm",
    pe: 180,
    se: 1e21,
    te,
    eb: 1e30,
    permit: "pro",
    epicDone: completion.epic.map((e) => e.id),
    tank: 500e12,
    loot: {
      ship: 10,
      stars: { 2: 3, 5: 4, 7: 5, 9: 8, 10: 8 },
      research: 10,
      ftl: 60,
    },
    gear: {},
    lifePct: 0,
    epicHatch: 20,
    calm: 20,
    contractors: 10,
    lab: 10,
    layingLevel: 20,
    active: null,
    buffs: maxBuffs,
    pov: {
      delivered: {
        C: baseEggs,
        I: baseEggs,
        H: baseEggs,
        R: baseEggs,
        K: baseEggs,
      },
      earned: [perEgg, perEgg, perEgg, perEgg, perEgg],
      shifts: 36,
      inventory: {
        "0:3:2": 1,
        "6:3:2": 1,
        "12:2:3": 1,
        "23:3:1": 1,
        "33:2:0": 8,
        "24:2:2": 1,
        "27:2:1": 1,
        "8:1:2": 1,
        "21:3:2": 1,
        "36:1:0": 6,
        "1:1:0": 4,
      },
      epic: maxEpicMap,
      hyperloop: true,
      craftLevel: 25,
      craftCounts: { "24:3:0": 120, "27:3:0": 90, "8:3:0": 150 },
      gold: 12e6,
    },
    ...overrides,
    ...(overrides.pov
      ? {
          pov: {
            delivered: {
              C: baseEggs,
              I: baseEggs,
              H: baseEggs,
              R: baseEggs,
              K: baseEggs,
            },
            earned: [perEgg, perEgg, perEgg, perEgg, perEgg],
            shifts: 36,
            inventory: {},
            epic: maxEpicMap,
            hyperloop: true,
            craftLevel: 25,
            craftCounts: {},
            gold: 12e6,
            ...overrides.pov,
          },
        }
      : {}),
  };
}

test("guideProfile extracts PoV deliveries in C/I/H/R/K order, Virtue inventory, crafting, and epic research", () => {
  const backup = {
    userName: "VirtueTester",
    game: {
      permitLevel: 1,
      hyperloopStation: true,
      eggsOfProphecy: 140,
      soulEggsD: 4.2e20,
      goldenEggsEarned: 8_500_000,
      goldenEggsSpent: 2_000_000,
      epicResearch: maxEpicList.map((r) =>
        r.id === "afx_mission_time"
          ? { id: r.id, level: 48 }
          : r.id === "afx_mission_capacity"
            ? { id: r.id, level: 7 }
            : r,
      ),
    },
    artifacts: { tankLevel: 7, craftingXp: 250_000_000 },
    virtue: {
      shiftCount: 41,
      // Order in game backup: [Curiosity, Integrity, Humility, Resilience, Kindness]
      eovEarned: [16, 15, 14, 17, 18],
      eggsDelivered: [1e17, 6e16, 3e16, 1.5e17, 2.2e17],
      afx: {
        // Virtue fuel tank slots 20-24 map to eggs 50-54 (index 23 = Resilience).
        tankFuels: Array.from({ length: 25 }, (_, idx) =>
          idx === 23 ? 140e12 : 0,
        ),
      },
    },
    artifactsDb: {
      inventoryItems: [item(0, 3, 3), item(33, 2, 0, [], 10)],
      artifactStatus: [
        { spec: { name: 24, level: 3, rarity: 0 }, count: 85 },
        { spec: { name: 8, level: 3, rarity: 0 }, count: 40 },
      ],
      virtueAfxDb: {
        inventoryItems: [
          item(0, 3, 2, [
            { name: 33, level: 2 },
            { name: 33, level: 2 },
          ]),
          item(33, 2, 0, [], 3),
          item(18, 2, 0, [], 25),
        ],
      },
      missionProgress: [
        { ship: 5, level: 4 },
        { ship: 9, level: 7 },
      ],
    },
  };
  const guide = guideProfile(normalize(backup));
  assert.equal(guide.te, 80);
  assert.deepEqual(guide.pov.delivered, {
    C: 1e17,
    I: 6e16,
    H: 3e16,
    R: 1.5e17,
    K: 2.2e17,
  });
  assert.deepEqual(guide.pov.earned, [16, 15, 14, 17, 18]);
  assert.equal(guide.pov.shifts, 41);
  assert.equal(guide.pov.tankFuels.R, 140e12);
  assert.equal(guide.pov.tankFuels.C, 0);
  // Slotted (2) + loose (3) = 5 T4 Lunar Stones, plus T4E Totem and 25 T3 Geodes; home T4L Totem excluded.
  assert.equal(guide.pov.inventory["0:3:2"], 1);
  assert.equal(guide.pov.inventory["33:2:0"], 5);
  assert.equal(guide.pov.inventory["18:2:0"], 25);
  assert.equal(guide.pov.inventory["0:3:3"], undefined);
  assert.equal(guide.pov.epic.afx_mission_time, 48);
  assert.equal(guide.pov.epic.afx_mission_capacity, 7);
  assert.equal(guide.pov.hyperloop, true);
  assert.equal(guide.pov.gold, 6_500_000);
  assert.equal(guide.pov.craftCounts["24:3:0"], 85);
  assert.equal(guide.pov.craftCounts["8:3:0"], 40);
  assert.ok(guide.pov.craftLevel >= 1);
});

test("active Virtue rates use the saved flock, capped offline time and an empty flock after a shift", () => {
  const backup = {
    game: { permitLevel: 1, epicResearch: maxEpicList },
    artifactsDb: { inventoryItems: [item(0, 3)] },
    virtue: {
      eovEarned: [10, 9, 9, 9, 9],
      eggsDelivered: [150e12, 150e12, 150e12, 149e12, 60e12],
    },
    farms: [
      {
        farmType: 2,
        eggType: 53,
        lastStepTime: 1000,
        habs: Array(4).fill(10),
        vehicles: Array(12).fill(6),
        commonResearch: researchAt(24),
        numChickens: 4e6,
        habPopulation: Array(4).fill(1e6),
        silosOwned: 5,
      },
    ],
  };
  const p = normalize(backup);
  const saved = guideProfile(p, 1000);
  assert.equal(saved.pov.current.egg, "R");
  const ctx = currentContext(saved.pov.current, profile, saved.te, 0, 6);
  assert.equal(ctx.stay.segments[0].population, 4e6);
  assert.equal(ctx.shift.segments[0].population, 0);
  assert.equal(normalizePlayerDelivered(saved).startTE, 48);
  const full = guideProfile(p, 1000 + 900 * 60);
  const later = guideProfile(p, 1000 + 86400);
  assert.deepEqual(full.pov.current, later.pov.current);
  assert.equal(normalizePlayerDelivered(later).startTE, 49);
  assert.equal(later.pov.delivered.R, 149e12);
});

function activeRun(egg = "R", build = {}) {
  return {
    egg,
    offlineEggs: 0,
    equipment: [],
    slots: 3,
    build: {
      ...maxBuild,
      eggId: 50 + "CIHRK".indexOf(egg),
      numChickens: 4e6,
      habPopulation: Array(4).fill(1e6),
      silosOwned: 6,
      cashEarned: 0,
      ...build,
    },
  };
}

test("current run can finish 490 with the saved flock, then a paid shift, or prestige now", () => {
  const last = POV_FACTS.thresholds.at(-1);
  const farm = makeGuideFarm({ te: 487 });
  farm.pov.earned = [98, 98, 97, 97, 97];
  farm.pov.delivered = {
    C: last,
    I: last,
    H: last,
    R: last - 1e14,
    K: last - 2e14,
  };
  farm.pov.current = activeRun();
  const run = () => simulatePersonalPath(povPaths[0], 0, farm, { trials: 1 });
  const result = run();
  assert.equal(result.pendingTE, 1);
  assert.equal(result.startTE, 488);
  assert.equal(result.current.to, 490);
  assert.deepEqual(
    result.current.steps.map((s) => s.egg),
    ["R", "K"],
  );
  assert.equal(result.remainingShifts, 1);
  assert.equal(result.seSummary.totalShifts, farm.pov.shifts + 1);
  assert.equal(
    result.totalDays,
    result.current.steps.reduce((n, s) => n + s.days, 0),
  );
  assert.equal(result.rows.length, 0);
  assert.equal(result.done, false);
  const html = renderCurrentAscension(result);
  assert.match(html, /Stay on Resilience/);
  assert.match(html, /Shift to Kindness/);
  assert.match(html, /Prestige to claim 3 TE/);
  farm.se = 1;
  assert.equal(run().current.shifts, 0);
  farm.se = 1e21;
  farm.pov.current = activeRun("R", { vehicles: [] });
  const immediate = run();
  assert.equal(immediate.current.days, 0);
  assert.equal(immediate.rows[0].from, 488);
  assert.match(renderCurrentAscension(immediate), /Prestige now/);
});

test("current upgrades respect the shop, wallet, Friday price and delivery time", () => {
  const build = {
    commonResearch: researchAt(24),
    cashEarned: 1e40,
    silosOwned: 1,
  };
  function plan(egg, changes = {}, day = 0, goal = 1e17) {
    const ctx = currentContext(
      activeRun(egg, { ...build, ...changes }),
      profile,
      46,
      0,
      day,
    );
    const minutes = curveMinutes(ctx.stay, goal);
    const option = {
      days: ctx.clock(ctx.build).days(minutes),
      steps: [{ shift: 0, egg, target: goal }],
    };
    const result = withPurchases(ctx, { [egg]: 0 }, option);
    assert.ok(result.days <= option.days);
    return result.steps[0].purchases ?? [];
  }
  const friday = plan("C");
  assert.ok(friday.length && friday.every((p) => p.sale));
  assert.ok(Math.abs(friday[0].price / plan("C", {}, 1)[0].price - 0.3) < 1e-8);
  assert.match(
    plan("I", { habs: Array(4).fill(10) })[0].name,
    /Chicken Universe/,
  );
  assert.match(plan("K", { vehicles: [1] })[0].name, /Transporter/);
  assert.equal(plan("R")[0].name, "Silo 3");
  assert.deepEqual(plan("R", { cashEarned: 0 }, 0, 1e5), []);
});

test("current launches respect slots, stored fuel, tank space and R carry", () => {
  const run = activeRun("H", { cashEarned: 1e40 });
  const ctx = currentContext(
    { ...run, capacity: 500e12, slots: 2 },
    profile,
    46,
    0,
    6,
  );
  const delivered = { C: 150e12, I: 150e12, H: 150e12, R: 60e12, K: 60e12 };
  const ships = [{ id: 9, max: 7, target: 27 }];
  const tank = { C: 175e12, K: 175e12, R: 140e12 };
  const options = launchOptions(ctx, delivered, tank, ships, 490);
  assert.deepEqual(
    options.map((o) => o.launch.count),
    [2, 7],
  );
  const delayed = launchOptions(
    { ...ctx, slots: 0, slotReturns: [1, 1] },
    delivered,
    tank,
    ships,
    490,
  );
  assert.ok(delayed[0].launch.wait > 0);
  assert.ok(
    Math.abs(delayed[0].days - options[0].days - delayed[0].launch.wait) < 1e-8,
  );
  assert.equal(options[1].tank.C, 0);
  assert.equal(options[1].tank.K, 0);
  assert.equal(options[0].tank.R, 100e12);
  assert.equal(options[1].tank.R, 0);
  assert.equal(options[1].launch.direct, 175e12);
  assert.equal(options[1].shifts, 0);
  assert.ok(options[1].days > options[0].days);
  assert.deepEqual(
    launchOptions({ ...ctx, slots: 0 }, delivered, tank, ships, 490),
    [],
  );
  assert.deepEqual(
    launchOptions(ctx, delivered, { I: 500e12 }, ships, 490),
    [],
  );
  const partial = launchOptions(
    ctx,
    delivered,
    { ...tank, R: 100e12 },
    ships,
    490,
  ).at(-1);
  assert.equal(partial.steps[0].bank, 40e12);
  assert.equal(partial.shifts, 2);
  assert.equal(partial.delivered.R, delivered.R);
  assert.equal(partial.tank.R, 0);
});

test("startClockForWeekday aligns Friday 70% research sales for all days of the week", () => {
  assert.equal(startClockForWeekday(5), 0);
  assert.equal(
    waitToSale(startClockForWeekday(5), DEFAULT_CALENDAR.research),
    0,
  );
  assert.equal(startClockForWeekday(4), 6);
  assert.equal(
    waitToSale(startClockForWeekday(4), DEFAULT_CALENDAR.research),
    1,
  );
  assert.equal(startClockForWeekday(6), 1);
  assert.equal(
    waitToSale(startClockForWeekday(6), DEFAULT_CALENDAR.research),
    6,
  );
  assert.equal(startClockForWeekday(0), 2);
  assert.equal(
    waitToSale(startClockForWeekday(0), DEFAULT_CALENDAR.research),
    5,
  );
});

test("row slicing skips completed runs, accounts for pending TE, and handles 490 TE completion", () => {
  const d4 = POV_FACTS.thresholds[3];
  const at20 = normalizePlayerDelivered(
    makeGuideFarm({
      te: 20,
      pov: {
        delivered: { C: d4, I: d4, H: d4, R: d4, K: d4 },
        earned: [4, 4, 4, 4, 4],
      },
    }),
  );
  const sliced20 = sliceRemainingRows(
    povPaths[0].rows,
    at20.delivered,
    at20.startTE,
  );
  assert.equal(sliced20[0].templateIndex, 1);
  assert.equal(sliced20[0].row.perEgg, 10);

  const d16 = POV_FACTS.thresholds[15];
  const pendingFarm = makeGuideFarm({
    te: 68,
    pov: {
      delivered: { C: d16, I: d16, H: d16, R: d16, K: d16 },
      earned: [14, 14, 13, 13, 14],
    },
  });
  const normPending = normalizePlayerDelivered(pendingFarm);
  assert.equal(normPending.claimedTE, 68);
  assert.equal(normPending.pendingTE, 12);
  assert.equal(normPending.startTE, 80);
  const sliced80 = sliceRemainingRows(
    povPaths[0].rows,
    normPending.delivered,
    normPending.startTE,
  );
  assert.equal(sliced80[0].row.from, 80);
  assert.equal(sliced80.at(-1).row.to, 490);

  const d98 = POV_FACTS.thresholds[97];
  const doneRes = simulatePersonalPath(
    povPaths[0],
    0,
    makeGuideFarm({
      te: 490,
      pov: {
        delivered: { C: d98, I: d98, H: d98, R: d98, K: d98 },
        earned: [98, 98, 98, 98, 98],
        shifts: 112,
      },
    }),
    {
      seedBase: hashSeed("EI0000000000000001|general"),
      dayOfWeek: 4,
      trials: 1,
    },
  );
  assert.equal(doneRes.done, true);
  assert.equal(doneRes.remainingShifts, 0);
  assert.deepEqual(doneRes.rows, []);
});

test("personalized simulation is deterministic, reflects Virtue inventory & SE retention, and handles weak accounts", () => {
  const farmStrong = makeGuideFarm({
    te: 220,
    se: 5e20,
    pov: {
      delivered: {
        C: POV_FACTS.thresholds[43],
        I: POV_FACTS.thresholds[43],
        H: POV_FACTS.thresholds[43],
        R: POV_FACTS.thresholds[43],
        K: POV_FACTS.thresholds[43],
      },
      earned: [44, 44, 44, 44, 44],
      shifts: 60,
      inventory: {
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
      },
      craftLevel: 28,
      gold: 20e6,
    },
  });
  const seedBase = hashSeed("EI0000000000000099|general");
  const a = simulatePersonalPath(povPaths[0], 0, farmStrong, {
    seedBase,
    dayOfWeek: 4,
    trials: 1,
  });
  const b = simulatePersonalPath(povPaths[0], 0, farmStrong, {
    seedBase,
    dayOfWeek: 4,
    trials: 1,
  });
  assert.deepEqual(
    a,
    b,
    "same EID + playstyle + weekday must be deterministic",
  );
  assert.equal(a.rows[0].from, 220);
  assert.equal(a.rows.at(-1).to, 490);
  assert.equal(a.notes.length, 0);

  const expectedAfter = shiftBudget(5e20, 60).points[a.remainingShifts - 1]
    .after;
  assert.ok(
    Math.abs(a.seSummary.retainedPct - (expectedAfter / 5e20) * 100) < 1e-9,
  );
  assert.equal(a.seSummary.priorShifts, 60);
  assert.equal(a.seSummary.totalShifts, 60 + a.remainingShifts);

  const farmBare = makeGuideFarm({
    te: 220,
    se: 5e20,
    pov: {
      delivered: farmStrong.pov.delivered,
      earned: farmStrong.pov.earned,
      shifts: 60,
      inventory: {},
      craftLevel: 15,
      gold: 500_000,
    },
  });
  const bare = simulatePersonalPath(povPaths[0], 0, farmBare, {
    seedBase,
    dayOfWeek: 4,
    trials: 1,
  });
  assert.ok(
    bare.totalDays > a.totalDays,
    `expected bare inventory (${bare.totalDays.toFixed(1)}d) > strong inventory (${a.totalDays.toFixed(1)}d)`,
  );
  assert.ok(bare.notes.some((n) => /Low GE/i.test(n)));

  const zeroSe = summarizeShiftRetention(0, 10, 50);
  assert.equal(zeroSe.retainedPct, null);
  assert.equal(zeroSe.canAffordAll, false);
  const tinySe = summarizeShiftRetention(1e12, 100, 100);
  assert.equal(tinySe.canAffordAll, false);
  assert.ok(tinySe.affordable < 100);
});

test("worker serves /guide-data/pov-sim-worker.js with nosniff + ETag, and bundle runs in worker sandbox", async () => {
  const res = await worker.fetch(
    new Request("https://example.test/guide-data/pov-sim-worker.js"),
  );
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /text\/javascript/);
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("cache-control"), "no-cache");
  const etag = res.headers.get("etag");
  assert.ok(etag);
  const versioned = await worker.fetch(
    new Request(
      `https://example.test/guide-data/pov-sim-worker.js?v=${POV_WORKER_VERSION}`,
    ),
  );
  assert.equal(versioned.status, 200);
  assert.equal(
    versioned.headers.get("cache-control"),
    "public, max-age=31536000, immutable",
  );
  const cached = await worker.fetch(
    new Request("https://example.test/guide-data/pov-sim-worker.js", {
      headers: { "if-none-match": etag },
    }),
  );
  assert.equal(cached.status, 304);

  const code = readFileSync("build/pov-sim-worker.js", "utf8");
  const messages = [];
  const sandbox = {
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Map,
    Set,
    BigInt,
    Date,
    Error,
    TypeError,
    RangeError,
    RegExp,
    JSON,
    Infinity,
    NaN,
    isFinite,
    isNaN,
    parseInt,
    parseFloat,
    postMessage(msg) {
      messages.push(msg);
    },
  };
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox);
  assert.equal(typeof sandbox.onmessage, "function");

  const farm260 = makeGuideFarm({
    te: 260,
    pov: {
      delivered: {
        C: POV_FACTS.thresholds[51],
        I: POV_FACTS.thresholds[51],
        H: POV_FACTS.thresholds[51],
        R: POV_FACTS.thresholds[51],
        K: POV_FACTS.thresholds[51],
      },
      earned: [52, 52, 52, 52, 52],
      shifts: 80,
      inventory: {
        "0:3:2": 1,
        "6:3:3": 1,
        "12:2:3": 1,
        "23:3:2": 1,
        "33:2:0": 10,
        "24:3:2": 1,
        "27:3:2": 1,
        "8:3:2": 1,
        "21:3:3": 1,
        "36:2:0": 8,
        "1:2:0": 8,
      },
    },
  });
  sandbox.onmessage({
    data: {
      requestId: 7,
      farm: farm260,
      playstyle: "general",
      seedBase: hashSeed("EI0000000000000007|general"),
      dayOfWeek: 4,
      trials: 1,
    },
  });
  const progressMsgs = messages.filter((m) => m.type === "progress");
  const resultMsg = messages.find((m) => m.type === "result");
  assert.equal(progressMsgs.length, 1);
  assert.ok(resultMsg);
  assert.equal(resultMsg.requestId, 7);
  assert.equal(resultMsg.result.rows[0].from, 260);
  assert.equal(resultMsg.result.rows.at(-1).to, 490);
});

test("uneven delivery progress trims only completed delivery stops and keeps shift numbers aligned", () => {
  const path = povPaths[0];
  const f = makeGuideFarm({ te: 489 });
  f.pov.earned = [98, 98, 98, 98, 97];
  const result = simulatePersonalPath(path, 0, f, { trials: 1 });
  const [row] = result.rows;
  assert.equal(row.to, 490);
  assert.equal(row.route, "CRIKCKHK");
  assert.equal(result.remainingShifts, path.rows.at(-1).shifts - 3);
  assert.equal(row.steps.at(-2).goal, "Equip delivery set");
  const [first] = personalRows([path.rows[0]], { R: 70e9 }, {});
  assert.equal(
    first.steps.some((s) => s.goal === "Deliver"),
    false,
  );
  const stage = path.rows[3];
  const [early] = personalRows([stage], { K: 1e21, R: 1e21 }, { R: 140e12 });
  assert.equal(early.steps.at(-1).fuel, "140T");
  assert.equal(early.shifts, stage.shifts - 1);
  assert.equal(early.steps.filter((s) => s.flights).length, stage.batches);
});

test("tank balances reduce only outstanding fuel and are spent once across ascensions", () => {
  const template = povPaths[0].rows.slice(1, 4);
  const stock = { I: 225e9, C: 105e12, K: 10e12, H: 1e12 };
  const [corvettes, defihents, hens] = personalRows(template, {}, stock);
  assert.equal(corvettes.steps.find((s) => s.banked).fuel, undefined);
  assert.equal(corvettes.steps.at(-1).bankedH, 900e9);
  assert.equal(defihents.steps.find((s) => s.flights).bankedH, 100e9);
  assert.equal(
    defihents.steps.find((s) => s.egg === "K" && s.banked).fuel,
    "80T",
  );
  assert.equal(hens.steps.find((s) => s.egg === "C" && s.banked).fuel, "160T");
  assert.equal(
    hens.steps.filter((s) => s.egg === "C" && s.fuel === "175T").length,
    2,
  );
  assert.equal(stock.C, 105e12);
});

test("first remaining ascension accounts for empty, partial, and banked Virtue R fuel", () => {
  const shippingRow = povPaths[0].rows.at(-2);
  assert.equal(shippingRow.carry, "140T");

  const emptyAdj = resolveFirstRowCarry(shippingRow, 0);
  assert.equal(emptyAdj.adjusted, true);
  assert.equal(emptyAdj.row.shifts, shippingRow.shifts + 1);
  assert.equal(emptyAdj.row.carry, undefined);
  const firstHEmpty = emptyAdj.row.steps.findIndex((s) => s.egg === "H");
  assert.deepEqual(emptyAdj.row.steps[firstHEmpty - 1], {
    egg: "R",
    goal: "",
    fuel: "140T",
  });

  const partialAdj = resolveFirstRowCarry(shippingRow, 60e12);
  assert.equal(partialAdj.adjusted, true);
  assert.equal(partialAdj.row.shifts, shippingRow.shifts + 1);
  const firstHPartial = partialAdj.row.steps.findIndex((s) => s.egg === "H");
  assert.deepEqual(partialAdj.row.steps[firstHPartial - 1], {
    egg: "R",
    goal: "",
    fuel: "80T",
  });

  const fullAdj = resolveFirstRowCarry(shippingRow, 140e12);
  assert.equal(fullAdj.adjusted, true);
  assert.equal(fullAdj.row.shifts, shippingRow.shifts);
  assert.equal(fullAdj.row.carry, "140T");

  const previous = povPaths[0].rows.find((r) => r.to === shippingRow.from);
  const bankedReplay = replayRow(shippingRow, 0, {
    startClock: 6,
    earningsGear: previous.next,
    priorDeliveryGear: previous.gear,
    rowDeliveryGear: shippingRow.gear,
  });
  const emptyReplay = replayRow(emptyAdj.row, 0, {
    startClock: 6,
    earningsGear: previous.next,
    priorDeliveryGear: previous.gear,
    rowDeliveryGear: shippingRow.gear,
  });
  assert.ok(emptyReplay.fueling > bankedReplay.fueling);
  assert.ok(emptyReplay.days > bankedReplay.days);
});

test("unsupported Standard Permit and un-unlocked home ship accounts are flagged instead of rendering mismatched stops", () => {
  const stdRes = simulatePersonalPath(
    povPaths[0],
    0,
    makeGuideFarm({ te: 20, permit: "standard" }),
    { seedBase: 1, dayOfWeek: 4, trials: 1 },
  );
  assert.match(stdRes.unsupported, /Pro Permit/i);
  assert.deepEqual(stdRes.rows, []);

  const lockedShipRes = simulatePersonalPath(
    povPaths[0],
    0,
    makeGuideFarm({
      te: 80,
      loot: { ship: 7, stars: { 2: 3, 5: 4, 7: 5 }, research: 10, ftl: 60 },
    }),
    { seedBase: 1, dayOfWeek: 4, trials: 1 },
  );
  assert.match(lockedShipRes.unsupported, /Unlock Henerprise/i);
  assert.deepEqual(lockedShipRes.rows, []);
});

test("My path UI prompts when disconnected, renders resolved fuel stops, and switches playstyles", async () => {
  const guideFarm = makeGuideFarm({
    te: 265,
    se: 1e21,
    pov: {
      delivered: {
        C: POV_FACTS.thresholds[52],
        I: POV_FACTS.thresholds[52],
        H: POV_FACTS.thresholds[52],
        R: POV_FACTS.thresholds[52],
        K: POV_FACTS.thresholds[52],
      },
      earned: [53, 53, 53, 53, 53],
      shifts: 75,
      tankFuels: { C: 0, I: 0, H: 0, R: 0, K: 0 },
      inventory: {
        "0:3:2": 1,
        "6:3:3": 1,
        "12:2:3": 1,
        "23:3:2": 1,
        "33:2:0": 10,
        "24:3:2": 1,
        "27:3:2": 1,
        "8:3:2": 1,
        "21:3:3": 1,
        "36:2:0": 8,
        "1:2:0": 8,
      },
      gold: 800_000,
    },
  });

  const fetchImpl = async (url) => {
    const path = String(url);
    if (path.endsWith("/api/tracking"))
      return Response.json({ available: true, enabled: false, known: false });
    if (path.endsWith("/api/profile"))
      return Response.json({
        guide: guideFarm,
        tracking: { available: true, enabled: false, known: false },
      });
    return Response.json({});
  };

  const win = await bootPage("/guides/pov-routes", { fetchImpl });
  let workerRuns = 0;

  class InlineSimWorker {
    constructor(url) {
      assert.equal(
        url,
        `/guide-data/pov-sim-worker.js?v=${POV_WORKER_VERSION}`,
      );
      this.terminated = false;
    }
    postMessage(data) {
      workerRuns++;
      queueMicrotask(() => {
        if (this.terminated) return;
        const idx = Math.max(0, PLAYSTYLES.indexOf(data.playstyle));
        const result = simulatePersonalPath(povPaths[idx], idx, data.farm, {
          seedBase: data.seedBase,
          dayOfWeek: data.dayOfWeek,
          trials: 1,
        });
        this.onmessage?.({
          data: { type: "result", requestId: data.requestId, result },
        });
      });
    }
    terminate() {
      this.terminated = true;
    }
  }

  try {
    const doc = win.document;
    win.Worker = InlineSimWorker;
    const myPath = doc.getElementById("route-my-path");
    assert.ok(myPath);
    assert.ok(myPath.querySelector("[data-farm-connect]"));

    myPath.querySelector("[data-farm-connect]").click();
    const input = doc.getElementById("guide-eid");
    input.value = "EI0000000000000042";
    input.dispatchEvent(new win.Event("input", { bubbles: true }));
    await new Promise(setImmediate);
    doc.getElementById("guide-load").click();

    for (
      let i = 0;
      i < 40 && !doc.querySelector("#route-my-path .g-run");
      i++
    ) {
      await new Promise((r) => setTimeout(r, 15));
    }

    assert.equal(workerRuns, 1);
    const updatedMyPath = doc.getElementById("route-my-path");
    assert.equal(updatedMyPath.open, true);
    const generalRuns = [...updatedMyPath.querySelectorAll(".g-run")];
    assert.equal(generalRuns.length, 2);
    assert.match(
      generalRuns[0].querySelector(".g-stops").textContent,
      /Bank 140T/,
    );
    assert.equal(
      doc.querySelector("[data-my-path-summary]").textContent,
      "From 265 TE · General",
    );

    updatedMyPath
      .querySelector('button[data-my-path-style="low-shift"]')
      .click();
    for (
      let i = 0;
      i < 40 &&
      doc.querySelector("[data-my-path-summary]").textContent !==
        "From 265 TE · Low-shift";
      i++
    ) {
      await new Promise((r) => setTimeout(r, 15));
    }
    assert.equal(workerRuns, 2);
  } finally {
    await win.happyDOM.close();
  }
});
