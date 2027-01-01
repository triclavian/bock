import shop from "../data/pov-shop-facts.json" with { type: "json" };
import { factors } from "./engine.js";
import { FARM_FACTS } from "./farm.js";
import { prestigePresets } from "./prestige.js";
import { tierUnlocks } from "./pov-shop.js";
import { earningsBonus, HABS_PER_FARM } from "./shared.js";

// Main home eggs (Edible through Universe) with Egg, Inc. base values and
// Farm Value thresholds to discover and upgrade.
export const MAIN_EGGS = [
  { id: 1, name: "Edible", value: 0.25, discover: 0, upgrade: 0 },
  { id: 2, name: "Superfood", value: 1.25, discover: 1e7, upgrade: 6.8e7 },
  { id: 3, name: "Medical", value: 6.25, discover: 8.4e8, upgrade: 5.3e9 },
  { id: 4, name: "Rocket Fuel", value: 30, discover: 3.8e10, upgrade: 2.4e11 },
  {
    id: 5,
    name: "Super Material",
    value: 150,
    discover: 2.7e13,
    upgrade: 1.7e14,
  },
  { id: 6, name: "Fusion", value: 700, discover: 8e15, upgrade: 5e16 },
  { id: 7, name: "Quantum", value: 3000, discover: 3.6e18, upgrade: 2.3e19 },
  {
    id: 8,
    name: "Immortality",
    value: 12500,
    discover: 1.5e22,
    upgrade: 9.4e22,
  },
  { id: 9, name: "Tachyon", value: 50000, discover: 2.7e25, upgrade: 1.7e26 },
  {
    id: 10,
    name: "Graviton",
    value: 175000,
    discover: 1.5e29,
    upgrade: 9.8e29,
  },
  {
    id: 11,
    name: "Dilithium",
    value: 525000,
    discover: 7.6e32,
    upgrade: 4.8e33,
  },
  { id: 12, name: "Prodigy", value: 1.5e6, discover: 2.5e36, upgrade: 1.6e37 },
  { id: 13, name: "Terraform", value: 1e7, discover: 3.2e39, upgrade: 2e40 },
  { id: 14, name: "Antimatter", value: 1e9, discover: 2e43, upgrade: 1.3e44 },
  {
    id: 15,
    name: "Dark Matter",
    value: 1e11,
    discover: 1.9e47,
    upgrade: 1.2e48,
  },
  { id: 16, name: "AI", value: 1e12, discover: 5.1e51, upgrade: 3.2e52 },
  { id: 17, name: "Nebula", value: 1.5e13, discover: 3.2e55, upgrade: 2e56 },
  { id: 18, name: "Universe", value: 1e14, discover: 6.4e59, upgrade: 4e60 },
];

// Buying pace presets include realistic Egg, Inc. UI fade/load delays between
// eggs (blindJump), hatching + opening research on a stop (stopOpen), buying a
// hab (habBuy), and Universe hab/Hyperloop setup (universeChrome).
export const BUYING_SPEEDS = {
  casual: {
    id: "casual",
    label: "Casual",
    singleRate: 16,
    multiRate: 22,
    tierScroll: 1.0,
    blindJump: 9,
    stopOpen: 11,
    habBuy: 7,
    universeChrome: 24,
  },
  medium: {
    id: "medium",
    label: "Medium",
    singleRate: 22,
    multiRate: 36,
    tierScroll: 0.8,
    blindJump: 7,
    stopOpen: 8,
    habBuy: 5,
    universeChrome: 16,
  },
  fast: {
    id: "fast",
    label: "Fast",
    singleRate: 30,
    multiRate: 58,
    tierScroll: 0.45,
    blindJump: 4,
    stopOpen: 5,
    habBuy: 3,
    universeChrome: 10,
  },
};

const LAY_MAP = Object.fromEntries(
  FARM_FACTS.laying
    .filter((r) => r.id !== "epic_egg_laying")
    .map((r) => [r.id, r.perLevel]),
);
const SHIP_MAP = Object.fromEntries(
  FARM_FACTS.shipping
    .filter((r) => r.id !== "transportation_lobbyist")
    .map((r) => [r.id, r]),
);
const HAB_MAP = Object.fromEntries(
  FARM_FACTS.habResearch.map((r) => [r.id, r]),
);
const HATCH_MAP = Object.fromEntries(
  FARM_FACTS.hatchery.filter((r) => !r.epic).map((r) => [r.id, r.perLevel]),
);
const RCB_MAP = {
  coordinated_clucking: 0.2,
  motivational_clucking: 0.5,
  enlightened_chickens: 2,
};

// High-impact egg-value milestones worth checking mid-tier so a jump isn't
// delayed by unrelated upgrades in the same tier.
const KEY_MILESTONES = new Set([
  "bigger_eggs",
  "usde_prime",
  "even_bigger_eggs",
  "graviton_coating",
  "multi_layering",
  "timeline_splicing",
]);

const TIERS = Array.from({ length: 13 }, (_, i) =>
  shop.research.filter((r) => r.tier === i + 1),
);

function epicLevel(epic, id) {
  return epic?.find((r) => r.id === id)?.level || 0;
}

function holdResearchFactor(epic) {
  // Hold to Research has 20 levels. Only slow down when explicitly below max
  // so partial/demo profiles stay at the selected buying speed.
  const entry = epic?.find((r) => r.id === "hold_to_research");
  if (!entry) return 1;
  const level = Math.min(20, Math.max(0, entry.level || 0));
  return 0.6 + 0.4 * (level / 20);
}

function researchStats(levels, epic) {
  let eggVal = 1;
  let lay = 2 * (1 + 0.05 * epicLevel(epic, "epic_egg_laying"));
  let shipAll = 1 + 0.05 * epicLevel(epic, "transportation_lobbyist");
  let shipHover = 1;
  let shipHyper = 1;
  let habAll = 1;
  let habPortal = 1;
  let ihr = 0;
  let rcb = 5 + 2 * epicLevel(epic, "epic_multiplier");

  for (const r of shop.research) {
    const lvl = levels[r.id] || 0;
    if (!lvl) continue;
    if (r.value) eggVal *= r.power ? r.value ** lvl : 1 + r.value * lvl;
    if (LAY_MAP[r.id]) lay *= 1 + LAY_MAP[r.id] * lvl;
    if (SHIP_MAP[r.id]) {
      const m = 1 + SHIP_MAP[r.id].perLevel * lvl;
      if (SHIP_MAP[r.id].hyperloopOnly) shipHyper *= m;
      else if (SHIP_MAP[r.id].hoverOnly) shipHover *= m;
      else shipAll *= m;
    }
    if (HAB_MAP[r.id]) {
      const m = 1 + HAB_MAP[r.id].perLevel * lvl;
      if (HAB_MAP[r.id].portalHabsOnly) habPortal *= m;
      else habAll *= m;
    }
    if (HATCH_MAP[r.id]) ihr += HATCH_MAP[r.id] * lvl;
    if (RCB_MAP[r.id]) rcb += RCB_MAP[r.id] * lvl;
  }
  ihr *= 1 + 0.05 * epicLevel(epic, "epic_internal_incubators");
  return {
    eggVal,
    lay,
    shipAll,
    shipHover,
    shipHyper,
    habAll,
    habPortal,
    ihr,
    rcb,
  };
}

// Exact Egg, Inc. Farm Value formula for a main home egg (id 1..18).
export function rebuildFarmValue({
  egg,
  ebMult,
  epic,
  lens = 1,
  levels = {},
  habId = 0,
  habCount = 1,
  population = 0,
  silos = 1,
  vehicleBase = FARM_FACTS.vehicles[0],
  vehicleCount = 1,
}) {
  const st = researchStats(levels, epic);
  const L = egg.id + 1;
  const A = (1 + 0.05 * epicLevel(epic, "accounting_tricks")) * lens;
  const V = egg.value * st.eggVal;
  const E = st.lay;
  const habCap =
    habCount *
    Math.floor(
      FARM_FACTS.habs[habId] * st.habAll * (habId >= 17 ? st.habPortal : 1),
    );
  const shipping = vehicleCount * Math.floor(vehicleBase * st.shipAll);
  const N = Math.floor(shipping / E);
  const pEff = Math.floor(0.8 * Math.min(population, N) + 0.2 * population);
  const siloMinutes = 60 + 6 * epicLevel(epic, "silo_capacity");
  const H = st.ihr * silos * siloMinutes;
  return (
    500 *
    L *
    A *
    ebMult *
    V *
    E *
    (pEff + Math.max(0, habCap - population) ** 0.6 + H) *
    (st.rcb - 4) ** 0.25
  );
}

export function effectiveRebuildEB(profile, items = []) {
  const gear = factors(items);
  return earningsBonus({
    ...profile,
    soulBase: profile.soulBase + gear.soul,
    prophecyBase: profile.prophecyBase + gear.prop,
  });
}

function lensMultiplier(items = []) {
  const lens = items.find((a) => a.id === 30);
  return lens ? 1 + lens.delta : 1;
}

function highestUpgradeable(fromIndex, fv) {
  let best = fromIndex;
  for (let j = fromIndex + 1; j < MAIN_EGGS.length; j++) {
    if (fv >= MAIN_EGGS[j].upgrade) best = j;
  }
  return best;
}

// Compute time to max Universe research + 4 Chicken Universes + Hyperloops.
function universeSetupSeconds(profile, speedConfig) {
  const scale = holdResearchFactor(profile.epic);
  const single = speedConfig.singleRate * scale;
  const multi = speedConfig.multiRate * scale;
  let seconds = speedConfig.universeChrome;
  for (const tierItems of TIERS) {
    const total = tierItems.reduce((sum, r) => sum + r.prices.length, 0);
    const maxItem = Math.max(...tierItems.map((r) => r.prices.length));
    seconds +=
      Math.max(maxItem / single, total / multi) + speedConfig.tierScroll;
  }
  return Math.round(seconds);
}

// Simulate sweeping research tier-by-tier on an intermediate egg.
function simulateEggStop(egg, ctx, buyHab) {
  const {
    ebMult,
    epic,
    lens,
    gear,
    collectibles,
    boostIncome,
    boostPrism,
    truthIHR,
    sharingMult,
    researchCostMult,
    habCostMult,
    singleRate,
    multiRate,
    speedConfig,
  } = ctx;

  const levels = {};
  let totalLevels = 0;
  let elapsed = speedConfig.stopOpen;
  let population = 30; // blind-hatched chickens on egg load
  let habId = 0; // starting Coop
  let habBought = false;
  let cash = 0;
  const milestones = [];

  const earn = (st, dt) => {
    const habCapActual = Math.floor(
      FARM_FACTS.habs[habId] *
        st.habAll *
        (habId >= 17 ? st.habPortal : 1) *
        (collectibles?.[6] || 1) *
        gear.hab,
    );
    const ihrActual =
      st.ihr *
      sharingMult *
      truthIHR *
      (collectibles?.[3] || 1) *
      gear.hatch *
      boostPrism;
    const avgPop = Math.min(
      habCapActual,
      population + (ihrActual / 60) * (dt / 2),
    );
    population = Math.min(habCapActual, population + (ihrActual / 60) * dt);

    const layActual = st.lay * (collectibles?.[4] || 1) * gear.lay;
    const shipActual =
      Math.floor(FARM_FACTS.vehicles[0] * st.shipAll) *
      (collectibles?.[5] || 1) *
      gear.ship;
    const delivered = Math.min(avgPop, shipActual / layActual);
    // Modest running chicken bonus (~10x or capped by research RCB) while buying.
    const rcbActive = Math.min(st.rcb, 10);
    const incomePerSec =
      ((delivered * layActual) / 60) *
      egg.value *
      st.eggVal *
      ebMult *
      boostIncome *
      rcbActive;
    cash += incomePerSec * dt;
    return incomePerSec;
  };

  const maybeBuyHab = () => {
    if (!buyHab || habId >= shop.habs.length - 1) return;
    // Upgrade to highest affordable hab (prefer jumping directly to a large hab).
    for (let h = shop.habs.length - 1; h > habId; h--) {
      const price = shop.habs[h].prices[0] * habCostMult;
      if (price <= cash && (!habBought || h >= 17)) {
        cash -= price;
        habId = h;
        if (!habBought) {
          elapsed += speedConfig.habBuy;
          habBought = true;
        }
        break;
      }
    }
  };

  const recordMilestone = (tier, note = null) => {
    const fv = rebuildFarmValue({
      egg,
      ebMult,
      epic,
      lens,
      levels,
      habId,
      habCount: 1,
      population,
      silos: 1,
    });
    milestones.push({
      tier,
      note,
      elapsed,
      fv,
      levels: totalLevels,
      habName: habBought ? shop.habs[habId].name : null,
    });
  };

  // Initial income burst from blind-hatching chickens while opening research.
  earn(researchStats(levels, epic), 1.5);
  maybeBuyHab();
  if (habBought) recordMilestone(0, null);

  for (let t = 1; t <= 13; t++) {
    if (totalLevels < tierUnlocks[t - 1]) break;
    const tierItems = TIERS[t - 1];
    // Order: fast high-impact multipliers first, then other items, huge fillers last.
    const ordered = [...tierItems].sort((a, b) => {
      const aHuge = a.prices.length >= 200 ? 1 : 0;
      const bHuge = b.prices.length >= 200 ? 1 : 0;
      if (aHuge !== bHuge) return aHuge - bHuge;
      const aKey = KEY_MILESTONES.has(a.id) ? 0 : 1;
      const bKey = KEY_MILESTONES.has(b.id) ? 0 : 1;
      if (aKey !== bKey) return aKey - bKey;
      return (b.value ? 1 : 0) - (a.value ? 1 : 0);
    });

    let tierBought = 0;
    let maxItemBought = 0;

    for (const r of ordered) {
      // On intermediate jump eggs, don't sit through 250 MLI or 500 Matter
      // Reconfiguration levels beyond what helps unlock higher tiers.
      let cap = r.prices.length;
      if (r.id === "internal_hatchery5") cap = 80;
      if (r.id === "matter_reconfiguration") cap = 50;

      let bought = 0;
      for (let i = 0; i < cap; i++) {
        const price = r.prices[i] * researchCostMult;
        if (price <= cash) {
          cash -= price;
          bought++;
        } else {
          // Allow a brief 1.5s chicken-running burst if it unlocks this item.
          const stNow = researchStats(levels, epic);
          const rate = earn(stNow, 0);
          if (rate > 0 && price <= cash + rate * 1.5) {
            const wait = (price - cash) / rate;
            elapsed += wait;
            earn(stNow, wait);
            cash = Math.max(0, cash - price);
            bought++;
          } else {
            break;
          }
        }
      }

      if (bought > 0) {
        levels[r.id] = bought;
        totalLevels += bought;
        tierBought += bought;
        maxItemBought = Math.max(maxItemBought, bought);

        // Check mid-tier jump immediately after a big egg-value multiplier.
        if (KEY_MILESTONES.has(r.id) && bought === r.prices.length) {
          const midDt =
            Math.max(maxItemBought / singleRate, tierBought / multiRate) +
            speedConfig.tierScroll;
          const prevElapsed = elapsed;
          const prevPop = population;
          const prevCash = cash;
          const prevHabId = habId;
          const prevHabBought = habBought;
          elapsed += midDt;
          earn(researchStats(levels, epic), midDt);
          maybeBuyHab();
          recordMilestone(t, r.name);
          // Restore before finishing the rest of the tier so we don't double-count dt
          // or leak a preview habitat upgrade into subsequent tiers.
          elapsed = prevElapsed;
          population = prevPop;
          cash = prevCash;
          habId = prevHabId;
          habBought = prevHabBought;
        }
      }
    }

    if (tierBought === 0) break;
    const dt =
      Math.max(maxItemBought / singleRate, tierBought / multiRate) +
      speedConfig.tierScroll;
    elapsed += dt;
    earn(researchStats(levels, epic), dt);
    maybeBuyHab();
    recordMilestone(t, null);
  }

  return milestones;
}

export function optimizeRebuildPath(
  profile,
  items = [],
  { speed = "medium" } = {},
) {
  const ebPercent = effectiveRebuildEB(profile, items);
  if (!(profile?.se > 0) || !Number.isFinite(ebPercent)) return null;

  const speedConfig = BUYING_SPEEDS[speed] || BUYING_SPEEDS.medium;
  const ebMult = 1 + ebPercent / 100;
  const epic = profile.epic || [];
  const gear = factors(items);
  const lens = lensMultiplier(items);
  const collectibles = profile.collectibles || {};

  const boosts =
    profile.prestigeBoosts ??
    Object.values(prestigePresets(profile.slots || 4, true))[0];
  const boosted = (amount) =>
    amount ? amount * (boosts.beacon || 1) * gear.boost : 1;

  const boostIncome =
    gear.egg *
    (collectibles?.[1] || 1) *
    2 * // 2x video doubler
    boosted(boosts.feed);
  const boostPrism = boosted(boosts.prism);
  const truthIHR = 1.01 ** (profile.te || 0);
  const sharingLevel = epicLevel(epic, "int_hatch_sharing");
  const sharingMult = 1 + (HABS_PER_FARM - 1) * 0.1 * sharingLevel;
  const researchCostMult =
    (1 - 0.05 * epicLevel(epic, "cheaper_research")) *
    (collectibles?.[9] || 1) *
    gear.cost;
  const habCostMult =
    (1 - 0.05 * epicLevel(epic, "cheaper_contractors")) *
    (collectibles?.[8] || 1);

  const scale = holdResearchFactor(epic);
  const ctx = {
    ebMult,
    epic,
    lens,
    gear,
    collectibles,
    boostIncome,
    boostPrism,
    truthIHR,
    sharingMult,
    researchCostMult,
    habCostMult,
    singleRate: speedConfig.singleRate * scale,
    multiRate: speedConfig.multiRate * scale,
    speedConfig,
  };

  const n = MAIN_EGGS.length;
  const dist = Array(n).fill(Infinity);
  const prev = Array(n).fill(null);
  dist[0] = 0;

  let firstBlindIndex = 0;

  for (let i = 0; i < n - 1; i++) {
    if (!Number.isFinite(dist[i])) continue;
    const egg = MAIN_EGGS[i];

    // 1. Direct blind jump (0 research, 0 habs, 0 chickens)
    const emptyFV = rebuildFarmValue({
      egg,
      ebMult,
      epic,
      lens,
      silos: 1,
    });
    const maxBlind = highestUpgradeable(i, emptyFV);
    if (i === 0) firstBlindIndex = maxBlind;

    if (maxBlind > i) {
      const t = dist[i] + speedConfig.blindJump;
      if (t < dist[maxBlind]) {
        dist[maxBlind] = t;
        prev[maxBlind] = {
          from: i,
          to: maxBlind,
          type: "blind",
          seconds: speedConfig.blindJump,
        };
      }
    }

    // 2. Stop & buy research (evaluate both without hab and with 1 top hab)
    for (const buyHab of [false, true]) {
      const milestones = simulateEggStop(egg, ctx, buyHab);
      for (const m of milestones) {
        const bestTarget = highestUpgradeable(i, m.fv);
        if (bestTarget <= i) continue;
        // Charge the egg upgrade transition on research jumps just like blind jumps.
        const edgeSeconds = m.elapsed + speedConfig.blindJump;
        const t = dist[i] + edgeSeconds;
        if (t < dist[bestTarget]) {
          dist[bestTarget] = t;
          prev[bestTarget] = {
            from: i,
            to: bestTarget,
            type: "research",
            seconds: edgeSeconds,
            tier: m.tier,
            note: m.note,
            levels: m.levels,
            habName: m.habName,
          };
        }
      }
    }
  }

  const uniSetup = universeSetupSeconds(profile, speedConfig);
  const reachable = Number.isFinite(dist[n - 1]);
  const steps = [];

  if (reachable) {
    let cur = n - 1;
    while (cur > 0 && prev[cur]) {
      const edge = prev[cur];
      steps.unshift({
        type: edge.type,
        fromEgg: MAIN_EGGS[edge.from],
        toEgg: MAIN_EGGS[edge.to],
        seconds: Math.round(edge.seconds),
        tier: edge.tier ?? null,
        note: edge.note ?? null,
        levels: edge.levels ?? 0,
        habName: edge.habName ?? null,
      });
      cur = edge.from;
    }
    steps.push({
      type: "universe",
      fromEgg: MAIN_EGGS[n - 1],
      toEgg: MAIN_EGGS[n - 1],
      seconds: uniSetup,
      tier: 13,
      note: null,
      levels: 2330,
      habName: "4 Chicken Universes",
    });
  }

  const toUniverseSeconds = reachable ? Math.round(dist[n - 1]) : null;
  const totalSeconds = reachable ? toUniverseSeconds + uniSetup : null;
  const stops = steps.filter((s) => s.type === "research").length;

  return {
    ebPercent,
    speed: speedConfig.id,
    reachable,
    blindEgg: MAIN_EGGS[firstBlindIndex],
    steps,
    stops,
    toUniverseSeconds,
    universeSetupSeconds: uniSetup,
    totalSeconds,
  };
}
