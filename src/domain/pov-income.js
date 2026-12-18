import { factors } from "./engine.js";
import { farmStats, read } from "./farm.js";
import { povCurve, curveArea } from "./pov.js";
import { droneStats, HOME_DRONE_RULES } from "./drones.js";
import shop from "../data/pov-shop-facts.json" with { type: "json" };

// Income starts from the same save as the wallet. Per-minute curves stop the
// running bonus at full habitats and away production at the silo deadline.
// Assumed payout mix among gem-paying boxes, in percent of farm value.
export const DEFAULT_GIFT_PERCENT = 0.9 * 1 + 0.09 * 5 + 0.01 * 15;

export function povIncome(farm, profile, runningSettings = {}) {
  const idle = povCurve(farm, profile, undefined, { away: false });
  const stats = idle.stats;
  const gear = factors(stats.equipped);
  const levels = new Map(
    [
      ...read(farm, "commonResearch", "common_research", []),
      ...(profile.epic || []),
    ].map((r) => [r.id, r.level]),
  );
  const level = (id) => levels.get(id) || 0;
  const bonus = 1.1 ** (profile.te || 0);
  const modifiers = profile.collectibles || {};
  const bareEgg = shop.research.reduce((value, r) => {
    if (!r.value) return value;
    return (
      value * (r.power ? r.value ** level(r.id) : 1 + r.value * level(r.id))
    );
  }, 1);
  const unit = bareEgg * bonus * gear.egg * (modifiers[1] || 1);
  const awayUnit =
    unit * gear.away * (modifiers[2] || 1) * (profile.slots === 2 ? 0.5 : 1);
  const bareRCB =
    5 +
    0.2 * level("coordinated_clucking") +
    0.5 * level("motivational_clucking") +
    2 * level("enlightened_chickens") +
    2 * level("epic_multiplier");
  const maxRCB = bareRCB + gear.terra;
  const rcb = Math.min(maxRCB, Math.max(1, runningSettings.rcb ?? maxRCB));
  const siloMinutes =
    read(farm, "silosOwned", "silos_owned", 0) *
    (60 + 6 * level("silo_capacity"));
  const refill =
    3 *
    (1 + 0.1 * level("better_incubators")) *
    (1 + 0.05 * level("rooster_booster")) *
    (1 + 0.1 * level("epic_hatchery"));
  const hatchRate = Math.min(
    refill,
    Math.max(0.01, runningSettings.hatchRate ?? refill),
  );
  const running = povCurve(farm, profile, undefined, {
    away: false,
    manualPerMinute: 60 * hatchRate,
  });
  const closed = povCurve(farm, profile);
  // Virtue Companion's farm valuation excludes equipped production gear,
  // collectibles and the Truth Egg hatchery bonus. The Lens affects valuation.
  const bare = farmStats(farm, { ...profile, collectibles: {} }, []);
  const effective = Math.min(
    bare.population,
    Math.floor(bare.shipping / bare.layingPerChicken),
  );
  const projected = 4 * bare.hatcheryBare * siloMinutes;
  const item = (id) => stats.equipped.find((a) => a.id === id);
  const farmValue =
    ((180000 *
      (1 + 0.05 * level("accounting_tricks")) *
      bareEgg *
      bonus *
      bare.layingPerChicken) /
      60) *
    (bareRCB - 4) ** 0.25 *
    (effective +
      0.2 * (bare.population - effective) +
      Math.max(0, bare.capacity - bare.population) ** 0.6 +
      0.25 * projected) *
    (1 + (item(30)?.delta || 0));
  const beak = item(4),
    rain = item(22);
  const gemChance = beak?.guaranteed
    ? 0
    : rain?.key === "22:3:3"
      ? 1
      : 1 -
        Math.min(
          1,
          (0.3 * (1 + (beak?.delta || 0))) / (1 + (rain?.delta || 0)),
        );
  const drone = droneStats(stats.equipped);
  const frequency = drone.frequency / 1.5;
  const bigger = 1 + 0.1 * level("drone_rewards");
  const regular =
    (1 - 0.1 * bigger) * 0.00004 +
    0.07 * bigger * 0.0002 +
    0.03 * bigger * 0.001;
  const dronePerMinute =
    (farmValue *
      drone.rewards *
      (runningSettings.droneEvent ? 4 : 1) *
      frequency *
      gemChance *
      (HOME_DRONE_RULES.regularPerHour * regular +
        HOME_DRONE_RULES.elitePerHour * 0.02)) /
    60;

  // Editable scenario for gem-paying delivery gifts at the saved farm value.
  const giftPerMinute =
    (((farmValue * (runningSettings.giftValuePercent ?? DEFAULT_GIFT_PERCENT)) /
      100) *
      (runningSettings.giftsPerHour ?? 1)) /
    60;
  function populationAt(minutes, mode) {
    const curve =
      mode === "closed" ? closed : mode === "running" ? running : idle;
    for (const segment of curve.segments) {
      if (minutes <= segment.duration) {
        return segment.pops.map((n, i) =>
          segment.open.includes(i) ? n + minutes * segment.perOpen : n,
        );
      }
      minutes -= segment.duration;
    }
    return stats.habCapacities.slice();
  }
  function income(
    minutes,
    mode,
    catchFraction = 0,
    doubler = false,
    refillSilos = false,
    giftFraction = 0,
  ) {
    const away = mode === "closed";
    let left = Math.min(minutes, away && !refillSilos ? siloMinutes : Infinity);
    let total = away ? 0 : left * giftPerMinute * giftFraction;
    const curve = away ? closed : mode === "running" ? running : idle;
    for (const segment of curve.segments) {
      if (left <= 0) break;
      const t = Math.min(left, segment.duration);
      const multiplier = mode === "running" && segment.open.length ? rcb : 1;
      total +=
        curveArea(segment, t) *
        (away ? awayUnit : unit * multiplier) *
        (doubler ? 2 : 1);
      if (!away)
        total += t * dronePerMinute * Math.sqrt(multiplier) * catchFraction;
      left -= t;
    }
    return total;
  }
  function wait(
    price,
    mode,
    catchFraction = 0,
    doubler = false,
    giftFraction = 0,
  ) {
    const gap = price - stats.cash;
    if (gap <= 0) return 0;
    if (mode === "closed" && !siloMinutes) return Infinity;
    const earned = (t) =>
      income(t, mode, catchFraction, doubler, true, giftFraction);
    // Beyond the last growth segment, income is constant. Away purchase ETAs
    // assume check-ins at silo expiry; the 1h/24h totals use one absence.
    const curve =
      mode === "closed" ? closed : mode === "running" ? running : idle;
    const fill = curve.segments
      .slice(0, -1)
      .reduce((n, s) => n + s.duration, 0);
    const tail = curve.segments.at(-1);
    const rate =
      Math.min(tail.ship, tail.population * tail.lay) *
        (mode === "closed" ? awayUnit : unit) *
        (doubler ? 2 : 1) +
      (mode === "closed"
        ? 0
        : dronePerMinute * catchFraction + giftPerMinute * giftFraction);
    let high = Math.max(1, fill + (rate > 0 ? gap / rate : 0));
    if (!Number.isFinite(high) || earned(high) < gap * (1 - 1e-12))
      return Infinity;
    let low = 0;
    // Find a tight bracket for cheap items on farms with enormous fill times.
    while (high > 1 && earned(high / 2) >= gap) high /= 2;
    for (let i = 0; i < 48; i++) {
      const mid = (low + high) / 2;
      if (earned(mid) >= gap) high = mid;
      else low = mid;
    }
    return high;
  }
  return {
    stats,
    populationAt,
    runningSettings,
    giftPerMinute,
    gear,
    level,
    maxRCB,
    rcb,
    refill,
    hatchRate,
    siloMinutes,
    income,
    wait,
    runMinutes: running.segments
      .filter((s) => s.open.length)
      .reduce((n, s) => n + s.duration, 0),
  };
}
