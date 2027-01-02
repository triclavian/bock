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
import {
  formatPct,
  goalPresets,
  initialTargets,
  ownedCount,
} from "../src/tools/crafting-presets.js";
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
    noRare = 1,
    noEpic = 1,
    noLegend = 1;
  for (let i = 0; i < 12; i++) {
    ge += nextCraftCost(metro, 394 + i, true).item;
    const { outcomes } = craftingRarityOdds(
      plannerRecipes.get(metro),
      992590 * i,
      394 + i,
    );
    noRare *= 1 - outcomes.find((o) => o.rarity === 1).percent / 100;
    noEpic *= 1 - outcomes.find((o) => o.rarity === 2).percent / 100;
    noLegend *= 1 - outcomes.find((o) => o.rarity === 3).percent / 100;
  }
  const plan = planSession(data, { ...session, budget: ge });
  assert.equal(plan.ge, ge);
  assert.equal(plan.xp, 12 * 992590);
  const [result] = plan.results;
  assert.equal(result.count, 12);
  assert.ok(Math.abs(result.rare - (1 - noRare)) < 1e-12);
  assert.ok(Math.abs(result.epic - (1 - noEpic)) < 1e-12);
  assert.ok(Math.abs(result.legendary - (1 - noLegend)) < 1e-12);
  assert.equal(result.geBefore, ge);
  assert.equal(result.geAfter, 0);
  assert.equal(result.levelBefore.level, 1);
  assert.ok(result.levelAfter.level > 1);
  assert.equal(plan.workflow.length, 1);
  assert.equal(plan.workflow[0].geBefore, ge);
  assert.equal(plan.workflow[0].geAfter, 0);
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
  data.xp = "400";
  const plan = planSession(data, { ...session, push: true });
  assert.equal(plan.end.xp, 400 + plan.xp);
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
    game: { golden_eggs_earned: 600, golden_eggs_spent: 100 },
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
  data.farms.normal.unlocked.push("34:0:0");
  const secondStone = plannerRecipes.get("34:0:0").ingredients[0];
  data.farms.normal.pool[secondStone.key] = secondStone.count * 4;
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
  assert.equal(win.document.getElementById("scarce-label").hidden, true);
  assert.match(
    win.document.getElementById("push-label").textContent,
    /Craft XP to level up first/,
  );
  assert.match(
    win.document.getElementById("scarce-label").textContent,
    /Skip rare crafting materials/,
  );
  assert.ok(el("add").querySelector('optgroup[label="T4 artifacts"]'));
  assert.ok(el("add-stone").querySelector('optgroup[label="Stones"]'));
  // Metronomes consume the geodes. The other contracts targets are locked or missing ingredients.
  const targetSteps = () => [
    ...el("workflow").querySelectorAll('.plan-step[data-step-role="target"]'),
  ];
  const targetTitles = () =>
    targetSteps().map((s) => s.querySelector(".plan-target-title").textContent);
  assert.match(targetTitles()[0], /T4 Quantum metronome/i);
  assert.ok(
    el("workflow")
      .querySelector('.plan-locked [role="tooltip"]')
      .textContent.includes("×"),
  );
  assert.equal(
    el("add").querySelector(`option[value="${compass}"]`).disabled,
    false,
  );
  // Minimal checkpoint bars before step 1 and after every step (GE + Level + XP progress bar).
  const allSteps = () => [...el("workflow").querySelectorAll(".plan-step")];
  const checkpoints = () => [
    ...el("workflow").querySelectorAll(".plan-checkpoint"),
  ];
  assert.equal(targetSteps().length, 1);
  assert.equal(
    checkpoints().length,
    allSteps().filter((s) => !s.classList.contains("plan-step-zero")).length +
      1,
  );
  assert.match(checkpoints()[0].textContent, /3\.6 M GE/);
  assert.match(checkpoints()[0].textContent, /Crafting level 1/);
  assert.ok(checkpoints()[0].querySelector("progress"));
  // Aligned 2-column Before (left) / After (right) rows for every available rarity tier.
  const metroRows = [...targetSteps()[0].querySelectorAll(".plan-ba-row")];
  assert.equal(metroRows.length, 4);
  assert.match(metroRows[0].textContent, /Common0/);
  assert.match(metroRows[1].textContent, /Rare0.*1\+ Rare/s);
  assert.match(metroRows[2].textContent, /Epic2.*1\+ Epic/s);
  assert.match(metroRows[3].textContent, /Legendary0.*1\+ Legendary/s);
  assert.ok(el("workflow").querySelector(".plan-odd strong.Rare"));
  assert.ok(el("workflow").querySelector(".plan-odd strong.Epic"));
  assert.ok(el("workflow").querySelector(".plan-odd strong.Legendary"));
  const lootHref = el("workflow")
    .querySelector(".plan-need-chip")
    ?.getAttribute("href");
  assert.match(
    lootHref,
    /^\/guides\/ship-loot\?item=\d+&tier=\d+#loot-target$/,
  );
  assert.equal(win.document.querySelectorAll(".plan-guide-link").length, 2);

  // Add steps at the end, adjust craft count with stepper (- / + / Max) and input, and move up/down.
  change("goal", "Custom");
  change("add", metro);
  change("add", compass);
  change("add-stone", stone);
  assert.equal(
    el("workflow").querySelector(`[data-cap="${metro}"]`).value,
    "2",
  );
  assert.ok(el("workflow").querySelector(".plan-after-stat"));
  // Decrease metronome crafts via inline stepper button, letting supplies flow to compass.
  el("workflow")
    .querySelector(`[data-step-key="${metro}"][data-delta="-1"]`)
    .click();
  assert.equal(
    el("workflow").querySelector(`[data-cap="${metro}"]`).value,
    "1",
  );
  assert.equal(
    el("workflow").querySelector(`[data-cap="${compass}"]`).value,
    "1",
  );
  assert.ok(
    el("workflow").querySelector(
      `[data-step-key="${metro}"][data-clear-cap="1"]`,
    ),
  );
  // Increase back via + button, then clear cap via Max button.
  el("workflow")
    .querySelector(`[data-step-key="${metro}"][data-delta="1"]`)
    .click();
  assert.equal(
    el("workflow").querySelector(`[data-cap="${metro}"]`).value,
    "2",
  );
  el("workflow")
    .querySelector(`[data-step-key="${metro}"][data-clear-cap="1"]`)
    .click();
  assert.equal(
    el("workflow").querySelector(
      `[data-step-key="${metro}"][data-clear-cap="1"]`,
    ),
    null,
  );
  // Direct numeric cap input still works.
  const cap = el("workflow").querySelector(`[data-cap="${metro}"]`);
  cap.value = "1";
  cap.dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.equal(
    el("workflow").querySelector(`[data-cap="${compass}"]`).value,
    "1",
  );
  // Move Compass up to first target right from its step card.
  el("workflow").querySelector('[data-index="1"][data-action="0"]').click();
  assert.match(targetTitles()[0], /T4 Interstellar compass/i);
  el("sale").click();
  assert.match(el("summary").textContent, /GE spent/);
  win.document.querySelector('[data-share="50"]').click();
  assert.equal(el("budget").value, "2000000");
  assert.equal(
    win.document
      .querySelector('[data-share="50"]')
      .getAttribute("aria-pressed"),
    "true",
  );
  change("farm", "virtue");
  assert.equal(el("goal").value, "Delivery");
  assert.doesNotMatch(el("workflow").textContent, /0 crafted/);
  change("goal", "Missing T4Ls");
  assert.doesNotMatch(el("workflow").textContent, /quantum metronome ·/i);
  assert.equal(targetSteps().length, 0);
  assert.match(
    el("workflow").textContent,
    /No affordable crafts for this goal/,
  );
  assert.deepEqual(
    [...el("goal").options].filter((o) => !o.hidden).map((o) => o.value),
    ["Delivery", "Earnings", "Missing T4Ls", "Max crafting XP"],
  );
  change("goal", "Earnings");
  change("farm", "normal");
  assert.equal(el("goal").value, "Contracts");
  change("goal", "Max crafting XP");
  assert.equal(win.document.getElementById("scarce-label").hidden, false);
  assert.match(el("extra").textContent, /XP per GE/);
  // XP steps also have interactive craft count steppers (- / + / Max).
  const xpStep = el("workflow").querySelector(
    '.plan-step[data-step-role="xp"]',
  );
  assert.ok(xpStep);
  const xpSteps = () => [
    ...el("workflow").querySelectorAll('[data-step-role="xp"]'),
  ];
  assert.ok(xpSteps().length > 1);
  const movedKey = xpStep.querySelector("[data-cap]").dataset.cap;
  xpStep.querySelector('[data-action="1"]').click();
  assert.equal(el("goal").value, "Max crafting XP");
  assert.equal(xpSteps()[1].querySelector("[data-cap]").dataset.cap, movedKey);
  xpSteps()[1].querySelector('[data-action="0"]').click();
  xpSteps()[0].querySelector('[data-action="2"]').click();
  assert.ok(!el("workflow").querySelector(`[data-cap="${movedKey}"]`));
  el("restore").click();
  const xpInput = xpSteps()[0].querySelector("[data-cap]");
  const xpKey = xpInput.dataset.cap;
  const beforeXpCount = Number(xpInput.value);
  assert.ok(beforeXpCount >= 2);
  xpSteps()[0]
    .querySelector(`[data-step-key="${xpKey}"][data-delta="-1"]`)
    .click();
  assert.equal(
    Number(el("workflow").querySelector(`[data-cap="${xpKey}"]`).value),
    beforeXpCount - 1,
  );
  el("workflow")
    .querySelector(`[data-step-key="${xpKey}"][data-delta="1"]`)
    .click();
  assert.equal(
    Number(el("workflow").querySelector(`[data-cap="${xpKey}"]`).value),
    beforeXpCount,
  );
});

test("crafting presets prioritize unowned legendaries and format extreme odds", () => {
  const home = goalPresets(false);
  const virtue = goalPresets(true);
  assert.ok(home.Contracts.includes(metro));
  assert.ok(virtue.Delivery.includes(metro));
  assert.equal(home["Missing T4Ls"][0], "8:3:0");
  const farmData = { owned: ["8:3:3", "24:3:0"] };
  assert.equal(ownedCount(farmData, "8:3:0", 3), 1);
  assert.equal(ownedCount(farmData, metro, 3), 0);
  assert.deepEqual(initialTargets("Contracts", home.Contracts, farmData), [
    "24:3:0",
    "27:3:0",
    "26:3:0",
    "8:3:0",
  ]);
  assert.ok(
    !initialTargets("Missing T4Ls", home["Missing T4Ls"], farmData).includes(
      "8:3:0",
    ),
  );
  assert.equal(formatPct(0), "0.00%");
  assert.equal(formatPct(0.00001), "&lt;0.01%");
  assert.equal(formatPct(0.99999), "&gt;99.99%");
  assert.equal(formatPct(0.1234), "12.34%");
});
