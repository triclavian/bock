import assert from "node:assert/strict";
import fs from "node:fs";
import {
  decodeContract,
  decodeCustomEgg,
  decodeCoop,
} from "../src/server/protocol.js";
import { resolveContract, hasContractGoals } from "../src/server/upstream.js";
import { contractGradeSpec } from "../src/domain/farm.js";
const api = {
  decodeContract,
  decodeCustomEgg,
  decodeCoop,
  resolveContract,
  hasContractGoals,
};
const vi = (n) => {
  const out = [];
  do {
    let b = n & 127;
    n = Math.floor(n / 128);
    if (n) b |= 128;
    out.push(b);
  } while (n);
  return out;
};
const f = (k, b) => [...vi(k * 8 + 2), ...vi(b.length), ...b],
  str = (k, s) => f(k, [...new TextEncoder().encode(s)]),
  dbl = (k, n) => {
    const b = new Uint8Array(8);
    new DataView(b.buffer).setFloat64(0, n, true);
    return [...vi(k * 8 + 1), ...b];
  };
const legacy = api.decodeContract(
  new Uint8Array([...str(1, "legacy"), ...f(3, dbl(2, 1e18))]),
);
assert.equal(legacy.goals[0].targetAmount, 1e18);
const graded = api.decodeContract(
  new Uint8Array([
    ...str(1, "graded"),
    ...f(20, [8, 5, ...f(2, dbl(2, 2e18))]),
  ]),
);
assert.equal(graded.gradeSpecs[0].goals[0].targetAmount, 2e18);
const incomplete = {
  contractIdentifier: "graded",
  contract: { identifier: "graded", name: "Name only", gradeSpecs: [] },
};
api.resolveContract(incomplete, [graded]);
assert.equal(incomplete.contract.gradeSpecs[0].goals[0].targetAmount, 2e18);
assert.equal(api.hasContractGoals({ identifier: "name-only" }), false);
assert.equal(api.hasContractGoals(graded), true);
const bundled = JSON.parse(fs.readFileSync("src/data/contract-facts.json"));
assert.ok(bundled.length > 100);
const unavailable = bundled.filter((c) => !api.hasContractGoals(c));
assert.equal(unavailable.length, 1);
assert.equal(unavailable[0].identifier, "spring-break-2022");
console.log(
  "Contract goals pass: legacy and grade protobuf fields, metadata-only recovery, incomplete detection and all bundled definitions.",
);

const observedAt = 1_800_000_000;
const offline = api.decodeCoop(
  new Uint8Array(
    f(4, [...dbl(6, 2), ...f(18, [...dbl(22, -7200), ...vi(13 * 8), 1])]),
  ),
  [],
  observedAt,
);
assert.equal(offline.production[0].offlineSeconds, 3600);
assert.equal(
  offline.production[0].lastFarmSaveAt,
  observedAt - 7200,
  "check-in evidence keeps the uncapped farm-save time",
);
assert.equal(offline.production[0].siloSeconds, 3600);
const hidden = api.decodeCoop(new Uint8Array(f(4, dbl(6, 2))), []);
assert.equal(hidden.production[0].offlineSeconds, 0);
assert.equal(hidden.production[0].lastFarmSaveAt, null);
assert.equal(offline.contributors.length, 0);
console.log(
  "Anonymous offline production decode respects last-report age and silo capacity; no timestamp means no assumed banked eggs.",
);

const partial = {
  contractIdentifier: "custom-costumes-2026",
  contract: {
    identifier: "custom-costumes-2026",
    goals: [{ targetAmount: 100 }],
    name: "",
  },
};
api.resolveContract(partial, [
  {
    identifier: "custom-costumes-2026",
    name: "Custom Costumes",
    customEggId: "pegg",
    goals: [{ targetAmount: 200 }],
  },
]);
assert.equal(partial.contract.name, "Custom Costumes");
assert.equal(partial.contract.customEggId, "pegg");
assert.equal(
  partial.contract.goals[0].targetAmount,
  100,
  "display enrichment preserves known goals",
);

const partialRules = {
  contractIdentifier: "graded",
  grade: 5,
  timeAccepted: 200,
  contract: {
    identifier: "graded",
    name: "Saved name",
    startTime: 100,
    goals: [{ targetAmount: 123 }],
  },
};
const currentRules = {
  identifier: "graded",
  startTime: 100,
  gradeSpecs: [
    {
      grade: 5,
      goals: [{ targetAmount: 456 }],
      modifiers: [{ dimension: 4, value: 3 }],
    },
  ],
};
api.resolveContract(partialRules, [currentRules]);
assert.equal(partialRules.contract.gradeSpecs[0].modifiers[0].value, 3);
assert.equal(
  partialRules.contract.goals[0].targetAmount,
  123,
  "rules enrichment preserves saved goals",
);
const oldRun = {
  ...partialRules,
  contract: { ...partialRules.contract, gradeSpecs: [], startTime: 50 },
};
api.resolveContract(oldRun, [currentRules]);
assert.equal(
  oldRun.contract.gradeSpecs.length,
  0,
  "never borrow rules from a different release",
);
assert.equal(
  contractGradeSpec(currentRules, 4),
  undefined,
  "a labeled AAA spec must not be borrowed for AA",
);
for (const identifier of [
  "time-saver-2021",
  "deep-foods-2020",
  "pi-day-2022",
  "rocket-diesel-2026",
]) {
  const definition = bundled
    .filter((c) => c.identifier === identifier)
    .sort((a, b) => b.startTime - a.startTime)[0];
  const local = {
    contractIdentifier: identifier,
    grade: 5,
    timeAccepted: 1793638801,
    contract: {},
  };
  api.resolveContract(local, bundled);
  assert.equal(local.contract.startTime, definition.startTime);
  assert.deepEqual(
    contractGradeSpec(local.contract, 5).modifiers,
    [],
    "recent standard rules are explicitly known",
  );
}

const custom = api.decodeCustomEgg(
  new Uint8Array([...str(1, "future-egg"), ...str(2, "Future Egg")]),
);
assert.equal(custom.identifier, "future-egg");
assert.equal(custom.name, "Future Egg");
