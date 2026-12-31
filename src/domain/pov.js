import { isPov, HABS_PER_FARM } from "./shared.js";
import POV_FACTS from "../data/pov-facts.json" with { type: "json" };
import {
  farmStats,
  read,
  numeric,
  FARM_FACTS,
  habitatGussets,
} from "./farm.js";
import { optimize } from "./engine.js";

const passedTruthThresholds = (delivered) =>
  POV_FACTS.thresholds.filter((n) => delivered >= n).length;
function pendingTruthEggs(delivered, locked) {
  return Math.max(0, passedTruthThresholds(delivered) - locked);
}
function shiftCost(se, count) {
  const basis = se * (0.02 * (count / 120) ** 3 + 0.0001);
  return 1e11 + 0.6 * basis + (0.4 * basis) ** 0.9;
}
// Reprice after every payment: the count rises while the SE balance falls.
// The cubic term alone exceeds the whole balance by shift count 525, so this
// always terminates in at most 526 iterations, even for enormous SE balances.
function shiftBudget(se, count) {
  if (
    !Number.isFinite(se) ||
    se < 0 ||
    !Number.isSafeInteger(count) ||
    count < 0
  )
    return null;
  const points = [];
  let balance = se;
  for (let step = 1; ; step++) {
    const cost = shiftCost(balance, count + step - 1);
    const affordable = cost <= balance;
    points.push({
      step,
      totalShifts: count + step,
      before: balance,
      cost,
      percent: balance > 0 ? (100 * cost) / balance : null,
      after: affordable ? Math.max(0, balance - cost) : balance,
      affordable,
    });
    if (!affordable) break;
    balance = Math.max(0, balance - cost);
  }
  return {
    se,
    count,
    points,
    affordable: points.length - 1,
    remaining: balance,
  };
}
// Per-minute curve, retaining each habitat's capacity and hatchery sharing.
function povCurve(farm, p, gear, { away = true, manualPerMinute = 0 } = {}) {
  const stats = farmStats(farm, p, gear),
    caps = stats.habCapacities;
  let pops = stats.habPopulations.slice();
  const total = pops.reduce((a, b) => a + b, 0);
  if (total > 0) pops = pops.map((n) => (n * stats.population) / total);
  else
    pops = caps.map((c) =>
      stats.capacity ? (stats.population * c) / stats.capacity : 0,
    );
  if (!caps.length) pops = [];
  const share = Math.min(
    1,
    Math.max(
      0,
      (p.epic || []).find((r) => r.id === "int_hatch_sharing")?.level || 0,
    ) * 0.1,
  );
  const segments = [];
  for (let pass = 0; pass < 6; pass++) {
    const open = caps
      .map((c, i) => (pops[i] < c - 1e-6 ? i : -1))
      .filter((i) => i >= 0);
    const perOpen = open.length
      ? (away ? stats.hatcheryPerHab : stats.activeHatch / caps.length) *
          (1 + ((HABS_PER_FARM - open.length) * share) / open.length) +
        manualPerMinute / open.length
      : 0;
    const population = pops.reduce((a, b) => a + b, 0) || stats.population;
    const duration =
      perOpen > 0
        ? Math.min(...open.map((i) => (caps[i] - pops[i]) / perOpen))
        : Infinity;
    segments.push({
      duration,
      population,
      growth: perOpen * open.length,
      lay: stats.layingPerChicken,
      ship: stats.shipping,
      pops: pops.slice(),
      perOpen,
      open,
    });
    if (!Number.isFinite(duration)) break;
    for (const i of open)
      pops[i] = Math.min(caps[i], pops[i] + perOpen * duration);
  }
  return { segments, stats };
}
function curveArea(segment, t) {
  const start = Math.min(segment.ship, segment.population * segment.lay),
    slope =
      segment.population * segment.lay >= segment.ship
        ? 0
        : segment.growth * segment.lay;
  if (!slope) return start * t;
  const ramp = Math.min(t, Math.max(0, (segment.ship - start) / slope));
  return start * ramp + 0.5 * slope * ramp * ramp + segment.ship * (t - ramp);
}
function curveDelivery(curve, minutes) {
  let remaining = Math.max(0, minutes),
    eggs = 0,
    pops = [];
  for (const s of curve.segments) {
    const t = Math.min(remaining, s.duration);
    eggs += curveArea(s, t);
    pops = s.pops.map((n, i) => n + (s.open.includes(i) ? s.perOpen * t : 0));
    remaining -= t;
    if (remaining <= 1e-8) break;
  }
  return { eggs, pops, population: pops.reduce((n, x) => n + x, 0) };
}
function minutesToShippingCap(curve) {
  let elapsed = 0;
  for (const s of curve.segments) {
    if (!(s.ship > 0 && s.lay > 0)) return Infinity;
    const missing = s.ship / s.lay - s.population;
    if (missing <= 0) return elapsed;
    if (s.growth > 0 && missing / s.growth <= s.duration)
      return elapsed + missing / s.growth;
    elapsed += s.duration;
  }
  return Infinity;
}
function farmAfterGrowth(farm, sinceSave) {
  let occupied = 0;
  return {
    ...farm,
    numChickens: sinceSave.population,
    habPopulation: (farm.habs || []).map((id) =>
      Number.isInteger(id) && id >= 0 && id < FARM_FACTS.habs.length
        ? sinceSave.pops[occupied++]
        : 0,
    ),
  };
}

export function povTimers(farm, profile, model, now = Date.now() / 1000) {
  const saved = farm.savedAt > 0;
  const age = saved ? Math.max(0, (now - farm.savedAt) / 60) : 0;
  const siloLeft = saved ? Math.max(0, model.siloMinutes - age) : null;
  // Growth times start at the saved flock; silo time counts down from the save.
  function timing(away, manualPerMinute = 0) {
    const curve = povCurve(farm, profile, undefined, {
      away,
      manualPerMinute,
    });
    const last = curve.segments.at(-1);
    const habs =
      !curve.stats.capacity || last.open.length
        ? Infinity
        : curve.segments
            .slice(0, -1)
            .reduce((total, s) => total + s.duration, 0);
    const shipping =
      curve.stats.shipping >=
      curve.stats.capacity * curve.stats.layingPerChicken
        ? Infinity
        : curve.stats.shipping <= 0
          ? 0
          : minutesToShippingCap(curve);
    return { habs, shipping, growth: curve.segments[0].growth };
  }
  const away = timing(true);
  const here = timing(false);
  const running = timing(false, model.hatchRate * 60);
  return { away, here, running, siloLeft };
}

function curveMinutes(curve, eggs) {
  if (eggs <= 0) return 0;
  let elapsed = 0;
  for (const s of curve.segments) {
    const area = Number.isFinite(s.duration)
      ? curveArea(s, s.duration)
      : Infinity;
    if (eggs > area) {
      eggs -= area;
      elapsed += s.duration;
      continue;
    }
    const start = Math.min(s.ship, s.population * s.lay),
      slope = s.population * s.lay >= s.ship ? 0 : s.growth * s.lay;
    if (!slope) return start > 0 ? elapsed + eggs / start : Infinity;
    const ramp = Math.max(0, (s.ship - start) / slope),
      rampArea = start * ramp + 0.5 * slope * ramp * ramp;
    if (eggs <= rampArea)
      return (
        elapsed +
        (2 * eggs) / (start + Math.sqrt(start * start + 2 * slope * eggs))
      );
    return s.ship > 0 ? elapsed + ramp + (eggs - rampArea) / s.ship : Infinity;
  }
  return Infinity;
}
export function povGrowthSinceSave(farm, p, now, away = true) {
  const savedCurve = povCurve(farm, p, undefined, { away }),
    age = farm.savedAt ? Math.max(0, (now - farm.savedAt) / 60) : 0;
  const siloLevel = Math.max(
      0,
      (p.epic || []).find((r) => r.id === "silo_capacity")?.level || 0,
    ),
    siloMinutes =
      numeric(read(farm, "silosOwned", "silos_owned")) * (60 + siloLevel * 6),
    creditedAge = away ? Math.min(age, siloMinutes) : age;
  const sinceSave = curveDelivery(savedCurve, creditedAge);
  return {
    age,
    creditedAge,
    siloMinutes,
    sinceSave,
    nowFarm: farmAfterGrowth(farm, sinceSave),
  };
}

function povAnalysis(
  farm,
  p,
  {
    now = Date.now() / 1000,
    available = p.items,
    stonePool = p.stonePool,
    insights = true,
    away = true,
  } = {},
) {
  if (!isPov(farm)) return null;
  if (!p.virtue) return { missing: true };
  if (
    !Array.isArray(read(p.virtue, "eovEarned", "eov_earned", null)) ||
    !Array.isArray(read(p.virtue, "eggsDelivered", "eggs_delivered", null))
  )
    return { missing: true };
  const v = p.virtue,
    earned = read(v, "eovEarned", "eov_earned", []),
    delivered = read(v, "eggsDelivered", "eggs_delivered", []);
  const rows = POV_FACTS.eggs.map((egg, i) => {
    const locked = Math.max(0, numeric(earned[i])),
      eggs = Math.max(0, numeric(delivered[i]));
    return {
      ...egg,
      locked,
      delivered: eggs,
      pending: pendingTruthEggs(eggs, locked),
    };
  });
  const locked = rows.reduce((n, e) => n + e.locked, 0),
    pending = rows.reduce((n, e) => n + e.pending, 0),
    index = farm.eggId - 50;
  const { age, creditedAge, siloMinutes, sinceSave, nowFarm } =
    povGrowthSinceSave(farm, p, now, away);
  const estimatedDelivered = rows[index].delivered + sinceSave.eggs;
  const curve = povCurve(nowFarm, p, undefined, { away }),
    stats = curve.stats;
  rows[index].estimatedDelivered = estimatedDelivered;
  rows[index].estimatedPending = Math.max(
    0,
    passedTruthThresholds(estimatedDelivered) - rows[index].locked,
  );
  const pendingEstimate =
    pending - rows[index].pending + rows[index].estimatedPending;
  const count = Math.max(
    rows[index].locked,
    passedTruthThresholds(estimatedDelivered),
  );
  const targets = POV_FACTS.thresholds.slice(count).map((target, i) => ({
    te: count + i + 1,
    target,
    remaining: Math.max(0, target - estimatedDelivered),
    minutes:
      away && !siloMinutes
        ? Infinity
        : curveMinutes(curve, target - estimatedDelivered),
  }));
  const nextShift = shiftCost(
    p.se,
    numeric(read(v, "shiftCount", "shift_count")),
  );
  const bonus = 1.1 ** locked,
    afterBonus = 1.1 ** (locked + pending),
    homeBonus = 1.01 ** locked,
    afterHomeBonus = 1.01 ** (locked + pending);
  const weaknesses = [],
    target = targets[Math.min(4, targets.length - 1)],
    baseline = target?.minutes;
  if (
    farm.eggId === 52 &&
    insights &&
    target &&
    Number.isFinite(baseline) &&
    baseline > 0
  ) {
    const compare = (name, candidate, gear, goal) => {
      const candidateCurve = povCurve(
          candidate.farm || candidate,
          { ...p, ...candidate.profile },
          gear,
          { away },
        ),
        minutes = curveMinutes(candidateCurve, target.remaining),
        saving = baseline - minutes;
      if (saving > Math.max(0.05, baseline * 0.001))
        weaknesses.push({
          name,
          minutes,
          saving,
          percent: (100 * saving) / baseline,
          goal,
        });
    };
    const vp = {
      ...p,
      virtueMode: true,
      stonePool,
      away,
      lay: stats.layingBare || 1,
      ship: stats.shippingBare || 1,
      resocket: true,
      required: false,
      requiredGussets: habitatGussets(nowFarm, p, available),
    };
    if (available.length) {
      for (const [goal, name] of [
        ["delivery", "Delivery set"],
        ["growth", "Hatchery set"],
      ]) {
        const plan = optimize(available, goal, vp);
        compare(name, nowFarm, plan.items, goal);
      }
    }
    weaknesses.sort((a, b) => b.saving - a.saving);
  }
  return {
    rows,
    locked,
    pending,
    pendingEstimate,
    index,
    estimatedDelivered,
    forecastGrowth: curve.segments[0].growth,
    shippingCapMinutes: minutesToShippingCap(curve),
    targets,
    stats,
    age,
    creditedAge,
    away,
    siloMinutes,
    nextShift,
    shiftPercent: p.se > 0 ? (100 * nextShift) / p.se : null,
    affordable: nextShift <= p.se,
    bonus,
    afterBonus,
    homeBonus,
    afterHomeBonus,
    prestigeGain: 100 * (1.1 ** pending - 1),
    homeGain: 100 * (1.01 ** pending - 1),
    afterIhrPerHab: stats.hatcheryPerHab * 1.1 ** pending,
    weaknesses: weaknesses.slice(0, 4),
  };
}

export {
  isPov,
  passedTruthThresholds,
  pendingTruthEggs,
  shiftCost,
  shiftBudget,
  povCurve,
  curveArea,
  curveDelivery,
  farmAfterGrowth,
  minutesToShippingCap,
  curveMinutes,
  povAnalysis,
  POV_FACTS,
};
