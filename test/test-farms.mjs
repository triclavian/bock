import assert from "node:assert/strict";
import {
  farmContext,
  farmStats,
  normalize,
  demoProfile,
} from "../src/domain/index.js";
const b = {
  eiUserId: "EI0000000000000000",
  game: { permitLevel: 1, epicResearch: [] },
  farms: [
    {
      eggType: 1,
      farmType: 2,
      numChickens: 100,
      habs: [0, 19, 19, 19],
      vehicles: [0],
      trainLength: [1],
      lastStepTime: 1,
    },
  ],
  artifactsDb: { inventoryItems: [], activeArtifactSets: [{ slots: [] }] },
};
let p = normalize(b),
  f = p.farms[0],
  r = farmStats(f, p);
assert.equal(p.farms.length, 1);
assert.equal(r.laying, 200);
assert.equal(r.shipping, 5000);
assert.equal(r.capacity, 250);
assert.equal(r.delivery, 200);
assert.equal(r.limiting, "laying");
f = { ...f, numChickens: 3000, habs: [7, 19, 19, 19] };
r = farmStats(f, p);
assert.equal(r.laying, 6000);
assert.equal(r.delivery, 5000);
assert.equal(r.limiting, "shipping");
assert.equal(r.blocked, 1000);
f = {
  ...f,
  numChickens: 250,
  habs: [0, 19, 19, 19],
  vehicles: [11],
  trainLength: [3],
};
r = farmStats(f, p);
assert.equal(r.shipping, 150e6);
assert.equal(r.limiting, "habitat");
f = {
  ...f,
  numChickens: 100,
  commonResearch: [
    { id: "comfy_nests", level: 2 },
    { id: "hover_upgrades", level: 1 },
  ],
  vehicles: [9, 0],
};
p.epic = [{ id: "epic_egg_laying", level: 1 }];
r = farmStats(f, p);
assert.equal(r.laying, 252);
assert.equal(r.shipping, 31505000);
// Production modifiers, fixed population and separate equipped-artifact snapshots.
f = {
  ...f,
  teamLay: 1.2,
  modifiers: [{ dimension: 4, value: 1.5 }],
  commonResearch: [],
};
p.epic = [];
p.collectibles[4] = 1.1;
r = farmStats(f, p);
assert.ok(Math.abs(r.laying - 396) < 1e-9);
const metronome = { id: 24, delta: 0.5, stones: [] },
  compass = { id: 27, delta: 0.2, stones: [] };
const planned = farmStats(f, p, [metronome, compass]);
assert.equal(planned.laying, r.laying * 1.5);
assert.equal(planned.shipping, r.shipping * 1.2);
assert.equal(planned.population, r.population);
// Enlightenment clarity changes the artifact contribution rather than the whole rate.
f = { ...f, eggId: 19, habs: [0, 19, 19, 19] };
r = farmStats(f, p, [{ id: 8, delta: 0.2, stones: [{ id: 40, delta: 0.5 }] }]);
assert.equal(r.capacity, 275);
// Per-hab hatchery includes away research, prism, beacon and monocle exactly once.
f = {
  ...f,
  eggId: 1,
  commonResearch: [{ id: "internal_hatchery1", level: 1 }],
  activeBoosts: [
    { boostId: "tachyon_prism_orange", timeRemaining: 60 },
    { boostId: "boost_beacon_orange", timeRemaining: 60 },
  ],
};
p.epic = [
  { id: "epic_internal_incubators", level: 20 },
  { id: "int_hatch_calm", level: 20 },
];
r = farmStats(f, p, [{ id: 28, delta: 0.2, stones: [] }]);
assert.equal(r.hatcheryPerHab, 2 * 2 * 3 * 1000 * 50 * 1.2);
assert.equal(r.activeGrowth, 2 * 2 * 1000 * 50 * 1.2);
assert.equal(r.growth, r.activeGrowth * 3);
assert.equal(r.activeHatch, 4, "historical baseline excludes temporary boosts");
assert.equal(r.awayHatch, 12, "historical baseline stays unchanged");
const fullGrowth = farmStats({ ...f, numChickens: r.capacity }, p, [
  { id: 28, delta: 0.2, stones: [] },
]);
assert.equal(fullGrowth.activeGrowth, 0);
assert.equal(fullGrowth.growth, 0);

// CamelCase/snake_case imports preserve farm indexes and current equipment.
const c = farmContext(
  {
    game: { current_farm: 1 },
    farms: [
      { farm_type: 1 },
      {
        farm_type: "CONTRACT",
        egg_type: "UNIVERSE",
        contract_id: "test",
        num_chickens: 1,
      },
    ],
    contracts: {
      contracts: [
        { contract_identifier: "test", contract: { name: "Test contract" } },
      ],
    },
    artifacts_db: {
      active_artifact_sets: [
        { slots: [] },
        { slots: [{ occupied: true, item_id: 123 }] },
      ],
    },
  },
  [],
);
assert.equal(c.farms.length, 1);
assert.equal(c.farms[0].index, 1);
assert.equal(c.farms[0].eggName, "Universe");
assert.equal(c.farms[0].name, "Test contract");
assert.equal(c.farms[0].equippedIds[0], "123");
assert.equal(c.farms[0].teamKnown, false);
assert.equal(
  normalize({ game: {}, artifactsDb: { inventoryItems: [] } }).farms.length,
  0,
);
const demo = demoProfile();
assert.equal(farmStats(demo.farms[1], demo).limiting, "shipping");
console.log(
  "Farm calculations pass: base rates, vehicle classes, train lengths, habitat lock, buffs, equipped sets, clarity, hatchery boosts, imported indexes and missing farm data.",
);
// Contract grades can be positional with no grade labels. Deflector buffs come
// from teammates; a player's own buff applies to others, never to themselves.
const corrected = normalize({
  eiUserId: "mine",
  game: { permitLevel: 1 },
  farms: [
    {
      farmType: 3,
      eggType: 18,
      contractId: "double-lay",
      numChickens: 1000,
      habs: [7],
      vehicles: [0],
      trainLength: [1],
    },
  ],
  contracts: {
    contracts: [
      {
        contractIdentifier: "double-lay",
        grade: "GRADE_AAA",
        contract: {
          identifier: "double-lay",
          gradeSpecs: [
            {},
            {},
            {},
            {},
            { modifiers: [{ dimension: "EGG_LAYING_RATE", value: 2 }] },
          ],
        },
      },
    ],
    currentCoopStatuses: [
      {
        contractIdentifier: "double-lay",
        contributors: [
          {
            userId: "mine",
            buffHistory: [{ eggLayingRate: 1.5, serverTimestamp: 3 }],
          },
          {
            userId: "teammate",
            buffHistory: [
              { eggLayingRate: 1.2, serverTimestamp: 1 },
              { eggLayingRate: 2, serverTimestamp: 2 },
            ],
          },
        ],
      },
    ],
  },
  artifactsDb: { inventoryItems: [], activeArtifactSets: [{ slots: [] }] },
});
assert.equal(corrected.farms[0].teamLay, 2);
assert.equal(corrected.farms[0].modifiers[0].value, 2);
assert.equal(corrected.farms[0].rulesKnown, true);
const contractRates = farmStats(corrected.farms[0], corrected);
assert.equal(contractRates.laying, 8000);
assert.equal(contractRates.shipping, 5000);
assert.equal(contractRates.limiting, "shipping");
console.log(
  "Contract regression passes: positional AAA rules and received teammate buffs give the correct shipping bottleneck.",
);

// Contract labels use actual metadata and co-op codes; unknown eggs never leak
// the internal contract identifier into the farm picker.
const namedContract = {
  artifactsDb: { inventoryItems: [] },
  farms: [{ farmType: 3, eggType: 200, contractId: "custom-costumes-2026" }],
  contracts: {
    contracts: [
      {
        contractIdentifier: "custom-costumes-2026",
        coopIdentifier: "thornwing67",
        contract: {
          identifier: "custom-costumes-2026",
          name: "Custom Costumes",
          customEggId: "pegg",
        },
      },
    ],
  },
};
let namedFarm = normalize(namedContract).farms[0];
assert.equal(namedFarm.eggName, "P.E.G.G.");
assert.equal(namedFarm.customEggId, "pegg");
assert.equal(namedFarm.label, "Custom Costumes · P.E.G.G. · thornwing67");
namedContract.farms[0].eggType = "CUSTOM_EGG";
assert.equal(normalize(namedContract).farms[0].customEggId, "pegg");
namedContract.farms[0].eggType = 200;
namedContract.contracts.contracts[0].contract = {
  identifier: "custom-costumes-2026",
};
namedFarm = normalize(namedContract).farms[0];
assert.equal(namedFarm.name, "Custom Costumes");
assert.equal(namedFarm.label, "Custom Costumes · thornwing67");
assert.ok(!namedFarm.label.includes("Unknown egg"));
namedContract.contracts.contracts[0].contract.customEggId = "future-egg";
namedContract.contracts.customEggInfo = [
  { identifier: "future-egg", name: "Future Egg" },
];
assert.equal(normalize(namedContract).farms[0].eggName, "Future Egg");
console.log(
  "Contract picker uses pretty titles, special egg names, co-op codes and readable metadata fallbacks.",
);
