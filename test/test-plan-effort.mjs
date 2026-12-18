import assert from "node:assert/strict";
import { test } from "node:test";
import { CATALOG } from "../src/domain/catalog.js";
import { demoProfile, optimize, value } from "../src/domain/engine.js";
import { planEffort } from "../src/domain/plan-effort.js";
import { stoneSettingPlan } from "../src/domain/stone-setting.js";
import { productionAdvice } from "../src/domain/advice.js";
import { optimizerCases } from "./helpers/optimizer-cases.mjs";

const stone = (key) => CATALOG.find((a) => a.key === key);
const item = (key, uid, stones = []) => ({
  ...stone(key),
  uid,
  quantity: 1,
  domain: "normal",
  stones: stones.map(stone),
});
const params = (items, equipped, pool, extra = {}) => ({
  ...demoProfile(),
  items,
  equipped: items.filter((a) => equipped.includes(a.uid)),
  stonePool: pool.map(([key, quantity]) => ({ ...stone(key), quantity })),
  resocket: true,
  slots: 2,
  lay: 100,
  ship: 100,
  ...extra,
});
function compare(items, p) {
  const maximum = optimize(items, "delivery", { ...p, equipped: undefined });
  const result = optimize(items, "delivery", p);
  assert.ok(
    Math.abs(result.score - maximum.score) <= 1e-12 * maximum.score,
    "reducing changes preserves the optimized delivery rate",
  );
  assert.equal(result.score, value(result.items, "delivery", p));
  return result;
}

test("keep the existing placement instead of moving stones between artifacts", () => {
  const items = [
    item("6:2:1", "neck", ["36:2:0"]),
    item("12:2:1", "ankh", ["1:2:0"]),
  ];
  const p = params(
    items,
    ["neck", "ankh"],
    [
      ["1:2:0", 1],
      ["36:2:0", 1],
    ],
  );
  const saved = structuredClone(items);
  const result = compare(items, p);
  assert.deepEqual(planEffort(result.items, items, p.equipped), [0, 0, 0]);
  assert.deepEqual(items, saved, "inventory is never mutated");
});

test("farm improvement advice uses its saved equipment as the change baseline", () => {
  const items = [
    item("6:2:1", "neck", ["36:2:0"]),
    item("12:2:1", "ankh", ["1:2:0"]),
  ];
  const p = params(
    items,
    ["neck", "ankh"],
    [
      ["1:2:0", 1],
      ["36:2:0", 1],
    ],
    { epic: [], collectibles: {} },
  );
  const farm = {
    ...p.farms[0],
    commonResearch: [],
    numChickens: 2500,
    vehicles: [0],
    trainLength: [],
    equippedIds: ["neck", "ankh"],
    equipmentKnown: true,
  };
  const advice = productionAdvice(farm, p);
  assert.deepEqual(
    planEffort(advice.artifacts.items, items, p.equipped),
    [0, 0, 0],
  );
  assert.equal(advice.artifacts.delivery, advice.current.delivery);
});

test("use a lower tier with stones already set when extra sockets add no rate", () => {
  const items = [item("6:3:3", "legendary"), item("6:1:1", "rare", ["1:2:0"])];
  const p = params(items, ["rare"], [["1:2:0", 1]], { ship: 1000 });
  const result = compare(items, p);
  assert.deepEqual(
    result.items.map((a) => a.uid),
    ["rare"],
  );
  assert.deepEqual(planEffort(result.items, items, p.equipped), [0, 0, 0]);
});

test("retain a weaker stone when the shipping cap makes an upgrade redundant", () => {
  const items = [item("27:3:2", "compass", ["1:1:0"])];
  const p = params(
    items,
    ["compass"],
    [
      ["1:1:0", 1],
      ["1:2:0", 1],
    ],
    { ship: 73.5 },
  );
  const result = compare(items, p);
  assert.equal(result.items[0].stones[0].key, "1:1:0");
  assert.deepEqual(planEffort(result.items, items, p.equipped), [0, 0, 0]);
});

test("choose cheaper hosts after minimizing changes, and select prepared duplicate copies", () => {
  const items = [item("6:3:3", "legendary"), item("12:1:1", "rare")];
  const p = params(items, [], [["1:2:0", 1]], { ship: 1000 });
  const result = compare(items, p);
  assert.deepEqual(
    result.items.map((a) => a.uid),
    ["rare"],
  );
  assert.equal(stoneSettingPlan(result.items, items, p.equipped).total, 24472);

  const copies = [item("6:2:1", "empty"), item("6:2:1", "prepared", ["1:2:0"])];
  const cp = params(copies, ["empty"], [["1:2:0", 1]], { ship: 1000 });
  const prepared = compare(copies, cp);
  assert.equal(prepared.items[0].uid, "prepared");
  assert.deepEqual(planEffort(prepared.items, copies, cp.equipped), [1, 0, 0]);
  assert.equal(stoneSettingPlan(prepared.items, copies, cp.equipped).total, 0);
});

test("simplification preserves required habitat and strongest team support", () => {
  const items = [
    item("8:3:2", "gusset", ["1:2:0", "1:2:0"]),
    item("8:1:2", "small-gusset"),
    item("26:3:2", "deflector", ["1:2:0", "1:2:0"]),
    item("26:1:0", "small-deflector"),
    item("6:3:3", "carrier"),
  ];
  const p = params(items, ["small-gusset", "small-deflector"], [["1:2:0", 4]], {
    slots: 3,
    ship: 1000,
    required: true,
    requiredGussets: [items[0]],
  });
  const result = compare(items, p);
  assert.ok(result.items.some((a) => a.uid === "gusset"));
  assert.ok(result.items.some((a) => a.uid === "deflector"));
  assert.ok(!result.items.some((a) => a.uid.startsWith("small-")));
  assert.equal(result.items.flatMap((a) => a.stones).length, 4);
});

test("known equipment preserves optimizer scores and stone budgets across goals", () => {
  for (const { items, params: base } of optimizerCases(
    CATALOG,
    demoProfile,
  ).slice(0, 24)) {
    const equipped = [...new Map(items.map((a) => [a.id, a])).values()].slice(
      0,
      base.slots,
    );
    // The pool includes every socketed stone as well as free stones.
    const pool = new Map(base.stonePool.map((s) => [s.key, { ...s }]));
    for (const a of items) for (const s of a.stones) pool.get(s.key).quantity++;
    const p = {
      ...base,
      droneEnlightenment: false,
      resocket: true,
      stonePool: [...pool.values()],
    };
    for (const goal of [
      "delivery",
      "wealth",
      "research",
      "prestige",
      "growth",
      "duration",
    ]) {
      const maximum = optimize(items, goal, p);
      const result = optimize(items, goal, { ...p, equipped });
      assert.ok(
        Math.abs(result.score - maximum.score) <=
          1e-12 * Math.max(1, maximum.score),
        goal,
      );
      const counts = new Map();
      for (const a of result.items) {
        assert.ok(a.stones.length <= a.slots);
        for (const s of a.stones)
          counts.set(s.key, (counts.get(s.key) || 0) + 1);
      }
      for (const [key, count] of counts)
        assert.ok(count <= pool.get(key).quantity, key);
      assert.equal(
        new Set(result.items.map((a) => a.id)).size,
        result.items.length,
      );
    }
  }
});
