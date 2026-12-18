import assert from "node:assert/strict";
import { CATALOG, demoProfile, optimize, value } from "../src/domain/index.js";

const art = (key, stones = []) => ({
  ...CATALOG.find((a) => a.key === key),
  uid: key,
  quantity: 1,
  stones,
});
const life = CATALOG.find((s) => s.key === "38:1:0"),
  shell = CATALOG.find((s) => s.key === "32:1:0"),
  dilithium = CATALOG.find((s) => s.key === "31:1:0");
const filler = [art("6:2:1"), art("12:2:1"), art("24:2:1"), art("27:2:1")];
const base = { ...demoProfile(), stonePool: [], lay: 100, ship: 100 };

for (const resocket of [false, true]) {
  const p = { ...base, resocket, virtueMode: true };
  const empty = optimize(filler, "growth", p);
  assert.deepEqual(
    empty.items,
    [],
    "PoV gear with no hatchery effect leaves every slot empty",
  );
  assert.equal(empty.score, 1);
  assert.deepEqual(optimize([], "growth", p).items, []);
  const chalice = art("9:2:0");
  const growth = optimize([...filler, chalice], "growth", p);
  assert.deepEqual(
    growth.items.map((a) => a.uid),
    [chalice.uid],
  );
  assert.equal(growth.score, value([chalice], "growth", p));
  assert.deepEqual(
    optimize([art("28:2:0")], "growth", p).items,
    [],
    "boost effectiveness does not help PoV hatcheries",
  );
  assert.equal(
    optimize([art("28:2:0")], "growth", { ...p, virtueMode: false }).items
      .length,
    1,
  );

  const stoneCarrier = { ...filler[0], stones: [life] };
  const carried = optimize([stoneCarrier, ...filler.slice(1)], "growth", {
    ...p,
    stonePool: [{ ...life, quantity: 1 }],
  });
  assert.equal(
    carried.items.length,
    1,
    "a useful stone keeps its otherwise unrelated carrier",
  );
  assert.equal(carried.items[0].stones[0].key, life.key);
  assert.equal(carried.score, 1 + life.delta);
  const irrelevant = optimize(
    [{ ...stoneCarrier, stones: [shell] }],
    "growth",
    {
      ...p,
      stonePool: [{ ...shell, quantity: 1 }],
    },
  );
  assert.deepEqual(
    irrelevant.items,
    [],
    "unrelated stones do not justify a carrier",
  );

  const required = art("8:2:1");
  const legal = optimize([...filler, required], "growth", {
    ...p,
    requiredGussets: [required],
  });
  assert.deepEqual(
    legal.items.map((a) => a.uid),
    [required.uid],
    "required habitat capacity survives cleanup",
  );
  const deflector = art("26:1:0");
  assert.deepEqual(
    optimize([deflector, ...filler], "delivery", {
      ...p,
      required: true,
      requiredGussets: [required],
    }).items,
    [],
    "an unavailable required Gusset does not produce an illegal set",
  );
  assert.deepEqual(
    optimize([deflector, ...filler], "delivery", {
      ...p,
      required: true,
      lay: 1,
      ship: 1000,
    })
      .items.map((a) => a.id)
      .sort((a, b) => a - b),
    [24, 26],
    "keep the required Deflector and laying gain, omit surplus shipping",
  );
}

const duration = optimize(filler, "duration", {
  ...base,
  resocket: true,
  stonePool: [{ ...dilithium, quantity: 1 }],
});
assert.equal(duration.items.length, 1);
assert.equal(duration.items[0].stones[0].key, dilithium.key);
assert.equal(duration.score, value(duration.items, "duration", base));
assert.deepEqual(
  optimize(filler, "duration", { ...base, resocket: true }).items,
  [],
);

// Every optional artifact left in an ordinary recommendation must improve it.
for (const resocket of [false, true])
  for (const goal of [
    "wealth",
    "research",
    "prestige",
    "growth",
    "duration",
    "delivery",
    "drones",
  ]) {
    const p = { ...demoProfile(), resocket, lay: 100, ship: 20 };
    const result = optimize(p.items, goal, p);
    assert.equal(result.score, value(result.items, goal, p));
    for (let i = 0; i < result.items.length; i++)
      assert.ok(
        value(
          result.items.filter((_, j) => i !== j),
          goal,
          p,
        ) <
          result.score * (1 - 1e-12),
        `${goal}: every remaining artifact contributes`,
      );
  }
console.log(
  "Useful loadouts pass empty PoV hatcheries, partial sets, useful stone carriers, unrelated stones, required capacity/support and all-goal contributions.",
);
