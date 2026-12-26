import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CATALOG,
  optimize,
  value,
  demoProfile,
  normalize,
} from "../src/domain/index.js";

const base = demoProfile();
function brute(items, goal, p) {
  let best = 1;
  function walk(start, set) {
    if (set.length === p.slots || start === items.length) {
      best = Math.max(best, value(set, goal, p));
      return;
    }
    walk(start + 1, set);
    if (!set.some((x) => x.id === items[start].id))
      walk(start + 1, [...set, items[start]]);
  }
  walk(0, []);
  return best;
}
test("fixed sockets match exhaustive search across 70 inventories and six goals", () => {
  let seed = 401;
  const random = () =>
    (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const arts = CATALOG.filter((x) => x.type === 0),
    stones = CATALOG.filter((x) => x.type === 1);
  for (let trial = 0; trial < 70; trial++) {
    const items = Array.from({ length: 11 }, (_, i) => {
      const a = arts[Math.floor(random() * arts.length)];
      return {
        ...a,
        uid: String(i),
        stones: Array.from(
          { length: a.slots },
          () => stones[Math.floor(random() * stones.length)],
        ),
      };
    });
    const p = {
      ...base,
      items,
      resocket: false,
      slots: trial % 2 ? 4 : 2,
      pe: Math.floor(random() * 250),
      rcb: 20 + random() * 520,
      feedBoost: random() > 0.5,
      soulBoost: random() > 0.5,
      away: random() > 0.5,
      lay: 10 + random() * 100,
      ship: 10 + random() * 100,
    };
    for (const goal of [
      "wealth",
      "research",
      "prestige",
      "growth",
      "duration",
      "delivery",
    ]) {
      const label = "trial " + trial + ", " + goal;
      const got = optimize(items, goal, p);
      const want = brute(items, goal, p);
      assert.ok(
        Math.abs(got.score / want - 1) < 1e-9,
        `optimizer mismatch ${label}: ${got.score} vs ${want}`,
      );
      assert.ok(
        Math.abs(value(got.items, goal, p) / want - 1) < 1e-9,
        label + ": returned gear must realize the score",
      );
      for (const a of got.items) {
        const owned = items.find((x) => x.uid === a.uid);
        assert.equal(a.key, owned.key, label);
        assert.deepEqual(
          a.stones.map((s) => s.key).sort(),
          owned.stones.map((s) => s.key).sort(),
          label,
        );
      }
      assert.equal(new Set(got.items.map((x) => x.id)).size, got.items.length);
      assert.ok(got.items.length <= p.slots);
    }
  }
});

test("a standard permit uses two slots", () => {
  assert.equal(
    normalize({ game: { permitLevel: 0 }, artifactsDb: { inventoryItems: [] } })
      .slots,
    2,
  );
});
