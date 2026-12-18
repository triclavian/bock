import assert from "node:assert/strict";
import { test } from "node:test";
import {
  henlinerContext,
  henlinerDrops,
  missionDropChance,
} from "../src/domain/ship-drops.js";
import facts from "../src/data/ship-drop-facts.json" with { type: "json" };
test("ship odds measure at least one drop, not expected item count", () => {
  const result = missionDropChance(20, 1000, 40);
  assert.ok(Math.abs(result.percent - (1 - 0.98 ** 40) * 100) < 1e-10);
  assert.notEqual(result.percent, 80);
  assert.equal(missionDropChance(1, 10000, 249), null);
  assert.equal(missionDropChance(0, 10000, 249), null);
  assert.equal(missionDropChance(100, 100, 249), null);
});
test("Henliner odds require actual progress and known capacity research", () => {
  assert.equal(henlinerContext({}), null);
  assert.equal(
    henlinerContext({
      artifactsDb: { missionProgress: [{ ship: 10, points: 0, level: 0 }] },
      game: { epicResearch: [] },
    }),
    null,
  );
  assert.equal(henlinerDrops("27:3:0", null), null);
  const b = {
    artifactsDb: { missionProgress: [{ ship: 10, points: 140, level: 1 }] },
    game: { epicResearch: [{ id: "afx_mission_capacity", level: 10 }] },
  };
  assert.deepEqual(henlinerContext(b), {
    stars: 3,
    capacity: 174,
  });
  const unknownResearch = structuredClone(b);
  delete unknownResearch.game;
  assert.equal(henlinerContext(unknownResearch), null);
  b.game.epicResearch = [];
  assert.equal(henlinerContext(b).capacity, 116);
  const context = { stars: 8, capacity: 249 };
  const result = henlinerDrops("27:3:0", context);
  for (const row of result.rows) {
    const [count, total] = facts.levels[8]["27:3:0"][row.mode];
    assert.deepEqual(
      { percent: row.percent },
      missionDropChance(count, total, 249),
    );
  }
  assert.equal(henlinerDrops("missing", context), null);
});
