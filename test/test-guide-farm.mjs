import shop from "../src/data/pov-shop-facts.json" with { type: "json" };
import prices from "../src/data/enlightenment-prices.json" with { type: "json" };
import assert from "node:assert/strict";
import { test } from "node:test";
import { normalize } from "../src/domain/profile.js";
import { guideProfile } from "../src/domain/guide-profile.js";
import { enlightenmentRun } from "../src/domain/enlightenment-run.js";
import { FARM_FACTS } from "../src/domain/farm.js";
import { earningsBonus } from "../src/domain/shared.js";
import {
  diamondDefaults,
  diamondEstimate,
  runEstimate,
  guideSetup,
  plannedGear,
  nextPurchase,
} from "../src/guides/diamond.js";

const item = (name, level, rarity = 0, stones = []) => ({
  quantity: 1,
  artifact: { spec: { name, level, rarity }, stones },
});
const looseClarityCount = (state) =>
  plannedGear(state).reduce((n, [, gear]) => n + gear.added, 0);
const setup = { ...diamondDefaults, baseEB: "23s" };
const estimate = (s) => runEstimate(s, diamondEstimate(s).eb);

test("research is bought progressively and hatchery speed reflects Light, Calm, Life, and TE", () => {
  const run = estimate(setup);
  assert.ok(run.diamond.neural > run.platinum.neural);
  assert.ok(run.diamond.neural <= 30);
  assert.ok(run.platinum.minutes > 1e9 / run.platinum.rate);
  assert.ok(run.diamond.minutes > 1e10 / run.diamond.rate);
  const dim = { ...setup, light: "T3" };
  assert.equal(diamondEstimate(dim).eb, 10 * diamondEstimate(setup).eb);
  assert.ok(estimate(dim).diamond.neural < run.diamond.neural);
  assert.ok(
    estimate({ ...setup, calm: 0 }).diamond.minutes > run.diamond.minutes * 2,
  );
  for (const input of [
    { te: 30 },
    { lifePct: 8.16 },
    { chalice: "T4L@2" },
    { hatchPct: 10.25 },
  ]) {
    assert.ok(
      estimate({ ...setup, ...input }).diamond.minutes < run.diamond.minutes,
    );
  }
  assert.equal(estimate({ ...setup, population: "2B" }).platinum.already, true);
  assert.equal(estimate({ ...setup, baseEB: "invalid" }), null);
});

test("a fully researched active run has the exact four-hab away rate and time remaining", () => {
  const levels = Object.fromEntries(
    FARM_FACTS.hatchery.map((r) => [r.id, r.maxLevel]),
  );
  const { platinum, diamond } = enlightenmentRun({
    levels,
    eb: 1e24,
    earningGear: 1,
    researchCost: 1,
    te: 0,
    epicHatch: 20,
    calm: 20,
    hatchGear: 1,
    hatchEggs: 1,
    population: 5e9,
  });
  assert.equal(platinum.already, true);
  assert.equal(diamond.neural, 30);
  assert.equal(diamond.rate, 7440 * 3 * 4);
  assert.ok(Math.abs(diamond.minutes - 5e9 / diamond.rate) < 1e-5);
});

test("guide projection preserves base EB, reallocates Clarity and excludes Virtue", () => {
  const p = normalize({
    game: {
      permitLevel: 1,
      eggsOfProphecy: 158,
      soulEggsD: 3.1e17,
      epicResearch: [
        { id: "afx_mission_capacity", level: 6 },
        { id: "afx_mission_time", level: 42 },
        { id: "int_hatch_calm", level: 20 },
      ],
    },
    virtue: { eovEarned: [10, 11] },
    artifacts: { tankLevel: 4 },
    artifactsDb: {
      inventoryItems: [
        item(5, 2, 1, [{ name: 38, level: 2 }]),
        item(8, 3, 2),
        item(40, 1),
        item(0, 3, 2),
        item(9, 3, 2, [{ name: 40, level: 0 }]),
      ],
      virtueAfxDb: { inventoryItems: [item(5, 3, 3), item(40, 2)] },
      missionProgress: [
        { ship: 9, level: 3 },
        { ship: 10, level: 2 },
      ],
    },
    farms: [
      {
        eggType: 19,
        farmType: 2,
        numChickens: 1.3e9,
        commonResearch: [{ id: "neural_linking", level: 26 }],
      },
    ],
  });
  const guide = guideProfile(p),
    s = { ...diamondDefaults, ...guideSetup(guide) };
  assert.equal(s.light, "T3R");
  assert.equal(s.chalice, "T4E@0");
  assert.equal(s.totem, "T4E@0");
  assert.equal(s.lifePct, 4);
  assert.equal(s.te, 21);
  assert.equal(s.actualEB, earningsBonus(p));
  assert.equal(s.clarity, "saved");
  assert.equal(diamondEstimate(s).wd, 7);
  assert.equal(s.population, "1300000000");
  assert.equal(estimate(s).platinum.already, true);
  assert.ok(estimate(s).diamond.neural >= 26);
  assert.equal(guide.tank, 200e12);
  assert.deepEqual(guide.epicDone, ["int_hatch_calm"]);
  assert.deepEqual(guide.loot, {
    ship: 10,
    stars: { 9: 3, 10: 2 },
    research: 6,
    ftl: 42,
  });
});

const t3 = { name: 40, level: 1 };
const farmGear = (permitLevel, ...inventoryItems) =>
  guideProfile(
    normalize({ game: { permitLevel }, artifactsDb: { inventoryItems } }),
  );
test("Standard Permit reserves Clarity only for selected artifacts and swaps the Chalice for growth", () => {
  const profile = farmGear(
    0,
    item(5, 3),
    item(0, 3, 2, [t3, t3]),
    item(6, 3, 2),
    item(9, 3, 2),
    item(23, 3, 2),
    { ...item(40, 1), quantity: 2 },
  );
  assert.equal(profile.gear.cube.added, 1);
  assert.equal(profile.gear.necklace.clarity, 0);
  assert.equal(profile.gear.chalice.added, 1);
  const gear = farmGear(
    0,
    item(5, 2, 1, [{ name: 38, level: 2 }]),
    item(0, 3, 2, [t3, t3]),
    item(9, 3, 2, [t3, t3]),
  );
  const state = { ...setup, ...guideSetup(gear), actualEB: 1e30 };
  assert.equal(state.standard, true);
  assert.equal(state.chalice, "T4E");
  assert.equal(state.lifePct, 0);
  const withoutLight = { ...state, light: "none" };
  assert.deepEqual(estimate(state), estimate(withoutLight));
  assert.ok(diamondEstimate(state).eb < diamondEstimate(withoutLight).eb);
  const standard = { ...setup, standard: true };
  assert.deepEqual(
    diamondEstimate(standard),
    diamondEstimate({ ...standard, chalice: "none" }),
  );
  assert.ok(
    estimate(state).diamond.rate >
      estimate({ ...state, chalice: "none" }).diamond.rate,
  );
});

test("loose Clarity counts follow the mode and current gear", () => {
  const profile = farmGear(1, item(8, 3, 2), item(9, 3, 2), {
    ...item(40, 1),
    quantity: 4,
  });
  const state = { ...setup, ...guideSetup(profile), advanced: false };
  assert.equal(looseClarityCount(state), 2);
  state.advanced = true;
  assert.equal(looseClarityCount(state), 4);
  state.clarity = "T4";
  assert.equal(looseClarityCount(state), 2);
  state.chalice = "none";
  assert.equal(looseClarityCount(state), 0);
});

test("zero EB and an empty or decimal zero population start at zero", () => {
  const run = estimate({
    ...setup,
    actualEB: 0,
    baseEB: "0",
    population: "0.0",
  });
  assert.ok(run);
  assert.deepEqual(run, estimate({ ...setup, baseEB: "0", population: "" }));
  assert.notDeepEqual(run, estimate({ ...setup, baseEB: "", population: "" }));
});

test("a T4L with occupied sockets can use Clarity from an unused T2E, without double spending", () => {
  const life = { name: 38, level: 2 };
  const farm = farmGear(
    1,
    item(8, 1, 2, [t3, t3]),
    item(8, 3, 3, [life, life, life]),
    item(0, 3, 2),
  );
  const state = { ...setup, ...guideSetup(farm) };
  assert.equal(state.endGusset, "t4l");
  assert.deepEqual(farm.gear.endGusset.stones, ["T3", "T3"]);
  assert.equal(farm.gear.endGusset.moved, 2);
  assert.equal(farm.gear.endGusset.clarity, 1);
  assert.equal(state.clarity, "saved");
  assert.equal(diamondEstimate(state).capacity, 7.56 * 1.25);
  assert.equal(state.totem, "T4E@0");
  assert.equal(looseClarityCount(state), 0);
  const empty = farmGear(1, item(8, 3, 3), item(9, 3, 2, [life, life]));
  const inactive = { ...setup, ...guideSetup(empty) };
  assert.equal(inactive.endGusset, "t4l");
  assert.equal(diamondEstimate(inactive).capacity, 7.56);
  const loose = farmGear(
    1,
    item(8, 3, 3, [t3]),
    item(8, 1, 2, [t3, t3]),
    { ...item(40, 1), quantity: 2 },
    item(0, 3, 2),
  );
  assert.equal(loose.gear.endGusset.added, 2);
  assert.equal(loose.gear.endGusset.moved, 0);
  assert.equal(loose.gear.totem.clarity, 1);
});

test("a rearranged inventory yields the same run, even with full sockets on every legendary", () => {
  const life = { name: 38, level: 2 },
    other = { name: 39, level: 1 };
  const ids = [0, 5, 6, 8, 9, 23];
  const fitted = farmGear(
    1,
    ...ids.map((id) => item(id, 3, 3, [other, other, other])),
    ...ids.filter((id) => id !== 5).map((id) => item(id, 3, 2, [t3, t3])),
    item(5, 2, 1, [t3]),
    item(9, 1, 2, [t3, t3]),
    item(8, 1, 2, [t3, t3]),
    item(6, 3, 3, [life, life, life]),
  );
  const loose = farmGear(
    1,
    ...ids.map((id) => item(id, 3, 3)),
    { ...item(40, 1), quantity: 15 },
    { ...item(38, 2), quantity: 3 },
  );
  const a = { ...setup, ...guideSetup(fitted) },
    b = { ...setup, ...guideSetup(loose) };
  assert.deepEqual(a.savedChoices, b.savedChoices);
  assert.equal(a.lifePct, 12.49);
  assert.equal(a.lifePct, b.lifePct);
  assert.deepEqual(estimate(a), estimate(b));
  assert.deepEqual(diamondEstimate(a), diamondEstimate(b));
  for (const [key, host] of Object.entries(fitted.gear)) {
    assert.equal(host.code, "T4L");
    assert.equal(host.stones.length + host.life.length, 3);
    assert.deepEqual(host.stones, loose.gear[key].stones);
    assert.deepEqual(host.life, loose.gear[key].life);
  }
  assert.equal(fitted.gear.light.lifeMoved, 3);
  assert.equal(loose.gear.light.lifeAdded, 3);
  assert.equal(fitted.gear.cube.moved, 3);
  assert.equal(loose.gear.cube.added, 3);
});
test("inventory budget includes other families, stack quantities and carried Life scaled by Clarity", () => {
  const life = { name: 38, level: 2 };
  const farm = farmGear(1, item(0, 3, 3), item(9, 3, 3), {
    ...item(6, 3, 2, [t3, life]),
    quantity: 3,
  });
  const hosts = Object.values(farm.gear);
  assert.equal(hosts.flatMap((a) => a.stones).length, 3);
  assert.equal(hosts.flatMap((a) => a.life).length, 3);
  assert.equal(farm.lifePct, 6.12);
  assert.equal(farm.gear.necklace.moved, 0);
  assert.equal(farm.gear.necklace.lifeMoved, 0);
  assert.equal(farm.gear.totem.clarity, 0.5);
  assert.equal(farm.gear.chalice.clarity, 0.5);
});
test("inactive Chalice never displaces the second earner on Standard", () => {
  const farm = farmGear(0, item(5, 3), item(0, 3, 3, [t3]), item(9, 3, 3));
  const s = { ...setup, ...guideSetup(farm) };
  assert.equal(s.chalice, "T4L@0");
  assert.deepEqual(estimate(s), estimate({ ...s, chalice: "none" }));
});
test("the Gusset leaves high-tier Clarity for earnings once four habs fit Diamond", () => {
  const farm = farmGear(
    1,
    item(8, 3, 3),
    item(0, 3, 3),
    { ...item(40, 1), quantity: 3 },
    item(40, 2),
  );
  assert.deepEqual(farm.gear.endGusset.stones, ["T3", "T3", "T3"]);
  assert.deepEqual(farm.gear.totem.stones, ["T4"]);
  assert.equal(diamondEstimate({ ...setup, ...guideSetup(farm) }).wd, 0);
});

test("loose and slotted stones on unrelated hosts are available exactly once, even with duplicate gear", () => {
  const life = { name: 38, level: 2 };
  const p = normalize({
    game: { permitLevel: 1 },
    artifactsDb: {
      inventoryItems: [
        item(21, 3, 3, [t3, life, life]),
        item(0, 3, 3),
        item(0, 3, 3, [t3]),
        item(5, 3, 3),
        item(40, 1),
      ],
      virtueAfxDb: {
        inventoryItems: [item(21, 3, 3, [t3, t3, t3]), item(38, 2)],
      },
    },
  });
  const before = structuredClone(p.items);
  const { gear, lifePct } = guideProfile(p);
  assert.deepEqual(p.items, before);
  assert.deepEqual(gear.totem.stones, ["T3", "T3", "T3"]);
  assert.equal(gear.totem.added, 1);
  assert.equal(gear.totem.moved, 1);
  assert.deepEqual(gear.light.life, ["T4", "T4"]);
  assert.equal(gear.light.lifeMoved, 2);
  assert.equal(lifePct, 8.16);
});

test("a second socket wins only when the available Clarity beats a higher-tier Necklace", () => {
  const necklaces = [item(6, 3, 1), item(6, 2, 2)];
  const select = (...inventory) =>
    farmGear(1, ...necklaces, ...inventory).gear.necklace;
  assert.equal(select(item(40, 1)).code, "T4R");
  assert.equal(select(item(40, 2), item(40, 1)).code, "T4R");
  const pair = { ...item(40, 1), quantity: 2 };
  const better = select(pair);
  assert.equal(better.code, "T3E");
  assert.equal(better.clarity, 1);
  assert.equal(select(pair, item(0, 3, 2)).code, "T4R");
  const standard = farmGear(0, item(0, 3, 1), item(5, 0), ...necklaces, {
    ...item(40, 1),
    quantity: 3,
  });
  assert.equal(standard.gear.necklace.code, "T3E");
  assert.equal(standard.gear.necklace.clarity, 1);
});

test("Diamond pricing scales with earnings and accounts for growth and capacity", () => {
  const base = diamondEstimate(diamondDefaults);
  assert.equal(base.delay, null);
  assert.equal(base.wd, 5);
  assert.ok(base.eb > 35 && base.eb < 42);
  const change = (patch) => diamondEstimate({ ...diamondDefaults, ...patch });
  assert.ok(Math.abs(base.eb / change({ away: "both" }).eb - 6) < 1e-10);
  assert.ok(
    Math.abs(change({ necklace: "T4R" }).eb / base.eb - 2.5 / 1.625) < 1e-10,
  );
  assert.ok(change({ cube: "T4L" }).eb < base.eb);
  assert.ok(change({ te: 50 }).eb > base.eb);
  assert.ok(change({ chalice: "none" }).eb < base.eb);
  const noWD = change({ endGusset: "t4l" });
  assert.equal(noWD.wd, 0);
  assert.ok(noWD.eb > 0);
  assert.equal(change({ endGusset: "t4l", contractors: 11 }).eb, noWD.eb);
  assert.equal(
    change({ endGusset: "t4l", contractors: -1 }).eb,
    change({ endGusset: "t4l", contractors: 0 }).eb,
  );
  assert.ok(change({ endGusset: "t4l", pegg: 4 }).eb < noWD.eb);
  assert.ok(change({ endGusset: "t4l", buffs: { 8: 0.6 } }).eb < noWD.eb);
  for (const endGusset of ["t4l", "t4e", "t2e", "t3r", "none"]) {
    const target = change({ endGusset }).eb * 1e21;
    assert.equal(change({ endGusset, actualEB: target }).delay, 0);
    const delay = change({ endGusset, actualEB: target * 0.9 }).delay;
    assert.ok(delay > 0 && Number.isFinite(delay));
  }
});

test("full saved habs keep earning until the Friday WD purchase", () => {
  const active = {
    population: 7.56e9 * 1.22 * 1.08,
    universes: 4,
    cash: 1e60,
    levels: { wormhole_dampening: 4 },
  };
  const state = { ...setup, population: String(active.population), active };
  const friday = new Date("2026-01-02T00:00Z");
  const thursday = new Date("2026-01-01T12:00Z");
  assert.equal(diamondEstimate(state, friday).delay, 0);
  assert.equal(diamondEstimate(state, thursday).delay, 720);
  assert.equal(
    diamondEstimate(
      { ...state, active: { ...active, levels: { wormhole_dampening: 5 } } },
      thursday,
    ).delay,
    0,
  );
  const unfunded = diamondEstimate(
    { ...state, active: { ...active, cash: 0 } },
    friday,
  );
  assert.ok(unfunded.delay > 0 && Number.isFinite(unfunded.delay));
  assert.equal(unfunded.eb, diamondEstimate(setup).eb);
});

test("a saved farm can reserve its cash for the final WD level", () => {
  const levels = Object.fromEntries(
    shop.research.map((row) => [row.id, row.prices.length]),
  );
  Object.assign(levels, {
    wormhole_dampening: 4,
    multi_layering: 0,
    eggsistor: 0,
    neural_linking: 0,
    timeline_splicing: 0,
  });
  const population = 7.56e9 * 1.22 * 1.08;
  const cost = prices.research.wormhole_dampening[4] * 0.3 * 0.5 * 0.45;
  function estimateBalance(fraction) {
    const active = { population, universes: 4, cash: fraction * cost, levels };
    return diamondEstimate(
      { ...setup, baseEB: "5s", population: String(population), active },
      new Date("2026-01-02T00:00Z"),
    );
  }
  // Constant full-hab income pays the remaining balance during this sale.
  // Halving the gap halves the wait when no money goes to optional research.
  const { delay, milestones } = estimateBalance(0.99);
  assert.deepEqual(
    milestones.map((s) => [s.kind, s.start, s.end]),
    [["wd", 5, 5]],
  );
  assert.ok(delay > 0 && delay < 1440);
  assert.ok(Math.abs(estimateBalance(0.98).delay - 2 * delay) < 1e-6);
});

test("Diamond milestones follow the selected purchases and exclude completed levels", () => {
  const steps = (state) =>
    diamondEstimate({ ...diamondDefaults, ...state }).milestones.map((s) => [
      s.kind,
      s.start ?? s.count,
      s.end ?? s.count,
    ]);
  assert.deepEqual(steps({}), [
    ["universes", 4, 4],
    ["layering", 1, 1],
    ["wd", 1, 5],
  ]);
  assert.deepEqual(steps({ endGusset: "none" }), [
    ["universes", 4, 4],
    ["layering", 1, 1],
    ["wd", 1, 12],
    ["layering", 2, 2],
    ["wd", 13, 17],
  ]);
  assert.deepEqual(steps({ pegg: 4 }), [
    ["universes", 4, 4],
    ["wd", 1, 2],
  ]);
  assert.deepEqual(steps({ endGusset: "t4l" }), [["universes", 4, 4]]);
  const active = {
    population: 5e9,
    universes: 4,
    levels: { wormhole_dampening: 3, multi_layering: 1 },
    cash: 1e60,
  };
  const state = { ...setup, active, population: "5B" };
  assert.deepEqual(steps(state), [["wd", 4, 5]]);
  active.levels.wormhole_dampening = 5;
  assert.deepEqual(steps(state), []);
});

test("zero-delay ties follow the fresh benchmark unless saving cash suffices", () => {
  const friday = new Date("2026-01-02T00:00Z");
  const fresh = { ...diamondDefaults, actualEB: 60e21 };
  const active = { population: 1000, levels: {}, cash: 0, universes: 0 };
  const plan = diamondEstimate(
    { ...fresh, active, population: "1000" },
    friday,
  );
  assert.equal(plan.delay, 0);
  assert.deepEqual(plan.milestones, diamondEstimate(fresh).milestones);
  assert.equal(nextPurchase(plan.milestones[0]), "Build 4 Chicken Universes");
  const levels = Object.fromEntries(
    shop.research.map((row) => [row.id, row.prices.length]),
  );
  Object.assign(levels, {
    wormhole_dampening: 4,
    multi_layering: 0,
    eggsistor: 0,
    timeline_splicing: 0,
  });
  const cash = prices.research.wormhole_dampening[4] * 0.0675 * 0.8;
  const funded = diamondEstimate(
    {
      ...fresh,
      actualEB: 50e21,
      population: "5B",
      active: { population: 5e9, levels, universes: 4, cash },
    },
    friday,
  );
  assert.equal(funded.delay, 0);
  assert.deepEqual(
    funded.milestones.map((s) => [s.kind, s.start]),
    [["wd", 5]],
  );
});
