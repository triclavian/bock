import assert from "node:assert/strict";
import { test } from "node:test";
import { catalogMap } from "../src/domain/catalog.js";
import { FARM_FACTS } from "../src/domain/farm.js";
import { povCurve, curveMinutes, POV_FACTS } from "../src/domain/pov.js";
import { planFuelTank, voyageSeconds } from "../src/domain/fuel-planner.js";
import completion from "../src/data/completion-facts.json" with { type: "json" };
import shop from "../src/data/pov-shop-facts.json" with { type: "json" };
import { povGuides } from "../src/guides/content/pov.js";

const paths = povGuides
  .find((g) => g.slug === "pov-routes")
  .sections.find((s) => s.id === "milestones")
  .blocks.filter((b) => b.type === "pov-path");
const profile = {
  slots: 4,
  epic: completion.epic.map(({ id, max }) => ({ id, level: max })),
  collectibles: {},
};
for (const egg of FARM_FACTS.customEggs) {
  const { dimension, value } = egg.buffs.at(-1);
  profile.collectibles[dimension] =
    (profile.collectibles[dimension] ?? 1) * value;
}
const farm = {
  eggId: 50,
  habs: Array(4).fill(18),
  vehicles: Array(17).fill(11),
  trainLength: Array(17).fill(10),
  commonResearch: shop.research.map(({ id, prices }) => ({
    id,
    level: prices.length,
  })),
};
// Representative builds for the general path. These are snapshots, not
// predictions of which drops a player will get on a given flight.
const starter = ["24:2:1", "27:2:0", "8:1:2", "21:2:2"];
const intermediate = ["24:2:2", "27:2:1", "8:1:2", "21:3:2"];
const advanced = ["24:2:2", "27:3:1", "8:1:2", "21:3:3"];
const general = ["24:2:2", "27:3:1", "8:3:2", "21:3:3"];
const legendary = ["24:3:3", "27:3:3", "8:3:3", "21:3:3"];
function deliveryGear(keys, quantum, stoneLevel = 2) {
  let slots = 0;
  return keys.map((key) => {
    const artifact = catalogMap.get(key);
    const stones = Array.from({ length: artifact.slots }, () =>
      catalogMap.get((slots++ < quantum ? "36:" : "1:") + stoneLevel + ":0"),
    );
    return { ...artifact, stones };
  });
}
function daysPerEgg(row, f, gear) {
  const lifetime = (te) => POV_FACTS.thresholds[te / 5 - 1] ?? 0;
  const curve = povCurve(f, { ...profile, te: row.from }, gear);
  return curveMinutes(curve, lifetime(row.to) - lifetime(row.from)) / 1440;
}

test("general estimates cover representative delivery stages, including stops before the final fleet", () => {
  // Model the production levels that change each bottleneck. Max other
  // levels isolate delivery time from the five days allowed for setup.
  const ids = [
    "micro_coupling",
    "dark_containment",
    "neural_net_refine",
    "hyper_portalling",
    "relativity_optimization",
    "wormhole_dampening",
    "timeline_diversion",
  ];
  for (const [from, keys, quantum, levels] of [
    [50, starter, 5, [0, 6, 0, 0, 0, 0, 0]],
    [80, starter, 5, [1, 13, 1, 0, 0, 0, 7]],
    [100, intermediate, 5, [1, 16, 4, 0, 0, 0, 14]],
    [125, intermediate, 2, [2, 21, 9, 0, 0, 5, 25]],
    [160, advanced, 3, [2, 25, 14, 0, 0, 12, 42]],
    [200, advanced, 4, [3, 25, 17, 2, 3, 18, 50]],
    [250, general, 2, [4, 25, 23, 12, 7, 25, 50]],
    [330, general, 0, [5, 25, 25, 25, 10, 25, 50]],
    [400, general, 0, [5, 25, 25, 25, 10, 25, 50]],
  ]) {
    const row = paths[0].rows.find((r) => r.from === from);
    const gear = deliveryGear(keys, quantum, from < 160 ? 1 : 2);
    const f = {
      ...farm,
      trainLength: Array(17).fill(5 + levels[0]),
      commonResearch: farm.commonResearch.map((r) => ({
        ...r,
        level: levels[ids.indexOf(r.id)] ?? r.level,
      })),
    };
    const early = {
      ...f,
      vehicles: Array(12).fill(11),
      trainLength: Array(12).fill(5),
    };
    const full = daysPerEgg(row, f, gear);
    let days = 5 * full;
    if (from === 50) {
      // C and I before the second K, K and R before the first gear swap on H.
      const later = { ...f, vehicles: Array(15).fill(11) };
      days =
        2 * daysPerEgg(row, early, []) +
        2 * daysPerEgg(row, later, []) +
        daysPerEgg(row, later, gear);
    } else if (from === 80 || from === 100) {
      // Last I before the first H. C can use delivery gear, but precedes
      // the fleet upgrade on K. Earlier contributions to K/R/H are ignored.
      days =
        daysPerEgg(row, early, []) + daysPerEgg(row, early, gear) + 3 * full;
    }
    const estimate = days / 0.97 + 5;
    assert.ok(
      estimate <= row.days && row.days - estimate < 16,
      from + " TE: " + estimate + " days",
    );
  }
});

test("the stated full-research sets fit and meet the late delivery goals", () => {
  for (const { fast, rows } of paths) {
    const gear = deliveryGear(fast ? legendary : general, fast ? 1 : 0);
    assert.equal(gear.flatMap((a) => a.stones).length, fast ? 11 : 8);
    const { stats } = povCurve(farm, profile, gear);
    const rate = stats.capacity * stats.layingPerChicken;
    assert.ok(rate < stats.shipping);
    assert.equal(((rate * 60) / 1e15).toFixed(2), fast ? "12.00" : "9.45");
    for (const row of rows.slice(-2)) {
      const days = 5 * daysPerEgg(row, farm, gear);
      assert.ok(days <= row.days && row.days - days < 16);
      if (fast)
        assert.ok(5 * daysPerEgg(row, farm, deliveryGear(legendary, 0)) > days);
    }
  }
});

test("500T PoV fuel and max-FTL flight budget with direct Humility fueling", () => {
  const tank = (ship) =>
    planFuelTank({
      capacity: 500e12,
      ship,
      duration: "epic",
      activeEgg: 52,
      virtue: true,
    });
  assert.equal(tank(10).count, 3);
  const exhen = tank(9);
  assert.equal(exhen.count, 7);
  assert.deepEqual(
    Object.fromEntries(exhen.fuels.map((f) => [f.egg, f.required])),
    { 50: 175e12, 54: 175e12, 53: 140e12, 52: 0 },
  );
  assert.equal(
    (Math.ceil(exhen.count / 3) * voyageSeconds(9, "epic", 60)) / 86400,
    4.8,
  );
  assert.equal(shop.shipPrices[9], 310e33);
});
