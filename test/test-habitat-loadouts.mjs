import assert from "node:assert/strict";
import {
  CATALOG,
  demoProfile,
  farmStats,
  habitatGussets,
  optimize,
  productionAdvice,
  stonePlan,
  value,
} from "../src/domain/index.js";
const art = (key, uid, stones = []) => ({
  ...CATALOG.find((a) => a.key === key),
  uid,
  quantity: 1,
  stones,
});
const quantum = CATALOG.find((s) => s.key === "36:1:0"),
  tachyon = CATALOG.find((s) => s.key === "1:1:0");
const gusset = art("8:2:1", "gusset", [tachyon]),
  weakGusset = art("8:1:2", "weak-gusset", [quantum, quantum]),
  largeGusset = art("8:3:2", "large-gusset", [quantum, quantum]),
  cube = art("23:1:2", "cube", [quantum, quantum]),
  compass = art("27:2:1", "compass", [quantum]),
  metronome = art("24:2:1", "metronome", [tachyon]),
  deflector = art("26:1:0", "deflector");
const p = {
  ...demoProfile(),
  items: [gusset, weakGusset, cube, compass, metronome, deflector],
  stonePool: [
    { ...quantum, quantity: 5 },
    { ...tachyon, quantity: 2 },
  ],
};
const farm = {
  ...p.farms[1],
  equippedIds: [gusset.uid, deflector.uid, metronome.uid, compass.uid],
};
farm.numChickens = farmStats(farm, p).capacity;
const current = farmStats(farm, p),
  bare = farmStats(farm, p, []);
assert.ok(current.population > bare.capacity);
assert.equal(current.population, current.capacity);
assert.ok(current.capacity > farmStats(farm, p, [weakGusset]).capacity);
assert.deepEqual(
  habitatGussets(farm, p).map((a) => a.uid),
  ["gusset"],
);
assert.deepEqual(
  habitatGussets(farm, p, [...p.items, largeGusset]).map((a) => a.uid),
  ["gusset", "large-gusset"],
  "a stronger Gusset is legal; a weaker one with more sockets is not",
);
assert.equal(habitatGussets({ ...farm, numChickens: bare.capacity }, p), null);
assert.ok(habitatGussets({ ...farm, numChickens: bare.capacity + 1 }, p));
const uneven = {
  ...farm,
  numChickens: bare.capacity / 2,
  habPopulation: [bare.habCapacities[0] + 100, 0, 0, 0],
};
assert.ok(
  habitatGussets(uneven, p),
  "each occupied habitat must fit, even with spare space elsewhere",
);
for (const resocket of [false, true]) {
  const options = {
    ...p,
    resocket,
    required: true,
    lay: current.layingBare,
    ship: current.shippingBare,
    requiredGussets: habitatGussets(farm, p),
  };
  const prestigeItems = [...p.items, art("11:3:0", "feather")];
  const prestige = optimize(prestigeItems, "prestige", options);
  assert.ok(prestige.items.some((a) => a.id === 8));
  const multi = optimize(prestigeItems, "prestige", {
    ...options,
    multistige: true,
    equipped: [gusset],
  });
  const withoutGusset = optimize(
    prestigeItems.filter((a) => a.id !== 8),
    "prestige",
    { ...options, multistige: true, requiredGussets: null },
  );
  if (resocket) {
    assert.ok(multi.items.every((a) => a.id !== 8));
    assert.equal(multi.score, withoutGusset.score);
  } else {
    // The second Tachyon stone is stuck on the Gusset.
    assert.ok(multi.items.some((a) => a.uid === gusset.uid));
    assert.ok(
      Math.abs(
        multi.score / withoutGusset.score - (1 + tachyon.delta) ** 0.21,
      ) < 1e-12,
    );
  }
  const plan = optimize(p.items, "delivery", options);
  assert.ok(plan.items.some((a) => a.uid === gusset.uid));
  assert.ok(plan.items.some((a) => a.id === 26));
  assert.ok(farmStats(farm, p, plan.items).capacity >= current.population);
  let best = 0;
  const visit = (i, selected) => {
    if (selected.length === p.slots || i === p.items.length) {
      if (
        !selected.some((a) => a.uid === gusset.uid) ||
        !selected.some((a) => a.id === 26)
      )
        return;
      best = Math.max(
        best,
        resocket
          ? stonePlan(selected, "delivery", options).score
          : value(selected, "delivery", options),
      );
      return;
    }
    visit(i + 1, selected);
    if (!selected.some((a) => a.id === p.items[i].id))
      visit(i + 1, [...selected, p.items[i]]);
  };
  visit(0, []);
  assert.ok(
    Math.abs(plan.score - best) < 1e-10,
    "remaining slots and stones still maximize legal delivery",
  );
  const two = optimize(p.items, "delivery", { ...options, slots: 2 });
  assert.deepEqual(new Set(two.items.map((a) => a.id)), new Set([8, 26]));
  const unrestricted = optimize(p.items, "delivery", {
    ...options,
    requiredGussets: null,
  });
  assert.ok(
    unrestricted.score > plan.score,
    "regression reproduces the impossible old gain",
  );
}
const advice = productionAdvice(farm, { ...p, required: true });
assert.ok(advice.artifacts.items.some((a) => a.uid === gusset.uid));
assert.ok(advice.artifacts.capacity >= current.population);
assert.equal(
  advice.current.capacity,
  current.capacity,
  "current farm capacity already includes its Gusset",
);
assert.equal(
  farmStats(farm, p, [cube]).population,
  current.population,
  "actual chicken population stays fixed; illegal sets are excluded instead of deleting chickens",
);
assert.deepEqual(farmStats(farm, p, [cube]).equipped, [cube]);
for (const goal of [
  "wealth",
  "research",
  "prestige",
  "growth",
  "duration",
  "drones",
]) {
  const plan = optimize(p.items, goal, {
    ...p,
    resocket: true,
    requiredGussets: habitatGussets(farm, p),
  });
  assert.ok(
    plan.items.some((a) => a.uid === gusset.uid),
    goal + " must keep sufficient capacity",
  );
  assert.ok(farmStats(farm, p, plan.items).capacity >= current.population);
}
// Enlightenment capacity depends on the Gusset's clarity stones. Reserve those
// physical stones before allocating the rest to a drone set or another goal.
const clarity = CATALOG.find((s) => s.key === "40:1:0");
const enlightenedGusset = art("8:3:2", "enlightened-gusset", [
  clarity,
  clarity,
]);
const brooch = art("21:3:2", "brooch"),
  medallion = art("3:3:2", "medallion");
const ep = {
  ...p,
  items: [enlightenedGusset, brooch, medallion],
  stonePool: [{ ...clarity, quantity: 3 }],
};
const enlightenedFarm = {
  ...farm,
  type: 2,
  eggId: 19,
  equippedIds: [enlightenedGusset.uid],
};
enlightenedFarm.numChickens = farmStats(enlightenedFarm, ep).capacity;
for (const goal of ["drones", "duration"]) {
  const plan = optimize(ep.items, goal, {
    ...ep,
    resocket: true,
    droneEnlightenment: true,
    requiredGussets: habitatGussets(enlightenedFarm, ep),
  });
  assert.deepEqual(plan.items.find((a) => a.id === 8).stones, [
    clarity,
    clarity,
  ]);
  assert.ok(
    plan.items.flatMap((a) => a.stones).filter((s) => s.key === clarity.key)
      .length <= 3,
  );
  assert.ok(
    farmStats(enlightenedFarm, ep, plan.items).capacity >=
      enlightenedFarm.numChickens,
  );
}
const virtueGusset = { ...gusset, domain: "virtue", uid: "virtue-gusset" };
const vp = { ...p, items: [...p.items, virtueGusset] };
assert.deepEqual(
  habitatGussets({ ...farm, eggId: 50 }, vp).map((a) => a.uid),
  ["virtue-gusset"],
);
console.log(
  "Habitat loadouts pass full and uneven habs, replacement strength, joint Deflector constraints, optimal legal delivery, all goals, Enlightenment clarity budgets and PoV isolation.",
);
