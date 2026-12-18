import { effectOf, effectFamilies, artifactClarity } from "./effects.js";
import { stonePoolWithout } from "./engine.js";
// Home arrival/reward assumptions from the Drone Farming Calculator (hashtru.netlify.app/dronefarm).
const HOME_DRONE_RULES = Object.freeze({
  regularPerHour: 142,
  elitePerHour: 12,
  eliteRewardMultiplier: 4,
});
// Unknown until verified against PoV saves. PoV currently exposes relative scores only.
const POV_DRONE_RULES = Object.freeze({
  unit: null,
  regularPerHour: null,
  elitePerHour: null,
  regularDrop: null,
  eliteDrop: null,
  rewardChance: null,
  researchMultiplier: null,
  eventMultiplier: null,
});
export function povDroneEstimate(items, params, rules = POV_DRONE_RULES) {
  if (
    typeof rules.unit !== "string" ||
    !rules.unit.trim() ||
    ![
      "regularPerHour",
      "elitePerHour",
      "regularDrop",
      "eliteDrop",
      "rewardChance",
      "researchMultiplier",
      "eventMultiplier",
    ].every((key) => Number.isFinite(rules[key]) && rules[key] >= 0) ||
    rules.rewardChance > 1
  )
    return null;
  const stats = droneStats(items, {
    ...params,
    droneGoldBase: rules.rewardChance,
  });
  const reward =
    stats.rewards * rules.researchMultiplier * rules.eventMultiplier;
  const chance = stats.goldChance;
  return {
    unit: rules.unit,
    regularDrop: rules.regularDrop * reward,
    eliteDrop: rules.eliteDrop * reward,
    perHour:
      (rules.regularPerHour * rules.regularDrop +
        rules.elitePerHour * rules.eliteDrop) *
      reward *
      stats.frequency *
      chance,
    chance,
  };
}
// Golden Egg farming: reward size × drone frequency × capped gold probability.
// Drone Farming Calculator (hashtru.netlify.app/dronefarm), plus catalog effects.
const DRONE_FAMILIES = effectFamilies([
    "droneRewards",
    "droneFrequency",
    "droneGold",
  ]),
  DRONE_GOLD_BASE = 0.3;
function droneStats(items, p = {}) {
  let rewards = 1,
    frequency = 1,
    goldChance = p.droneGoldBase ?? DRONE_GOLD_BASE;
  for (const a of items) {
    const clarity = p.droneEnlightenment ? artifactClarity(a) : 1;
    const effect = effectOf(a);
    if (effect?.dimension === "droneRewards") rewards *= 1 + a.delta * clarity;
    if (effect?.dimension === "droneFrequency")
      frequency *= 1 + a.delta * clarity;
    if (effect?.dimension === "droneGold" && clarity > 0)
      goldChance =
        a.guaranteed === true
          ? 1
          : Math.min(1, goldChance * (1 + a.delta * clarity));
  }
  return {
    rewards,
    frequency,
    goldChance,
    score:
      (rewards * frequency * goldChance) / (p.droneGoldBase || DRONE_GOLD_BASE),
  };
}
function optimizeDrones(items, p) {
  if (p.requiredGussets) {
    let best = { items: [], score: 1, visited: 0 },
      visited = 0;
    for (const gusset of p.requiredGussets) {
      const plan = optimizeDrones(items, {
        ...p,
        requiredGussets: null,
        slots: Math.max(0, p.slots - 1),
        stonePool: stonePoolWithout(p.stonePool, [gusset]),
      });
      visited += plan.visited;
      if (!best.items.length || plan.score > best.score)
        best = { ...plan, items: [gusset, ...plan.items] };
    }
    return { ...best, visited };
  }
  const clarityPlan = p.resocket && p.droneEnlightenment;
  const pool = [0, 1, 2].map((level) => {
    const found = (p.stonePool || []).filter(
      (s) => s.id === 40 && s.level === level && s.quantity > 0,
    );
    return {
      stone: found[0],
      count: Math.min(
        8,
        found.reduce((n, s) => n + Math.floor(s.quantity), 0),
      ),
    };
  });
  const strength = (a) =>
    a.id === 4 && a.guaranteed === true ? Infinity : a.delta;
  const groups = DRONE_FAMILIES.map((id) => {
    let choices = items.filter((a) => a.id === id);
    if (clarityPlan)
      choices = choices.filter(
        (a) =>
          !choices.some(
            (b) =>
              b !== a &&
              b.slots >= a.slots &&
              strength(b) >= strength(a) &&
              (b.slots > a.slots || strength(b) > strength(a)),
          ),
      );
    const options = [];
    for (const a of choices) {
      if (!clarityPlan) {
        options.push({
          item: a,
          counts: [0, 0, 0],
          factor: droneStats([a], p).score,
        });
        continue;
      }
      for (let n0 = 0; n0 <= Math.min(a.slots, pool[0].count); n0++)
        for (let n1 = 0; n1 <= Math.min(a.slots - n0, pool[1].count); n1++)
          for (
            let n2 = 0;
            n2 <= Math.min(a.slots - n0 - n1, pool[2].count);
            n2++
          ) {
            const counts = [n0, n1, n2],
              stones = counts.flatMap((n, i) => Array(n).fill(pool[i].stone));
            const item = { ...a, stones };
            options.push({ item, counts, factor: droneStats([item], p).score });
          }
    }
    return options
      .filter((o) => o.factor > 1 + 1e-12)
      .sort(
        (a, b) =>
          a.counts.reduce((n, x) => n + x, 0) -
          b.counts.reduce((n, x) => n + x, 0),
      );
  });
  let visited = 0;
  const memo = new Map();
  function solve(group, slots, counts) {
    if (group === groups.length || !slots) return { items: [], score: 1 };
    const key = [group, slots, ...counts].join(":");
    if (memo.has(key)) return memo.get(key);
    let best = solve(group + 1, slots, counts);
    for (const option of groups[group]) {
      if (option.counts.some((n, i) => n > counts[i])) continue;
      visited++;
      const tail = solve(
          group + 1,
          slots - 1,
          counts.map((n, i) => n - option.counts[i]),
        ),
        score = tail.score * option.factor;
      if (score > best.score * (1 + 1e-12))
        best = { items: [option.item, ...tail.items], score };
    }
    memo.set(key, best);
    return best;
  }
  return {
    ...solve(
      0,
      p.slots,
      pool.map((x) => x.count),
    ),
    visited,
  };
}

export {
  HOME_DRONE_RULES,
  POV_DRONE_RULES,
  DRONE_FAMILIES,
  DRONE_GOLD_BASE,
  droneStats,
  optimizeDrones,
};
