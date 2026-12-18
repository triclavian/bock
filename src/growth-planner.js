import facts from "./growth-boost-facts.json" with { type: "json" };
import { FARM_FACTS, farmStats, habitatGussets, read } from "./farm.js";
import { optimize, factors, value } from "./engine.js";
import { povCurve, curveDelivery } from "./pov.js";
import { ENLIGHTENMENT_EGG, HABS_PER_FARM, isPov } from "./shared.js";

export const GROWTH_BOOSTS = Object.entries(facts.seconds).map(
  ([id, seconds]) => ({
    id,
    seconds,
    goldenEggs: facts.goldenEggs[id],
    tokens: facts.tokens[id],
    ...FARM_FACTS.boosts[id],
  }),
);
const boostById = new Map(GROWTH_BOOSTS.map((b) => [b.id, b]));
const stackPrisms = ["tachyon_prism_blue_v2", "tachyon_prism_blue_big"];
const stackablePrisms = [
  ...stackPrisms,
  "tachyon_prism_purple_v2",
  "tachyon_prism_purple_big",
];
// Community runs, not a Cartesian product of every boost. Sources are recorded
// in growth-boost-facts.json. The short 10× stack is also explicitly requested.
export function growthBoostMixes(slots) {
  return [
    ...stackablePrisms.flatMap((id) =>
      Array.from({ length: slots }, (_, i) => [[id, i + 1]]),
    ),
    [["tachyon_prism_orange", 1]],
    [["tachyon_prism_orange_big", 1]],
    [
      ["tachyon_prism_orange_big", 1],
      ["boost_beacon_blue", 1],
    ],
    [
      ["tachyon_prism_orange", 1],
      ["boost_beacon_purple", 1],
    ],
  ]
    .filter((boosts) => boosts.reduce((n, [, count]) => n + count, 0) <= slots)
    .map((boosts) => ({
      id: boosts.map(([id, count]) => `${id}:${count}`).join("+"),
      boosts,
    }));
}

function fullMinutes(curve) {
  let minutes = 0;
  for (const s of curve.segments) {
    if (!s.open.length) return minutes;
    if (!Number.isFinite(s.duration)) return null;
    minutes += s.duration;
  }
  return null;
}

// Exact piecewise growth: each expiry changes the multiplier, and the existing
// habitat curve handles individual fills and Internal Hatchery Sharing.
export function projectChickenGrowth(
  farm,
  profile,
  items,
  boosts,
  minutes,
  away = true,
) {
  if (!(Number.isFinite(minutes) && minutes > 0)) return null;
  const p = away
    ? profile
    : {
        ...profile,
        epic: (profile.epic || []).filter((r) => r.id !== "int_hatch_calm"),
      };
  const initial = farmStats(farm, p, items);
  if (!initial || !(initial.capacity > 0)) return null;
  const active = boosts.filter(
    (b) => boostById.has(b.boostId) && b.timeRemaining > 0,
  );
  const boundaries = [
    ...new Set([minutes, ...active.map((b) => b.timeRemaining / 60)]),
  ].sort((a, b) => a - b);
  let at = 0,
    population = initial.population,
    pops = initial.habPopulations;
  let result = null,
    fullAt = null,
    potentialGain = 0;
  const sharing = Math.max(
    0,
    Math.min(
      1,
      Number(
        (p.epic || []).find((r) => r.id === "int_hatch_sharing")?.level || 0,
      ) * 0.1,
    ),
  );
  function curveAt(time) {
    return povCurve(
      {
        ...farm,
        numChickens: population,
        habPopulation: pops,
        activeBoosts: active.filter((b) => b.timeRemaining > time * 60),
      },
      p,
      items,
    );
  }
  for (const end of boundaries) {
    const curve = curveAt(at),
      span = end - at;
    if (at < minutes) {
      const built = curve.stats.habCapacities.length;
      // Ignore habitat caps here so waste is measured before the displayed
      // population is clipped. Expiry, research, gear and away mode still apply.
      potentialGain +=
        curve.stats.hatcheryPerHab *
        (built + (HABS_PER_FARM - built) * sharing) *
        Math.min(span, minutes - at);
    }
    const full = fullMinutes(curve);
    if (fullAt === null && full !== null && full <= span) fullAt = at + full;
    const after = curveDelivery(curve, span);
    population = Math.min(initial.capacity, after.population);
    pops = after.pops;
    at = end;
    if (end === minutes) result = population;
  }
  if (fullAt === null) {
    const full = fullMinutes(curveAt(at));
    if (full !== null) fullAt = at + full;
  }
  return {
    population: result,
    potentialPopulation: initial.population + potentialGain,
    gained: Math.max(0, result - initial.population),
    capacity: initial.capacity,
    minutes,
    fullAt,
  };
}

export function growthPlannerContext(farm, p, resocket = false) {
  if (!farm || farm.snapshotOnly || !farm.equipmentKnown) return null;
  const virtue = isPov(farm),
    domain = virtue ? "virtue" : "normal";
  const available = p.items.filter((a) => (a.domain || "normal") === domain);
  const stonePool = (p.stonePool || []).filter(
    (a) => (a.domain || "normal") === domain,
  );
  const stats = farmStats(farm, p);
  if (!stats || !(stats.capacity > 0)) return null;
  const current = stats.equipped;
  const deflectors = available.filter((a) => a.id === 26);
  const params = {
    ...p,
    stonePool,
    resocket,
    equipped: current,
    away: false,
    enlightenment: farm.eggId === ENLIGHTENMENT_EGG,
    droneEnlightenment: farm.eggId === ENLIGHTENMENT_EGG,
    virtueMode: virtue,
    required:
      farm.type === 3 &&
      !virtue &&
      deflectors.length > 0 &&
      (p.required ?? current.some((a) => a.id === 26)),
    requiredGussets: habitatGussets(farm, p, available),
  };
  const canBoost = !virtue && !params.enlightenment;
  const legalDeflector =
    !params.required ||
    current.some(
      (a) =>
        a.id === 26 && a.delta === Math.max(...deflectors.map((d) => d.delta)),
    );
  const durationPlan = canBoost
    ? optimize(available, "duration", { ...params, required: false }).items
    : current;
  const bestDuration =
    factors(durationPlan).duration > factors(current).duration * (1 + 1e-12)
      ? durationPlan
      : current;
  // A hatchery recommendation must retain the space provided by the worn Gusset.
  // When bare habs are already full, allow an owned Gusset to open more space.
  let growthGussets = params.requiredGussets;
  const gussets = available.filter((a) => a.id === 8);
  if (current.some((a) => a.id === 8))
    growthGussets = gussets.filter(
      (a) => farmStats(farm, p, [a]).capacity >= stats.capacity - 0.001,
    );
  else if (stats.full && gussets.length) {
    const max = Math.max(
      ...gussets.map((a) => farmStats(farm, p, [a]).capacity),
    );
    growthGussets = gussets.filter(
      (a) => farmStats(farm, p, [a]).capacity >= max - 0.001,
    );
  }
  const bestHatchery = (boosting) => {
    const options = {
      ...params,
      virtueMode: virtue || !boosting,
      requiredGussets: growthGussets,
    };
    const plan = optimize(available, "growth", options);
    const legalCurrent =
      legalDeflector &&
      (!growthGussets ||
        current.some((a) => growthGussets.some((g) => g.uid === a.uid)));
    return legalCurrent &&
      value(current, "growth", options) >= plan.score * (1 - 1e-12)
      ? current
      : plan.items;
  };
  return {
    farm,
    profile: p,
    stats,
    current,
    canBoost,
    usesTokens: canBoost && !!read(farm, "contractId", "contract_id", ""),
    // The saved permit controls boosts independently of artifact-slot settings.
    // Keep the slot fallback for older profiles and the sample farm.
    boostSlots:
      p.boostSlots === undefined
        ? p.slots > 2
          ? 5
          : 2
        : p.boostSlots === 5
          ? 5
          : 2,
    duration: bestDuration,
    hatchery: bestHatchery(true),
    unboosted: bestHatchery(false),
    durationFactor: factors(bestDuration).duration,
    currentDurationFactor: factors(current).duration,
    active: canBoost
      ? read(farm, "activeBoosts", "active_boosts", []).flatMap((b) => {
          const boostId = read(b, "boostId", "boost_id", ""),
            timeRemaining = Number(
              read(b, "timeRemaining", "time_remaining", 0),
            );
          return boostById.has(boostId) && timeRemaining > 0
            ? [{ boostId, timeRemaining }]
            : [];
        })
      : [],
  };
}

export function evaluateGrowthPlan(
  c,
  preset,
  { away = true, hatchery = true, dilithium = true, window = 30 } = {},
) {
  const slots = preset.boosts.reduce((n, [, count]) => n + count, 0);
  if (slots > c.boostSlots) return null;
  const durationSet = dilithium ? c.duration : c.current;
  const factor = dilithium ? c.durationFactor : c.currentDurationFactor;
  const existing = preset.id === "current";
  const boosts = existing
    ? c.active
    : preset.boosts.flatMap(([id, count]) =>
        Array.from({ length: count }, () => ({
          boostId: id,
          timeRemaining: boostById.get(id).seconds * factor,
        })),
      );
  const prisms = boosts.filter(
    (b) => boostById.get(b.boostId).type === "prism",
  );
  const items = hatchery
    ? prisms.length
      ? c.hatchery
      : c.unboosted
    : c.current;
  // A fresh hatchery run ends with its last prism, even if a beacon lasts longer.
  const timed = existing ? boosts : prisms;
  const minutes = timed.length
    ? Math.max(...timed.map((b) => b.timeRemaining / 60))
    : window;
  const parts = new Map();
  for (const b of boosts) {
    const type = boostById.get(b.boostId);
    const part = parts.get(b.boostId) || { ...type, count: 0, minutes: 0 };
    part.count++;
    part.minutes = Math.max(part.minutes, b.timeRemaining / 60);
    parts.set(b.boostId, part);
  }
  return {
    ...preset,
    ...projectChickenGrowth(c.farm, c.profile, items, boosts, minutes, away),
    durationSet: existing ? null : durationSet,
    items,
    boosts,
    existing,
    slots: existing ? boosts.length : slots,
    usesTokens: c.usesTokens,
    tokens:
      existing || !c.usesTokens
        ? 0
        : preset.boosts.reduce(
            (total, [id, count]) => total + boostById.get(id).tokens * count,
            0,
          ),
    goldenEggs: existing
      ? 0
      : preset.boosts.reduce(
          (total, [id, count]) => total + boostById.get(id).goldenEggs * count,
          0,
        ),
    durationFactor: factor,
    parts: [...parts.values()],
  };
}

export function compareGrowthPlans(context, options = {}) {
  if (!context) return null;
  const baseline = evaluateGrowthPlan(
    context,
    { id: "current", boosts: [] },
    options,
  );
  if (!context.canBoost) return [baseline];
  const full = (r) => r.population >= r.capacity * (1 - 1e-8);
  const raw = growthBoostMixes(context.boostSlots)
    .map((mix) => evaluateGrowthPlan(context, mix, options))
    .filter(
      (r) =>
        r.gained > Math.max(1e-6, context.stats.population * 0.0001) &&
        (full(r) || r.potentialPopulation <= r.capacity * 1.3 * (1 + 1e-12)),
    );
  // One quantity per prism family: reach the largest useful total, then spend
  // the least GE. In particular, never pay for extra prisms after habs fill.
  const families = new Map();
  for (const row of raw) {
    const key = row.parts
      .map((p) => p.id)
      .sort()
      .join("+");
    const group = families.get(key) || [];
    group.push(row);
    families.set(key, group);
  }
  const candidates = [...families.values()].map((group) => {
    const largest = Math.max(...group.map((r) => r.population));
    return group
      .filter((r) => largest - r.population <= Math.max(1, largest) * 0.0001)
      .sort((a, b) => a.goldenEggs - b.goldenEggs || a.slots - b.slots)[0];
  });
  // Compare the same duration shown in the table, not a hidden early-fill ETA.
  // Overfill cannot disqualify a cheaper, faster way to reach the same total.
  const dominates = (a, b) => {
    const eggs = Math.max(1, a.population, b.population) * 0.0001;
    const time = Math.max(a.minutes, b.minutes) * 1e-12;
    return (
      a.population >= b.population - eggs &&
      a.goldenEggs <= b.goldenEggs &&
      a.tokens <= b.tokens &&
      a.minutes <= b.minutes + time &&
      (a.population > b.population + eggs ||
        a.goldenEggs < b.goldenEggs ||
        a.tokens < b.tokens ||
        a.minutes < b.minutes - time)
    );
  };
  const selected = candidates.filter(
    (row) =>
      // Retain the two explicitly requested 10× budget reference rows when useful.
      (row.parts.length === 1 &&
        stackPrisms.includes(row.parts[0].id) &&
        row.potentialPopulation <= row.capacity * 1.3 * (1 + 1e-12)) ||
      !candidates.some((other) => other !== row && dominates(other, row)),
  );
  return [
    baseline,
    ...selected.sort(
      (a, b) =>
        a.population - b.population ||
        a.tokens - b.tokens ||
        a.minutes - b.minutes ||
        a.goldenEggs - b.goldenEggs,
    ),
  ];
}
