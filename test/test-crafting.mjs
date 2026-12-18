import assert from "node:assert/strict";
import {
  CRAFTING_FACTS,
  craftingRarityOdds,
  normalize,
} from "../src/domain/index.js";
import worker from "./helpers/worker.mjs";
const tier = (key) => CRAFTING_FACTS.tiers.find((t) => t.key === key);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} ≈ ${b}`);
const necklace = tier("6:3:0");
const odds = craftingRarityOdds(necklace, 0, 0);
assert.equal(odds.level, 1);
near(
  odds.outcomes.reduce((n, o) => n + o.percent, 0),
  100,
);
near(odds.outcomes[0].percent, 97.5);
near(odds.outcomes[1].percent, 2.5 - 100 / necklace.odds[1][1]);
near(odds.outcomes[3].percent, 0.1);
// A common random roll means the thresholds are cumulative, not independent rolls.
for (const t of CRAFTING_FACTS.tiers)
  for (const xp of [0, 500, 1e8, 1e15])
    for (const count of [0, 50, 400, 1000]) {
      const o = craftingRarityOdds(t, xp, count).outcomes;
      near(
        o.reduce((n, x) => n + x.percent, 0),
        100,
      );
      assert.ok(o.every((x) => x.percent >= 0 && x.percent <= 100));
    }
assert.equal(craftingRarityOdds(necklace, 499, 0).level, 1);
assert.equal(craftingRarityOdds(necklace, 500, 0).level, 2);
assert.equal(craftingRarityOdds(necklace, 2999, 0).level, 2);
assert.equal(craftingRarityOdds(necklace, 3000, 0).level, 3);
const max = craftingRarityOdds(necklace, 1e15, 400);
assert.equal(max.level, 30);
near(max.outcomes[0].percent, 90);
near(max.outcomes.at(-1).percent, 100 * 0.01 ** 0.7);
assert.deepEqual(max, craftingRarityOdds(necklace, 1e15, 9999));
assert.deepEqual(
  craftingRarityOdds(tier("8:1:0"), 0, 0).outcomes.map((o) => o.rarity),
  [0, 2],
  "T2 gusset skips Rare",
);
assert.deepEqual(
  craftingRarityOdds(tier("11:3:0"), 0, 0).outcomes.map((o) => o.rarity),
  [0, 1, 3],
  "T4 feather skips Epic",
);
assert.equal(
  craftingRarityOdds(necklace, null, 0),
  null,
  "missing XP does not invent a crafting level",
);
const item = (id, level, quantity, rarity = 0, stones = []) => ({
  itemId: `${id}-${level}-${rarity}-${stones.length}`,
  quantity,
  artifact: { spec: { name: id, level, rarity }, stones },
});
const status = (id, level, count = 0) => ({
  spec: { name: id, level, rarity: 0 },
  recipeDiscovered: true,
  count,
});
const backup = () => ({
  artifacts: { craftingXp: 1e8 },
  artifactsDb: {
    artifactStatus: [status(6, 3, 53), status(8, 1)],
    inventoryItems: [item(6, 2, 12), item(17, 2, 2), item(8, 0, 10)],
    activeArtifactSets: [],
  },
});
let b = backup(),
  p = normalize(b);
const get = (params, key, domain = "normal") =>
  params.crafts.find((c) => c.key === key && c.domain === domain);
assert.equal(get(p, "6:3:0").count, 2);
assert.equal(get(p, "8:1:0").count, 2);
assert.ok(
  !p.items.some((a) => a.key === "6:3:0"),
  "unowned craftable tier is separate from owned inventory",
);
assert.deepEqual(get(p, "6:3:0").odds, craftingRarityOdds(necklace, 1e8, 53));
b = backup();
b.artifactsDb.inventoryItems[0].quantity = 5;
b.artifactsDb.inventoryItems.push(item(6, 2, 100, 2));
assert.equal(
  get(normalize(b), "6:3:0"),
  undefined,
  "no demotion of shiny ingredients",
);
b = backup();
b.artifactsDb.activeArtifactSets = [
  {
    slots: [{ occupied: true, itemId: b.artifactsDb.inventoryItems[0].itemId }],
  },
];
assert.equal(
  get(normalize(b), "6:3:0").count,
  1,
  "equipped common copy stays reserved",
);
b = backup();
b.artifactsDb.inventoryItems[0].artifact.stones = [{ name: 32, level: 0 }];
assert.equal(
  get(normalize(b), "6:3:0"),
  undefined,
  "slotted gear stays intact",
);
b = backup();
b.artifactsDb.artifactStatus[0].recipeDiscovered = false;
assert.equal(
  get(normalize(b), "6:3:0"),
  undefined,
  "locked recipes stay hidden",
);
b = backup();
delete b.artifacts;
b.artifactsDb.inventoryItems[0].quantity = 12;
assert.equal(
  get(normalize(b), "6:3:0").odds,
  null,
  "materials can still be shown without XP",
);
b = backup();
b.artifactsDb.inventoryItems[1].quantity = 1;
b.artifactsDb.virtueAfxDb = {
  artifactStatus: [status(6, 3)],
  inventoryItems: [item(6, 2, 18), item(17, 2, 3)],
};
p = normalize(b);
assert.equal(get(p, "6:3:0").count, 1);
assert.equal(get(p, "6:3:0", "virtue").count, 3);
assert.deepEqual(
  get(p, "6:3:0", "virtue").odds,
  craftingRarityOdds(necklace, 1e8, 53),
  "lifetime craft count is shared; materials are separate",
);
const snake = {
  artifacts: { crafting_xp: 0 },
  artifacts_db: {
    inventory_items: backup().artifactsDb.inventoryItems,
    artifact_status: [
      {
        spec: { name: "DEMETERS_NECKLACE", level: "GREATER" },
        recipe_discovered: true,
        count: 0,
      },
    ],
  },
};
assert.equal(get(normalize(snake), "6:3:0").count, 2);
// Compass regression: lower-tier compasses and geodes can be crafted up.
const compass = {
  artifacts: { craftingXp: 1e8 },
  artifactsDb: {
    artifactStatus: [
      status(27, 1),
      status(27, 2),
      status(27, 3),
      status(18, 1),
      status(18, 2),
    ],
    inventoryItems: [
      item(27, 0, 152),
      item(27, 1, 68),
      item(27, 2, 11),
      item(27, 2, 1, 1, [{ name: 34, level: 1 }]),
      item(43, 1, 44),
      item(18, 1, 56),
    ],
  },
};
p = normalize(compass);
assert.equal(get(p, "27:1:0").count, 25);
assert.equal(get(p, "27:2:0").count, 11);
assert.equal(get(p, "27:2:0").directCount, 8);
assert.equal(get(p, "27:3:0").count, 1);
assert.equal(get(p, "27:3:0").directCount, 0);
assert.equal(get(p, "27:3:0").delta, 0.3);
assert.equal(p.items.find((a) => a.key === "27:2:0").delta, 0.2);
assert.equal(p.items.find((a) => a.key === "27:2:1").delta, 0.22);
assert.ok(!p.items.some((a) => a.tier === 4), "crafts never become owned");
compass.artifactsDb.artifactStatus.find(
  (s) => s.spec.name === 18 && s.spec.level === 2,
).recipeDiscovered = false;
assert.equal(
  get(normalize(compass), "27:3:0"),
  undefined,
  "locked intermediate recipes stay locked",
);
compass.artifactsDb.artifactStatus.find(
  (s) => s.spec.name === 18 && s.spec.level === 2,
).recipeDiscovered = true;
compass.artifactsDb.inventoryItems.find(
  (i) => i.artifact.spec.name === 18,
).quantity = 55;
assert.equal(
  get(normalize(compass), "27:3:0"),
  undefined,
  "one missing geode blocks the craft",
);
// Both branches need titanium bars: 24 for the actuators, 36 for the geogons.
const sharedMaterials = {
  artifactsDb: {
    artifactStatus: [status(29, 1), status(29, 2), status(43, 2)],
    inventoryItems: [item(29, 0, 24), item(43, 1, 59)],
  },
};
assert.equal(get(normalize(sharedMaterials), "29:2:0"), undefined);
sharedMaterials.artifactsDb.inventoryItems[1].quantity = 60;
assert.equal(
  get(normalize(sharedMaterials), "29:2:0").count,
  1,
  "shared materials are spent once across branches",
);
const large = {
  artifactsDb: {
    artifactStatus: [status(27, 1)],
    inventoryItems: [item(27, 0, 60_000_000)],
  },
};
assert.equal(get(normalize(large), "27:1:0").count, 10_000_000);
// Public configuration is complete for every craftable tier, with resolved recipes.
assert.equal(CRAFTING_FACTS.tiers.length, 63);
assert.equal(CRAFTING_FACTS.materials.length, 6);
assert.ok(
  CRAFTING_FACTS.tiers.every(
    (t) => t.ingredients.length && t.ingredients.every((i) => i.count > 0),
  ),
);
// Decode actual wire fields, including zero XP and independent Virtue recipe status.
const vi = (n) => {
  const a = [];
  do {
    let candidate = n & 127;
    n = Math.floor(n / 128);
    if (n) candidate |= 128;
    a.push(candidate);
  } while (n);
  return a;
};
const v = (k, n) => [...vi(k * 8), ...vi(n)],
  f = (k, bytes) => [...vi(k * 8 + 2), ...vi(bytes.length), ...bytes];
const d = (k, n) => {
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setFloat64(0, n, true);
  return [...vi(k * 8 + 1), ...bytes];
};
const spec = (id, level) => [...v(1, id), ...v(2, level)];
const st = [...f(1, spec(6, 3)), ...v(3, 53), ...v(5, 1)];
const bytes = f(1, [
  ...f(18, new TextEncoder().encode("EI0000000000000000")),
  ...f(14, d(17, 0)),
  ...f(15, [...f(12, st), ...f(15, f(2, st))]),
]);
const original = globalThis.fetch;
globalThis.fetch = async () =>
  new Response(Buffer.from(bytes).toString("base64"));
try {
  const response = await worker.fetch(
    new Request("https://example.test/api/profile", {
      method: "POST",
      body: JSON.stringify({ eid: "EI0000000000000000" }),
    }),
  );
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.artifacts.craftingXp, 0);
  assert.equal(data.artifactsDb.artifactStatus[0].count, 53);
  assert.equal(data.artifactsDb.artifactStatus[0].recipeDiscovered, true);
  assert.equal(data.artifactsDb.virtueAfxDb.artifactStatus[0].spec.name, 6);
} finally {
  globalThis.fetch = original;
}
console.log(
  "Crafting passes recursive and direct material counts, shared budgets, protected gear, recipe locks, large inventories, separate domains, lifetime odds and protocol fields.",
);
