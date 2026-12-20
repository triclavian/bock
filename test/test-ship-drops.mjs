import assert from "node:assert/strict";
import { test } from "node:test";
import {
  henlinerContext,
  henlinerDrops,
  missionDropChance,
} from "../src/domain/ship-drops.js";
import data from "../src/data/guide-loot.json" with { type: "json" };

test("ship odds measure at least one drop, not expected item count", () => {
  const result = missionDropChance(0.02, 40);
  assert.ok(Math.abs(result.percent - (1 - 0.98 ** 40) * 100) < 1e-10);
  assert.notEqual(result.percent, 80);
  assert.equal(missionDropChance(0, 249), null);
  assert.equal(missionDropChance(-0.01, 249), null);
  assert.equal(missionDropChance(1.5, 249), null);
  assert.equal(missionDropChance(0.01, 0), null);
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
});

test("Henliner equation covers all 21 artifacts, 3 materials, and 10 stones/fragments", () => {
  const context = { stars: 8, capacity: 249 };
  // T4 Compass (27:3:0): ~42% untargeted, ~80% targeted on 8* max-ZG ExLiner.
  const compass = henlinerDrops("27:3:0", context);
  assert.equal(compass.stars, 8);
  assert.equal(compass.rows.length, 2);
  const byMode = Object.fromEntries(
    compass.rows.map((r) => [r.mode, r.percent]),
  );
  assert.ok(byMode.untargeted > 35 && byMode.untargeted < 50);
  assert.ok(byMode.targeted > 70 && byMode.targeted < 90);
  assert.ok(byMode.targeted > byMode.untargeted);

  // Secondary artifact families (e.g. T4 Carved Rainstick 22:3:0) work too.
  const rainstick = henlinerDrops("22:3:0", context);
  assert.equal(rainstick.rows.length, 2);
  assert.ok(rainstick.rows[0].percent > 30 && rainstick.rows[0].percent < 55);

  // Crafting materials: T3 Tau Ceti Geode (18:2:0) and T1 Gold Meteorite (17:0:0).
  const geodeT3 = henlinerDrops("18:2:0", context);
  assert.equal(geodeT3.rows.length, 2);
  assert.ok(geodeT3.rows[1].percent > geodeT3.rows[0].percent);
  const goldT1 = henlinerDrops("17:0:0", context);
  assert.deepEqual(
    goldT1.rows.map((r) => r.mode),
    ["targeted"],
  );
  assert.ok(goldT1.rows[0].percent > 99);

  // Stones and fragments: Lunar fragment (46:0:0), Prophecy fragment (48:0:0),
  // Prophecy T2 (39:0:0) & T3 (39:1:0), craft-only T4 Prophecy (39:2:0).
  const lunarFrag = henlinerDrops("46:0:0", context);
  assert.deepEqual(
    lunarFrag.rows.map((r) => r.mode),
    ["targeted"],
  );
  assert.ok(lunarFrag.rows[0].percent > 99);
  const propFrag = henlinerDrops("48:0:0", context);
  assert.equal(propFrag.rows.length, 2);
  const propT3 = henlinerDrops("39:1:0", context);
  assert.equal(propT3.rows.length, 2);
  assert.ok(propT3.rows[1].percent > 33 && propT3.rows[1].percent < 41);
  assert.equal(henlinerDrops("39:2:0", context), null);

  // Craft-only items (T4 Book of Basan) and unknown keys return null.
  assert.equal(henlinerDrops("10:3:0", context), null);
  assert.equal(henlinerDrops("missing", context), null);
  assert.equal(henlinerDrops("27:3:0", { stars: 9, capacity: 249 }), null);

  // Every droppable non-T1 artifact, material, and stone tier returns odds at 8*.
  for (const a of data.artifacts) {
    for (let ti = 1; ti < a.tiers.length; ti++) {
      const t = a.tiers[ti];
      const level = a.stone ? ti - 1 : ti;
      const res = henlinerDrops(`${a.id}:${level}:0`, context);
      if (t.drops)
        assert.ok(res && res.rows.length >= 1, `${a.name} T${ti + 1}`);
      else assert.equal(res, null, `${a.name} T${ti + 1}`);
    }
    if (a.stone) {
      const frag = henlinerDrops(`${a.fragId}:0:0`, context);
      assert.ok(frag && frag.rows.length >= 1, `${a.name} Fragment`);
    }
  }
});
