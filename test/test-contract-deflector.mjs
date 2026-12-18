import assert from "node:assert/strict";
import {
  CATALOG,
  demoProfile,
  optimize,
  productionAdvice,
  farmStats,
  stonePlan,
  value,
} from "../src/domain/index.js";
const art = (key, uid, stones = []) => ({
  ...CATALOG.find((a) => a.key === key),
  uid,
  quantity: 1,
  stones,
});
const quantum = CATALOG.find((a) => a.key === "36:2:0");
const compass = art("27:3:0", "compass"),
  strong = art("26:3:0", "strong"),
  weak = art("26:2:1", "weak", [quantum]),
  carrier = art("6:3:3", "carrier", [quantum, quantum, quantum]);
const p = {
  ...demoProfile(),
  slots: 2,
  items: [compass, strong, weak, carrier],
  stonePool: [{ ...quantum, quantity: 4 }],
};
const farm = {
  ...p.farms[1],
  vehicles: [0],
  equippedIds: [compass.uid, strong.uid],
};
const current = farmStats(farm, p);
for (const resocket of [false, true]) {
  const options = {
    ...p,
    resocket,
    lay: current.layingBare,
    ship: current.shippingBare,
  };
  const required = optimize(p.items, "delivery", {
    ...options,
    required: true,
  });
  const free = optimize(p.items, "delivery", { ...options, required: false });
  assert.ok(required.items.some((a) => a.uid === "strong"));
  assert.ok(!required.items.some((a) => a.uid === "weak"));
  assert.equal(required.items.length, 2);
  assert.ok(
    free.score > required.score,
    "removing the Deflector would raise personal delivery",
  );
  let best = 0;
  for (const other of p.items.filter((a) => a.id !== 26)) {
    const set = [strong, other];
    best = Math.max(
      best,
      resocket
        ? stonePlan(set, "delivery", options).score
        : value(set, "delivery", options),
    );
  }
  assert.equal(required.score, best, "remaining slot stays optimal");
  const noDeflector = p.items.filter((a) => a.id !== 26);
  assert.deepEqual(
    optimize(noDeflector, "delivery", { ...options, required: true }),
    optimize(noDeflector, "delivery", { ...options, required: false }),
    "no owned Deflector falls back to the ordinary optimizer",
  );
}
const constrained = productionAdvice(farm, { ...p, required: true });
const unrestricted = productionAdvice(farm, { ...p, required: false });
assert.ok(constrained.artifacts.items.some((a) => a.uid === "strong"));
assert.equal(constrained.artifacts.delivery, current.delivery);
assert.ok(unrestricted.artifacts.delivery > current.delivery);
assert.equal(
  farmStats(farm, p, [strong]).laying,
  farmStats(farm, p, []).laying,
  "own Deflector never becomes a received teammate bonus",
);
const gusset = art("8:3:2", "gusset");
const oneSlot = productionAdvice(
  { ...farm, equippedIds: [strong.uid] },
  { ...p, slots: 1, required: true, items: [strong, gusset] },
);
assert.ok(oneSlot.spaceArtifacts.equipped.some((a) => a.id === 26));
console.log(
  "Contract Deflector passes required strongest gear, optimal remaining slots, no-owned fallback, unchanged received bonuses and constrained upgrade estimates.",
);
