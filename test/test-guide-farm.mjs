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
  looseClarityCount,
} from "../src/guides/diamond.js";

const item = (name, level, rarity = 0, stones = []) => ({
  quantity: 1,
  artifact: { spec: { name, level, rarity }, stones },
});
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

test("guide projection preserves base EB and actual socket strength, excludes Virtue, and never double-spends loose stones", () => {
  const p = normalize({
    game: {
      permitLevel: 1,
      eggsOfProphecy: 158,
      soulEggsD: 3.1e17,
      epicResearch: [
        { id: "afx_mission_capacity", level: 6 },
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
  assert.equal(s.chalice, "T4E@0.25");
  assert.equal(s.totem, "none");
  assert.equal(s.lifePct, 4);
  assert.equal(s.te, 21);
  assert.equal(s.actualEB, earningsBonus(p));
  assert.equal(s.clarity, "saved");
  assert.equal(diamondEstimate(s).wd, 10);
  assert.equal(s.population, "1300000000");
  assert.equal(estimate(s).platinum.already, true);
  assert.ok(estimate(s).diamond.neural >= 26);
  assert.equal(guide.tank, 200e12);
  assert.deepEqual(guide.epicDone, ["int_hatch_calm"]);
  assert.deepEqual(guide.loot, {
    ship: 10,
    stars: { 9: 3, 10: 2 },
    research: 6,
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
  assert.equal(profile.gear.cube.added, 2);
  assert.equal(profile.gear.necklace, undefined);
  assert.equal(profile.gear.chalice, undefined);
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
  assert.deepEqual(farm.gear.endGusset, {
    code: "T4L",
    stones: ["T3", "T3"],
    clarity: 1,
    added: 0,
    moved: 2,
    replaced: 2,
  });
  assert.equal(state.clarity, "saved");
  assert.equal(diamondEstimate(state).capacity, 7.56 * 1.25);
  assert.equal(state.totem, "none");
  assert.equal(looseClarityCount(state), 0);
  const empty = farmGear(1, item(8, 3, 3), item(9, 3, 2, [t3, t3]));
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
  assert.equal(loose.gear.totem, undefined);
});
