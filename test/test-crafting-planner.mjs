import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as tick } from "node:timers/promises";
import { bootPage } from "./helpers/page.mjs";
import {
  planSession,
  plannerRecipes,
  craftingTool,
} from "../src/domain/crafting-planner.js";
import {
  nextCraftCost,
  craftingRarityOdds,
  craftingPlanCost,
} from "../src/domain/crafting.js";
import costs from "../src/data/crafting-costs.json" with { type: "json" };

const metro = "24:3:0",
  compass = "27:3:0",
  geode = "18:2:0",
  stone = "33:0:0";
const fixture = (pool) => ({
  farms: {
    normal: { pool, unlocked: [metro, compass, geode, stone], owned: [] },
  },
  counts: {},
  ge: 4000000,
  xp: 0,
});
const session = { targets: [metro], budget: 4000000 };
test("every recipe has fixed XP and matches the single-craft quote", () => {
  assert.equal(plannerRecipes.size, 99);
  for (const [key, r] of plannerRecipes) {
    const pool = Object.fromEntries(r.ingredients.map((i) => [i.key, i.count]));
    const data = fixture(pool);
    data.farms.normal.unlocked = [key];
    const plan = planSession(data, { ...session, targets: [key] });
    assert.equal(plan.xp, costs.prices[key].xp, key);
    assert.ok(plan.xp > 0);
    assert.equal(
      plan.ge,
      craftingPlanCost(
        r,
        new Map(Object.entries(pool)),
        plannerRecipes,
        new Map(),
        undefined,
        true,
      ).total,
    );
  }
});

test("12 metronomes match single rolls through level changes and the 400-craft cap", () => {
  const data = fixture({ "24:2:0": 108, [geode]: 48 });
  data.counts[metro] = 394;
  let ge = 0,
    noEpic = 1,
    noLegend = 1;
  for (let i = 0; i < 12; i++) {
    ge += nextCraftCost(metro, 394 + i, true).item;
    const { outcomes } = craftingRarityOdds(
      plannerRecipes.get(metro),
      992590 * i,
      394 + i,
    );
    noEpic *=
      1 -
      outcomes
        .filter((o) => o.rarity >= 2)
        .reduce((n, o) => n + o.percent / 100, 0);
    noLegend *= 1 - outcomes.find((o) => o.rarity === 3).percent / 100;
  }
  const plan = planSession(data, { ...session, budget: ge });
  assert.equal(plan.ge, ge);
  assert.equal(plan.xp, 12 * 992590);
  const [result] = plan.results;
  assert.equal(result.count, 12);
  assert.ok(Math.abs(result.legendary - (1 - noLegend)) < 1e-12);
  assert.ok(Math.abs(result.epic - (1 - noEpic)) < 1e-12);
  const short = planSession(data, { ...session, budget: ge - 1 }).results[0];
  assert.equal(short.count, 11);
  assert.equal(short.limit.ge, 1);
});

test("upcrafts geodes first, charges the sale per craft and shares supplies in priority order", () => {
  const data = fixture({ "24:2:0": 9, "27:2:0": 10, [geode]: 3, "18:1:0": 14 });
  const original = structuredClone(data);
  for (const targets of [
    [metro, compass],
    [compass, metro],
  ]) {
    const plan = planSession(data, { ...session, targets });
    assert.deepEqual(
      plan.steps.map((s) => s.key),
      [geode, targets[0]],
    );
    assert.equal(plan.steps[0].ge, 37204);
    assert.equal(plan.steps[0].xp, 16135);
    assert.equal(plan.steps[0].level, 4);
    assert.equal(plan.results[1].count, 0);
    assert.deepEqual(plan.results[1].limit.missing, [{ key: geode, count: 4 }]);
  }
  const ge = 53149 + 306621;
  assert.equal(
    planSession(data, { ...session, sale: false, budget: ge }).ge,
    ge,
  );
  assert.equal(
    planSession(data, { ...session, sale: false, budget: ge - 1 }).ge,
    0,
  );
  assert.deepEqual(data, original);
});

test("spare XP crafts stop at a level, protect targets, and skip unreachable pushes", () => {
  const data = fixture({ "24:2:0": 9, [geode]: 4, "46:0:0": 60 });
  data.xp = 400;
  const plan = planSession(data, { ...session, push: true });
  assert.equal(plan.steps[0].key, stone);
  assert.equal(plan.steps[0].count, 1);
  assert.equal(plan.steps[0].level, 2);
  assert.equal(plan.results[0].legendary, 1.05 / 1000);
  const xp = planSession(data, { ...session, maxXP: true });
  assert.equal(xp.ranking[0].count, 3);
  assert.equal(xp.xp, 992590 + 3 * 159);
  assert.equal(xp.results[0].count, 1);
  data.xp = 0;
  assert.equal(planSession(data, { ...session, push: true }).steps.length, 1);
  data.xp = null;
  const unknown = planSession(data, session);
  assert.equal(unknown.end, null);
  assert.equal(unknown.results[0].legendary, undefined);
});

test("only loose common inventory is available and farm unlocks stay separate", () => {
  const item = (itemId, rarity, stones = []) => ({
    itemId,
    quantity: 1,
    artifact: { spec: { name: 24, level: 2, rarity }, stones },
  });
  const data = craftingTool({
    game: { goldenEggsEarned: 600, goldenEggsSpent: 100 },
    artifactsDb: {
      inventoryItems: [item(1, 0), item(2, 3), item(3, 0, [{}]), item(4, 0)],
      activeArtifactSets: [{ slots: [{ occupied: true, itemId: 1 }] }],
      artifactStatus: [
        { spec: { name: 24, level: 3 }, count: 17, craftable: true },
      ],
      virtueAfxDb: { inventoryItems: [] },
    },
  });
  assert.equal(data.ge, 500);
  assert.equal(data.counts[metro], 17);
  assert.equal(data.farms.normal.pool["24:2:0"], 1);
  assert.equal(
    planSession(data, { ...session, domain: "virtue" }).results[0].limit.locked,
    true,
  );
});

test("protectScarce blocks scarce fodder in level pushes and Max XP, and caps let supplies flow", () => {
  // T2 Geode -> T3 Geode consumes scarce 18:1:0; T2 Stone consumes non-scarce 46:0:0.
  const data = fixture({
    "24:2:0": 18,
    "27:2:0": 10,
    [geode]: 4,
    "18:1:0": 56,
    "46:0:0": 60,
  });
  data.xp = 1e12;
  // Cap metronomes to 1 so remaining geodes/GE flow to compass, and coalesce T3 Geode prep.
  const capped = planSession(data, {
    targets: [metro, compass],
    caps: { [metro]: 1 },
    budget: 4000000,
  });
  assert.equal(capped.results[0].count, 1);
  assert.equal(capped.results[0].capped, true);
  assert.equal(capped.results[1].count, 1);
  assert.deepEqual(
    capped.steps.map((s) => [s.key, s.role]),
    [
      [geode, "prep"],
      [metro, "target"],
      [compass, "target"],
    ],
  );
  // Two targets both needing T3 Geode coalesce into one prep step (start at max level so replay doesn't split on level-up).
  const shared = fixture({
    "24:2:0": 9,
    "27:2:0": 10,
    "18:1:0": 112,
  });
  shared.xp = 1e12;
  const coalesced = planSession(shared, {
    targets: [metro, compass],
    budget: 4000000,
  });
  const geodeSteps = coalesced.steps.filter((s) => s.key === geode);
  assert.equal(geodeSteps.length, 1);
  assert.equal(geodeSteps[0].count, 8);
  assert.equal(geodeSteps[0].role, "prep");

  // With only scarce fodder available (T3 Geode), protectScarce=true skips the level push.
  const scarceOnly = fixture({ "24:2:0": 9, [geode]: 4, "18:1:0": 14 });
  scarceOnly.xp = 400;
  const protectedPlan = planSession(scarceOnly, {
    ...session,
    push: true,
    protectScarce: true,
  });
  assert.deepEqual(
    protectedPlan.steps.map((s) => s.key),
    [metro],
  );
  const unprotectedPlan = planSession(scarceOnly, {
    ...session,
    push: true,
    protectScarce: false,
  });
  assert.deepEqual(
    unprotectedPlan.steps.map((s) => [s.key, s.role]),
    [
      [geode, "push"],
      [metro, "target"],
    ],
  );
  assert.deepEqual(unprotectedPlan.steps[0].scarce, ["18:1:0"]);
});

test("planner page recalculates on budget, sale, priority, goal, cap, scarce and farm changes", async (t) => {
  const data = fixture({
    "24:2:0": 18,
    [geode]: 8,
    "27:2:0": 10,
    "18:1:0": 14,
    "46:0:0": 40,
  });
  data.farms.normal.owned = ["8:3:3", "24:3:2"];
  data.farms.normal.ownedCounts = { "8:3:3": 1, "24:3:2": 2 };
  data.farms.virtue = {
    ...data.farms.normal,
    pool: {},
    owned: ["24:3:3"],
    ownedCounts: { "24:3:3": 1 },
  };
  const win = await bootPage("/tools/crafting", {
    session: { "bock-tools-eid": "EI0000000000000001" },
    fetchImpl: async () => Response.json(data),
  });
  t.after(() => win.close());
  await tick();
  const el = (id) => win.document.getElementById("plan-" + id);
  const change = (id, value) => {
    el(id).value = value;
    el(id).dispatchEvent(new win.Event("change"));
  };
  assert.equal(el("budget").value, "3600000");
  assert.equal(
    win.document
      .querySelector('[data-share="90"]')
      .getAttribute("aria-pressed"),
    "true",
  );
  assert.equal(el("sale").checked, true);
  assert.equal(el("scarce").checked, true);
  assert.ok(el("add").querySelector('optgroup[label="T4 Artifacts"]'));
  assert.ok(el("add-stone").querySelector('optgroup[label="Stones"]'));
  // Owned T4L Gusset is deprioritized below Metronome/Compass/Deflector in Contracts preset.
  const orderNames = [...el("order").querySelectorAll(".plan-order-name")].map(
    (n) => n.textContent,
  );
  assert.match(orderNames[0], /T4 Quantum metronome/i);
  assert.match(orderNames[3], /T4 Gusset/i);
  assert.match(orderNames[3], /1L owned/);
  // 2-column Before (You have) / After (Odds) cards and ship-loot chips without repeated links.
  const splits = el("output").querySelectorAll(".plan-split");
  assert.equal(splits.length, 4);
  assert.match(splits[0].querySelector(".plan-have").textContent, /2 Epic/);
  assert.match(
    splits[3].querySelector(".plan-have").textContent,
    /1 Legendary/,
  );
  assert.ok(el("output").querySelector(".plan-odd strong.Legendary"));
  assert.ok(el("output").querySelector(".plan-odd strong.Epic"));
  const lootHref = el("output")
    .querySelector(".plan-need-chip")
    ?.getAttribute("href");
  assert.match(
    lootHref,
    /^\/guides\/ship-loot\?item=\d+&tier=\d+#loot-target$/,
  );
  assert.equal(el("output").querySelectorAll(".plan-guide-link").length, 2);

  change("goal", "Custom");
  change("add", metro);
  change("add", compass);
  change("add-stone", stone);
  assert.match(el("output").textContent, /2 crafts/i);
  assert.ok(el("output").querySelector(".plan-after-stat"));
  const cap = el("order").querySelector(`[data-cap="${metro}"]`);
  cap.value = "1";
  cap.dispatchEvent(new win.Event("change", { bubbles: true }));
  const counts = [...el("output").querySelectorAll(".plan-target-count")].map(
    (n) => n.textContent,
  );
  assert.match(counts[0], /1 craft/i);
  assert.match(counts[1], /1 craft/i);
  el("order").querySelector('[data-index="1"][data-action="0"]').click();
  assert.match(el("output").textContent, /1\. T4 Interstellar compass/i);
  el("sale").click();
  assert.match(el("output").textContent, /GE spent/);
  win.document.querySelector('[data-share="50"]').click();
  assert.equal(el("budget").value, "2000000");
  assert.equal(
    win.document
      .querySelector('[data-share="50"]')
      .getAttribute("aria-pressed"),
    "true",
  );
  change("farm", "virtue");
  assert.match(el("output").textContent, /No crafts planned/);
  change("goal", "Missing T4Ls");
  assert.doesNotMatch(el("output").textContent, /quantum metronome/i);
  assert.match(el("output").textContent, /1\. T4 Gusset/i);
  change("goal", "Max crafting XP");
  assert.match(el("output").textContent, /XP per GE/);
});
