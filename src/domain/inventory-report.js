import { specKey } from "./profile.js";
import {
  CRAFTING_FACTS,
  craftingExperienceLevel,
  craftingRarityOdds,
  nextCraftCost,
  craftingPlanCost,
  savedCraftCounts,
  unlockedCraftRecipes,
} from "./crafting.js";
import { CATALOG } from "./catalog.js";

export function gearSummary(artifact) {
  return { key: specKey(artifact.spec), stones: artifact.stones.map(specKey) };
}

export function inventoryReport(db) {
  function items(farm, source) {
    if (!source) return [];
    const equipped = new Set(
      (source.activeArtifactSets || [source.activeArtifacts]).flatMap(
        (s) => s?.slots.filter((x) => x.occupied).map((x) => x.itemId) || [],
      ),
    );
    const groups = new Map();
    function add(item, quantity) {
      const id = JSON.stringify(item);
      if (!groups.has(id)) groups.set(id, { ...item, quantity: 0 });
      groups.get(id).quantity += quantity;
    }
    for (const { itemId, quantity, artifact } of source.inventoryItems) {
      if (!(quantity > 0)) continue;
      const item = {
        farm,
        ...gearSummary(artifact),
        equipped: equipped.has(itemId),
      };
      item.stones.sort();
      // A slot references one copy of a stack.
      if (item.equipped && quantity > 1) {
        add(item, 1);
        add({ ...item, equipped: false }, quantity - 1);
      } else add(item, quantity);
    }
    return [...groups.values()];
  }
  return [...items("Home", db), ...items("Virtue", db.virtueAfxDb)];
}
function collection(db, xp, lifetime) {
  const tiers = new Map();
  for (const a of CATALOG) {
    if (a.type !== 0 || a.rarity !== 0) continue;
    tiers.set(a.id + ":" + a.level, {
      key: a.key,
      family: a.family,
      tier: a.tier,
      image: a.image,
      quantity: 0,
      rarity: null,
      found: false,
    });
  }
  const lookup = (spec) => tiers.get(spec.name + ":" + spec.level);
  for (const { spec, discovered, recipeDiscovered } of db.artifactStatus) {
    const tier = lookup(spec);
    if (!tier) continue;
    if (discovered) tier.found = true;
    tier.recipeDiscovered = recipeDiscovered;
  }
  // Unlocks are farm-specific. Both farms use the same lifetime craft
  // counter and XP when calculating the next craft's rarity odds.
  const recipes = unlockedCraftRecipes(db.artifactStatus);
  const equipped = new Set(
    (db.activeArtifactSets || [db.activeArtifacts]).flatMap(
      (s) => s?.slots.filter((x) => x.occupied).map((x) => x.itemId) || [],
    ),
  );
  const commonPool = new Map();
  for (const {
    itemId,
    artifact: { spec, stones },
    quantity,
  } of db.inventoryItems) {
    if (!(quantity > 0)) continue;
    const tier = lookup(spec);
    if (tier) {
      tier.quantity += quantity;
      tier.found = true;
      tier.rarity = Math.max(tier.rarity ?? 0, spec.rarity);
    }
    if (spec.rarity === 0 && !(stones || []).length) {
      const k = specKey(spec);
      const avail = Math.max(0, quantity - (equipped.has(itemId) ? 1 : 0));
      if (avail > 0) commonPool.set(k, (commonPool.get(k) || 0) + avail);
    }
  }
  for (const recipe of CRAFTING_FACTS.tiers) {
    const [name, level] = recipe.key.split(":");
    const tier = tiers.get(name + ":" + level);
    if (!tier) continue;
    tier.crafts = lifetime.get(tier.key);
    const previous = tier.crafts ?? 0;
    tier.odds = craftingRarityOdds(recipe, xp, previous)?.outcomes;
    const cost = nextCraftCost(recipe.key, previous, false);
    if (cost) tier.nextCost = cost.item;
    const plan = craftingPlanCost(recipe, commonPool, recipes, lifetime);
    if (plan?.ingredients > 0) tier.withIngredients = plan.total;
    if (recipe.ingredients?.length) {
      tier.ingredients = recipe.ingredients.map((i) => ({
        key: i.key,
        count: i.count,
        have: commonPool.get(i.key) || 0,
      }));
      tier.directCraftable = Math.floor(
        Math.min(...tier.ingredients.map((i) => i.have / i.count)),
      );
    }
  }
  return [...tiers.values()];
}

export function inventoryTool(backup) {
  const { artifactsDb: db, artifacts } = backup;
  const xp = artifacts?.craftingXp;
  const lifetime = savedCraftCounts(backup);
  const tiers = (source) => collection(source, xp, lifetime);
  return {
    items: inventoryReport(db),
    craftingLevel: craftingExperienceLevel(xp)?.level ?? null,
    craftingXp: xp ?? null,
    tiers: tiers(db),
    virtueTiers: db.virtueAfxDb ? tiers(db.virtueAfxDb) : [],
  };
}
