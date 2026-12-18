import assert from "node:assert/strict";
import {
  CATALOG,
  droneStats,
  optimize,
  demoProfile,
} from "../src/domain/index.js";
const art = (key) => ({
  ...CATALOG.find((a) => a.key === key),
  uid: key,
  stones: [],
});
const b = art("21:3:3"),
  m = art("3:3:3"),
  k = art("4:3:3"),
  commonBeak = art("4:3:0");
const p = {
  ...demoProfile(),
  slots: 4,
  resocket: true,
  droneEnlightenment: false,
};
const close = (a, candidate) =>
  assert.ok(Math.abs(a / candidate - 1) < 1e-10, `${a} matches ${candidate}`);
let plan = optimize([b, m, k, commonBeak, ...p.items], "drones", p);
close(plan.score, 23);
assert.equal(plan.items.length, 3);
assert.equal(new Set(plan.items.map((a) => a.id)).size, 3);
assert.equal(droneStats(plan.items, p).goldChance, 1);
plan = optimize([b, m, k], "drones", { ...p, slots: 2 });
close(plan.score, 10);
assert.deepEqual(
  plan.items.map((a) => a.id).sort((a, candidate) => a - candidate),
  [4, 21],
);
assert.equal(droneStats([commonBeak], p).goldChance, 1, "chance is capped");
const ep = { ...p, droneEnlightenment: true, stonePool: [] };
assert.equal(
  optimize([b, m, k], "drones", ep).items.length,
  0,
  "no clarity means no Enlightenment effect",
);
const c2 = CATALOG.find((s) => s.key === "40:0:0"),
  c4 = CATALOG.find((s) => s.key === "40:2:0");
plan = optimize([b, m, k], "drones", {
  ...ep,
  stonePool: [
    { ...c2, quantity: 1 },
    { ...c4, quantity: 2 },
  ],
});
close(plan.score, 23);
assert.equal(plan.items.flatMap((a) => a.stones).length, 3);
assert.equal(
  plan.items.find((a) => a.id === 4).stones[0].key,
  c2.key,
  "minimum clarity suffices for guaranteed beak",
);
plan = optimize([b, m, k], "drones", {
  ...ep,
  stonePool: [{ ...c4, quantity: 1 }],
});
close(plan.score, 1 / 0.3);
assert.equal(plan.items[0].id, 4);
const equipped = [
  { ...b, stones: [c4, c4, c4] },
  { ...m, stones: [c2] },
  { ...k, stones: [] },
];
plan = optimize(equipped, "drones", { ...ep, resocket: false });
close(plan.score, 7 * 1.325);
assert.equal(
  plan.items.length,
  2,
  "a beak without clarity contributes nothing",
);
// Independently enumerate scarce-stone placements and artifact subsets.
const pool = [c2, c2, c4];
const candidates = [b, m, art("4:2:1")];
let best = 1;
function assignments(set, index, used) {
  if (index === pool.length) {
    best = Math.max(best, droneStats(set, ep).score);
    return;
  }
  assignments(set, index + 1, used);
  for (let i = 0; i < set.length; i++)
    if (used[i] < set[i].slots) {
      set[i].stones.push(pool[index]);
      used[i]++;
      assignments(set, index + 1, used);
      used[i]--;
      set[i].stones.pop();
    }
}
for (let mask = 0; mask < 8; mask++) {
  const set = candidates
    .filter((_, i) => (mask >> i) & 1)
    .map((a) => ({ ...a, stones: [] }));
  if (set.length <= 2)
    assignments(
      set,
      0,
      set.map(() => 0),
    );
}
plan = optimize(candidates, "drones", {
  ...ep,
  slots: 2,
  stonePool: [
    { ...c2, quantity: 2 },
    { ...c4, quantity: 1 },
  ],
});
close(plan.score, best);
console.log(
  "Drone sets pass: capped gold, Standard/Pro permits, useful slots only, current clarity and globally optimal owned-clarity allocation.",
);
