import { henlinerContext, henlinerDrops } from "./ship-drops.js";
import CRAFTING_COSTS from "../data/crafting-costs.json" with { type: "json" };
import CRAFTING_FACTS from "../data/crafting-facts.json" with { type: "json" };
import { STONE_FAMILIES, catalogMap, CATALOG } from "./catalog.js";
import { read, numeric } from "./farm.js";
import { specKey } from "./profile.js";

const STONE_RECIPES = new Map(
  STONE_FAMILIES.flatMap((f) =>
    f.tiers
      .filter((t) => t.recipe.length)
      .map((t) => [t.key, { key: t.key, ingredients: t.recipe }]),
  ),
);

const STONE_AND_MATERIAL_RECIPES = new Map([
  ...STONE_RECIPES,
  ...CRAFTING_FACTS.materials.map((recipe) => [recipe.key, recipe]),
]);

// Rarity thresholds share one random roll. Subtract the next threshold to get
// exact outcomes, including tiers that skip Rare or Epic. Auxbrain, 2024-02-19.
function craftingExperienceLevel(xp) {
  if (xp === null || xp === undefined || !Number.isFinite(Number(xp)))
    return null;
  let level = 1,
    total = 0,
    mult = 1;
  for (const [i, l] of CRAFTING_FACTS.levels.entries()) {
    level = i + 1;
    mult = l.rarityMult;
    if (
      Number(xp) < total + l.xpRequired ||
      i === CRAFTING_FACTS.levels.length - 1
    )
      break;
    total += l.xpRequired;
  }
  return { level, mult };
}

export function craftingRarityChance(rate, mult, previous) {
  return Math.min(
    0.1,
    (1 / Math.max(10, rate / mult)) **
      (1 - 0.3 * Math.min(1, Math.max(0, previous) / 400)),
  );
}

function craftingRarityOdds(tier, xp, previous) {
  const experience = craftingExperienceLevel(xp);
  if (!experience) return null;
  const { level, mult } = experience;
  const thresholds = [
    [0, 1],
    ...tier.odds.map(([rarity, rate]) => [
      rarity,
      craftingRarityChance(rate, mult, previous),
    ]),
  ].sort((a, b) => a[0] - b[0]);
  return {
    level,
    outcomes: thresholds.map(([rarity, chance], i) => ({
      rarity,
      percent: Math.max(0, chance - (thresholds[i + 1]?.[1] || 0)) * 100,
    })),
  };
}
// Price curve verified against wasmegg's lib/artifacts/inventory.ts.
// Lifetime per-item craft count reduces cost; crafting level affects rarity only.
function singleCraftCost(params, previous = 0) {
  const count = Math.max(0, Math.floor(Number(previous) || 0));
  return Math.floor(
    Math.max(
      1,
      params.base -
        (params.base - params.low) *
          Math.min(1, count / params.domain) ** params.curve,
    ),
  );
}
// Apply the event to each individual craft before adding the recipe tree.
function craftPrice(price, sale) {
  return sale ? Math.max(1, Math.floor((price * 70) / 100)) : price;
}
export function nextCraftCost(key, previous, sale) {
  const params = CRAFTING_COSTS.prices[key];
  if (!params) return null;
  const item = craftPrice(singleCraftCost(params, previous), sale);
  return { item, total: item, ingredients: 0 };
}
function craftingPlanCost(
  target,
  pool,
  recipes,
  previous,
  prices = CRAFTING_COSTS.prices,
  sale = false,
) {
  const plan = craftBatch(target.key, 1, pool, recipes, previous, sale, prices);
  if (!plan) return null;
  const item = plan.steps.at(-1).ge;
  return { item, ingredients: plan.total - item, total: plan.total };
}

export function batchCost(params, before, count, sale) {
  let total = 0;
  const price = (index) => craftPrice(singleCraftCost(params, index), sale);
  // Only the declining part needs iteration; the price stays at its floor.
  const varying = Math.min(
    count,
    Math.max(0, Math.ceil(params.domain) - before),
  );
  for (let i = 0; i < varying; i++) total += price(before + i);
  total += (count - varying) * price(before + varying);
  return total;
}

// Quote a whole batch on private maps. Only commit a successful, affordable
// quote. Postorder keeps every ingredient ahead of its consumer.
export function craftBatch(
  targetKey,
  quantity,
  pool,
  recipes,
  previous,
  sale,
  prices = CRAFTING_COSTS.prices,
) {
  const steps = [];
  const remaining = new Map(pool),
    crafted = new Map(previous);
  let total = 0;
  function craft(key, count, path) {
    const recipe = recipes.get(key),
      params = prices[key];
    if (!recipe || !params || path.has(key)) return false;

    const before = crafted.get(key) || 0;
    const ge = batchCost(params, before, count, sale);
    total += ge;
    crafted.set(key, before + count);

    const next = new Set(path).add(key);
    for (const ingredient of recipe.ingredients) {
      const needed = ingredient.count * count;
      const owned = Math.min(needed, remaining.get(ingredient.key) || 0);
      remaining.set(
        ingredient.key,
        (remaining.get(ingredient.key) || 0) - owned,
      );
      if (needed > owned && !craft(ingredient.key, needed - owned, next))
        return false;
    }
    steps.push({ key, count, ge, xp: params.xp * count });
    return true;
  }
  if (!craft(targetKey, quantity, new Set())) return null;
  return { remaining, crafted, total, steps };
}
// Each target gets its own material budget; shared ingredients are consumed once
// across the entire recipe tree. Existing copies of the target aren't new crafts.
function craftableCount(target, pool, recipes) {
  const canCraft = (count) => {
    const remaining = new Map(pool);
    const consume = (key, needed, visiting) => {
      const owned = Math.min(needed, remaining.get(key) || 0);
      remaining.set(key, (remaining.get(key) || 0) - owned);
      const deficit = needed - owned;
      if (!deficit) return true;
      const recipe = recipes.get(key);
      if (!recipe || visiting.has(key)) return false;
      const path = new Set(visiting).add(key);
      return recipe.ingredients.every((i) =>
        consume(i.key, i.count * deficit, path),
      );
    };
    return target.ingredients.every((i) =>
      consume(i.key, i.count * count, new Set([target.key])),
    );
  };
  // Every recipe produces one item and consumes materials, so the total number
  // of free items is an upper bound. Binary search stays fast for large saves.
  let low = 0,
    high = [...pool.values()].reduce((n, q) => n + q, 0);
  while (low < high) {
    const mid = low + Math.ceil((high - low) / 2);
    if (canCraft(mid)) low = mid;
    else high = mid - 1;
  }
  return low;
}
// Lifetime craft counts are shared by home and Virtue inventories.
function savedCraftCounts(b) {
  const db = b.artifactsDb || b.artifacts_db || {};
  return new Map(
    read(db, "artifactStatus", "artifact_status", []).map((s) => [
      specKey({ ...s.spec, rarity: 0 }),
      Math.max(0, numeric(s.count)),
    ]),
  );
}
function savedStoneCraftCounts(b) {
  return Object.fromEntries(
    [...savedCraftCounts(b)].filter(([key]) =>
      STONE_AND_MATERIAL_RECIPES.has(key),
    ),
  );
}
export function unlockedCraftRecipes(status) {
  const unlocked = new Set(
    status
      .filter(
        (s) =>
          read(s, "recipeDiscovered", "recipe_discovered", false) ||
          s.craftable,
      )
      .map((s) => specKey({ ...s.spec, rarity: 0 })),
  );
  return new Map(
    [...CRAFTING_FACTS.tiers, ...STONE_AND_MATERIAL_RECIPES.values()]
      .filter((t) => unlocked.has(t.key))
      .map((t) => [t.key, t]),
  );
}
export function* craftingInventories(b) {
  const db = b.artifactsDb || b.artifacts_db || {},
    v = db.virtueAfxDb || db.virtue_afx_db;
  const globalStatus = read(db, "artifactStatus", "artifact_status", []);
  const equipped = new Set(
    read(db, "activeArtifactSets", "active_artifact_sets", []).flatMap((s) =>
      (s.slots || [])
        .filter((x) => x.occupied)
        .map((x) => String(read(x, "itemId", "item_id"))),
    ),
  );
  for (const [inventory, domain] of [
    [db, "normal"],
    [v, "virtue"],
  ]) {
    if (!inventory) continue;
    const status =
        domain === "normal"
          ? globalStatus
          : read(inventory, "artifactStatus", "artifact_status", []),
      pool = new Map(),
      recipes = unlockedCraftRecipes(status);
    const active =
      domain === "normal"
        ? equipped
        : new Set(
            (
              read(inventory, "activeArtifacts", "active_artifacts", null)
                ?.slots || []
            )
              .filter((x) => x.occupied)
              .map((x) => String(read(x, "itemId", "item_id"))),
          );
    for (const it of read(inventory, "inventoryItems", "inventory_items", [])) {
      const a = it.artifact || {},
        key = specKey(a.spec || {});
      if (!key.endsWith(":0") || (a.stones || []).length) continue;
      const q = Math.max(
        0,
        Math.floor(numeric(it.quantity)) -
          (active.has(String(read(it, "itemId", "item_id"))) ? 1 : 0),
      );
      pool.set(key, (pool.get(key) || 0) + q);
    }
    yield { domain, pool, recipes, inventory };
  }
}
function savedArtifactCrafting(b) {
  const shipContext = henlinerContext(b);
  const xp = read(b.artifacts || {}, "craftingXp", "crafting_xp", null),
    out = [];
  const previous = savedCraftCounts(b);
  for (const { domain, pool, recipes } of craftingInventories(b)) {
    for (const t of CRAFTING_FACTS.tiers) {
      if (!recipes.has(t.key)) continue;
      const directCount = Math.max(
          0,
          Math.floor(
            Math.min(
              ...t.ingredients.map((i) => (pool.get(i.key) || 0) / i.count),
            ),
          ),
        ),
        count = craftableCount(t, pool, recipes);
      if (!count) continue;
      const a = catalogMap.get(t.key);
      if (!a) continue;
      // Craft count and XP are lifetime values shared by home and Virtue crafting.
      const previousCrafts = previous.get(t.key) || 0;
      const odds = craftingRarityOdds(t, xp, previousCrafts);
      out.push({
        ...a,
        domain,
        count,
        directCount,
        ingredients: t.ingredients,
        previousCrafts,
        odds,
        cost: craftingPlanCost(t, pool, recipes, previous),
        saleCost: craftingPlanCost(t, pool, recipes, previous, undefined, true),
        shipDrops:
          domain === "normal" ? henlinerDrops(t.key, shipContext) : null,
        variants: CATALOG.filter((x) => x.id === a.id && x.level === a.level),
      });
    }
  }
  return out;
}

export {
  STONE_AND_MATERIAL_RECIPES,
  STONE_RECIPES,
  singleCraftCost,
  craftingPlanCost,
  craftingRarityOdds,
  craftingExperienceLevel,
  craftableCount,
  savedArtifactCrafting,
  savedStoneCraftCounts,
  savedCraftCounts,
  CRAFTING_FACTS,
};
