import { newStones, stoneSettingCost } from "./stone-setting.js";

export function stoneChanges(before, after) {
  return (
    Math.max(before.length, after.length) -
    (after.length - newStones(before, after).length)
  );
}

// A plan names physical inventory copies. A matching tier/rarity alone does not
// mean the recommendation can use the equipped copy's stones for free.
export function planEffort(items, available, equipped) {
  let swaps = 0,
    changes = 0,
    cost = 0;
  for (const a of items) {
    const original = available.find((b) => b.uid === a.uid);
    if (!original) return [Infinity, Infinity, Infinity];
    if (!equipped.some((b) => b.uid === a.uid)) swaps++;
    changes += stoneChanges(original.stones, a.stones);
    for (const s of newStones(original.stones, a.stones))
      cost += stoneSettingCost(a, s) ?? Infinity;
  }
  return [
    swaps + changes + Math.max(0, equipped.length - items.length),
    cost,
    changes,
  ];
}
const better = (a, b) => {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return false;
};

// Assign a required stone multiset to owned copies. Counts are memoized across
// at most four hosts; socket order is irrelevant. Extra existing stones may
// stay, but the total pool still limits every stone used by the finished set.
function placeStones(hosts, required, available, p) {
  const equippedIds = new Set(p.equipped.map((a) => a.uid));
  const types = [...new Map(required.map((s) => [s.key, s])).values()];
  const need = types.map((s) => required.filter((x) => x.key === s.key).length);
  const stock = types.map((s) =>
    (p.stonePool || [])
      .filter((x) => x.key === s.key)
      .reduce((n, x) => n + Math.floor(x.quantity), 0),
  );
  const zero = types.map(() => 0);
  let states = new Map([
    [zero.join(","), { counts: zero, items: [], rank: [0, 0, 0] }],
  ]);
  for (const host of hosts) {
    const choices = new Map();
    for (const original of available.filter(
      (a) => a.key === host.key && a.domain === host.domain,
    )) {
      const oldExtras = original.stones.filter(
        (s) => !types.some((t) => t.key === s.key),
      );
      const counts = zero.slice();
      function layouts(index, stones) {
        if (index < types.length) {
          const limit = Math.min(original.slots - stones.length, stock[index]);
          for (let count = 0; count <= limit; count++) {
            counts[index] = count;
            layouts(index + 1, [...stones, ...Array(count).fill(types[index])]);
          }
          return;
        }
        const item = {
          ...original,
          stones: [
            ...stones,
            ...oldExtras.slice(0, original.slots - stones.length),
          ],
        };
        const changes = stoneChanges(original.stones, item.stones);
        const cost = newStones(original.stones, item.stones).reduce(
          (n, s) => n + (stoneSettingCost(item, s) ?? Infinity),
          0,
        );
        const rank = [
          changes + (equippedIds.has(original.uid) ? 0 : 1),
          cost,
          changes,
        ];
        const key = counts.join(",");
        if (!choices.has(key) || better(rank, choices.get(key).rank))
          choices.set(key, { counts: counts.slice(), item, rank });
      }
      layouts(0, []);
    }
    const next = new Map();
    for (const state of states.values())
      for (const choice of choices.values()) {
        const counts = state.counts.map((n, i) => n + choice.counts[i]);
        if (counts.some((n, i) => n > stock[i])) continue;
        const rank = state.rank.map((n, i) => n + choice.rank[i]);
        const key = counts.join(",");
        if (!next.has(key) || better(rank, next.get(key).rank))
          next.set(key, { counts, rank, items: [...state.items, choice.item] });
      }
    states = next;
  }
  let best = null;
  for (const state of states.values())
    if (
      state.counts.every((n, i) => n >= need[i]) &&
      (!best || better(state.rank, best.rank))
    )
      best = state;
  return best?.items || null;
}

// Preserve the maximum score. First settle physical copies and stone placement,
// then revisit dominated tiers and surplus stones against the delivery cap.
// This pass only runs when the farm's currently equipped set is known.
export function simplifyPlan(result, available, goal, p, value, stonePlan) {
  if (!p.resocket || !p.equipped || p.enlightenment || p.droneEnlightenment)
    return result;
  const target = result.score * (1 - 1e-12);
  const allowedGussets =
    p.requiredGussets && new Set(p.requiredGussets.map((a) => a.uid));
  const strongestDeflector = Math.max(
    ...available.filter((a) => a.id === 26).map((a) => a.delta),
  );
  const allowed = available.filter(
    (a) =>
      (!allowedGussets || a.id !== 8 || allowedGussets.has(a.uid)) &&
      (!p.required || a.id !== 26 || a.delta === strongestDeflector),
  );
  const allowedIds = new Set(allowed.map((a) => a.uid));
  const placements = new Map();
  let best = result.items;
  let rank = planEffort(best, available, p.equipped);
  const accepts = (items) => value(items, goal, p) >= target;
  function consider(items) {
    if (!items || !accepts(items)) return;
    const effort = planEffort(items, available, p.equipped);
    if (better(effort, rank)) {
      best = items;
      rank = effort;
    }
  }
  function place(hosts, stones) {
    if (stones.length > hosts.reduce((n, a) => n + a.slots, 0)) return;
    const bare = hosts.map((a) => ({ ...a, stones: [] }));
    if (!accepts([...bare, { id: 10000, delta: 0, stones }])) return;
    const key =
      hosts
        .map((a) => a.key + ":" + a.domain)
        .sort()
        .join(";") +
      "|" +
      stones
        .map((s) => s.key)
        .sort()
        .join(",");
    if (!placements.has(key))
      placements.set(key, placeStones(hosts, stones, allowed, p));
    consider(placements.get(key));
  }
  place(
    best,
    best.flatMap((a) => a.stones),
  );
  const variants = [
    ...new Map(allowed.map((a) => [a.key + ":" + a.domain, a])).values(),
  ];
  const legal = (items) =>
    items.length <= p.slots &&
    items.every((a) => allowedIds.has(a.uid)) &&
    new Set(items.map((a) => a.id)).size === items.length &&
    (!p.required || items.some((a) => a.id === 26)) &&
    (!allowedGussets ||
      items.some((a) => a.id === 8 && allowedGussets.has(a.uid)));
  if (legal(p.equipped)) consider(p.equipped);
  if (rank[0] === 0 && rank[1] === 0)
    return { ...result, items: best, score: value(best, goal, p) };
  // Every accepted step strictly reduces integer changes or GE. Search from the
  // latest plan so a cheaper carrier can make another simplification possible.
  let previous;
  do {
    previous = best;
    const stones = previous.flatMap((a) => a.stones);
    for (let i = 0; i < previous.length; i++) {
      const without = previous.filter((_, j) => i !== j);
      if (legal(without)) {
        consider(without);
        place(without, stones);
      }
      for (const a of variants) {
        const hosts = [...without, a];
        if (!legal(hosts)) continue;
        place(hosts, stones);
        const maximum = stonePlan(hosts, goal, p);
        if (maximum.score >= target)
          place(
            hosts,
            maximum.items.flatMap((x) => x.stones),
          );
      }
    }
    for (const a of p.equipped) {
      const hosts = [...previous, a];
      if (legal(hosts)) {
        consider(hosts);
        place(hosts, stones);
      }
    }
    // A lower tier or fewer stones can still reach the same limiting rate.
    // Trying them also preserves pre-existing stones that the maximum's greedy
    // per-family stone pool would otherwise replace with stronger ones.
    for (let i = 0; i < stones.length; i++) {
      const without = stones.filter((_, j) => i !== j);
      place(previous, without);
      for (const s of p.stonePool || [])
        if (
          s.quantity > 0 &&
          s.id === stones[i].id &&
          s.delta < stones[i].delta
        )
          place(previous, [...without, s]);
    }
  } while (best !== previous);
  return { ...result, items: best, score: value(best, goal, p) };
}
