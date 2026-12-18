import assert from "node:assert/strict";
import {
  productionAdvice,
  productionStatus,
  demoProfile,
} from "../src/domain/index.js";
const p = demoProfile(),
  farm = p.farms[1],
  a = productionAdvice(farm, p);
assert.equal(a.current.limiting, "shipping");
assert.ok(a.artifacts.delivery >= a.current.delivery);
assert.ok(a.vehicles.delivery >= a.current.delivery);
assert.equal(a.remaining.length, 0);
assert.equal(a.maxed, false);
// Independently computed research ceilings are never shown as additive gains.
const early = {
  ...p.farms[0],
  numChickens: 1000,
  habs: [7],
  vehicles: [0],
  trainLength: [1],
  commonResearch: [],
  equippedIds: [],
};
const ep = { ...p, epic: [], items: [], stonePool: [] };
const e = productionAdvice(early, ep);
assert.equal(e.current.laying, 2000);
assert.ok(e.research.laying > 2000);
assert.ok(e.remaining.length > 0);
assert.equal(e.artifacts.delivery, e.current.delivery);
const fullResearch = p.farms[0].commonResearch,
  full = {
    ...p.farms[0],
    numChickens: 1e10,
    habs: [18, 18, 18, 18],
    vehicles: Array(17).fill(11),
    trainLength: Array(17).fill(10),
    commonResearch: [
      ...fullResearch,
      { id: "vehicle_reliablity", level: 2 },
      { id: "excoskeletons", level: 2 },
      { id: "traffic_management", level: 2 },
      { id: "egg_loading_bots", level: 2 },
      { id: "autonomous_vehicles", level: 5 },
      { id: "micro_coupling", level: 5 },
    ],
    equippedIds: [],
  };
const max = productionAdvice(full, { ...p, items: [], stonePool: [] });
assert.equal(max.remaining.length, 0);
assert.equal(max.vehicles.shipping, max.current.shipping);
console.log(
  "Upgrade advice passes: owned-artifact improvement, independent research/fleet ceilings, remaining research and max-fleet classification.",
);

// A shipping bottleneck is green when no checked intervention raises delivery,
// even with substantial excess laying. Capacity alone must not turn it red.
const knownFarm = {
  equipmentKnown: true,
  type: 3,
  teamKnown: true,
  rulesKnown: true,
};
const ceiling = {
  current: {
    delivery: 100,
    laying: 150,
    shipping: 100,
    capacity: 1000,
    population: 1000,
    full: true,
    growth: 0,
  },
  artifacts: { delivery: 100 },
  research: { delivery: 100, capacity: 2000 },
  vehicles: { delivery: 100 },
  futureFleet: { delivery: 100 },
  spaceArtifacts: { capacity: 1500 },
  largerHabs: { capacity: 2000 },
  population: { delivery: 100 },
};
assert.equal(productionStatus(ceiling, knownFarm).label, "Nothing to improve!");
assert.equal(productionStatus(ceiling, knownFarm).level, "green");
assert.equal(
  productionStatus(
    {
      ...ceiling,
      current: {
        ...ceiling.current,
        capacity: 0,
        population: 0,
        delivery: 0,
        laying: 0,
        shipping: 0,
      },
    },
    knownFarm,
  ).action,
  "Build habitats so your population can grow.",
);
const gearFix = productionStatus(
  { ...ceiling, artifacts: { delivery: 125 } },
  knownFarm,
);
assert.equal(gearFix.level, "red");
assert.equal(gearFix.target, "artifacts");
assert.equal(gearFix.delivery / gearFix.baseline, 1.25);
const room = {
  ...ceiling,
  current: { ...ceiling.current, laying: 100, shipping: 200 },
};
assert.equal(productionStatus(room, knownFarm).target, "gusset");
assert.equal(productionStatus(room, knownFarm).capacity, 1500);
const growing = {
  ...ceiling,
  current: {
    ...ceiling.current,
    population: 500,
    laying: 100,
    shipping: 200,
    full: false,
    growth: 10,
  },
  population: { delivery: 200 },
};
assert.equal(productionStatus(growing, knownFarm).label, "Growing normally");
assert.equal(productionStatus(growing, knownFarm).level, "green");
const optionalFix = productionStatus(
  { ...growing, artifacts: { delivery: 110 } },
  knownFarm,
);
assert.equal(optionalFix.level, "yellow");
assert.equal(optionalFix.label, "Improvement available");
assert.equal(
  productionStatus(
    { ...growing, current: { ...growing.current, growth: 0 } },
    knownFarm,
  ).level,
  "yellow",
);
assert.equal(
  productionStatus(ceiling, { ...knownFarm, equipmentKnown: false }).level,
  "unknown",
);
assert.equal(
  productionStatus(ceiling, { ...knownFarm, rulesKnown: false }).level,
  "unknown",
);
assert.equal(
  productionStatus(ceiling, { ...knownFarm, teamKnown: false }).level,
  "unknown",
);
// Below the app's 0.01% significance threshold isn't an intervention.
assert.equal(
  productionStatus({ ...ceiling, artifacts: { delivery: 100.0001 } }, knownFarm)
    .level,
  "green",
);
console.log(
  "Farm lights distinguish useful interventions, normal growth, delivery ceilings and incomplete saves.",
);
