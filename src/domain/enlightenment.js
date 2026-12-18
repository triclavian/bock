import { effectOf, effectFamilies } from "./effects.js";

// Exact branch-and-bound across artifact families. Each host retains a Pareto
// frontier per scarce-stone budget; the search combines those configurations.
// Abundant stones need no budget dimension (at most 12 sockets can be used).
export function optimizeEnlightenment(
  inventory,
  goal,
  p,
  getFactors,
  score,
  scoreFactors,
) {
  const required = new Set([
    ...(p.requiredGussets ? [8] : []),
    ...(p.required && inventory.some((a) => a.id === 26) ? [26] : []),
  ]);
  if (["prestige", "duration"].includes(goal)) {
    const items = p.requiredGussets?.slice(0, 1) || [];
    return { items, score: 1, visited: 0 };
  }
  const dimensions =
    goal === "growth"
      ? ["hatch"]
      : goal === "delivery"
        ? ["lay", "ship"]
        : [
            "egg",
            "lay",
            "prop",
            "soul",
            p.away ? "away" : "terra",
            ...(goal === "research" ? ["cost"] : []),
          ];
  const relevant = new Set(effectFamilies(dimensions));
  relevant.add(5); // The Light is also a carrier that needs no clarity.
  for (const id of required) relevant.add(id);
  let items = inventory.filter(
    (a) =>
      a.id !== 8 ||
      !p.requiredGussets ||
      p.requiredGussets.some((g) => g.uid === a.uid),
  );
  const locked = (a) => p.resocket && required.has(8) && a.id === 8;
  if (p.resocket) {
    const strength = (a) =>
      relevant.has(a.id)
        ? effectOf(a)?.dimension === "cost"
          ? -a.delta
          : a.delta
        : 0;
    items = items.filter(
      (a) =>
        locked(a) ||
        !items.some(
          (b) =>
            b !== a &&
            b.id === a.id &&
            !locked(b) &&
            b.slots >= a.slots &&
            strength(b) >= strength(a) &&
            (b.slots > a.slots || strength(b) > strength(a)),
        ),
    );
    const fillers = new Map();
    for (const a of items.filter((x) => !relevant.has(x.id) && x.slots > 0))
      if (!fillers.has(a.id) || a.slots > fillers.get(a.id).slots)
        fillers.set(a.id, a);
    const carriers = [...fillers.values()]
      .sort((a, b) => b.slots - a.slots)
      .slice(0, p.slots);
    items = items.filter((a) => relevant.has(a.id)).concat(carriers);
  }
  const maxSockets = p.slots * Math.max(0, ...items.map((a) => a.slots));
  const stoneFamilies = new Set(effectFamilies(dimensions, 1));
  stoneFamilies.add(40);
  const stock = new Map();
  for (const s of p.stonePool || []) {
    if (!stoneFamilies.has(s.id) || !(s.quantity >= 1)) continue;
    const previous = stock.get(s.key);
    stock.set(s.key, {
      ...s,
      quantity: Math.min(
        maxSockets,
        (previous?.quantity || 0) + Math.floor(s.quantity),
      ),
    });
  }
  const pool = [...stock.values()].filter(
    (s) =>
      ![...stock.values()].some(
        (t) => t.id === s.id && t.delta > s.delta && t.quantity >= maxSockets,
      ),
  );
  const scarce = p.resocket ? pool.filter((s) => s.quantity < maxSockets) : [];
  const indices = new Map(scarce.map((s, i) => [s.key, i]));
  const limits = scarce.map((s) => s.quantity);
  const neutral =
    goal === "delivery" ? [1, 1] : goal === "growth" ? [1] : [1, 0, 0, 0];
  const vector = (a) => {
    const f = getFactors([a], true);
    if (goal === "growth") return [f.hatch];
    if (goal === "delivery") return [f.lay, f.ship];
    return [
      (f.egg * f.lay * (p.away ? f.away : 1)) /
        (goal === "research" ? f.cost : 1),
      f.soul,
      p.pe > 0 ? f.prop : 0,
      p.away ? 0 : f.terra,
    ];
  };
  const dominates = (a, b) =>
    a.every((v, i) => v >= b[i] - 1e-12 * Math.max(1, Math.abs(b[i])));
  function retain(map, key, candidate) {
    const frontier = map.get(key) || [];
    if (frontier.some((s) => dominates(s.vector, candidate.vector))) return;
    map.set(
      key,
      frontier
        .filter((s) => !dominates(candidate.vector, s.vector))
        .concat(candidate),
    );
  }
  function options(a) {
    const result = new Map();
    const initial = p.resocket
      ? locked(a)
        ? [...a.stones]
        : []
      : [...a.stones];
    const costs = Array(scarce.length).fill(0);
    for (const s of initial)
      if (indices.has(s.key)) costs[indices.get(s.key)]++;
    function emit(stones) {
      if (costs.some((n, i) => n > limits[i])) return;
      const item = { ...a, stones: [...stones] };
      retain(result, costs.join(","), {
        item,
        costs: [...costs],
        vector: vector(item),
      });
    }
    if (!p.resocket) emit(initial);
    else {
      const stones = [...initial];
      function assign(start) {
        emit(stones);
        if (stones.length >= a.slots) return;
        for (let i = start; i < pool.length; i++) {
          const s = pool[i],
            idx = indices.get(s.key);
          if (stones.filter((x) => x.key === s.key).length >= s.quantity)
            continue;
          if (idx !== undefined && costs[idx] >= limits[idx]) continue;
          stones.push(s);
          if (idx !== undefined) costs[idx]++;
          assign(i);
          if (idx !== undefined) costs[idx]--;
          stones.pop();
        }
      }
      assign(0);
    }
    return [...result.values()].flat();
  }
  const groups = new Map();
  for (const a of items) {
    if (!groups.has(a.id)) groups.set(a.id, new Map());
    for (const option of options(a))
      retain(groups.get(a.id), option.costs.join(","), option);
  }
  const baseFactors = getFactors([]);
  const vectorScore = (v) =>
    scoreFactors(
      {
        ...baseFactors,
        ...(goal === "growth"
          ? { hatch: v[0] }
          : goal === "delivery"
            ? { lay: v[0], ship: v[1] }
            : { egg: v[0], soul: v[1], prop: v[2], terra: v[3] }),
      },
      goal,
      p,
    );
  const combine = (a, b) =>
    a.map((n, i) =>
      goal !== "growth" && goal !== "delivery" && i > 0 ? n + b[i] : n * b[i],
    );
  // Strong families first establish an incumbent early. Optimistic suffix
  // bounds ignore stone budgets and combine each dimension independently;
  // they can overestimate, but can never prune an achievable improvement.
  const ordered = [...groups]
    .map(([id, frontiers]) => ({
      id,
      choices: [...frontiers.values()]
        .flat()
        .sort((a, b) => vectorScore(b.vector) - vectorScore(a.vector)),
    }))
    .sort(
      (a, b) =>
        Number(required.has(b.id)) - Number(required.has(a.id)) ||
        vectorScore(b.choices[0]?.vector || neutral) -
          vectorScore(a.choices[0]?.vector || neutral),
    );
  const bounds = ordered.map((_, index) =>
    Array.from({ length: p.slots + 1 }, (_value, slots) =>
      neutral.map((n, dimension) => {
        const values = ordered
          .slice(index)
          .map(({ choices }) =>
            Math.max(n, ...choices.map((option) => option.vector[dimension])),
          )
          .sort((a, b) => b - a)
          .slice(0, slots);
        return values.reduce(
          (total, value) =>
            goal !== "growth" && goal !== "delivery" && dimension > 0
              ? total + value
              : total * value,
          n,
        );
      }),
    ),
  );
  // Earnings gains have diminishing returns in the additive dimensions.
  // Multiplying each family's best standalone gain is another safe bound,
  // tighter than independently maximizing incompatible socket effects.
  const gainBounds = ordered.map((_, index) => {
    const gains = ordered
      .slice(index)
      .map(({ choices }) =>
        Math.max(1, ...choices.map((option) => vectorScore(option.vector))),
      )
      .sort((a, b) => b - a);
    return Array.from({ length: p.slots + 1 }, (_value, slots) =>
      gains.slice(0, slots).reduce((n, gain) => n * gain, 1),
    );
  });
  const canImprove = (v, index, slots) =>
    index < ordered.length &&
    Math.min(
      vectorScore(combine(v, bounds[index][slots])),
      goal === "delivery"
        ? Infinity
        : vectorScore(v) * gainBounds[index][slots],
    ) >
      bestScore * (1 + 1e-12);
  let visited = 0;
  let best = [],
    bestScore = -Infinity;
  function consider(state) {
    if ([...required].some((id) => !state.items.some((a) => a.id === id)))
      return;
    const candidate = vectorScore(state.vector);
    if (bestScore === -Infinity || candidate > bestScore * (1 + 1e-12)) {
      best = state.items;
      bestScore = candidate;
    }
  }
  function search(index, state) {
    consider(state);
    const slots = p.slots - state.items.length;
    if (!slots || !canImprove(state.vector, index, slots)) return;
    if (slots > 1 && goal !== "delivery") {
      const current = vectorScore(state.vector);
      const gains = ordered
        .slice(index)
        .map(({ choices }) => {
          let gain = 1;
          for (const option of choices) {
            if (option.costs.some((n, i) => n + state.costs[i] > limits[i]))
              continue;
            gain = Math.max(
              gain,
              vectorScore(combine(state.vector, option.vector)) / current,
            );
          }
          return gain;
        })
        .sort((a, b) => b - a);
      if (
        gains.slice(0, slots).reduce((n, gain) => n * gain, current) <=
        bestScore * (1 + 1e-12)
      )
        return;
    }
    const { id, choices } = ordered[index];
    for (const option of choices) {
      const costs = state.costs.map((n, i) => n + option.costs[i]);
      if (costs.some((n, i) => n > limits[i])) continue;
      visited++;
      search(index + 1, {
        items: state.items.concat(option.item),
        costs,
        vector: combine(state.vector, option.vector),
      });
    }
    if (!required.has(id)) search(index + 1, state);
  }
  search(0, {
    items: [],
    costs: Array(scarce.length).fill(0),
    vector: neutral,
  });
  for (let i = best.length - 1; i >= 0; i--) {
    if (required.has(best[i].id)) continue;
    const without = best.filter((_, j) => j !== i),
      candidate = score(without, goal, p);
    if (candidate >= bestScore * (1 - 1e-12)) {
      best = without;
      bestScore = candidate;
    }
  }
  return { items: best, score: score(best, goal, p), visited };
}
