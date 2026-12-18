import { factors } from "./engine.js";
import { FLEET_RESEARCH } from "./advice.js";
import { catalogMap } from "./catalog.js";
import { droneStats, HOME_DRONE_RULES } from "./drones.js";
import { artifactClarity } from "./effects.js";
import { farmStats, FARM_FACTS, read } from "./farm.js";
import { FUEL_SHIPS } from "./fuel-planner.js";
import {
  curveArea,
  curveDelivery,
  farmAfterGrowth,
  minutesToShippingCap,
  povCurve,
} from "./pov.js";
import { DEFAULT_GIFT_PERCENT } from "./pov-income.js";
import { tierUnlocks } from "./pov-shop.js";
import { earningsBonus, ENLIGHTENMENT_EGG, HABS_PER_FARM } from "./shared.js";
import { stoneSettingCost } from "./stone-setting.js";
import prices from "../data/enlightenment-prices.json" with { type: "json" };
import shop from "../data/pov-shop-facts.json" with { type: "json" };

const LUNAR_TOTEM = 0;
const LIGHT = 5;
const GUSSET = 8;
const PUZZLE_CUBE = 23;
const CHALICE = 9;
const HYPERLOOP = 11;
const habIds = (farm) =>
  Array.from({ length: HABS_PER_FARM }, (_, i) => {
    const id = farm.habs?.[i];
    return Number.isInteger(id) && id >= 0 && id < FARM_FACTS.habs.length
      ? id
      : -1;
  });
const countType = (slots, id) => slots.filter((value) => value === id).length;
const saleRates = { research: 0.3, habitats: 0.2, vehicles: 0.25 };
const researchEffects = {
  better_incubators: "+10% manual hatchery refill speed",
  rooster_booster: "+5% manual hatchery refill speed",
  excitable_chickens: "+0.1% egg value per running chicken",
  hatchery_expansion: "+10 manual hatchery slots",
  hatchery_rebuild1: "+50 manual hatchery slots",
  compact_incubators: "+10 manual hatchery slots",
  coordinated_clucking: "+0.2× max running bonus",
  motivational_clucking: "+0.5× max running bonus",
  enlightened_chickens: "+2× max running bonus",
  micro_coupling: "+1 car per Hyperloop train",
};
const farmResearch = new Map(
  ["hatchery", "laying", "shipping", "habResearch"].flatMap((kind) =>
    FARM_FACTS[kind].map((row) => [row.id, row]),
  ),
);
function researchEffect(research) {
  const { id, value, power, effect } = research;
  if (researchEffects[id]) return researchEffects[id];
  if (Object.hasOwn(FLEET_RESEARCH, id)) return "+1 fleet slot";
  const row = farmResearch.get(id);
  if (effect === "Internal hatchery growth")
    return "+" + row.perLevel + " base chickens/min per hab";
  if (power) return value + "× egg value";
  const target = row?.portalHabsOnly
    ? "portal hab capacity"
    : row?.hoverOnly
      ? "hover vehicle capacity"
      : row?.hyperloopOnly
        ? "Hyperloop car capacity"
        : effect.toLowerCase();
  return "+" + Math.round((value ?? row.perLevel) * 100) + "% " + target;
}
const fits = (stats) =>
  stats.capacity >= stats.population &&
  stats.habCapacities.every(
    (cap, i) => cap + 0.001 >= (stats.habPopulations[i] || 0),
  );

function swapArtifact(set, artifact, slots, farm, profile, counterpart) {
  if (!artifact || set.includes(artifact)) return set;
  const matching = set.findIndex((a) => a.id === artifact.id);
  const swap = set.findIndex((a) => a.id === counterpart);
  const positions = [
    matching,
    swap,
    set.length < slots ? set.length : -1,
    ...set
      .map((a, i) => [a, i])
      .sort(
        ([a], [b]) =>
          Number([GUSSET, LIGHT, CHALICE].includes(a.id)) -
          Number([GUSSET, LIGHT, CHALICE].includes(b.id)),
      )
      .map(([, i]) => i),
  ];
  for (const i of new Set(positions)) {
    if (i < 0 || (matching >= 0 && i !== matching)) continue;
    const next = set.slice();
    next[i] = artifact;
    if (fits(farmStats(farm, profile, next))) return next;
  }
  return set;
}

function bestArtifact(items, id, score) {
  return items
    .filter((a) => a.id === id)
    .reduce(
      (best, a) => (score(a) > (best ? score(best) : 1) ? a : best),
      null,
    );
}

function lunarSetup(items, stock) {
  const score = (a) => factors([a], true).away;
  const saved = bestArtifact(items, LUNAR_TOTEM, score);
  if (saved) return { totem: saved };
  const clarity = stock
    .filter(({ domain, free }) => domain === "normal" && free >= 1)
    .map(({ key }) => catalogMap.get(key))
    .filter((stone) => stone?.id === 40 && stone.delta > 0)
    .sort((a, b) => b.delta - a.delta)[0];
  if (!clarity) return {};
  const prepared = items
    .filter((a) => a.id === LUNAR_TOTEM && a.stones.length < a.slots)
    .map((a) => ({ ...a, stones: [...a.stones, clarity] }));
  const totem = bestArtifact(prepared, LUNAR_TOTEM, score);
  return totem
    ? { totem, clarity, settingFee: stoneSettingCost(totem, clarity) }
    : {};
}

function timeToIncome(curve, gap, unit, running, drone, gifts) {
  if (gap <= 0) return 0;
  let elapsed = 0;
  for (const s of curve.segments) {
    const rcb = s.open.length ? running : 1;
    const boost = unit * rcb;
    const extras = drone * Math.sqrt(rcb) + gifts;
    const start = Math.min(s.ship, s.population * s.lay) * boost + extras;
    if (!Number.isFinite(s.duration)) {
      return start > 0 ? elapsed + gap / start : Infinity;
    }
    const earned = curveArea(s, s.duration) * boost + extras * s.duration;
    if (earned >= gap) {
      const cap = s.ship * boost + extras;
      const slope = s.growth * s.lay * boost;
      if (start >= cap || !slope) return elapsed + gap / start;
      const ramp = (cap - start) / slope;
      const beforeCap = ((start + cap) * ramp) / 2;
      if (gap > beforeCap) return elapsed + ramp + (gap - beforeCap) / cap;
      // Stable positive solution of start * t + slope * t² / 2 = target.
      return (
        elapsed + (2 * gap) / (start + Math.sqrt(start ** 2 + 2 * slope * gap))
      );
    }
    gap -= earned;
    elapsed += s.duration;
  }
  return Infinity;
}

function farmValue(
  farm,
  profile,
  gear,
  level,
  eggValue,
  maxRunning,
  siloMinutes,
) {
  const bare = farmStats(farm, { ...profile, collectibles: {} }, []);
  const delivered = Math.min(
    bare.population,
    Math.floor(bare.shipping / bare.layingPerChicken),
  );
  const lens = gear.find((a) => a.id === 30);
  const effectivePop =
    delivered +
    0.2 * (bare.population - delivered) +
    Math.max(0, bare.capacity - bare.population) ** 0.6 +
    0.25 * HABS_PER_FARM * bare.hatcheryBare * siloMinutes;
  return (
    (180000 / 60) *
    (1 + 0.05 * level("accounting_tricks")) *
    eggValue *
    bare.layingPerChicken *
    (1 + earningsBonus(profile) / 100) *
    (maxRunning - 4) ** 0.25 *
    effectivePop *
    (lens ? 1 + lens.delta * artifactClarity(lens) : 1)
  );
}

function droneCashPerHour(value, population, gear, level) {
  const { frequency, rewards } = droneStats(gear, { droneEnlightenment: true });
  const beak = gear.find((a) => a.id === 4);
  const rain = gear.find((a) => a.id === 22);
  const effect = (a) => (a ? a.delta * artifactClarity(a) : 0);
  const cashChance =
    beak?.guaranteed && artifactClarity(beak) > 0
      ? 0
      : rain?.key === "22:3:3" && artifactClarity(rain) >= 1
        ? 1
        : 1 - Math.min(1, (0.3 * (1 + effect(beak))) / (1 + effect(rain)));
  const scale =
    [
      [3, 30],
      [15, 15],
      [30, 8],
      [100, 5],
      [200, 2],
      [1000, 1],
      [50000, 0.75],
      [1e6, 0.5],
    ].find(([threshold]) => value < threshold * population)?.[1] ?? 0.25;
  const bigger = 1 + level("drone_rewards") / 10;
  const regular =
    ((1 - 0.1 * bigger) * 0.02 + 0.07 * bigger * 0.1 + 0.03 * bigger * 0.5) *
    scale;
  const elite = 10 * Math.min(10, scale);
  return (
    (value / 50) *
    frequency *
    rewards *
    cashChance *
    (HOME_DRONE_RULES.regularPerHour * regular +
      HOME_DRONE_RULES.elitePerHour * elite)
  );
}

function batchUpgrades(slots, id, quantity, priceAt) {
  const eligible = slots
    .map((value, i) => ({ value, i }))
    .filter(({ value }) => value < id)
    .sort((a, b) => a.value - b.value)
    .slice(0, quantity);
  if (!eligible.length) return null;
  const owned = countType(slots, id);
  const next = slots.slice();
  let price = 0;
  for (const [n, { i }] of eligible.entries()) {
    next[i] = id;
    price += priceAt(owned + n);
  }
  return {
    next,
    count: eligible.length,
    price,
    changed: eligible.map(({ i }) => i),
  };
}

export function enlightenmentForecast(
  farm,
  profile,
  {
    away = true,
    rcb,
    catchFraction = 0,
    droneEvent = false,
    video = false,
    giftFraction = 0,
    sales = [],
    habQuantity = 1,
    vehicleQuantity = 1,
    researchQuantity = 1,
    now = Date.now() / 1000,
  } = {},
) {
  if (farm?.eggId !== ENLIGHTENMENT_EGG) return null;
  const common = read(farm, "commonResearch", "common_research", []);
  const levels = new Map(
    [...common, ...(profile.epic || [])].map(({ id, level }) => [
      id,
      Number(level) || 0,
    ]),
  );
  const level = (id) => levels.get(id) || 0;
  const items = (profile.items || []).filter((a) => a.domain !== "virtue");
  const equipped = (farm.equippedIds || [])
    .map((id) => items.find((a) => a.uid === id))
    .filter(Boolean);
  const slots = profile.slots === 2 ? 2 : 4;
  const cube = bestArtifact(
    items,
    PUZZLE_CUBE,
    (a) => 1 / factors([a], true).cost,
  );
  const { totem, clarity, settingFee } = away
    ? lunarSetup(items, profile.stoneInventory || [])
    : {};
  const buffs = profile.collectibles || {};
  const eggValue = shop.research.reduce(
    (value, r) =>
      r.value
        ? value * (r.power ? r.value ** level(r.id) : 1 + r.value * level(r.id))
        : value,
    1e-7,
  );
  const baseProfile = {
    ...profile,
    se: profile.se || 0,
    pe: profile.pe || 0,
    soulBase: profile.soulBase ?? 0.1,
    prophecyBase: profile.prophecyBase ?? 0.05,
  };
  const awayCollectible = buffs[2] || 1;
  const awayMultiplierFor = (effects) =>
    effects.away * awayCollectible * (slots === 2 ? 0.5 : 1);
  const eggIncome = (effects) =>
    eggValue *
    effects.egg *
    (buffs[1] || 1) *
    (1 +
      earningsBonus({
        ...baseProfile,
        soulBase: baseProfile.soulBase + effects.soul,
        prophecyBase: baseProfile.prophecyBase + effects.prop,
      }) /
        100);
  const silos = read(farm, "silosOwned", "silos_owned", 0);
  const perSilo = 60 + 6 * level("silo_capacity");
  const siloMinutes = silos * perSilo;
  const age = farm.savedAt > 0 ? Math.max(0, (now - farm.savedAt) / 60) : 0;
  const offlineMinutes = Math.min(age, siloMinutes);
  let currentFarm = farm;
  let offlineBocks = 0;
  if (offlineMinutes > 0) {
    // Use the loadout in the save for the elapsed interval. The play controls
    // describe what happens from now on and share the same opening balance.
    const savedCurve = povCurve(farm, profile, equipped);
    const sinceSave = curveDelivery(savedCurve, offlineMinutes);
    const savedEffects = factors(equipped, true);
    offlineBocks =
      sinceSave.eggs *
      eggIncome(savedEffects) *
      awayMultiplierFor(savedEffects);
    currentFarm = farmAfterGrowth(farm, sinceSave);
  }
  const gear = away
    ? swapArtifact(equipped, totem, slots, currentFarm, profile, PUZZLE_CUBE)
    : swapArtifact(equipped, cube, slots, currentFarm, profile, LUNAR_TOTEM);
  const buyGear = swapArtifact(
    gear,
    cube,
    slots,
    currentFarm,
    profile,
    LUNAR_TOTEM,
  );
  const artifactEffects = factors(gear, true);
  const awayMultiplier = awayMultiplierFor(artifactEffects);
  const bocksPerEgg =
    eggIncome(artifactEffects) * (away ? awayMultiplier : 1) * (video ? 2 : 1);
  const bareMaxRunning =
    5 +
    0.2 * level("coordinated_clucking") +
    0.5 * level("motivational_clucking") +
    2 * level("enlightened_chickens") +
    2 * level("epic_multiplier");
  const maxRunning = Number(
    (bareMaxRunning + artifactEffects.terra).toFixed(3),
  );
  const runningBonus = Number.isFinite(rcb)
    ? Math.max(1, Math.min(maxRunning, rcb))
    : maxRunning;
  const runningMultiplier = away ? 1 : runningBonus;
  const curve = povCurve(currentFarm, profile, gear, { away });
  const { stats } = curve;
  const balance = stats.cash + offlineBocks;
  const rewardValue =
    !away && (catchFraction > 0 || giftFraction > 0)
      ? farmValue(
          currentFarm,
          baseProfile,
          gear,
          level,
          eggValue,
          bareMaxRunning,
          siloMinutes,
        )
      : 0;
  const dronePerHour =
    rewardValue && catchFraction > 0
      ? droneCashPerHour(rewardValue, stats.population, gear, level) *
        Math.min(1, catchFraction) *
        (droneEvent ? 4 : 1)
      : 0;
  // Match Virtue's default of one cash-paying gift per hour at full collection.
  const giftPerHour =
    ((rewardValue * DEFAULT_GIFT_PERCENT) / 100) *
    Math.min(1, Math.max(0, giftFraction));
  const waitCache = new Map();
  function wait(price) {
    if (!waitCache.has(price))
      waitCache.set(
        price,
        away && !siloMinutes && price > balance
          ? Infinity
          : timeToIncome(
              curve,
              price - balance,
              bocksPerEgg,
              runningMultiplier,
              dronePerHour / 60,
              giftPerHour / 60,
            ),
      );
    return waitCache.get(price);
  }
  const tierCounts = tierUnlocks.map(() => 0);
  for (const item of shop.research) tierCounts[item.tier - 1] += level(item.id);
  const tierMissing = (tier) =>
    Math.max(
      0,
      tierUnlocks[tier - 1] -
        tierCounts.slice(0, tier - 1).reduce((sum, n) => sum + n, 0),
    );
  const discount = (category, epic, dimension) =>
    (sales.includes(category) ? saleRates[category] : 1) *
    (1 - 0.05 * Math.min(10, level(epic))) *
    (buffs[dimension] || 1);
  const researchMult =
    discount("research", "cheaper_research", 9) * factors(buyGear, true).cost;
  const researchPrice = (id, from) =>
    Math.ceil(prices.research[id][from] * researchMult);
  const habMult = discount("habitats", "cheaper_contractors", 8);
  const vehicleMult = discount("vehicles", "bust_unions", 7);
  const habPrice = (id, owned) =>
    Math.floor(prices.habs[id].prices[owned] * habMult);
  const fleetSize =
    4 +
    Object.entries(FLEET_RESEARCH).reduce(
      (sum, [id, max]) => sum + Math.min(max, level(id)),
      0,
    );
  const currentHabs = habIds(farm);
  const fleet = Array.from(
    {
      length: Math.max(
        fleetSize,
        1 +
          (farm.vehicles || []).findLastIndex(
            (id) => Number.isInteger(id) && id >= 0 && id <= HYPERLOOP,
          ),
      ),
    },
    (_, i) => {
      const id = farm.vehicles?.[i];
      return Number.isInteger(id) && id >= 0 && id <= HYPERLOOP ? id : -1;
    },
  );
  const trains = fleet.map(
    (_, i) => read(farm, "trainLength", "train_length", [])[i] || 1,
  );
  const maxCars = Math.min(prices.cars.length, 5 + level("micro_coupling"));
  const research = shop.research
    .filter(
      (r) =>
        prices.research[r.id] &&
        level(r.id) < prices.research[r.id].length &&
        !tierMissing(r.tier),
    )
    .map((r) => {
      const start = level(r.id);
      const max = prices.research[r.id].length;
      const target = Math.min(max, start + researchQuantity);
      let price = 0;
      for (let i = start; i < target; i++) price += researchPrice(r.id, i);
      return {
        id: r.id,
        name: r.name,
        detail: researchEffect(r) + " per level",
        levels: start + " → " + target + " / " + max,
        price,
      };
    });
  const habitats = prices.habs.flatMap((hab, id) => {
    const batch = batchUpgrades(currentHabs, id, habQuantity, (owned) =>
      habPrice(id, owned),
    );
    return batch
      ? [
          {
            name: hab.name,
            gain:
              farmStats({ ...farm, habs: batch.next }, profile, gear).capacity -
              stats.capacity,
            unit: "spaces",
            count: batch.count,
            price: batch.price,
          },
        ]
      : [];
  });
  const shippingGain = (vehicles, trainLength) =>
    (farmStats({ ...farm, vehicles, trainLength }, profile, gear).shipping -
      stats.shipping) *
    60;
  const vehicles = prices.vehicles.flatMap((row, id) => {
    if (id === HYPERLOOP && !profile.hyperloop && !fleet.includes(HYPERLOOP))
      return [];
    const batch = batchUpgrades(fleet, id, vehicleQuantity, (owned) =>
      Math.floor(row[owned] * vehicleMult),
    );
    if (!batch) return [];
    const lengths = trains.map((length, i) =>
      batch.changed.includes(i) ? 1 : length,
    );
    return [
      {
        name: shop.vehicles[id].name,
        gain: shippingGain(batch.next, lengths),
        unit: "eggs / h capacity",
        count: batch.count,
        price: batch.price,
      },
    ];
  });
  const lengths = trains.slice();
  let cars = 0;
  let carPrice = 0;
  while (cars < vehicleQuantity) {
    const nextCar = Math.min(
      ...lengths.filter(
        (length, i) => fleet[i] === HYPERLOOP && length < maxCars,
      ),
    );
    if (!Number.isFinite(nextCar)) break;
    const i = fleet.findIndex(
      (id, j) => id === HYPERLOOP && lengths[j] === nextCar,
    );
    carPrice += Math.floor(prices.cars[nextCar] * vehicleMult);
    lengths[i]++;
    cars++;
  }
  if (cars) {
    vehicles.push({
      name: "Hyperloop car",
      gain: shippingGain(fleet, lengths),
      unit: "eggs / h capacity",
      count: cars,
      price: carPrice,
    });
  }
  const siloOptions =
    silos < (slots === 2 ? 2 : 10)
      ? [
          {
            name: "Silo " + (silos + 1),
            minutes: siloMinutes + perSilo,
            price: silos ? 1e8 * silos ** (3 * silos + 15) : 0,
          },
        ]
      : [];
  const ships = FUEL_SHIPS.map(({ name, fundingCost }) => ({
    name,
    price: fundingCost,
  }));
  const purchases = { research, habitats, vehicles, silos: siloOptions, ships };
  for (const key of Object.keys(purchases))
    purchases[key] = purchases[key]
      .filter((item) => Number.isFinite(item.price))
      .sort((a, b) => a.price - b.price)
      .map((item) => ({ ...item, minutesToBuy: wait(item.price) }));
  const currentRCB = stats.full ? 1 : runningMultiplier;
  const currentRate = stats.delivery * bocksPerEgg * currentRCB;
  const droneBocksPerHour = dronePerHour * Math.sqrt(currentRCB);
  const hatchStats = farmStats(farm, profile, equipped);
  return {
    stats,
    farm,
    away,
    gear,
    siloMinutes,
    age,
    offlineMinutes,
    offlineBocks,
    balance,
    wait,
    researchPrice,
    habPrice,
    purchases,
    bocksPerHour: currentRate * 60 + droneBocksPerHour + giftPerHour,
    droneBocksPerHour,
    giftBocksPerHour: giftPerHour,
    maxRunning,
    runningBonus,
    growthRate: away ? hatchStats.awayHatch : hatchStats.activeHatch,
    growthCapacity: hatchStats.capacity,
    truthHatch: hatchStats.truthHatch,
    truthEggs: profile.te || 0,
    colleggtibleHatch: buffs[3] || 1,
    incomeGrowth: curve.segments[0].growth,
    shippingCapMinutes: minutesToShippingCap(curve),
    fullHabMinutes: curve.segments.at(-1).open.length
      ? Infinity
      : curve.segments
          .slice(0, -1)
          .reduce((minutes, segment) => minutes + segment.duration, 0),
    currentRCB,
    lunarMultiplier: artifactEffects.away,
    awayCollectible,
    awayMultiplier,
    claimedTrophy:
      profile.completion?.trophyLevels?.[ENLIGHTENMENT_EGG - 1] || 0,
    totem: gear.find((a) => a.id === LUNAR_TOTEM),
    totemSetting:
      clarity && gear.includes(totem) ? { clarity, settingFee } : null,
    cube: buyGear.find((a) => a.id === PUZZLE_CUBE),
    cubeFactor: factors(buyGear, true).cost,
  };
}

const trophies = [
  ["Bronze", 1e7],
  ["Silver", 5e7],
  ["Gold", 2.5e8],
  ["Platinum", 1e9],
  ["Diamond", 1e10],
];

export function enlightenmentTrophies(model) {
  const { stats, growthRate, claimedTrophy } = model;
  return trophies.map(([name, target], index) => {
    const remaining = Math.max(0, target - stats.population);
    return {
      name,
      target,
      claimed: claimedTrophy > index,
      minutes: !remaining
        ? 0
        : growthRate > 0
          ? remaining / growthRate
          : Infinity,
    };
  });
}
