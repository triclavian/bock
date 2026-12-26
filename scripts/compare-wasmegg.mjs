// Optional, offline reference run. See docs/calculations.md for checkout and setup.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { comparePlanners } from "./compare-planners.mjs";
import { build } from "esbuild";
import { FUEL_SHIPS } from "../src/domain/fuel-planner.js";
import {
  COMPLETION_FACTS,
  shipStarProgress,
} from "../src/domain/completion.js";
import { projectChickenGrowth } from "../src/domain/growth-planner.js";
import { CATALOG } from "../src/domain/catalog.js";
import { optimize, factors } from "../src/domain/engine.js";
import { normalize } from "../src/domain/profile.js";
import { farmStats, prestigeRCB, FARM_FACTS } from "../src/domain/farm.js";
import { earningsBonus, siloDurationSeconds } from "../src/domain/shared.js";

import {
  craftingExperienceLevel,
  nextCraftCost,
} from "../src/domain/crafting.js";
import { stoneSettingCost } from "../src/domain/stone-setting.js";
import { normalMissionCapacity } from "../src/domain/mission-capacity.js";

import { shiftCost, pendingTruthEggs, POV_FACTS } from "../src/domain/pov.js";
import { ProgressData } from "../src/domain/progress-data.js";
import consumption from "../src/data/consumption-facts.json" with { type: "json" };

if (!process.argv[2]) throw Error("Pass the path to wasmegg-carpet/egg");
const root = resolve(process.argv[2]);
const lib = resolve(root, "lib");
// Isolate the reference math from the website, network and unrelated contract
// history. Synthetic saves already supply a PE count and only use the shared Farm class on home farms.
const adapters = {
  barrel: `export * from './artifacts'; export * from './missions'; export * from './proto'; export * from './farm';
    export {default as allResearches} from './researches.json';
    export * from './virtue';
    // The companion uses a base egg value of one for all five Virtue eggs.
    export const eggValue=id=>{if(id>=50&&id<=54)return 1;throw Error("Expected a Virtue egg")};
    export * from './collegtibles'; export * from './earning_bonus'; export * from './prophecy_eggs';`,
  pe: "export const getNumProphecyEggs = b => b.game.eggsOfProphecy;",
  eggs: `import {ei} from './proto'; import data from './customeggs.json';
    export const virtueEggs=[]; export const eggName=()=>""; export const eggIconPath=()=>"";
    export const customEggs=data.map(s=>ei.CustomEgg.decode(Buffer.from(s,"base64")));
    export const groupCustomEggsByDimension=()=>{throw Error("Unused egg grouping")};`,
};
await build({
  stdin: {
    resolveDir: root,
    contents: `export * from 'lib';
    export * from './wasmegg/virtue-companion/src/lib/virtue';
    export {farmEarningRate} from './wasmegg/virtue-companion/src/lib/farmcalc/earnings';
    export {calculateDroneValues} from './wasmegg/virtue-companion/src/lib/farmcalc/drones';
    export {calculateFarmValue} from './wasmegg/virtue-companion/src/lib/farmcalc/farm_value';
    export * from './wasmegg/virtue-companion/src/lib/farmcalc/internal_hatchery';
    export * from './wasmegg/virtue-companion/src/lib/farmcalc/research_price';
    export {default as consumption} from './lib/artifacts/consumption.json';
    export * from './wasmegg/smart-assistant/src/lib/artifact_set';
    export * from './wasmegg/smart-assistant/src/lib/recommendation';`,
  },
  platform: "node",
  format: "cjs",
  bundle: true,
  outfile: "build/wasmegg-reference.cjs",
  tsconfigRaw: { compilerOptions: { experimentalDecorators: true } },
  define: { "import.meta.env": "{}" },
  plugins: [
    {
      name: "offline",
      setup(b) {
        b.onResolve({ filter: /^(lib|\.\.)$/ }, () => ({
          path: "barrel",
          namespace: "audit",
        }));
        b.onResolve({ filter: /\/prophecy_eggs$/ }, () => ({
          path: "pe",
          namespace: "audit",
        }));
        b.onResolve({ filter: /\/eggs$/ }, () => ({
          path: "eggs",
          namespace: "audit",
        }));
        b.onLoad({ filter: /.*/, namespace: "audit" }, ({ path }) => ({
          contents: adapters[path],
          resolveDir: lib,
        }));
      },
    },
  ],
});
const { default: w } = await import("../build/wasmegg-reference.cjs");

const totals = new Map(),
  failures = new Map();
function check(name, a, b, context, exact = false) {
  totals.set(name, (totals.get(name) || 0) + 1);
  if (
    Number.isFinite(a) &&
    Number.isFinite(b) &&
    (exact
      ? a === b
      : Math.abs(a - b) <= 1e-10 * Math.max(Math.abs(a), Math.abs(b)))
  )
    return;
  if (!failures.has(name)) console.error(name, context, a, b);
  failures.set(name, (failures.get(name) || 0) + 1);
}
assert.deepEqual(POV_FACTS.thresholds, w.TE_BREAKPOINTS);
for (const [i, n] of w.TE_BREAKPOINTS.entries()) {
  for (const amount of [n * (1 - 1e-12), n])
    check(
      "pending TE",
      pendingTruthEggs(amount, i),
      w.pendingTruthEggs(amount, i),
      i,
      true,
    );
}
for (let i = 0; i < 52; i++)
  assert.equal(
    ProgressData.roleOf(10 ** (i + 2)).name,
    w.soulPowerToFarmerRole(i).name,
  );
const consumptionKey = (x) => [x.afx_id, x.afx_level, x.afx_rarity].join(":");
const rewards = (xs) =>
  Object.fromEntries(xs.map((r) => [r.reward_type, r.reward_amount]));
assert.equal(Object.keys(consumption).length, w.consumption.length);
for (const row of w.consumption) {
  const entry = consumption[consumptionKey(row.item)];
  assert.equal(entry.demote ?? null, row.demotion_gold);
  assert.deepEqual(entry.full ?? {}, rewards(row.full_consumption));
  assert.deepEqual(entry.direct ?? {}, rewards(row.raw_rewards));
  assert.deepEqual(
    entry.products ?? {},
    Object.fromEntries(
      row.product_rewards.map((r) => [consumptionKey(r), r.expected_count]),
    ),
  );
}
console.log("Farmer roles", 52, "Consumption", w.consumption.length);
const spec = ({ id, level, rarity }) => ({ name: id, level, rarity });
const complete = (a) => ({ spec: spec(a), stones: (a.stones || []).map(spec) });
const equip = (items) => new w.ArtifactSet(items.map(complete), false);
for (const a of CATALOG) {
  const item = w.newItem(spec(a));
  check("catalog delta", a.delta, item.effectDelta, a.key, true);
  if (a.type === 0) check("sockets", a.slots, item.slots, a.key, true);
  if (a.type === 0 && a.slots)
    for (const s of CATALOG.filter((x) => x.type === 1)) {
      check(
        "setting GE",
        stoneSettingCost(a, s),
        Math.floor(
          item.baseCraftingPrice * 0.05 +
            w.newItem(spec(s)).baseCraftingPrice * 0.1,
        ),
        [a.key, s.key],
        true,
      );
    }
}
for (const t of w.allPossibleTiers) {
  const price = t.recipe?.crafting_price;
  if (!price) continue;
  const key = [t.afx_id, t.afx_level, 0].join(":");
  for (const n of [0, 1, 50, 299, 300, 500])
    check(
      "craft GE",
      nextCraftCost(key, n)?.item,
      w.singleCraftCost(price, n),
      [key, n],
      true,
    );
}
let xp = 0;
for (const info of w.afxCraftingLevelInfos) {
  for (const at of [xp - 1, xp].filter((n) => n >= 0)) {
    const result = craftingExperienceLevel(at),
      expected = w.getCraftingLevelFromXp(at);
    assert.deepEqual(result, {
      level: expected.level,
      mult: expected.rarityMult,
    });
  }
  xp += info.xpRequired;
}
console.log("Crafting levels", w.afxCraftingLevelInfos.length);
let shipDiff = 0,
  habDiff = 0,
  refHabErrors = 0,
  maxError = 0;
for (const ship of COMPLETION_FACTS.ships) {
  const thresholds = w.shipLevelLaunchPointThresholds(ship.id);
  for (const [stars, n] of thresholds.entries()) {
    check(
      "ship stars",
      shipStarProgress(ship, { points: n }).stars,
      stars,
      ship.enum,
      true,
    );
    if (n)
      check(
        "ship stars",
        shipStarProgress(ship, { points: n - 0.1 }).stars,
        stars - 1,
        ship.enum,
        true,
      );
  }
}
for (const ship of FUEL_SHIPS) {
  const durations = [...ship.durations];
  if (!ship.id) durations.push({ id: "tutorial" });
  for (const d of durations) {
    const ref = new w.MissionType(
      ship.id,
      w.ei.MissionInfo.DurationType[d.id.toUpperCase()],
    );
    if (d.id !== "tutorial") {
      check(
        "flight seconds",
        d.seconds,
        ref.defaultDurationSeconds,
        ship.name,
        true,
      );
      for (const type of ["normal", "virtue"]) {
        const fuel = new Map(d[type].map((f) => [f.egg, f.amount]));
        assert.deepEqual(fuel, ref.fuelMap(type === "virtue"));
      }
    }
    for (let stars = 0; stars <= ref.maxLevel; stars++)
      for (let level = 0; level <= 10; level++) {
        const base = ref.defaultCapacity + stars * ref.params.levelCapacityBump;
        const actual = normalMissionCapacity(
          w.ei.MissionInfo.Spaceship[ship.id],
          ref.durationType,
          stars,
          level,
        );
        const other = ref.boostedCapacity({
          shipLevels: { [ship.id]: stars },
          epicResearchZerogLevel: level,
        });
        if (actual !== other) shipDiff++;
        check(
          "ship capacity",
          actual,
          Math.floor((base * (20 + level)) / 20),
          [ship.name, d.id, stars, level],
          true,
        );
      }
  }
}
for (const peak of [1e7, 1e8, 1e9, 1e10].flatMap((n) => [n - 1, n])) {
  for (const egg of FARM_FACTS.customEggs) {
    const contracts = {
      archive: [
        { contract: { customEggId: egg.id }, maxFarmSizeReached: peak },
      ],
    };
    const p = normalize({ contracts, artifactsDb: {} });
    const buff = w
      .getAllColleggtibleProgress({ contracts })
      .find((x) => x.eggId === egg.id);
    check(
      "colleggtibles",
      p.collectibles[buff.modifier] ?? 1,
      buff.multiplier,
      [egg.id, peak],
    );
  }
}
comparePlanners(w, check, equip);
let seed = 0xb0c2026;
const rand = (n) =>
  Math.floor(
    ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32) * n,
  );
const pick = (id) => {
  const pool = CATALOG.filter((a) => a.id === id);
  return pool[rand(pool.length)];
};
const research = [
  ...FARM_FACTS.laying,
  ...FARM_FACTS.shipping,
  ...FARM_FACTS.habResearch,
  ...FARM_FACTS.hatchery,
  ...Object.entries({
    coordinated_clucking: 50,
    motivational_clucking: 50,
    enlightened_chickens: 150,
    epic_multiplier: 100,
    silo_capacity: 20,
    soul_eggs: 140,
    prophecy_bonus: 5,
  }).map(([id, maxLevel]) => ({ id, maxLevel })),
];
function sample(i) {
  const levels = research.map(({ id, maxLevel }) => ({
    id,
    level: i === 0 ? 0 : i === 1 ? maxLevel : rand(maxLevel + 1),
  }));
  const epic = (r) =>
    /^(epic_|int_hatch_calm|silo_capacity|soul_eggs|prophecy_bonus|transportation_lobbyist)/.test(
      r.id,
    );
  const vehicles = [i % 12, rand(12), 11],
    habs = [i % 19, rand(19), 17, 18];
  const farm = {
    farmType: 2,
    eggType: 18,
    numChickens: rand(100000000),
    habs,
    vehicles,
    trainLength: vehicles.map((v) => (v === 11 ? 1 + rand(10) : 1)),
    commonResearch: levels.filter((r) => !epic(r)),
    silosOwned: 1 + rand(10),
    activeBoosts: [
      "tachyon_prism_blue",
      "tachyon_prism_orange",
      "boost_beacon_blue",
      "boost_beacon_purple",
    ]
      .slice(0, i % 5)
      .map((boostId) => ({ boostId, timeRemaining: 60 })),
  };
  const game = {
    soulEggsD: 1e16,
    eggsOfProphecy: rand(240),
    epicResearch: levels.filter(epic),
  };
  const gear = [24, 27, 8, i % 2 ? 9 : 28].map((id) => {
    const a = pick(id);
    return {
      ...a,
      stones: Array.from({ length: a.slots }, () => pick([1, 36, 38][rand(3)])),
    };
  });
  const inventoryItems = gear.map((a, itemId) => ({
    itemId,
    quantity: 1,
    artifact: complete(a),
  }));
  const slots = inventoryItems.map(({ itemId }) => ({
    itemId,
    occupied: true,
  }));
  const save = {
    game,
    farms: [farm],
    artifactsDb: { activeArtifactSets: [{ slots }], inventoryItems },
  };
  const p = normalize(save),
    stats = farmStats(p.farms[0], p),
    other = new w.Farm(save, farm);
  const te = i % 491;
  check(
    "EB %",
    earningsBonus({ ...p, te }),
    100 * w.getNakedEarningBonus({ ...save, virtue: { eovEarned: [te] } }),
    i,
  );
  const balance = 10 ** (10 + (i % 20));
  check("shift cost", shiftCost(balance, i), w.shiftCost(balance, i), i);
  check("running bonus", p.rcb, other.bareMaxRunningChickenBonus, i);
  check(
    "max common running bonus",
    prestigeRCB(p.epic),
    other.bareMaxRunningChickenBonusWithMaxedCommonResearches,
    i,
  );
  check(
    "silos",
    siloDurationSeconds(
      farm.silosOwned,
      p.epic.find((r) => r.id === "silo_capacity").level,
    ),
    other.siloMinutes * 60,
    i,
    true,
  );
  check("lay/min", stats.laying, other.layableEggsPerSecond * 60, i);
  check("ship/min", stats.shipping, other.shippableEggsPerSecond * 60, i);
  check("deliver/min", stats.delivery, other.eggsPerHour / 60, i);
  // Apply the reference percentages as integer fractions before rounding each hab.
  const exact = other.habs.map((h, j) => {
    let num = BigInt(h.baseHabSpace),
      den = 1n;
    for (const r of other.habSpaceResearches) {
      if (r.portalHabsOnly && habs[j] < 17) continue;
      num *= BigInt(100 + r.level * Math.round(100 * r.perLevel));
      den *= 100n;
    }
    num *= BigInt(Math.round(other.artifactSet.habSpaceMultiplier * 100));
    den *= 100n;
    return Number((num + den - 1n) / den);
  });
  const capacity = exact.reduce((a, b) => a + b, 0);
  if (stats.capacity !== other.habSpace) habDiff++;
  if (capacity !== other.habSpace) refHabErrors++;
  maxError = Math.max(
    maxError,
    Math.abs(stats.capacity - capacity),
    Math.abs(other.habSpace - capacity),
  );
  check("hab", stats.capacity, capacity, i, true);
  // Equal habs isolate constant-rate growth from partial fills and sharing.
  const equal = {
    ...p.farms[0],
    habs: [18, 18, 18, 18],
    activeBoosts: [],
    numChickens: 100,
  };
  const horizon = 1 + i * 3;
  const growth = projectChickenGrowth(equal, p, p.items, [], horizon);
  const rate = other.internalHatcheryChickensPerMinutePerHab.away * 4;
  check(
    "population",
    growth.population,
    w.calculateCurrentPopulation(
      100,
      rate,
      horizon * 60000,
      0,
      growth.capacity,
    ),
    i,
  );
  if (rate > 0)
    check(
      "hab lock",
      growth.fullAt * 60,
      w.calculateTimeToHabLock(growth.capacity, 100, rate),
      i,
    );
  const hatch = other.boostedInternalHatcheryChickensPerMinutePerHab;
  check(
    "active hatch",
    stats.activeGrowth,
    stats.full ? 0 : hatch.active * habs.length,
    i,
  );
  check(
    "away hatch",
    stats.growth,
    stats.full ? 0 : hatch.away * habs.length,
    i,
  );
  return { game, farm };
}
for (const a of CATALOG.filter((x) => x.type === 0 && x.slots)) {
  for (const clarity of CATALOG.filter((x) => x.id === 40)) {
    const item = { ...a, stones: Array(a.slots).fill(clarity) };
    const ref = new w.ArtifactSet([complete(item)], true);
    const actual = factors([item], true);
    for (const [name, field] of Object.entries({
      egg: "eggValueMultiplier",
      lay: "eggLayingRateMultiplier",
      ship: "shippingCapacityMultiplier",
      away: "awayEarningsMultiplier",
      hab: "habSpaceMultiplier",
      hatch: "internalHatcheryRateMultiplier",
      prop: "prophecyEggBonus",
      terra: "maxRunningChickenBonus",
    }))
      check("clarity", actual[name], ref[field], [a.key, clarity.key, name]);
  }
}
// Compare the same strategy in both tools. Smart Assistant's lunar baseline
// includes running chickens, so restore the bare RCB before the SE exponent.
const modes = [
  { slots: 2 },
  { slots: 4 },
  { slots: 4, multistige: true },
  { slots: 4, away: true },
];
const improvements = [];
const extraHolders = [];
const outcomes = modes.map((_, index) => ({
  strategy: w.Strategy[index],
  equal: 0,
  tie: 0,
  higher: 0,
  lower: 0,
  sameGear: 0,
  growth: 0,
  bookVial: 0,
}));
const signature = (set) =>
  set.artifacts
    .flatMap((a) => [a.host, ...a.stones])
    .map((x) => x.key)
    .sort()
    .join(",");

for (let i = 0; i < 500; i++) {
  const { game, farm } = sample(i);
  const artifacts = [0, 6, 7, 8, 9, 10, 11, 12, 24, 28, 23, 27].map(pick);
  const stones = [1, 32, 33, 34, 37, 38, 39]
    .map((id) => ({ ...pick(id), quantity: rand(5) }))
    .filter((s) => s.quantity);
  const inventoryItems = [...artifacts, ...stones].map((a, itemId) => ({
    itemId,
    quantity: a.quantity ?? 1,
    artifact: complete(a),
  }));
  const save = {
    game,
    farms: [farm],
    artifactsDb: { activeArtifactSets: [{ slots: [] }], inventoryItems },
  };
  const p = normalize(save),
    home = new w.Farm(save, farm);
  if (i < 100) {
    const lay = 100,
      ship = 50 + i;
    const pool = [
      ...stones,
      { ...CATALOG.find((a) => a.key === "36:2:0"), quantity: i % 5 },
    ];
    const db = {
      inventoryItems: [...artifacts, ...pool].map((a, itemId) => ({
        itemId,
        quantity: a.quantity ?? 1,
        artifact: complete(a),
      })),
    };
    for (const slots of [2, 4]) {
      // Wasmegg clothed TE omits laying. Compare equivalent away research
      // objectives by leaving Metronomes and Tachyon Stones out of both pools.
      for (const includeHolders of [false, true]) {
        const exclude = includeHolders ? [24, 1] : [24, 1, 7, 10];
        const cteBackup = {
          artifactsDb: {
            virtueAfxDb: {
              inventoryItems: db.inventoryItems.filter(
                (x) => !exclude.includes(x.artifact.spec.name),
              ),
            },
          },
        };
        const cte = w.recommendArtifactSet(
          cteBackup,
          slots === 2
            ? w.Strategy.STANDARD_PERMIT_VIRTUE_CTE
            : w.Strategy.PRO_PERMIT_VIRTUE_CTE,
        );
        const buy = optimize(
          p.items.filter((a) => !exclude.includes(a.id)),
          "research",
          {
            ...p,
            virtueMode: true,
            slots,
            resocket: true,
            away: true,
            stonePool: pool.filter((a) => !exclude.includes(a.id)),
          },
        );
        if (!includeHolders)
          check("Virtue away research", buy.score, cte.effectMultiplier, [
            i,
            slots,
          ]);
        else {
          const ratio = buy.score / cte.effectMultiplier;
          assert.ok(Number.isFinite(ratio) && ratio >= 1 - 1e-10);
          if (ratio > 1 + 1e-10) {
            assert.ok(
              buy.items.some((a) => [7, 10].includes(a.id) && a.stones.length),
            );
            extraHolders.push({
              i,
              slots,
              ratio,
              gear: buy.items.map((a) => a.key).join(","),
            });
          }
        }
      }
      const evaluate = (loadout) => {
        // The shared ELR search always considers four slots.
        if (loadout.filter((a) => a.artifactId).length > slots)
          return { layRate: 0, shipRate: 0, elr: 0 };
        const mods = w.calculateArtifactModifiers(loadout);
        const layRate = lay * mods.eggLayingRate.totalMultiplier,
          shipRate = ship * mods.shippingRate.totalMultiplier;
        return { layRate, shipRate, elr: Math.min(layRate, shipRate) };
      };
      const elr = w.recommendElrSet(
        { artifactsDb: { virtueAfxDb: db } },
        slots === 2
          ? w.Strategy.STANDARD_PERMIT_VIRTUE_ELR
          : w.Strategy.PRO_PERMIT_VIRTUE_ELR,
        { evaluate },
      );
      const plan = optimize(p.items, "delivery", {
        ...p,
        slots,
        resocket: true,
        virtueMode: true,
        stonePool: pool,
        lay,
        ship,
      });
      check(
        "Virtue delivery",
        plan.score * Math.min(lay, ship),
        evaluate(elr).elr,
        [i, slots],
      );
    }
  }
  for (const [strategy, mode] of modes.entries()) {
    const params = {
      ...p,
      ...mode,
      rcb: prestigeRCB(p.epic),
      feedBoost: true,
      soulBoost: true,
      resocket: true,
    };
    const plan = optimize(p.items, "prestige", params);
    const ref = w.suggestArtifactSet(save, strategy).artifactSet;
    const score = (set) =>
      w.artifactSetVirtualEarningsMultiplier(home, set, strategy);
    const chosen = equip(plan.items);
    const actual = score(chosen),
      target = score(ref);
    check(
      "prestige score",
      plan.score,
      (actual * (mode.away ? params.rcb : 1)) ** 0.21,
      [i, strategy],
    );
    const ratio = actual / target;
    assert.ok(Number.isFinite(ratio) && ratio > 0);
    const result =
      ratio > 1 + 1e-10 ? "higher" : ratio < 1 - 1e-10 ? "lower" : "tie";
    assert.ok(plan.items.length <= mode.slots);
    assert.equal(new Set(plan.items.map((a) => a.id)).size, plan.items.length);
    const stock = new Map(stones.map((s) => [s.key, s.quantity]));
    for (const a of plan.items) {
      assert.ok(
        artifacts.some((x) => x.key === a.key) && a.stones.length <= a.slots,
      );
      for (const s of a.stones) {
        assert.ok(stock.get(s.key) > 0);
        stock.set(s.key, stock.get(s.key) - 1);
      }
    }
    const row = outcomes[strategy];
    row[result]++;
    if (actual === target) row.equal++;
    if (signature(chosen) === signature(ref)) {
      assert.equal(result, "tie");
      row.sameGear++;
    }
    if (result === "higher") {
      improvements.push(100 * (ratio ** 0.21 - 1));
      if (ref.internalHatcheryRateMultiplier > 1) row.growth++;
      else if ([7, 10].every((id) => plan.items.some((a) => a.id === id)))
        row.bookVial++;
    }
  }
}
console.log({ habDiff, refHabErrors, maxError, shipDiff });
console.table(outcomes);
console.log(
  "Virtue research differences with extra stone holders",
  extraHolders,
);
if (improvements.length) {
  improvements.sort((a, b) => a - b);
  const mid = (improvements.length - 1) / 2;
  console.log(
    "Median modeled SE advantage among higher scores (%)",
    (improvements[Math.floor(mid)] + improvements[Math.ceil(mid)]) / 2,
  );
}
console.table(
  [...totals].map(([name, n]) => ({
    name,
    n,
    failed: failures.get(name) || 0,
  })),
);
assert.equal(failures.size, 0);
assert.ok(outcomes.every((row) => !row.lower));
