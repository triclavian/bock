import assert from "node:assert/strict";
import { catalogMap } from "../src/domain/catalog.js";
import { povIncome } from "../src/domain/pov-income.js";
import { shopTargets, tierUnlocks } from "../src/domain/pov-shop.js";
import {
  enlightenmentForecast,
  enlightenmentTrophies,
} from "../src/domain/enlightenment-planner.js";
import { enlightenmentRun } from "../src/domain/enlightenment-run.js";
import shop from "../src/data/pov-shop-facts.json" with { type: "json" };
import prices from "../src/data/enlightenment-prices.json" with { type: "json" };

const item = (key, ...stones) => ({
  ...catalogMap.get(key),
  uid: key,
  stones: stones.map((s) => catalogMap.get(s)),
});
export function comparePlanners(w, check, equip) {
  assert.deepEqual(tierUnlocks, w.tierThresholds);
  const common = w.allResearches.filter((x) => x.type === "common");
  for (const r of common) {
    const pov = shop.research.find((x) => x.id === r.id);
    assert.deepEqual(pov.prices, r.virtue_prices);
    assert.deepEqual(prices.research[r.id], r.prices);
  }
  for (const h of w.habTypes) {
    assert.deepEqual(prices.habs[h.id].prices, h.normalCost);
    assert.deepEqual(shop.habs[h.id].prices, h.virtueCost);
  }
  for (const v of w.vehicleTypes)
    assert.deepEqual(shop.vehicles[v.id].prices, v.virtueCost);
  for (const [i, cost] of shop.shipPrices.entries())
    check("Virtue launch cost", cost, w.virtueShipGemCosts[i], i, true);
  console.log(
    "Research prices per mode",
    common.reduce((n, r) => n + r.prices.length, 0),
  );
  for (let i = 0; i < 100; i++) {
    const te = i % 31,
      slots = i % 2 ? 2 : 4;
    const items = [
      item("6:3:1", "32:2:0"),
      item("0:3:1", "33:2:0"),
      item("24:3:1", "1:2:0"),
      item("27:3:1", "36:2:0"),
    ].slice(0, slots);
    const artifacts = equip(items).artifacts;
    const epic = [
      { id: "silo_capacity", level: i % 21 },
      { id: "epic_egg_laying", level: i % 21 },
      { id: "epic_multiplier", level: i },
      { id: "epic_internal_incubators", level: i % 21 },
      { id: "int_hatch_calm", level: i % 21 },
      { id: "drone_rewards", level: i % 21 },
    ];
    const game = { epicResearch: epic, permitLevel: slots === 4 ? 1 : 0 };
    const backup = { game, virtue: { eovEarned: [te] } };
    const profile = { te, slots, items, epic, collectibles: {} };
    const farm = {
      eggId: 50 + (i % 5),
      eggType: 50 + (i % 5),
      habs: [18, 18, 18, 18],
      silosOwned: 1,
      vehicles: [i % 12],
      trainLength: [1],
      numChickens: 1e5 + i * 5000,
      equippedIds: items.map((a) => a.uid),
      commonResearch: [
        { id: "comfy_nests", level: i % 51 },
        { id: "nutritional_sup", level: i % 41 },
        { id: "bigger_eggs", level: i % 2 },
      ],
    };
    const model = povIncome(farm, profile, {
      giftValuePercent: 1,
      giftsPerHour: 1,
    });
    const rates = w.farmEarningRate(
      backup,
      farm,
      game,
      artifacts,
      w.defaultModifiers,
    );
    check("Virtue idle", model.income(1, "idle"), 60 * rates.onlineBaseline, i);
    check("Virtue away", model.income(1, "closed"), 60 * rates.offline, i);
    check(
      "Virtue purchase wait",
      model.wait(1800 * rates.offline, "closed"),
      30,
      i,
    );
    check(
      "Virtue running rate",
      model.maxRCB * model.income(1, "idle"),
      60 * rates.onlineMaxRCB,
      i,
    );
    const value = w.calculateFarmValue(backup, farm, game, artifacts);
    check("Virtue farm value", model.giftPerMinute * 6000, value, i);
    const d = w.calculateDroneValues(farm, game, artifacts, {
      farmValue: value,
      rcb: 1,
      population: farm.numChickens,
    });
    const regular =
      d.tier1 * d.tier1Prob + d.tier2 * d.tier2Prob + d.tier3 * d.tier3Prob;
    check(
      "Virtue drone payout",
      model.income(60, "idle", 1) - model.income(60, "idle"),
      ((142 * regular + 12 * d.elite) * 0.7) / 1.5,
      i,
    );
    const hatchFarm = {
      ...farm,
      commonResearch: [
        ...farm.commonResearch,
        { id: "internal_hatchery1", level: 1 + (i % 10) },
      ],
    };
    const hatch = w.farmInternalHatcheryRates(
      w.farmInternalHatcheryResearches(hatchFarm, game),
      artifacts,
      1,
      te,
    );
    const stats = povIncome(hatchFarm, profile).stats;
    check("Virtue active growth", stats.activeGrowth, hatch.onlineRate, i);
    check("Virtue away growth", stats.growth, hatch.offlineRate, i);
    if (farm.eggId === 51 || farm.eggId === 54) {
      // Replace chicken coops, or add vehicles to an otherwise empty fleet.
      const buying = {
        ...farm,
        habs: [0, 0, 0, 0],
        numChickens: 100,
        vehicles: [0],
        equippedIds: [],
      };
      const buyer = { ...profile, hyperloop: true };
      const wallet = povIncome(buying, buyer);
      const housing = farm.eggId === 51;
      const choices = housing ? w.habTypes.slice(1) : w.vehicleTypes;
      const count = 1 + (Math.floor(i / 5) % (housing ? 4 : 3));
      for (const sale of [true, false]) {
        const targets = shopTargets(buying, buyer, wallet, sale, count);
        assert.equal(targets.length, choices.length);
        const discount = sale ? (housing ? 0.2 : 0.25) : 1;
        for (const [j, t] of targets.entries()) {
          const option = choices[j];
          const owned = option.id === 0 ? 1 : 0;
          const cost = option.virtueCost
            .slice(owned, owned + count)
            .reduce((n, c) => n + Math.floor(c * discount), 0);
          check(
            housing ? "Virtue hab quote" : "Virtue vehicle quote",
            t.price,
            cost,
            [i, j, count],
            true,
          );
          if (housing)
            check(
              "Virtue housing gain",
              t.capacity,
              (option.baseHabSpace - 250) * count,
              i,
              true,
            );
          else
            check(
              "Virtue shipping gain",
              t.shipping,
              option.baseCapacity * 3600 * count,
              i,
            );
        }
      }
    }
    if (farm.eggId === 52) {
      const launches = shopTargets(farm, profile, model);
      assert.equal(launches.length, Object.keys(w.virtueShipGemCosts).length);
      for (const [j, t] of launches.entries())
        check(
          "Virtue launch budget",
          t.price,
          w.virtueShipGemCosts[j],
          i,
          true,
        );
    }
    if (farm.eggId === 53) {
      let cost = 0;
      for (const [j, target] of shopTargets(farm, profile, model).entries()) {
        cost += w.nextSiloCost(j + 1);
        check("silo purchase", target.price, cost, i, true);
      }
    }
    if (farm.eggId === 50)
      for (const sale of [true, false]) {
        const mult = w.researchPriceMultiplier(
          farm,
          game,
          artifacts,
          1,
          sale ? 0.3 : 1,
        );
        for (const t of shopTargets(farm, profile, model, sale)) {
          const level = model.level(t.id);
          const price = common.find((x) => x.id === t.id).virtue_prices[level];
          check(
            "Virtue research quote",
            t.price,
            Math.ceil(price * mult),
            [i, t.id],
            true,
          );
        }
      }
  }
  checkEnlightenment(w, check, common);
}
function checkEnlightenment(w, check, common) {
  const levels = Object.fromEntries(common.map((r) => [r.id, r.levels]));
  for (const te of [0, 10, 100, 490])
    for (const slots of [2, 4])
      for (const away of [false, true])
        for (const video of [false, true]) {
          const gear = [
            item("5:3:0"),
            item("9:3:3", "40:1:0", "40:1:0", "38:2:0"),
          ];
          const epic = [
            { id: "int_hatch_calm", level: 20 },
            { id: "epic_internal_incubators", level: 20 },
          ];
          const profile = {
            se: 1e15,
            pe: 100,
            soulBase: 1.5,
            prophecyBase: 0.1,
            slots,
            te,
            items: gear,
            epic,
            collectibles: {},
          };
          const farm = {
            eggId: 19,
            habs: [18, 18, 18, 18],
            numChickens: 1e6,
            vehicles: [11],
            trainLength: [4],
            commonResearch: [{ id: "internal_hatchery1", level: 10 }],
            silosOwned: 1,
            equippedIds: gear.map((x) => x.uid),
          };
          const model = enlightenmentForecast(farm, profile, {
            away,
            video,
            now: 1,
          });
          const reference = new w.ArtifactSet(
            gear.map((a) => ({
              spec: toSpec(a),
              stones: a.stones.map(toSpec),
            })),
            true,
          );
          const rate =
            4 *
            20 *
            2 *
            reference.internalHatcheryRateMultiplier *
            1.01 ** te *
            (away ? 3 : 1);
          check("Enlightenment growth", model.growthRate, rate, te);
          const unit =
            1e-7 *
            reference.eggValueMultiplier *
            (1 + 1.5e15 * 1.1 ** 100 * 1.01 ** te) *
            (video ? 2 : 1) *
            (away ? (slots === 2 ? 0.5 : 1) : 5);
          check(
            "Enlightenment earnings",
            model.bocksPerHour,
            2e6 * unit * 60,
            te,
          );
          check(
            "Enlightenment purchase wait",
            model.wait((2e6 + rate) * unit),
            1,
            te,
          );
          for (const t of enlightenmentTrophies(model))
            check("trophy minutes", t.minutes, (t.target - 1e6) / rate, t.name);
        }
  for (const population of [0, 1e8, 1e9, 9.9e9, 1e10])
    for (const te of [0, 50, 490]) {
      const run = enlightenmentRun({
        levels,
        population,
        te,
        epicHatch: 20,
        calm: 20,
        hatchGear: 1,
        hatchEggs: 1,
        earningGear: 1,
        researchCost: 1,
        eb: 1e20,
      });
      for (const [tier, target] of [
        ["platinum", 1e9],
        ["diamond", 1e10],
      ])
        check(
          "max research trophy run",
          run[tier].minutes,
          Math.max(0, target - population) / (4 * 7440 * 3 * 1.01 ** te),
          [tier, te, population],
        );
    }
}
function toSpec(a) {
  return { name: a.id, level: a.level, rarity: a.rarity };
}
