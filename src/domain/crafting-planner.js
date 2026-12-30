import costs from "../data/crafting-costs.json" with { type: "json" };
import {
  batchCost,
  craftingInventories,
  savedCraftCounts,
  CRAFTING_FACTS,
  STONE_AND_MATERIAL_RECIPES,
  craftableCount,
  craftBatch,
  craftingExperienceLevel,
  craftingRarityChance,
  nextCraftCost,
} from "./crafting.js";
import { specKey } from "./profile.js";
import { read } from "./farm.js";

export const plannerRecipes = new Map([
  ...CRAFTING_FACTS.tiers.map((t) => [t.key, t]),
  ...STONE_AND_MATERIAL_RECIPES,
]);
export function craftingTool(backup) {
  const earned = read(
    backup.game,
    "goldenEggsEarned",
    "golden_eggs_earned",
    null,
  );
  const spent = read(backup.game, "goldenEggsSpent", "golden_eggs_spent", null);
  const farms = {};
  for (const { domain, pool, recipes, inventory } of craftingInventories(
    backup,
  )) {
    const ownedCounts = {};
    for (const item of read(
      inventory,
      "inventoryItems",
      "inventory_items",
      [],
    )) {
      const q = Math.floor(Number(item.quantity) || 0);
      if (q <= 0) continue;
      const key = specKey(item.artifact?.spec ?? {});
      ownedCounts[key] = (ownedCounts[key] ?? 0) + q;
    }
    farms[domain] = {
      pool: Object.fromEntries(pool),
      unlocked: [...recipes.keys()],
      owned: Object.keys(ownedCounts),
      ownedCounts,
    };
  }
  return {
    farms,
    ge:
      earned == null || spent == null
        ? null
        : Math.max(0, Math.floor(earned - spent)),
    xp: read(backup.artifacts, "craftingXp", "crafting_xp", null),
    counts: Object.fromEntries(savedCraftCounts(backup)),
  };
}

const thresholds = [];
let total = 0;
for (const level of CRAFTING_FACTS.levels.slice(0, -1))
  thresholds.push((total += level.xpRequired));
function progress(xp) {
  const info = craftingExperienceLevel(xp);
  if (!info) return null;
  const start = thresholds[info.level - 2] ?? 0;
  const next = thresholds[info.level - 1] ?? null;
  return {
    ...info,
    xp,
    earned: xp - start,
    required: next === null ? null : next - start,
  };
}

function affordable(key, state, cap = Infinity) {
  const { recipes, pool, counts, sale, budget } = state;
  const recipe = recipes.get(key);
  if (!recipe || !budget) return null;
  let low = 1,
    high = Math.min(cap, budget, craftableCount(recipe, pool, recipes)),
    best = null;
  while (low <= high) {
    const n = Math.floor((low + high) / 2);
    const quote = craftBatch(key, n, pool, recipes, counts, sale);
    if (quote && quote.total <= budget) {
      best = quote;
      low = n + 1;
    } else high = n - 1;
  }
  return best;
}
function commit(state, batch) {
  state.pool = batch.remaining;
  state.counts = batch.crafted;
  state.budget -= batch.total;
}
function limit(key, state) {
  const { recipes, pool, counts, sale, budget } = state;
  const recipe = recipes.get(key);
  if (!recipe) return { locked: true };
  const next = craftBatch(key, 1, pool, recipes, counts, sale);
  if (next) return { ge: Math.max(0, next.total - budget) };
  // Quote each direct ingredient against the same remainder. Keep partial
  // upcrafts so that only the residual shortfall is listed.
  const work = { ...state, budget: Infinity };
  const missing = [];
  let cost = nextCraftCost(key, counts.get(key), sale).item;
  for (const item of recipe.ingredients) {
    const have = work.pool.get(item.key) ?? 0;
    work.pool = new Map(work.pool).set(
      item.key,
      Math.max(0, have - item.count),
    );
    let need = item.count - have;
    if (need <= 0) continue;
    const batch = affordable(item.key, work, need);
    if (batch) {
      cost += batch.total;
      commit(work, batch);
      need -= batch.steps.at(-1).count;
    }
    if (need) missing.push({ key: item.key, count: need });
  }
  return { missing, ge: Math.max(0, cost - budget) };
}

const SCARCE = /^(17|18|43):|^10:/;
const scarceUsed = (before, after) =>
  [...before]
    .filter(([k, n]) => SCARCE.test(k) && n > (after.get(k) ?? 0))
    .map(([k]) => k);

const gain = (batch) => batch.steps.reduce((n, s) => n + s.xp, 0);
function rank(state, pinned) {
  const rows = [];
  for (const key of state.recipes.keys()) {
    if (pinned.includes(key)) continue;
    const batch = affordable(key, state);
    if (!batch) continue;
    const xp = gain(batch);
    rows.push({
      key,
      xp,
      ratio: xp / batch.total,
      count: batch.steps.at(-1).count,
      ge: batch.total,
      scarce: scarceUsed(state.pool, batch.remaining),
    });
  }
  return rows.sort((a, b) => b.ratio - a.ratio || b.xp - a.xp);
}

// A greedy XP pass uses only inventory and GE left after reserving targets.
// For a level push, discard the whole pass if the threshold is out of reach.
function extraCrafts(state, ranking, needed, role, protectScarce, caps = {}) {
  const work = { ...state },
    steps = [];
  const candidates = protectScarce
    ? ranking.filter((r) => !r.scarce.length)
    : ranking;
  for (const { key } of candidates) {
    if (!work.budget || needed <= 0) break;
    const rawCap = caps[key];
    const cap = Number.isSafeInteger(rawCap) && rawCap >= 0 ? rawCap : Infinity;
    if (cap === 0) continue;
    let batch = affordable(key, work);
    if (!batch) continue;
    const maxCount = batch.steps.at(-1).count;
    if (cap < maxCount) {
      batch = craftBatch(
        key,
        cap,
        work.pool,
        work.recipes,
        work.counts,
        work.sale,
      );
      if (!batch) continue;
    }
    if (gain(batch) >= needed) {
      let low = 1,
        high = batch.steps.at(-1).count;
      while (low < high) {
        const mid = Math.floor((low + high) / 2);
        const trial = craftBatch(
          key,
          mid,
          work.pool,
          work.recipes,
          work.counts,
          work.sale,
        );
        if (gain(trial) >= needed) high = mid;
        else low = mid + 1;
      }
      batch = craftBatch(
        key,
        low,
        work.pool,
        work.recipes,
        work.counts,
        work.sale,
      );
    }
    const scarce = scarceUsed(work.pool, batch.remaining);
    if (protectScarce && scarce.length) continue;
    const finalCount = batch.steps.at(-1).count;
    const capped = cap < Infinity && finalCount === cap;
    const canAddMore = capped && cap < maxCount;
    commit(work, batch);
    steps.push(
      ...batch.steps.map((s, idx) => {
        const isLast = idx === batch.steps.length - 1;
        return {
          ...s,
          role: isLast ? role : "prep",
          scarce: isLast ? scarce : [],
          capped: isLast ? capped : false,
          canAddMore: isLast ? canAddMore : false,
        };
      }),
    );
    needed -= gain(batch);
  }
  return needed > 0 && Number.isFinite(needed) ? [] : steps;
}

// Merge duplicate prerequisite steps across targets while preserving DAG order.
function mergePrep(prep, recipes) {
  const counts = new Map();
  for (const step of prep)
    counts.set(step.key, (counts.get(step.key) ?? 0) + step.count);
  const seen = new Set(),
    ordered = [];
  function visit(key) {
    if (seen.has(key) || !counts.has(key)) return;
    seen.add(key);
    for (const item of recipes.get(key)?.ingredients ?? []) visit(item.key);
    const count = counts.get(key);
    ordered.push({
      key,
      count,
      xp: costs.prices[key].xp * count,
      role: "prep",
      scarce: [],
    });
  }
  for (const key of counts.keys()) visit(key);
  return ordered;
}

// A single roll determines rarity. Subtract the next threshold for exact outcomes.
function chance(odds, rarity, mult, previous, count) {
  const rate = odds.find(([r]) => r === rarity)?.[1];
  if (!rate || mult == null) return null;
  const higher = odds
    .filter(([r]) => r > rarity)
    .sort(([a], [b]) => a - b)[0]?.[1];
  let miss = 0;
  for (let i = 0; i < count; i++) {
    const capped = previous + i >= 400;
    const exact =
      craftingRarityChance(rate, mult, previous + i) -
      (higher ? craftingRarityChance(higher, mult, previous + i) : 0);
    miss += (capped ? count - i : 1) * Math.log1p(-Math.max(0, exact));
    if (capped) break;
  }
  return miss;
}

const RARITY_FIELDS = [
  ["legendary", 3],
  ["epic", 2],
  ["rare", 1],
];

function replay(order, counts, xp, sale, startBudget) {
  const steps = [],
    workflow = [];
  let geLeft = startBudget;
  for (const step of order) {
    const { key, target, targetIndex = null, role = null, scarce = [] } = step;
    if (!step.count) {
      const level = progress(xp);
      if (target) {
        Object.assign(target, {
          geBefore: geLeft,
          geAfter: geLeft,
          levelBefore: level,
          levelAfter: level,
          xp: 0,
          rollGe: 0,
        });
        workflow.push({
          ...target,
          ge: 0,
          totalGe: target.ge,
          role: "target",
          targetIndex,
          scarce: [],
        });
      }
      continue;
    }
    const unit = step.xp / step.count;
    const stepGeBefore = geLeft;
    const stepLevelBefore = progress(xp);
    let stepGe = 0,
      stepXp = 0,
      left = step.count;
    const logOdds = {};
    const odds = plannerRecipes.get(key)?.odds;
    while (left) {
      const before = progress(xp);
      const subGeBefore = geLeft;
      const count = before?.required
        ? Math.min(left, Math.ceil((before.required - before.earned) / unit))
        : left;
      const previous = counts.get(key) ?? 0;
      const ge = batchCost(costs.prices[key], previous, count, sale);
      if (odds?.length) {
        for (const [field, rarity] of RARITY_FIELDS) {
          const log = chance(odds, rarity, before?.mult, previous, count);
          if (log !== null) logOdds[field] = (logOdds[field] ?? 0) + log;
        }
      }
      counts.set(key, previous + count);
      geLeft -= ge;
      stepGe += ge;
      if (xp != null) xp += count * unit;
      stepXp += unit * count;
      const after = progress(xp);
      steps.push({
        key,
        count,
        ge,
        xp: unit * count,
        role,
        scarce,
        geBefore: subGeBefore,
        geAfter: geLeft,
        levelBefore: before,
        levelAfter: after,
        level: after?.level !== before?.level ? after.level : null,
      });
      left -= count;
    }
    const probs = {};
    for (const [field, value] of Object.entries(logOdds))
      probs[field] = -Math.expm1(value);
    const stepLevelAfter = progress(xp);
    if (target) {
      Object.assign(target, probs, {
        geBefore: stepGeBefore,
        geAfter: geLeft,
        levelBefore: stepLevelBefore,
        levelAfter: stepLevelAfter,
        xp: stepXp,
        rollGe: stepGe,
      });
      workflow.push({
        ...target,
        ge: stepGe,
        totalGe: target.ge,
        role: "target",
        targetIndex,
        scarce: [],
      });
    } else {
      workflow.push({
        key,
        count: step.count,
        ge: stepGe,
        xp: stepXp,
        role,
        scarce,
        capped: Boolean(step.capped),
        canAddMore: Boolean(step.canAddMore),
        geBefore: stepGeBefore,
        geAfter: geLeft,
        levelBefore: stepLevelBefore,
        levelAfter: stepLevelAfter,
        ...probs,
      });
    }
  }
  return { steps, workflow, end: progress(xp) };
}

export function planSession(
  data,
  {
    domain = "normal",
    targets = [],
    caps = {},
    budget,
    sale = true,
    maxXP = false,
    push = false,
    protectScarce = true,
    xpOrder = [],
  },
) {
  const farm = data.farms[domain];
  const counts = new Map(Object.entries(data.counts));
  const startBudget = Number.isSafeInteger(budget) && budget >= 0 ? budget : 0;
  const state = {
    recipes: new Map(farm.unlocked.map((k) => [k, plannerRecipes.get(k)])),
    counts,
    pool: new Map(Object.entries(farm.pool)),
    sale,
    budget: startBudget,
  };
  const prep = [],
    rolls = [],
    results = [];
  let targetIndex = 0;
  for (const key of new Set(targets)) {
    const rawCap = caps[key];
    const cap = Number.isSafeInteger(rawCap) && rawCap >= 0 ? rawCap : Infinity;
    const batch = cap > 0 ? affordable(key, state, cap) : null;
    const count = batch?.steps.at(-1).count ?? 0;
    const target = {
      key,
      count,
      ge: batch?.total ?? 0,
      capped: cap < Infinity && count === cap,
    };
    if (batch) {
      commit(state, batch);
      prep.push(...batch.steps.slice(0, -1));
      rolls.push({
        ...batch.steps.at(-1),
        target,
        targetIndex,
        role: "target",
        scarce: [],
      });
    } else {
      rolls.push({
        key,
        count: 0,
        xp: 0,
        target,
        targetIndex,
        role: "target",
        scarce: [],
      });
    }
    target.limit = limit(key, state);
    results.push(target);
    targetIndex++;
  }
  const mergedPrep = mergePrep(prep, state.recipes);
  const startingXp = data.xp == null ? null : Number(data.xp);
  const start = progress(startingXp);
  const needed = start?.required
    ? start.required - start.earned - mergedPrep.reduce((n, s) => n + s.xp, 0)
    : 0;
  const attempt = push && rolls.some((r) => r.count > 0) && needed > 0;
  const ranking = maxXP || attempt ? rank(state, targets) : [];
  const priority = new Map(xpOrder.map((key, i) => [key, i]));
  const extra = extraCrafts(
    state,
    maxXP && xpOrder.length
      ? [...ranking].sort(
          (a, b) =>
            (priority.get(a.key) ?? Infinity) -
            (priority.get(b.key) ?? Infinity),
        )
      : ranking,
    maxXP ? Infinity : attempt ? needed : 0,
    maxXP ? "xp" : "push",
    protectScarce,
    caps,
  );
  const { steps, workflow, end } = replay(
    [...mergedPrep, ...extra, ...rolls],
    counts,
    startingXp,
    sale,
    startBudget,
  );
  return {
    results,
    steps,
    workflow,
    start,
    end,
    ranking,
    ge: steps.reduce((n, s) => n + s.ge, 0),
    xp: steps.reduce((n, s) => n + s.xp, 0),
  };
}
