import { int, dbl } from "./helpers/wire.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  field,
  decodeContract,
  decodeCustomEgg,
  decodeCoop,
} from "../src/server/protocol.js";
import { resolveContract, hasContractGoals } from "../src/server/upstream.js";
import { contractGradeSpec } from "../src/domain/farm.js";
const legacy = decodeContract(
  new Uint8Array([...field(1, "legacy"), ...field(3, dbl(2, 1e18))]),
);
assert.equal(legacy.goals[0].targetAmount, 1e18);
const graded = decodeContract(
  new Uint8Array([
    ...field(1, "graded"),
    ...field(20, [8, 5, ...field(2, dbl(2, 2e18))]),
  ]),
);
assert.equal(graded.gradeSpecs[0].goals[0].targetAmount, 2e18);
const incomplete = {
  contractIdentifier: "graded",
  contract: { identifier: "graded", name: "Name only", gradeSpecs: [] },
};
resolveContract(incomplete, [graded]);
assert.equal(incomplete.contract.gradeSpecs[0].goals[0].targetAmount, 2e18);
assert.equal(hasContractGoals({ identifier: "name-only" }), false);
assert.equal(hasContractGoals(graded), true);
const bundled = JSON.parse(fs.readFileSync("src/data/contract-facts.json"));
assert.ok(bundled.length > 100);
const unavailable = bundled.filter((c) => !hasContractGoals(c));
assert.equal(unavailable.length, 1);
assert.equal(unavailable[0].identifier, "spring-break-2022");
console.log(
  "Contract goals pass: legacy and grade protobuf fields, metadata-only recovery, incomplete detection and all bundled definitions.",
);

const observedAt = 1_800_000_000;
const offline = decodeCoop(
  new Uint8Array(
    field(4, [...dbl(6, 2), ...field(18, [...dbl(22, -7200), ...int(13, 1)])]),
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
const hidden = decodeCoop(new Uint8Array(field(4, dbl(6, 2))), []);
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
resolveContract(partial, [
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
resolveContract(partialRules, [currentRules]);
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
resolveContract(oldRun, [currentRules]);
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
  resolveContract(local, bundled);
  assert.equal(local.contract.startTime, definition.startTime);
  assert.deepEqual(
    contractGradeSpec(local.contract, 5).modifiers,
    [],
    "recent standard rules are explicitly known",
  );
}

const custom = decodeCustomEgg(
  new Uint8Array([...field(1, "future-egg"), ...field(2, "Future Egg")]),
);
assert.equal(custom.identifier, "future-egg");
assert.equal(custom.name, "Future Egg");

const { farmContext } = await import("../src/domain/farm.js");
const { reward } = await import("../src/ui/contract-rewards.js");
const snakeFarms = farmContext({
  farms: [{ farm_type: 3, egg_type: 1, contract_id: "snake-contract" }],
  contracts: {
    contracts: [
      {
        contract_identifier: "snake-contract",
        coop_identifier: "coop-1",
        contract: {
          identifier: "snake-contract",
          name: "Snake Contract",
          goals: [
            {
              target_amount: 1e15,
              reward_type: 9,
              reward_sub_type: "tachyon_prism_orange",
              reward_amount: 2,
            },
            {
              target_amount: 5e15,
              reward_type: 4,
              reward_amount: 1,
            },
          ],
        },
      },
    ],
    current_coop_statuses: [
      {
        contract_identifier: "snake-contract",
        coop_identifier: "coop-1",
        total_amount: 2e15,
      },
    ],
  },
});
const snakeContract = snakeFarms.farms[0];
assert.equal(snakeContract.contractForecast.target, 5e15);
assert.equal(snakeContract.contractForecast.goals.length, 2);
assert.equal(snakeContract.contractForecast.goals[0].targetAmount, 1e15);
assert.equal(snakeContract.contractForecast.goals[0].rewardType, 9);
assert.equal(
  snakeContract.contractForecast.goals[0].rewardSubType,
  "tachyon_prism_orange",
);
assert.equal(snakeContract.contractForecast.goals[0].rewardAmount, 2);
assert.equal(
  reward({ rewardType: 9, rewardSubType: "tachyon_prism_orange" }),
  "1000× Tachyon Prism · 10m",
);
