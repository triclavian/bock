import shop from "../data/pov-shop-facts.json" with { type: "json" };
import { factors } from "./engine.js";
import { farmStats, FARM_FACTS, prestigeRCB } from "./farm.js";
import { earningsBonus, HABS_PER_FARM } from "./shared.js";

const universe = {
  eggId: 18,
  commonResearch: shop.research.map(({ id, prices }) => ({
    id,
    level: prices.length,
  })),
  habs: Array(HABS_PER_FARM).fill(18),
  vehicles: Array(17).fill(11),
  trainLength: Array(17).fill(10),
};
const eggValue = shop.research.reduce((price, r) => {
  if (!r.value) return price;
  const level = r.prices.length;
  return price * (r.power ? r.value ** level : 1 + r.value * level);
}, 1e14);

export function calibrationMultiplier(value) {
  return Number.isFinite(value) && value > 0 ? value : 1;
}

// Each preset fits one 10-minute timer. Add like boosts, then apply
// Boost Beacons to each active family. Pro players can use two-boost sets too.
const soul = 500,
  beacon = FARM_FACTS.boosts.boost_beacon_orange.value,
  budget = FARM_FACTS.boosts.boost_beacon_purple.value,
  prism = FARM_FACTS.boosts.tachyon_prism_orange.value;

export function prestigePresets(slots, multi, context = "auto") {
  const presets = {};
  if (context === "0") presets.none = {};
  if (context === "1") presets.feed = { feed: 50 };
  if (context === "2" && slots === 2) presets.feedSoul = { feed: 50, soul };
  if (slots !== 2) {
    const base = multi ? { feed: 50, prism, soul } : { feed: 100, soul };
    presets.double = { ...base, beacon: 2 * beacon };
    presets.extraFeed = { ...base, feed: base.feed + 50, beacon };
    presets.budget = { ...base, beacon: 2 * budget };
  }
  if (multi) {
    presets.prismSoul = { prism, soul };
    presets.smallPrism = {
      prism: FARM_FACTS.boosts.tachyon_prism_purple_v2.value,
      soul,
    };
  } else {
    presets.beaconSoul = { soul, beacon };
    presets.feedSoul = { feed: 50, soul };
  }
  return presets;
}

// Each band adds only its own increase. See docs/calculations.md.
const ceilings = [1e12, 1e21, 1e30, 1e39, 1e48, 1e60, Infinity];
export function soulEggsFromEarnings(earnings) {
  let lower = 1,
    eggs = 0;
  for (const [i, upper] of ceilings.entries()) {
    if (earnings <= lower) break;
    const power = (15 + i) / 100;
    eggs += (Math.min(earnings, upper) / 1e6) ** power - (lower / 1e6) ** power;
    lower = upper;
  }
  return eggs;
}

// Heuristic for one return to a fully researched Universe farm. Use starting
// base EB so all splits share one editable pace, independent of prestige gear.
export function prestigeRebuildSeconds(ebPercent) {
  const stops = ebPercent < 1e18 ? 3 : ebPercent < 1e22 ? 2 : 1;
  const research = Math.max(0, 30 - Math.log10(Math.max(1, ebPercent))) * 7.5;
  return Math.min(300, 60 + 30 * (stops - 1) + 5 * Math.round(research / 5));
}

export const DEFAULT_RUNNING_PERCENT = 90;
export const DILITHIUM_SWAP_SECONDS = 5;

export function prestigeEstimates(
  p,
  items,
  {
    seconds = 600,
    rebuild,
    swap = 0,
    runningPercent = DEFAULT_RUNNING_PERCENT,
    event = 1,
    calibration = 1,
  } = {},
) {
  const eb = earningsBonus(p);
  if (!(p.se > 0) || !Number.isFinite(eb)) return null;
  const rebuildSeconds = rebuild ?? prestigeRebuildSeconds(eb);
  const available = seconds - swap;
  const stats = farmStats(universe, p, items);
  const gear = factors(items);
  const boosts =
    p.prestigeBoosts ??
    Object.values(prestigePresets(p.slots, p.multistige))[0];
  const boosted = (amount) =>
    amount ? amount * (boosts.beacon || 1) * gear.boost : 1;
  const growth =
    (p.away ? stats.awayHatch : stats.activeHatch) * boosted(boosts.prism);
  const start = p.multistige ? 0 : stats.capacity * (p.away ? 1 : 0.95);
  const fullMinutes = (stats.capacity - start) / growth;
  const deliveryCap = stats.shipping / stats.layingPerChicken;
  const peak = (p.rcb ?? prestigeRCB(p.epic)) + gear.terra;
  const running = 1 + (peak - 1) * (runningPercent / 100);
  const away =
    gear.away * (p.collectibles?.[2] || 1) * (p.slots === 2 ? 0.5 : 1);
  // Video doubler, income boosts and soul collection rate all precede the curve.
  const unit =
    eggValue *
    gear.egg *
    (p.collectibles?.[1] || 1) *
    2 *
    boosted(boosts.feed) *
    boosted(boosts.soul) *
    gear.feather;
  const ebPerSoul =
    earningsBonus({
      ...p,
      se: 1,
      soulBase: p.soulBase + gear.soul,
      prophecyBase: p.prophecyBase + gear.prop,
    }) / 100;
  const level = p.epic?.find((r) => r.id === "prestige_bonus")?.level || 0;
  const payout = (1 + level * 0.1) * event * calibrationMultiplier(calibration);

  const rows = [];
  // Bound the comparison even for a manual zero-second rebuild.
  for (let count = 1; count <= (p.multistige ? 30 : 1); count++) {
    const legSeconds = (available - (count - 1) * rebuildSeconds) / count;
    if (legSeconds < 1) break;
    const minutes = legSeconds / 60;
    // Integrate linear growth until shipping or housing caps delivery.
    // Full habs also end the running bonus, even if shipping capped first.
    const growing = Math.min(minutes, fullMinutes);
    const population = Math.min(stats.capacity, start + growth * growing);
    const laying = Math.min(population, deliveryCap);
    const ramp = Math.max(0, laying - start) / growth;
    const beforeFull = laying * growing - (growth * ramp ** 2) / 2;
    const afterFull = laying * (minutes - growing);
    const weighted = p.away
      ? (beforeFull + afterFull) * away
      : beforeFull * running + afterFull;
    const earnings = weighted * stats.layingPerChicken * unit;
    let gain = 0;
    const legs = [];
    for (let i = 0; i < count; i++) {
      const bonus = 1 + (p.se + gain) * ebPerSoul;
      const collected = Math.floor(
        soulEggsFromEarnings(earnings * bonus) * payout,
      );
      if (!Number.isFinite(collected)) return null;
      legs.push(collected);
      gain += collected;
    }
    rows.push({
      legs,
      legSeconds,
      population,
      running: p.away ? null : running,
      gain,
      percent: (gain / p.se) * 100,
      total: p.se + gain,
    });
  }
  return rows;
}
