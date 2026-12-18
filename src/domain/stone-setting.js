import facts from "../data/stone-setting-facts.json" with { type: "json" };

// Original, rarity-specific prices; crafting-count and sale discounts do not apply.
// wasmegg artifact-sandbox/src/lib/misc.ts: floor(host * .05 + stone * .1).
export function stoneSettingCost(artifact, stone) {
  const host = facts.prices[artifact?.key],
    gem = facts.prices[stone?.key];
  return Number.isFinite(host) && Number.isFinite(gem)
    ? Math.floor(host * 0.05 + gem * 0.1)
    : null;
}

// Stone order within an artifact does not matter. Retaining a stone costs nothing.
export function newStones(before, after) {
  const counts = new Map();
  for (const stone of before)
    counts.set(stone.key, (counts.get(stone.key) || 0) + 1);
  return after.filter((stone) => {
    const count = counts.get(stone.key) || 0;
    if (count) {
      counts.set(stone.key, count - 1);
      return false;
    }
    return true;
  });
}
export function stoneSettingPlan(recommended, available, equipped = []) {
  let total = 0,
    insertions = 0;
  const cards = recommended.map((artifact) => {
    const original =
      available.find((a) => a.uid === artifact.uid) ||
      equipped.find((a) => a.uid === artifact.uid);
    if (!original) {
      total = null;
      return { cost: null, insertions: null };
    }
    const added = newStones(original.stones, artifact.stones);
    const fees = added.map((stone) => stoneSettingCost(artifact, stone));
    const cost = fees.every(Number.isFinite)
      ? fees.reduce((sum, fee) => sum + fee, 0)
      : null;
    if (total !== null) total = cost === null ? null : total + cost;
    insertions += added.length;
    return { cost, insertions: added.length };
  });
  return { total, insertions, cards };
}
