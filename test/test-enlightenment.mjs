import assert from "node:assert/strict";
import { test } from "node:test";
import { CATALOG } from "../src/domain/catalog.js";
import { optimize, value, demoProfile, factors } from "../src/domain/engine.js";
import { farmFactors, farmStats, habitatGussets } from "../src/domain/farm.js";
import { productionAdvice } from "../src/domain/advice.js";
import {
  enlightenmentForecast,
  enlightenmentTrophies,
} from "../src/domain/enlightenment-planner.js";
import {
  enlightenmentCapacity,
  gussetSchedule,
} from "../src/domain/enlightenment-capacity.js";
import shop from "../src/data/pov-shop-facts.json" with { type: "json" };
import { readFileSync } from "node:fs";
import {
  progressHtml,
  progressPlan,
} from "../src/ui/enlightenment-progress.js";
import { setupDom } from "./helpers/dom.mjs";
const art = (key, uid = key, stones = []) => ({
  ...CATALOG.find((a) => a.key === key),
  uid,
  quantity: 1,
  domain: "normal",
  stones: stones.slice(0, CATALOG.find((a) => a.key === key).slots),
});
const c25 = art("40:0:0"),
  c50 = art("40:1:0"),
  c100 = art("40:2:0"),
  life = art("38:2:0"),
  shell = art("32:2:0");
const p = {
  ...demoProfile(),
  enlightenment: true,
  slots: 2,
  feedBoost: true,
  soulBoost: true,
  lay: 100,
  ship: 100,
};

// Independent reference: direct game rules, no production effect/clarity helpers.
function reference(items, goal, params) {
  const f = {
    egg: 1,
    lay: 1,
    ship: 1,
    hatch: 1,
    away: 1,
    cost: 1,
    prop: 0,
    soul: 0,
    terra: 0,
  };
  for (const a of items) {
    const clarity =
      a.id === 5
        ? 1
        : a.stones.filter((s) => s.id === 40).reduce((n, s) => n + s.delta, 0);
    for (const x of [a, ...a.stones]) {
      const delta = x.delta * clarity;
      if ([5, 6, 12, 32].includes(x.id)) f.egg *= 1 + delta;
      if ([24, 1].includes(x.id)) f.lay *= 1 + delta;
      if ([27, 36].includes(x.id)) f.ship *= 1 + delta;
      if ([9, 38].includes(x.id)) f.hatch *= 1 + delta;
      if ([0, 33].includes(x.id)) f.away *= 1 + delta;
      if ([10, 39].includes(x.id)) f.prop += delta;
      if (x.id === 34) f.soul += delta;
      if ([7, 37].includes(x.id)) f.terra += delta;
      if (x.id === 23)
        f.cost *= clarity > 1 ? (1 + x.delta) / clarity : 1 + delta;
    }
  }
  const earn =
    ((f.egg * f.lay * (params.away ? f.away : 1) * (params.soulBase + f.soul)) /
      params.soulBase) *
    ((1 + params.prophecyBase + f.prop) / (1 + params.prophecyBase)) **
      params.pe *
    (params.away ? 1 : (params.rcb + f.terra) / params.rcb);
  if (goal === "wealth") return earn;
  if (goal === "research") return earn / f.cost;
  if (goal === "growth") return f.hatch;
  return (
    Math.min(params.lay * f.lay, params.ship * f.ship) /
    Math.min(params.lay, params.ship)
  );
}
function brute(items, goal, params) {
  let best = 1;
  function equip(i, set) {
    best = Math.max(best, reference(set, goal, params));
    if (set.length === params.slots) return;
    for (let j = i; j < items.length; j++)
      if (!set.some((a) => a.id === items[j].id))
        equip(j + 1, [...set, items[j]]);
  }
  function choose(i, set) {
    if (i === items.length) {
      const remaining = (params.stonePool || []).map((s) => s.quantity);
      function sockets(host, start) {
        if (host === set.length) {
          best = Math.max(best, reference(set, goal, params));
          return;
        }
        sockets(host + 1, 0);
        if (set[host].stones.length === set[host].slots) return;
        for (let k = start; k < remaining.length; k++)
          if (remaining[k] > 0) {
            remaining[k]--;
            set[host].stones.push(params.stonePool[k]);
            sockets(host, k);
            set[host].stones.pop();
            remaining[k]++;
          }
      }
      sockets(0, 0);
      return;
    }
    choose(i + 1, set);
    if (set.length < params.slots && !set.some((a) => a.id === items[i].id))
      choose(i + 1, [...set, { ...items[i], stones: [] }]);
  }
  if (params.resocket) choose(0, []);
  else equip(0, []);
  return best;
}
const near = (a, b) =>
  assert.ok(Math.abs(a - b) <= 1e-10 * Math.max(1, b), `${a} ≈ ${b}`);

test("clarity scales host and stones; Light is exempt; Cube remains valid above 100%", () => {
  const necklace = art("6:3:2", "n", [c50, shell]);
  near(value([necklace], "wealth", p), 1.75 * 1.05);
  near(value([{ ...necklace, stones: [shell] }], "wealth", p), 1);
  near(value([art("5:3:0")], "wealth", p), 100);
  near(value([art("5:1:1", "l", [life])], "growth", p), 1.04);
  near(farmFactors([art("5:1:1", "l", [life])], true).hatch, 1.04);
  near(
    value([art("23:3:3", "c", [c50, c50, c50])], "research", p),
    1 / (0.4 / 1.5),
  );
  near(value([art("9:3:2", "h", [c100, c100])], "growth", p), 1.7);
  near(
    value([art("28:3:0")], "growth", p),
    1,
    "boost effectiveness is inactive",
  );
  assert.equal(value([necklace], "prestige", p), 1);
  assert.equal(value([necklace], "duration", p), 1);
  assert.equal(
    factors([art("5:3:0")]).egg,
    1,
    "ordinary egg behavior is preserved",
  );
});

test("clarity-aware optimizer matches exhaustive artifact and socket choices", () => {
  let seed = 4931;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const keys = [
    "6:3:2",
    "12:2:1",
    "5:1:1",
    "9:3:2",
    "23:3:2",
    "24:3:1",
    "27:3:1",
    "0:2:1",
    "10:2:0",
  ];
  for (let trial = 0; trial < 24; trial++) {
    const items = Array.from({ length: 3 }, (_, i) =>
      art(
        keys[Math.floor(rand() * keys.length)],
        String(i),
        [c50].slice(0, rand() > 0.5 ? 1 : 0),
      ),
    );
    const stonePool = [
      { ...c25, quantity: 1 },
      { ...c50, quantity: 1 },
      { ...(trial % 2 ? life : shell), quantity: 2 },
    ];
    for (const resocket of [false, true])
      for (const goal of ["wealth", "research", "growth", "delivery"]) {
        const params = {
          ...p,
          stonePool,
          resocket,
          away: trial % 2 === 0,
          pe: trial % 3 ? 85 : 0,
          ship: trial % 2 ? 100 : 40,
        };
        const got = optimize(items, goal, params);
        near(got.score, brute(items, goal, params));
        near(got.score, reference(got.items, goal, params));
        assert.equal(
          new Set(got.items.map((a) => a.id)).size,
          got.items.length,
        );
        if (resocket)
          for (const s of stonePool)
            assert.ok(
              got.items.flatMap((a) => a.stones).filter((x) => x.key === s.key)
                .length <= s.quantity,
            );
      }
  }
});

test("three- and four-slot clarity plans match exhaustive choices with scarce stones", () => {
  const items = [
    art("6:2:1"),
    art("24:3:1"),
    art("27:3:1"),
    art("5:1:1"),
    art("12:2:1"),
  ];
  for (const slots of [3, 4])
    for (const goal of ["wealth", "research", "growth", "delivery"]) {
      const params = {
        ...p,
        slots,
        resocket: true,
        stonePool: [
          { ...c50, quantity: 2 },
          { ...shell, quantity: 2 },
          { ...life, quantity: 1 },
        ],
      };
      near(optimize(items, goal, params).score, brute(items, goal, params));
    }
});

test("Enlightenment plans reserve a legal Gusset and its clarity, while filling remaining sockets", () => {
  const gusset = art("8:3:3", "gusset", [c50, c50]);
  const chalice = art("9:3:2", "chalice"),
    light = art("5:1:1", "light");
  const params = {
    ...p,
    slots: 4,
    items: [gusset, chalice, light],
    epic: [],
    collectibles: {},
    stonePool: [
      { ...c50, quantity: 3 },
      { ...life, quantity: 2 },
    ],
    resocket: true,
  };
  const farm = {
    eggId: 19,
    type: 2,
    index: 0,
    habs: [18, 18, 18, 18],
    vehicles: [11],
    trainLength: [10],
    commonResearch: [],
    equippedIds: [gusset.uid],
    numChickens: 0,
  };
  farm.numChickens = farmStats(farm, params).capacity;
  params.requiredGussets = habitatGussets(farm, params);
  for (const goal of ["wealth", "research", "growth", "delivery"]) {
    const plan = optimize(params.items, goal, params);
    assert.ok(plan.items.some((a) => a.uid === gusset.uid));
    assert.ok(farmStats(farm, params, plan.items).capacity >= farm.numChickens);
    assert.ok(
      plan.items.flatMap((a) => a.stones).filter((s) => s.id === 40).length <=
        3,
    );
  }
  assert.ok(
    productionAdvice(farm, params).artifacts,
    "Enlightenment upgrade advice now evaluates artifact sets",
  );
});

function forecastFixture() {
  const cube = art("23:3:2", "en-cube", [c100]);
  const totem = art("0:3:2", "en-lunar", [c100]);
  const profile = {
    ...demoProfile(),
    items: [cube, totem],
    pe: 0,
    se: 1e35,
    te: 0,
    slots: 4,
    epic: [
      { id: "cheaper_research", level: 10 },
      { id: "int_hatch_calm", level: 20 },
    ],
    completion: null,
  };
  const farm = {
    ...profile.farms[0],
    eggId: 19,
    eggName: "Enlightenment",
    habs: [18, 18, 18, 18],
    habPopulation: Array(4).fill(1e8),
    numChickens: 4e8,
    commonResearch: shop.research.map((r) => ({
      id: r.id,
      level: r.id === "wormhole_dampening" ? 0 : r.prices.length,
    })),
    vehicles: [11],
    trainLength: [1],
    equippedIds: [cube.uid],
    silosOwned: 2,
    cashEarned: 1e44,
    cashSpent: 0,
    unclaimedCash: 0,
  };
  profile.farms[0] = farm;
  return { farm, profile, cube, totem };
}

test("purchase waits advance using a single offline interval under either earnings mode", () => {
  const { farm, profile } = forecastFixture();
  const savedAt = 1700000000;
  Object.assign(farm, {
    savedAt,
    numChickens: 40000,
    habPopulation: Array(4).fill(10000),
    commonResearch: [{ id: "neural_linking", level: 1 }],
    cashEarned: 1,
  });
  Object.assign(profile, { se: 0, items: [], collectibles: {} });
  const fresh = enlightenmentForecast(farm, profile, { now: savedAt });
  const after = enlightenmentForecast(farm, profile, { now: savedAt + 7200 });
  const active = enlightenmentForecast(farm, profile, {
    now: savedAt + 7200,
    away: false,
    video: true,
    catchFraction: 0.75,
    giftFraction: 0.5,
  });
  assert.equal(after.offlineMinutes, 120);
  assert.equal(after.stats.population, 40000 + 600 * 120);
  const offlineIncome = 2 * (40000 * 120 + (600 * 120 ** 2) / 2) * 1e-7;
  assert.equal(after.balance, 1 + offlineIncome);
  assert.equal(active.balance, after.balance);
  assert.equal(active.stats.population, after.stats.population);
  assert.equal(after.wait(after.balance), 0);
  assert.ok(Math.abs(fresh.wait(100) - after.wait(100) - 120) < 1e-9);
  const expired = enlightenmentForecast(farm, profile, {
    now: savedAt + 14400,
  });
  assert.equal(expired.offlineMinutes, after.offlineMinutes);
  assert.equal(expired.balance, after.balance);
  const noSilos = enlightenmentForecast({ ...farm, silosOwned: 0 }, profile, {
    now: savedAt + 7200,
  });
  assert.equal(noSilos.balance, fresh.balance);
  assert.equal(noSilos.wait(100), Infinity);
});

test("Truth Eggs and Colleggtibles compound in Enlightenment hatchery forecasts", () => {
  const { farm, profile } = forecastFixture();
  const base = enlightenmentForecast(farm, { ...profile, collectibles: {} });
  const boosted = { ...profile, te: 70, collectibles: { 3: 1.05 } };
  for (const away of [true, false]) {
    const regular = away
      ? base
      : enlightenmentForecast(farm, { ...profile, collectibles: {} }, { away });
    const model = enlightenmentForecast(farm, boosted, { away });
    const expected = 1.01 ** 70 * 1.05;
    assert.ok(
      Math.abs(model.growthRate / regular.growthRate - expected) < 1e-12,
    );
    assert.ok(
      Math.abs(model.incomeGrowth / regular.incomeGrowth - expected) < 1e-12,
    );
  }
  assert.equal(
    farmStats({ ...farm, eggId: 50 }, boosted, []).truthHatch,
    1.1 ** 70,
  );
});

test("Neural Linking batches stop at level 30 and price each level individually", () => {
  const { farm, profile } = forecastFixture();
  farm.commonResearch.find(({ id }) => id === "neural_linking").level = 27;
  const find = ({ purchases }) =>
    purchases.research.find(({ id }) => id === "neural_linking");
  const options = { researchQuantity: 500, sales: ["research"] };
  const model = enlightenmentForecast(farm, profile, options);
  const max = find(model);
  assert.equal(max.levels, "27 → 30 / 30");
  assert.equal(max.detail, "+50 base chickens/min per hab per level");
  assert.equal(
    max.price,
    [27, 28, 29].reduce((sum, i) => sum + model.researchPrice(max.id, i), 0),
  );
  assert.equal(max.minutesToBuy, model.wait(max.price));
  const batch = find(
    enlightenmentForecast(farm, profile, { ...options, researchQuantity: 2 }),
  );
  assert.equal(batch.levels, "27 → 29 / 30");
  assert.ok(batch.price < max.price);
});

test("ships use funding prices and the selected earnings forecast", () => {
  const { farm, profile } = forecastFixture();
  const away = enlightenmentForecast(farm, profile, {
    sales: ["research", "habitats", "vehicles"],
  });
  const active = enlightenmentForecast(farm, profile, { away: false, rcb: 1 });
  const henliner = away.purchases.ships.at(-1);
  assert.equal(henliner.name, "Atreggies Henliner");
  assert.equal(henliner.price, 15e45);
  assert.equal(henliner.minutesToBuy, away.wait(henliner.price));
  assert.equal(active.purchases.ships.at(-1).price, henliner.price);
  assert.ok(active.purchases.ships.at(-1).minutesToBuy > henliner.minutesToBuy);
  assert.equal(away.purchases.ships.length, 11);
});

test("forecasts swap a clarity Totem for away earnings and price research with the Cube", () => {
  const { farm, profile, cube, totem } = forecastFixture();
  const away = enlightenmentForecast(farm, profile);
  const active = enlightenmentForecast(farm, profile, { away: false, rcb: 1 });
  assert.deepEqual(away.gear, [totem]);
  assert.deepEqual(active.gear, [cube]);
  assert.equal(away.cube, cube);
  assert.equal(away.siloMinutes, 120);
  assert.equal(
    away.bocksPerHour / active.bocksPerHour,
    factors([totem], true).away,
  );
  const [nextWD] = away.purchases.research;
  assert.equal(nextWD.name, "Wormhole Dampening");
  assert.equal(
    nextWD.price,
    Math.ceil(9.398e48 * 0.5 * factors([cube], true).cost),
  );
  assert.ok(nextWD.minutesToBuy > 0 && Number.isFinite(nextWD.minutesToBuy));
  const sale = enlightenmentForecast(farm, profile, { sales: ["research"] })
    .purchases.research[0];
  assert.ok(sale.minutesToBuy < nextWD.minutesToBuy);
  assert.ok(away.purchases.vehicles.some((x) => x.name === "Hyperloop car"));
  const standard = enlightenmentForecast(farm, { ...profile, slots: 2 });
  assert.equal(standard.bocksPerHour, away.bocksPerHour / 2);
  const emptySilos = enlightenmentForecast({ ...farm, silosOwned: 0 }, profile);
  assert.equal(emptySilos.purchases.research[0].minutesToBuy, Infinity);
});

test("Diamond uses the saved hatchery rate even when there is insufficient space", () => {
  const { farm, profile } = forecastFixture();
  const model = enlightenmentForecast(farm, profile);
  const rows = enlightenmentTrophies(model);
  assert.deepEqual(
    rows.map((row) => row.target),
    [1e7, 5e7, 2.5e8, 1e9, 1e10],
  );
  assert.deepEqual(
    rows.map((row) => row.minutes === 0),
    [true, true, true, false, false],
  );
  const diamond = rows.at(-1);
  assert.equal(model.growthCapacity, 7.56e9);
  assert.equal(
    diamond.minutes,
    (1e10 - farm.numChickens) / model.stats.awayHatch,
  );
  const active = enlightenmentForecast(farm, profile, { away: false });
  assert.equal(
    enlightenmentTrophies(active).at(-1).minutes,
    3 * diamond.minutes,
  );
  const lessCash = enlightenmentForecast({ ...farm, cashEarned: 0 }, profile, {
    sales: ["research", "vehicles", "habitats"],
  });
  assert.equal(enlightenmentTrophies(lessCash).at(-1).minutes, diamond.minutes);
  const full = enlightenmentForecast(
    {
      ...farm,
      numChickens: model.growthCapacity,
      habPopulation: Array(4).fill(model.growthCapacity / 4),
    },
    profile,
  );
  assert.equal(full.stats.full, true);
  assert.equal(
    enlightenmentTrophies(full).at(-1).minutes,
    (1e10 - model.growthCapacity) / model.growthRate,
  );
});

test("sales adjust each shop independently and batches price successive purchases", () => {
  const { farm, profile } = forecastFixture();
  const early = { ...farm, habs: [17, 17, 17, 18] };
  const options = { habQuantity: 4, vehicleQuantity: 3 };
  const regular = enlightenmentForecast(early, profile, options).purchases;
  const find = (market, name) => market.find((row) => row.name === name);
  const habs = find(regular.habitats, "Chicken Universe");
  assert.equal(habs.count, 3);
  assert.equal(habs.price, 3.589e42 + 1.9424e43 + 7.1237e43);
  const cars = find(regular.vehicles, "Hyperloop car");
  assert.equal(cars.count, 3);
  assert.equal(cars.price, 1.95907e36 + 1.5202e37 + 6.6136e37);
  const discounted = enlightenmentForecast(early, profile, {
    ...options,
    sales: ["habitats", "vehicles", "research"],
  }).purchases;
  assert.ok(find(discounted.habitats, "Chicken Universe").price < habs.price);
  assert.ok(find(discounted.vehicles, "Hyperloop car").price < cars.price);
  assert.ok(
    discounted.research[0].minutesToBuy < regular.research[0].minutesToBuy,
  );
  assert.deepEqual(discounted.silos, regular.silos);
  const habSale = enlightenmentForecast(early, profile, {
    ...options,
    sales: ["habitats"],
  }).purchases;
  assert.deepEqual(habSale.vehicles, regular.vehicles);
  assert.deepEqual(habSale.research, regular.research);
  const fewerCars = enlightenmentForecast(early, profile, {
    vehicleQuantity: 1,
  }).purchases;
  assert.ok(find(fewerCars.vehicles, "Hyperloop car").price < cars.price);
});

test("running bonus, drones and gifts affect purchase waits and leave hatchery growth alone", () => {
  const { farm, profile } = forecastFixture();
  const opts = { away: false, rcb: 1 };
  const idle = enlightenmentForecast(farm, profile, opts);
  const drone = enlightenmentForecast(farm, profile, {
    ...opts,
    catchFraction: 1,
  });
  const event = enlightenmentForecast(farm, profile, {
    ...opts,
    catchFraction: 1,
    droneEvent: true,
  });
  assert.ok(drone.droneBocksPerHour > 0);
  assert.equal(event.droneBocksPerHour, 4 * drone.droneBocksPerHour);
  const active = enlightenmentForecast(farm, profile, {
    away: false,
    rcb: 4,
    catchFraction: 1,
    giftFraction: 1,
  });
  assert.equal(active.droneBocksPerHour, 2 * drone.droneBocksPerHour);
  assert.ok(active.giftBocksPerHour > 0);
  assert.equal(
    enlightenmentForecast(farm, profile, { ...opts, giftFraction: 0.5 })
      .giftBocksPerHour,
    active.giftBocksPerHour / 2,
  );
  assert.ok(
    active.purchases.research[0].minutesToBuy <
      idle.purchases.research[0].minutesToBuy,
  );
  assert.equal(active.growthRate, idle.growthRate);
  const away = enlightenmentForecast(farm, profile, {
    catchFraction: 1,
    giftFraction: 1,
    video: true,
  });
  assert.equal(away.droneBocksPerHour + away.giftBocksPerHour, 0);
  assert.equal(
    away.bocksPerHour,
    2 * enlightenmentForecast(farm, profile).bocksPerHour,
  );
});

test("Away capacity quotes account for Gusset scenarios, progressive research and tier unlocks", () => {
  const { farm, profile } = forecastFixture();
  const away = enlightenmentForecast(farm, profile);
  const rows = enlightenmentTrophies(away);
  const owned = enlightenmentCapacity(away, profile, rows);
  const diamond = owned.plans.at(-1);
  assert.deepEqual(diamond.habs, []);
  assert.deepEqual(diamond.research, ["Wormhole Dampening 17"]);
  assert.equal(diamond.prerequisites, 0);
  assert.equal(diamond.minutes, away.wait(diamond.price));
  const t4l = enlightenmentCapacity(away, profile, rows, "legendary");
  assert.equal(t4l.capacity, 10.395e9);
  assert.equal(t4l.plans.at(-1).room, true);

  const smaller = { ...farm, habs: [17, 18, 18, 18] };
  const mixed = enlightenmentForecast(smaller, profile, {
    sales: ["habitats"],
  });
  const expansion = enlightenmentCapacity(
    mixed,
    profile,
    rows,
    "legendary",
  ).plans.at(-1);
  assert.deepEqual(expansion.habs, ["1 × Chicken Universe"]);
  assert.equal(expansion.habPrice, mixed.habPrice(18, 3));
  assert.equal(expansion.researchPrice, 0);

  const early = enlightenmentForecast({ ...farm, commonResearch: [] }, profile);
  const locked = enlightenmentCapacity(early, profile, rows).plans.at(-1);
  assert.ok(locked.prerequisites > 0);
  assert.ok(locked.researchPrice > 0 && Number.isFinite(locked.minutes));
});

test("an owned loose Clarity Stone activates an unsocketed Totem only in the forecast", () => {
  const { farm, profile, cube } = forecastFixture();
  const unsocketed = art("0:3:1", "unsocketed");
  profile.items = [cube, unsocketed];
  profile.stoneInventory = [
    { domain: "normal", free: 0, slotted: 1, key: c100.key },
    { domain: "virtue", free: 7, slotted: 0, key: c100.key },
    { domain: "normal", free: 1, slotted: 0, key: c50.key },
  ];
  const forecast = enlightenmentForecast(farm, profile);
  assert.equal(forecast.totem.uid, unsocketed.uid);
  assert.deepEqual(
    forecast.totem.stones.map((stone) => stone.key),
    [c50.key],
  );
  assert.equal(forecast.totemSetting.clarity.key, c50.key);
  assert.ok(forecast.totemSetting.settingFee > 0);
  assert.equal(unsocketed.stones.length, 0);
});

test("Enlightenment UI opens the trophy planner and shares its away setting", async () => {
  const { window } = setupDom(readFileSync("src/page.html", "utf8"));
  try {
    const { state } = await import("../src/browser/state.js");
    const { setProfile, applyFarm, selectGoal } =
      await import("../src/browser/app.js");
    const profile = demoProfile();
    profile.farms[0] = { ...profile.farms[0], eggId: 19 };
    profile.items.push(art("5:3:0", "light"));
    profile.stonePool = [
      { ...c50, quantity: 4 },
      { ...life, quantity: 4 },
    ];
    setProfile(profile);
    state.selectedFarmIndex = 0;
    state.goal = "prestige";
    applyFarm();
    assert.equal(state.goal, "current");
    selectGoal("growth", true);
    assert.equal(state.params.enlightenment, true);
    assert.equal(state.params.feedBoost, false);
    const goals = window.document.getElementById("goals");
    assert.equal(goals.querySelector('[data-goal="prestige"]'), null);
    assert.equal(goals.querySelector('[data-goal="duration"]'), null);
    assert.doesNotMatch(
      window.document.getElementById("loadout-impact").textContent,
      /Normal-egg loadout/,
    );
    const { profile: saved } = forecastFixture();
    saved.items.push(art("8:3:2"), art("8:3:3"));
    saved.stoneInventory = [
      { domain: "normal", key: c50.key, free: 3, slotted: 0 },
    ];
    setProfile(saved);
    const $ = (id) => window.document.getElementById(id);
    assert.equal($("enlightenment-planner").hidden, false);
    const strip = $("enlightenment-progress");
    assert.equal(strip.hidden, false);
    assert.equal(strip.querySelectorAll("li").length, 5);
    assert.equal(strip.querySelectorAll("li time").length, 2);
    assert.equal(strip.querySelector("progress").value, 4);
    assert.doesNotMatch(strip.textContent, /Away estimate|assumes room/i);
    assert.equal($("rcb").closest("label").hidden, true);
    const shipSection = () =>
      $("enlightenment-shops").querySelector(
        '[data-enlightenment-shop="ships"]',
      );
    assert.equal(shipSection().open, false);
    assert.equal($("ship-flights").open, true);
    shipSection().open = true;
    const rcb = $("enlightenment-planner").querySelector(
      "[data-enlightenment-rcb]",
    );
    assert.equal(rcb.disabled, true);
    assert.match($("enlightenment-overview").textContent, /Lunar totem/);
    assert.doesNotMatch(
      $("enlightenment-overview").textContent,
      /Check in every/,
    );
    assert.match(
      $("enlightenment-income-assumptions").textContent,
      /Refill silos every 2h/,
    );
    assert.match(
      $("enlightenment-overview").textContent,
      /Puzzle Cube · -[0-9.]+% research/,
    );
    const sale = window.document.querySelector(
      '[data-enlightenment-sale="research"]',
    );
    assert.equal(sale.parentElement.textContent.trim(), "Research sale");
    assert.match(sale.getAttribute("aria-label"), /70%/);
    assert.match(
      $("enlightenment-shops").textContent,
      /Research.*Wormhole Dampening/s,
    );
    assert.match(
      $("enlightenment-shops").textContent,
      /Ships.*Atreggies Henliner/s,
    );
    window.document.querySelector(".growth-plan-open").click();
    const dialog = $("enlightenment-trophy-dialog");
    assert.equal(dialog.open, true);
    const diamond = $("enlightenment-diamond");
    assert.match(diamond.textContent, /Diamond.*10B chickens.*\d+d/s);
    assert.match(
      diamond.querySelector("strong small").textContent,
      /\d{1,2}:\d{2}/,
    );
    assert.match(diamond.textContent, /chickens\/hr.*chickens\/day/s);
    assert.doesNotMatch(dialog.textContent, /Assumes room/i);
    const swaps = $("enlightenment-swaps");
    assert.match(swaps.textContent, /T4E.*T4L/s);
    const awaySwap = swaps.querySelector("time").dateTime;
    assert.ok(Date.parse(awaySwap) > Date.now());
    const awayTime = diamond.textContent;
    const awayCost = $("enlightenment-capacity-plans").textContent;
    const away = dialog.querySelector("[data-enlightenment-away]");
    away.checked = false;
    away.dispatchEvent(new window.Event("change"));
    assert.equal(
      $("enlightenment-planner").querySelector("[data-enlightenment-away]")
        .checked,
      false,
    );
    assert.ok(
      Date.parse(swaps.querySelector("time").dateTime) > Date.parse(awaySwap),
    );
    assert.match($("enlightenment-overview").textContent, /Puzzle cube/);
    assert.equal(rcb.disabled, false);
    assert.doesNotMatch(strip.textContent, /Active estimate|assumes room/i);
    assert.doesNotMatch(
      $("enlightenment-income-assumptions").textContent,
      /running bonus/,
    );
    assert.equal(shipSection().open, true);
    assert.notEqual(diamond.textContent, awayTime);
    assert.equal($("enlightenment-capacity-plans").textContent, awayCost);
    const gusset = $("enlightenment-gusset");
    gusset.value = "legendary";
    gusset.onchange();
    assert.match(
      $("enlightenment-capacity-note").textContent,
      /10\.4 B hab space/,
    );
    dialog.close();
    const gifts = $("enlightenment-planner").querySelector(
      "[data-enlightenment-gifts]",
    );
    assert.equal(gifts.tagName, "SELECT");
    gifts.value = "1";
    gifts.onchange();
    assert.match($("enlightenment-overview").textContent, /Bock gifts \+/);
    const prices = $("enlightenment-planner").querySelectorAll(
      "[data-enlightenment-sale]",
    );
    assert.equal(prices.length, 3);
    for (const checkbox of prices) {
      checkbox.checked = true;
      checkbox.dispatchEvent(new window.Event("change"));
    }
    const qty = $("enlightenment-planner").querySelector(
      "[data-enlightenment-vehicle-quantity]",
    );
    qty.value = "3";
    qty.dispatchEvent(new window.Event("change"));
    assert.match($("enlightenment-shops").textContent, /3 × Hyperloop car/);
    $("farm-select").value = "1";
    $("farm-select").onchange();
    assert.equal($("enlightenment-planner").hidden, true);
    assert.equal(strip.hidden, true);
    assert.equal($("rcb").closest("label").hidden, false);
  } finally {
    await window.happyDOM.close();
  }
});

test("Diamond swaps use the outgoing cap and skip unnecessary Gussets", () => {
  const { farm, profile } = forecastFixture();
  const epic = art("8:3:2", "epic", [c50, c50]);
  profile.items.push(art("8:1:2"), epic, art("8:3:3"));
  profile.stoneInventory = [
    { domain: "normal", key: c50.key, free: 1, slotted: 2 },
  ];
  const model = enlightenmentForecast(farm, profile);
  const plan = progressPlan(profile, model);
  const schedule = (overrides) =>
    gussetSchedule(profile, { ...model, ...overrides }, plan);
  const { rows } = schedule();
  assert.deepEqual(
    rows.map((r) => [r.code, r.limit]),
    [
      ["T4E", 7.56e9],
      ["T4L", 9.2232e9],
    ],
  );
  assert.equal(
    rows[1].minutes,
    (9.2232e9 - farm.numChickens) / model.growthRate,
  );
  assert.equal(schedule({ growthRate: 0 }).rows[0].minutes, Infinity);
  assert.deepEqual(
    schedule({ stats: { population: 9.3e9 } }).rows.map((r) => [
      r.code,
      r.minutes,
    ]),
    [["T4L", 0]],
  );
  farm.equippedIds.push(epic.uid);
  assert.deepEqual(schedule().rows, [rows[1]]);
  farm.commonResearch.find((r) => r.id === "wormhole_dampening").level = 5;
  assert.equal(schedule(), null);
});

test("Enlightenment strip separates claimed trophies from projections and uses owned gear", () => {
  const { profile, farm } = forecastFixture();
  profile.items.push(art("8:3:3"));
  profile.stoneInventory = [
    { domain: "normal", key: c50.key, free: 1, slotted: 2 },
  ];
  const model = { ...enlightenmentForecast(farm, profile), claimedTrophy: 3 };
  const plan = progressPlan(profile, model);
  assert.equal(plan.wd, 0);
  assert.match(plan.gear, /T4L Gusset/);
  assert.equal(plan.ready, true);
  assert.equal(progressPlan({ ...profile, se: 1 }, model).ready, false);
  assert.deepEqual(
    enlightenmentTrophies(model).map((r) => r.pe),
    [1, 2, 3, 5, 10],
  );
  const html = progressHtml(model, plan, 0);
  assert.doesNotMatch(html, /more hab space/);
  const comparison = (ratio) =>
    progressHtml(model, { ...plan, eb: 1, actualEB: ratio * 1e21 }, 0);
  assert.match(comparison(20), /EB 20× above guide/);
  assert.match(comparison(1), /EB at guide target/);
  assert.match(comparison(0.5), /EB 50% of guide/);
  assert.equal(html.match(/✓ Earned/g).length, 3);
  assert.equal(html.match(/<time /g).length, 2);
  assert.equal(html.match(/\d+:\d{2} (AM|PM)<\/span>/g).length, 2);
  assert.match(html, /afx_ornate_gusset_4/);
  assert.equal(html.match(/afx_clarity_stone_3/g).length, 3);
  const stalled = progressHtml(
    { ...model, claimedTrophy: 0, growthRate: 0 },
    plan,
    0,
  );
  assert.equal(stalled.match(/class="milestone-status">Reached/g).length, 3);
  assert.equal(stalled.match(/class="milestone-status">No growth/g).length, 2);
  const december = new Date(2026, 11, 31, 23, 59).getTime();
  assert.match(
    progressHtml(model, plan, december),
    />[A-Z][a-z]+ [0-9]+, 2027 <span>/,
  );
});

test("Claimed Diamond switches to max housing using PEGG and normal Clarity stock", () => {
  const { profile, farm } = forecastFixture();
  const model = { ...enlightenmentForecast(farm, profile), claimedTrophy: 5 };
  assert.equal(progressPlan(profile, model).target, 19845000000);
  assert.deepEqual(progressPlan(profile, model).missing, [
    "T4L Gusset",
    "3 T4 Clarity stones",
  ]);
  profile.collectibles[6] = 1.05;
  profile.items.push(art("8:3:3"));
  profile.stoneInventory = [
    { domain: "normal", key: c100.key, free: 1, slotted: 1 },
    { domain: "virtue", key: c100.key, free: 3, slotted: 0 },
  ];
  const plan = progressPlan(profile, model);
  assert.equal(plan.target, 20837250000);
  assert.deepEqual(plan.missing, ["1 more T4 Clarity stone"]);
  const html = progressHtml(model, plan, 0);
  assert.match(html, /more hab space/);
  assert.match(html, /NAH/);
  assert.doesNotMatch(html, /<ol>/);
  assert.match(html, /21 PE/);
  assert.equal(html.match(/afx_clarity_stone_4/g).length, 3);
});

test("dashboard shows Friday housing waits only until there is room for Diamond", () => {
  const { profile, farm } = forecastFixture();
  Object.assign(farm, {
    type: 2,
    numChickens: 7.56e9,
    habPopulation: Array(4).fill(1.89e9),
    cashEarned: 1e60,
  });
  const model = {
    ...enlightenmentForecast(farm, profile),
    claimedTrophy: 0,
    growthCapacity: 7.56e9,
  };
  const now = Date.parse("2026-01-01T12:00Z");
  const plan = progressPlan(profile, model, now);
  assert.equal(plan.delay, 720);
  assert.match(plan.next, /Wormhole Dampening 1 · .* on Friday/);
  assert.match(progressHtml(model, plan, now), /housing-next/);
  const delayOnly = progressHtml(model, { ...plan, next: "", delay: 0 }, now);
  assert.match(delayOnly, /housing-advice"><span>No housing delay expected/);
  assert.doesNotMatch(delayOnly, /housing-next/);
  assert.match(progressHtml(model, plan, now), /Housing delay ~12 h/);
  assert.doesNotMatch(
    progressHtml({ ...model, growthCapacity: 1e10 }, plan, now),
    /housing delay|housing-next/i,
  );
  assert.equal(progressPlan(profile, model, now + 720 * 60000).delay, 0);
});
