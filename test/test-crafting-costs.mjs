import assert from "node:assert/strict";
import { test } from "node:test";
import {
  singleCraftCost,
  craftingPlanCost,
  savedArtifactCrafting,
  savedStoneCraftCounts,
  STONE_RECIPES,
} from "../src/domain/crafting.js";
import costs from "../src/data/crafting-costs.json" with { type: "json" };

test("craft price uses per-tier count, floors GE, caps discount and never reaches zero", () => {
  const params = costs.prices["6:3:0"];
  assert.equal(singleCraftCost(params, 0), 41267);
  assert.equal(singleCraftCost(params, 300), 4126);
  assert.equal(singleCraftCost(params, 100000), 4126);
  assert.equal(singleCraftCost(params, -1), 41267);
  assert.equal(
    singleCraftCost({ base: 0.5, low: 0.1, domain: 300, curve: 0.2 }, 300),
    1,
  );
  assert.ok(singleCraftCost(params, 53) < singleCraftCost(params, 1));
});

test("ingredient costs share inventory, advance their own discounts and exclude owned ingredients", () => {
  const target = {
    key: "target",
    ingredients: [
      { key: "a", count: 2 },
      { key: "b", count: 1 },
    ],
  };
  const recipes = new Map([
    ["target", target],
    ["a", { key: "a", ingredients: [{ key: "ore", count: 1 }] }],
    ["b", { key: "b", ingredients: [{ key: "a", count: 1 }] }],
  ]);
  const price = (base, low) => ({ base, low, domain: 2, curve: 1 });
  const prices = { target: price(100, 100), a: price(10, 2), b: price(20, 20) };
  const previous = new Map([["a", 1]]),
    pool = new Map([
      ["a", 1],
      ["ore", 2],
    ]);
  assert.deepEqual(craftingPlanCost(target, pool, recipes, previous, prices), {
    item: 100,
    ingredients: 28,
    total: 128,
  });
  assert.deepEqual(
    craftingPlanCost(target, pool, recipes, previous, prices, true),
    {
      item: 70,
      ingredients: 19,
      total: 89,
    },
  );
  assert.equal(pool.get("a"), 1);
  assert.equal(previous.get("a"), 1);
  assert.deepEqual(
    craftingPlanCost(
      target,
      new Map([
        ["a", 2],
        ["b", 1],
      ]),
      recipes,
      previous,
      prices,
    ),
    { item: 100, ingredients: 0, total: 100 },
  );
  assert.equal(
    craftingPlanCost(target, new Map(), recipes, previous, prices),
    null,
  );
});

test("profile prices use shared lifetime counts with separate home and virtue materials", () => {
  const status = {
    spec: { name: 6, level: 3 },
    recipeDiscovered: true,
    count: 53,
  };
  const inventoryItems = [
    {
      itemId: 1,
      quantity: 6,
      artifact: { spec: { name: 6, level: 2, rarity: 0 } },
    },
    {
      itemId: 2,
      quantity: 1,
      artifact: { spec: { name: 17, level: 2, rarity: 0 } },
    },
  ];
  const crafts = savedArtifactCrafting({
    game: { epicResearch: [] },
    artifacts: { craftingXp: 0 },
    artifactsDb: {
      missionProgress: [{ ship: 10, points: 1, level: 0 }],
      artifactStatus: [status],
      inventoryItems,
      virtueAfxDb: {
        artifactStatus: [{ ...status, count: 0 }],
        inventoryItems,
      },
    },
  });
  const home = crafts.find((c) => c.key === "6:3:0" && c.domain === "normal");
  const virtue = crafts.find((c) => c.key === "6:3:0" && c.domain === "virtue");
  assert.equal(home.cost.item, singleCraftCost(costs.prices[home.key], 53));
  assert.deepEqual(home.cost, virtue.cost);
  assert.ok(home.shipDrops.rows.some((row) => row.percent > 0));
  assert.equal(virtue.shipDrops, null);
});

test("stone costs share lifetime discounts, reserve slotted copies and include intermediate crafts", () => {
  const raw = {
    artifacts_db: {
      artifact_status: [
        { spec: { name: "TERRA_STONE", level: 1 }, count: 53 },
        { spec: { name: "TERRA_STONE", level: 0 }, count: 7 },
        { spec: { name: 6, level: 3 }, count: 8 },
      ],
      virtue_afx_db: {
        artifact_status: [
          { spec: { name: "TERRA_STONE", level: 1 }, count: 0 },
        ],
      },
    },
  };
  const previous = new Map(Object.entries(savedStoneCraftCounts(raw)));
  assert.equal(previous.get("37:1:0"), 53);
  assert.equal(previous.has("6:3:0"), false);
  const plan = craftingPlanCost(
    STONE_RECIPES.get("37:1:0"),
    new Map([
      ["37:0:0", 13],
      ["50:0:0", 40],
    ]),
    STONE_RECIPES,
    previous,
  );
  assert.equal(plan.item, singleCraftCost(costs.prices["37:1:0"], 53));
  assert.equal(
    plan.ingredients,
    singleCraftCost(costs.prices["37:0:0"], 7) +
      singleCraftCost(costs.prices["37:0:0"], 8),
  );
  assert.equal(plan.total, plan.item + plan.ingredients);
});
