import assert from "node:assert/strict";
import { demoProfile, value } from "../src/domain/engine.js";
import { catalogMap } from "../src/domain/catalog.js";
import { compareCustomSet } from "../src/domain/loadout-comparison.js";
import { customDelta } from "../src/ui/custom-loadout.js";
import { prestigeEstimates } from "../src/domain/prestige.js";

const artifact = (key, uid) => ({
  ...catalogMap.get(key),
  uid,
  quantity: 1,
  stones: [],
  domain: "normal",
});
const profile = demoProfile();
const params = {
  ...profile,
  slots: 4,
  pe: 0,
  rcb: 100,
  lay: 100,
  ship: 100,
  away: false,
  feedBoost: false,
  soulBoost: false,
  resocket: false,
};
const necklace = artifact("6:0:0", "neck");
const cube = artifact("23:0:0", "cube");
const get = (comparison, key) => comparison.rows.find((row) => row.key === key);
const comparison = compareCustomSet({
  farm: profile.farms[0],
  profile,
  params,
  items: [necklace, cube],
  equipped: [],
  preload: (gear) => prestigeEstimates(params, gear, { event: 2 })[0],
});
assert.equal(get(comparison, "activeEarnings").values[0], 1.1);
assert.equal(get(comparison, "activeResearch").values[0], 1.1 / 0.95);
assert.equal(get(comparison, "researchCost").values[0], 0.95);
assert.deepEqual(get(comparison, "researchCost").values.slice(1), [1, 1]);
assert.ok(
  Math.abs(get(comparison, "prestige").values[0] - 1.1 ** 0.21) < 1e-12,
);
assert.equal(
  get(comparison, "activeEarnings").values[0],
  value([necklace, cube], "wealth", params),
);
assert.equal(
  get(comparison, "laying").values[0],
  get(comparison, "laying").values[2],
);
assert.deepEqual(customDelta(0.95, 1, true), { text: "-5%", kind: "gain" });
assert.deepEqual(customDelta(1, 0.95, true), { text: "+5.26%", kind: "loss" });
assert.deepEqual(customDelta(10, 0), { text: "From 0", kind: "gain" });
assert.equal(customDelta(0, 0).text, "0%");
assert.equal(customDelta(1, null).text, "—");
assert.equal(customDelta(1, Infinity).text, "—");

// Unknown equipment never silently becomes an empty equipped set.
const unknown = compareCustomSet({
  farm: null,
  profile,
  params,
  items: [],
  equipped: null,
});
assert.ok(unknown.rows.every((row) => row.values[1] === null));
assert.deepEqual(get(unknown, "delivery").values, [null, null, null]);

const light = artifact("5:0:0", "light");
const clarityNecklace = {
  ...necklace,
  stones: [catalogMap.get("40:1:0")],
  slots: 1,
};
const enlightened = compareCustomSet({
  farm: { ...profile.farms[0], eggId: 19 },
  profile,
  params: { ...params, enlightenment: true, droneEnlightenment: true },
  items: [light, clarityNecklace],
  equipped: [],
});
assert.ok(
  Math.abs(get(enlightened, "activeEarnings").values[0] - 1.5 * 1.05) < 1e-12,
);
assert.ok(!get(enlightened, "prestige"));
assert.ok(!get(enlightened, "duration"));
console.log(
  "Custom loadouts pass independent arithmetic, three baselines, unknown equipment and Enlightenment.",
);
