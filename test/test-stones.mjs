import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CATALOG,
  stonePlan,
  optimize,
  value,
  demoProfile,
  normalize,
} from "../src/domain/index.js";
let seed = 35;
const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const arts = CATALOG.filter((x) => x.type === 0),
  stones = CATALOG.filter((x) => x.type === 1);
function bruteStones(items, goal, p) {
  const bare = items.map((a) => ({ ...a, stones: [] })),
    slots = bare.reduce((n, a) => n + a.slots, 0);
  let best = 1;
  function walk(i, chosen) {
    if (i === p.stonePool.length) {
      best = Math.max(
        best,
        value([...bare, { id: 10000, delta: 0, stones: chosen }], goal, p),
      );
      return;
    }
    for (
      let n = 0;
      n <= Math.min(p.stonePool[i].quantity, slots - chosen.length);
      n++
    )
      walk(i + 1, [...chosen, ...Array(n).fill(p.stonePool[i])]);
  }
  walk(0, []);
  return best;
}
test("stone allocation and loadout search honor socket limits and available copies", () => {
  for (let trial = 0; trial < 24; trial++) {
    const items = Array.from({ length: 8 }, (_, i) => ({
      ...arts[Math.floor(rand() * arts.length)],
      uid: String(i),
      stones: [],
    }));
    const p = {
      ...demoProfile(),
      slots: trial % 2 ? 4 : 2,
      pe: Math.floor(rand() * 150),
      rcb: 5 + rand() * 535,
      feedBoost: rand() > 0.5,
      soulBoost: rand() > 0.5,
      away: rand() > 0.5,
      lay: 100,
      ship: 10 + rand() * 200,
      resocket: true,
      stonePool: Array.from({ length: 5 }, () => ({
        ...stones[Math.floor(rand() * stones.length)],
        quantity: 1,
      })),
    };
    for (const goal of [
      "wealth",
      "research",
      "prestige",
      "growth",
      "duration",
      "delivery",
    ]) {
      const set = items.slice(0, p.slots),
        got = stonePlan(set, goal, p),
        want = bruteStones(set, goal, p);
      assert.ok(Math.abs(got.score / want - 1) < 1e-9, "stone plan " + goal);
      let best = 1;
      function subsets(start, chosen) {
        if (chosen.length === p.slots || start === items.length) {
          best = Math.max(best, stonePlan(chosen, goal, p).score);
          return;
        }
        subsets(start + 1, chosen);
        if (!chosen.some((a) => a.id === items[start].id))
          subsets(start + 1, [...chosen, items[start]]);
      }
      subsets(0, []);
      const optimal = optimize(items, goal, p);
      assert.ok(
        Math.abs(optimal.score / best - 1) < 1e-9,
        "optimized stone search " + goal,
      );
      const used = new Map();
      for (const a of optimal.items) {
        assert.ok(a.stones.length <= a.slots);
        for (const s of a.stones) used.set(s.key, (used.get(s.key) || 0) + 1);
      }
      for (const [key, count] of used)
        assert.ok(
          count <=
            p.stonePool
              .filter((s) => s.key === key)
              .reduce((n, s) => n + s.quantity, 0),
        );
      assert.ok(
        Math.abs(value(optimal.items, goal, p) / best - 1) < 1e-9,
        `returned stones do not realize the score for ${goal}, trial ${trial}`,
      );
    }
  }
});
test("string enums and snake case include both loose and equipped stones", () => {
  const parsed = normalize({
    game: { permit_level: 1 },
    artifacts_db: {
      inventory_items: [
        {
          item_id: 1,
          quantity: 1,
          artifact: {
            spec: {
              name: "DEMETERS_NECKLACE",
              level: "GREATER",
              rarity: "EPIC",
            },
            stones: [{ name: "SOUL_STONE", level: "NORMAL", rarity: "COMMON" }],
          },
        },
        {
          quantity: 3,
          artifact: {
            spec: { name: "SOUL_STONE", level: "NORMAL", rarity: "COMMON" },
          },
        },
      ],
    },
  });
  assert.equal(parsed.items.length, 1);
  assert.equal(
    parsed.stonePool.reduce((s, x) => s + x.quantity, 0),
    4,
  );
  assert.equal(parsed.slots, 4);
  assert.equal(parsed.items[0].stones.length, 1);
  assert.equal(parsed.items[0].stones[0].key, parsed.stonePool[0].key);
});
