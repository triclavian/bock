import assert from "node:assert/strict";
import {
  CATALOG,
  demoProfile,
  factors,
  value,
  optimize,
} from "../src/domain/index.js";
const shell = CATALOG.find((x) => x.id === 32 && x.delta === 0.08);
const epic = {
  ...CATALOG.find((x) => x.key === "6:2:2"),
  uid: "t3-epic",
  quantity: 1,
  stones: [shell, shell],
};
const common = {
  ...CATALOG.find((x) => x.key === "6:3:0"),
  uid: "t4-common",
  quantity: 1,
  stones: [],
};
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} == ${b}`);
near(factors([epic]).egg, 2.0412);
near(factors([common]).egg, 2);
for (const slots of [2, 4]) {
  const p = {
    ...demoProfile(),
    slots,
    away: false,
    feedBoost: true,
    soulBoost: true,
    resocket: false,
  };
  near(value([epic], "wealth", p) / value([common], "wealth", p), 1.0206);
  near(
    value([epic], "prestige", p) / value([common], "prestige", p),
    1.004291225879854,
  );
  assert.equal(optimize([common, epic], "prestige", p).items[0].uid, epic.uid);
  const resocket = {
    ...p,
    resocket: true,
    stonePool: [{ ...shell, quantity: 2 }],
  };
  const planned = optimize([common, epic], "prestige", resocket);
  assert.equal(planned.items[0].uid, epic.uid);
  assert.equal(planned.items[0].stones.length, 2);
  assert.equal(
    optimize([common, epic], "prestige", {
      ...resocket,
      stonePool: [{ ...shell, quantity: 1 }],
    }).items[0].uid,
    common.uid,
    "with only one 8% stone, the bare T4 wins",
  );
}
console.log(
  "Prestige necklace regression passes: +75% with two +8% stones beats bare +100%; insufficient stone supply correctly picks T4.",
);
// Reproduce the user's before/after screenshots, including the feather's lost Terra stone.
const item = (key, stones = []) => ({
  ...CATALOG.find((a) => a.key === key),
  stones,
});
const terra = CATALOG.find((a) => a.id === 37 && a.delta === 50);
const before = [
  item("11:2:1", [terra]),
  item("6:3:0"),
  item("12:2:1", [shell]),
  item("7:2:2", [shell]),
];
const after = [
  item("11:2:1", [shell]),
  item("6:2:2", [shell, shell]),
  item("12:2:1", [shell]),
  item("7:2:2", [shell]),
];
const screenshotParams = {
  ...demoProfile(),
  rcb: 540,
  away: false,
  feedBoost: false,
  soulBoost: false,
};
near(value(before, "prestige", screenshotParams), 2.0914139513809085);
near(value(after, "prestige", screenshotParams), 2.1034796062502723);
near(
  value(after, "wealth", screenshotParams) /
    value(before, "wealth", screenshotParams),
  1.027771783783784,
);
console.log(
  "Screenshot regression passes: +2.777% earnings becomes +0.577% fresh SE, including the removed Terra stone.",
);
