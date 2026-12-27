import { optimizeEnlightenment } from "./enlightenment.js";
import { applyEffect, effectFamilies, artifactClarity } from "./effects.js";
import { droneStats, optimizeDrones } from "./drones.js";
import { demoFarms, researchRCB } from "./farm.js";
import { catalogMap } from "./catalog.js";
import { COMPLETION_FACTS, completionProgress } from "./completion.js";
import { simplifyPlan } from "./plan-effort.js";
function factors(items, enlightenment = false) {
  const f = {
    egg: 1,
    lay: 1,
    ship: 1,
    away: 1,
    feather: 1,
    hatch: 1,
    hab: 1,
    boost: 1,
    duration: 1,
    cost: 1,
    prop: 0,
    soul: 0,
    terra: 0,
  };
  for (const a of items) {
    const clarity = enlightenment ? artifactClarity(a) : 1;
    if (enlightenment && a.id === 5) f.egg *= 1 + a.delta;
    for (const x of [a, ...a.stones]) applyEffect(f, x, clarity);
  }
  return f;
}
function value(items, goal, p, upper = false) {
  if (goal === "drones") return droneStats(items, p).score;
  if (p.enlightenment && ["prestige", "duration"].includes(goal)) return 1;
  return factorValue(factors(items, p.enlightenment), goal, p, upper);
}
function factorValue(f, goal, p, upper = false) {
  const normalEarn =
    ((f.egg *
      f.lay *
      (p.feedBoost && !p.enlightenment ? f.boost : 1) *
      (p.away ? f.away : 1) *
      (p.soulBase + f.soul)) /
      p.soulBase) *
    Math.pow((1 + p.prophecyBase + f.prop) / (1 + p.prophecyBase), p.pe) *
    (p.away ? 1 : (p.rcb + f.terra) / p.rcb);
  const earn = p.virtueMode
    ? f.egg *
      f.lay *
      (p.away ? f.away : 1) *
      (p.away ? 1 : (p.rcb + f.terra) / p.rcb)
    : normalEarn;
  if (goal === "wealth") return earn;
  if (goal === "research") return earn / f.cost;
  if (goal === "prestige") {
    // Preloads fill the available habs. A fresh multistige leg grows for a
    // fixed time, with the Monocle also boosting the Tachyon Prism.
    const prism = p.prestigeBoosts
      ? p.prestigeBoosts.prism
      : p.feedBoost && p.soulBoost;
    const population = p.multistige ? f.hatch * (prism ? f.boost : 1) : f.hab;
    return Math.pow(
      earn * f.feather * (p.soulBoost ? f.boost : 1) * population,
      0.21,
    );
  }
  if (goal === "growth")
    return f.hatch * (p.virtueMode || p.enlightenment ? 1 : f.boost);
  if (goal === "duration") return f.duration;
  if (goal === "delivery")
    return upper
      ? f.lay * f.ship
      : Math.min(p.lay * f.lay, p.ship * f.ship) / Math.min(p.lay, p.ship);
  return 1;
}
function stonePoolWithout(pool, reserved) {
  const used = new Map();
  for (const a of reserved)
    for (const s of a.stones) used.set(s.key, (used.get(s.key) || 0) + 1);
  return (pool || []).map((s) => {
    const count = Math.min(s.quantity, used.get(s.key) || 0);
    used.set(s.key, (used.get(s.key) || 0) - count);
    return { ...s, quantity: s.quantity - count };
  });
}
function stonePlan(items, goal, p) {
  const locked = (a) =>
      !!p.requiredGussets && p.droneEnlightenment && a.id === 8,
    bare = items.map((a) => ({ ...a, stones: locked(a) ? [...a.stones] : [] })),
    slots = bare.reduce((n, a) => n + (locked(a) ? 0 : a.slots), 0),
    base = value(bare, goal, p);
  if (!slots) return { items: bare, score: base };
  const byFamily = new Map();
  for (const st of stonePoolWithout(p.stonePool, items.filter(locked))) {
    const list = byFamily.get(st.id) || [];
    for (let n = 0; n < Math.min(slots, Math.floor(st.quantity)); n++)
      list.push(st);
    byFamily.set(st.id, list);
  }
  for (const [id, list] of byFamily)
    byFamily.set(id, list.sort((a, b) => b.delta - a.delta).slice(0, slots));
  const assess = (stones) =>
    value([...bare, { id: 10000, delta: 0, stones }], goal, p);
  let chosen = [],
    score = base;
  if (goal === "delivery") {
    const t = byFamily.get(effectFamilies(["lay"], 1)[0]) || [],
      q = byFamily.get(effectFamilies(["ship"], 1)[0]) || [];
    for (let nt = 0; nt <= Math.min(t.length, slots); nt++)
      for (let nq = 0; nq <= Math.min(q.length, slots - nt); nq++) {
        const stones = [...t.slice(0, nt), ...q.slice(0, nq)],
          v = assess(stones);
        if (v > score) {
          score = v;
          chosen = stones;
        }
      }
  } else {
    const ids = effectFamilies(
      goal === "growth"
        ? ["hatch"]
        : goal === "duration"
          ? ["duration"]
          : [
              "egg",
              "lay",
              ...(p.virtueMode ? [] : ["soul", "prop"]),
              p.away ? "away" : "terra",
              ...(goal === "prestige" && p.multistige ? ["hatch"] : []),
            ],
      1,
    );
    let dp = Array(slots + 1).fill(null);
    dp[0] = { factor: 1, stones: [] };
    for (const id of ids) {
      const pool = byFamily.get(id) || [],
        next = Array(slots + 1).fill(null);
      const gains = Array.from(
        { length: Math.min(slots, pool.length) + 1 },
        (_, k) => assess(pool.slice(0, k)) / base,
      );
      for (let used = 0; used <= slots; used++) {
        if (!dp[used]) continue;
        for (let k = 0; k < gains.length && used + k <= slots; k++) {
          const factor = dp[used].factor * gains[k];
          // Equal gains can differ by a few ulps across JS engines. Keep the first plan.
          if (!next[used + k] || factor > next[used + k].factor * (1 + 1e-12))
            next[used + k] = {
              factor,
              stones: [...dp[used].stones, ...pool.slice(0, k)],
            };
        }
      }
      dp = next;
    }
    for (const d of dp)
      if (d && d.factor * base > score * (1 + 1e-12)) {
        score = d.factor * base;
        chosen = d.stones;
      }
  }
  let pos = 0;
  for (const a of bare)
    if (!locked(a)) a.stones = chosen.slice(pos, (pos += a.slots));
  return { items: bare, score: value(bare, goal, p) };
}
function optimize(items, goal, p) {
  if (goal === "drones") return optimizeDrones(items, p);
  if (p.enlightenment)
    return optimizeEnlightenment(items, goal, p, factors, value, factorValue);
  // A fresh leg ignores the current population. A Gusset can still hold
  // useful stones, but its capacity contributes nothing to multistige.
  const multi = goal === "prestige" && p.multistige;
  if (multi) p = { ...p, requiredGussets: null };
  const available = items;
  const deflectors = items.filter((a) => a.id === 26);
  p = {
    ...p,
    required:
      ["delivery", "growth", "duration"].includes(goal) &&
      !!p.required &&
      deflectors.length > 0,
  };
  if (p.required) {
    const strongest = Math.max(...deflectors.map((a) => a.delta));
    items = items.filter((a) => a.id !== 26 || a.delta === strongest);
  }
  if (p.requiredGussets) {
    const valid = new Set(p.requiredGussets.map((a) => a.uid));
    items = items.filter((a) => a.id !== 8 || valid.has(a.uid));
  }
  const distinct = new Map();
  for (const a of items) {
    const key =
      a.key +
      (p.resocket && !(p.requiredGussets && p.droneEnlightenment && a.id === 8)
        ? ""
        : ":" +
          a.stones
            .map((s) => s.key)
            .sort()
            .join(","));
    if (!distinct.has(key)) distinct.set(key, a);
  }
  items = [...distinct.values()];
  if (p.resocket) {
    const relevant = new Set(
      effectFamilies(
        goal === "growth"
          ? ["hatch", "boost"]
          : goal === "duration"
            ? []
            : goal === "delivery"
              ? ["lay", "ship"]
              : [
                  "egg",
                  "prop",
                  "lay",
                  ...(p.feedBoost || (goal === "prestige" && p.soulBoost)
                    ? ["boost"]
                    : []),
                  p.away ? "away" : "terra",
                  ...(goal === "research" ? ["cost"] : []),
                  ...(goal === "prestige"
                    ? ["feather", p.multistige ? "hatch" : "hab"]
                    : []),
                ],
      ),
    );
    if (p.required) relevant.add(26);
    if (p.requiredGussets) relevant.add(8);
    // Within one family, more intrinsic effect and more sockets dominate.
    const rel = items
      .filter((a) => relevant.has(a.id))
      .filter(
        (a) =>
          (p.requiredGussets && p.droneEnlightenment && a.id === 8) ||
          !items.some(
            (b) =>
              b.id === a.id &&
              b !== a &&
              b.slots >= a.slots &&
              value([{ ...b, stones: [] }], goal, p, true) >=
                value([{ ...a, stones: [] }], goal, p, true) &&
              (b.slots > a.slots ||
                value([{ ...b, stones: [] }], goal, p, true) >
                  value([{ ...a, stones: [] }], goal, p, true)),
          ),
      );
    const fillers = new Map();
    for (const a of items.filter((artifact) => !relevant.has(artifact.id)))
      if (!fillers.has(a.id) || a.slots > fillers.get(a.id).slots)
        fillers.set(a.id, a);
    items = [
      ...rel,
      ...[...fillers.values()]
        .sort((a, b) => b.slots - a.slots)
        .slice(0, p.slots),
    ];
  }
  if (!p.resocket) {
    const vector = (a) => {
      const f = factors([a]);
      const v =
        goal === "growth"
          ? [f.hatch, f.boost]
          : goal === "duration"
            ? [f.duration]
            : goal === "delivery"
              ? [f.lay, f.ship]
              : [
                  f.egg,
                  f.lay,
                  f.prop,
                  f.soul,
                  p.away ? f.away : f.terra,
                  ...(p.feedBoost || (goal === "prestige" && p.soulBoost)
                    ? [f.boost]
                    : []),
                  ...(goal === "prestige"
                    ? [f.feather, p.multistige ? f.hatch : f.hab]
                    : []),
                  ...(goal === "research" ? [1 / f.cost] : []),
                ];
      if (p.required) v.push(a.id === 26 ? 1 : 0);
      if (p.requiredGussets) v.push(a.id === 8 ? 1 : 0);
      return v;
    };
    const entries = items.map((a) => ({ a, v: vector(a) }));
    const nondominated = entries.filter(
      ({ a, v }) =>
        !entries.some(
          (b) =>
            b.a.id === a.id &&
            b.a !== a &&
            b.v.every((x, i) => x >= v[i]) &&
            b.v.some((x, i) => x > v[i]),
        ),
    );
    const signatures = new Map();
    items = [];
    for (const { a, v } of nondominated) {
      const sig = JSON.stringify(v),
        families = signatures.get(sig) || new Set();
      if (families.size < p.slots && !families.has(a.id)) {
        items.push(a);
        families.add(a.id);
        signatures.set(sig, families);
      }
    }
  }
  const evaluation = (set) =>
    p.resocket
      ? stonePlan(set, goal, p)
      : { items: set, score: value(set, goal, p) };
  const n = p.slots,
    sorted = items
      .map((a) => ({
        a,
        b: p.resocket
          ? goal === "delivery"
            ? (() => {
                const f = factors([a]);
                const max = (id) =>
                  1 +
                  Math.max(
                    0,
                    ...(p.stonePool || [])
                      .filter((s) => s.id === id && s.quantity > 0)
                      .map((s) => s.delta),
                  );
                return f.lay * f.ship * Math.max(max(1), max(36)) ** a.slots;
              })()
            : stonePlan([a], goal, p).score
          : value([a], goal, p, true),
      }))
      .sort((a, b) => b.b - a.b || b.a.slots - a.a.slots);
  // An individual factor product bounds every combination: additive prophecy,
  // soul and running-chicken contributions have diminishing relative returns.
  let best = [],
    score = 0,
    visited = 0;
  function walk(start, set, product, families) {
    const left = n - set.length;
    if (!left) {
      visited++;
      const r = evaluation(set);
      if (r.score > score) {
        score = r.score;
        best = [...r.items];
      }
      return;
    }
    let bound = product;
    for (let k = 0; k < left; k++) bound *= sorted[start + k]?.b || 1;
    if (bound <= score * (1 + 1e-12)) return;
    let extended = false;
    for (let i = start; i < sorted.length; i++) {
      let optimistic = product;
      for (let k = 0; k < left; k++) optimistic *= sorted[i + k]?.b || 1;
      if (optimistic <= score * (1 + 1e-12)) break;
      const { a, b } = sorted[i];
      if (families.has(a.id)) continue;
      extended = true;
      families.add(a.id);
      set.push(a);
      walk(i + 1, set, product * b, families);
      set.pop();
      families.delete(a.id);
    }
    if (!extended && set.length) {
      const r = evaluation(set);
      if (r.score > score) {
        score = r.score;
        best = [...r.items];
      }
    }
  }
  const requiredFamilies = [
    ...(p.requiredGussets ? [8] : []),
    ...(p.required ? [26] : []),
  ];
  function seed(index, set, product) {
    if (index === requiredFamilies.length) {
      walk(0, set, product, new Set(requiredFamilies));
      return;
    }
    if (set.length >= n) return;
    for (const { a, b } of sorted.filter(
      (x) => x.a.id === requiredFamilies[index],
    ))
      seed(index + 1, [...set, a], product * b);
  }
  seed(0, [], 1);
  // Socket carriers can help without an intrinsic effect. Keep them only when
  // the finished configuration improves the goal; never remove required gear.
  score = value(best, goal, p);
  for (let i = best.length - 1; i >= 0; i--) {
    if (requiredFamilies.includes(best[i].id)) continue;
    const remaining = best.filter((_, index) => index !== i),
      without = value(remaining, goal, p);
    if (without >= score * (1 - 1e-12)) {
      best = remaining;
      score = without;
    }
  }
  // Prefer a Gusset-free leg whenever other carriers can match the score.
  let candidates = available;
  if (multi) {
    const withoutGussets = available.filter((a) => a.id !== 8);
    if (best.some((a) => a.id === 8)) {
      const alternative = optimize(withoutGussets, goal, p);
      if (alternative.score >= score * (1 - 1e-12)) return alternative;
    } else candidates = withoutGussets;
  }
  return simplifyPlan(
    { items: best, score, visited },
    candidates,
    goal,
    p,
    value,
    stonePlan,
  );
}
function demoProfile() {
  const picks = [
    [6, 3, 2],
    [12, 2, 3],
    [10, 2, 0],
    [11, 3, 0],
    [0, 3, 2],
    [7, 3, 0],
    [23, 3, 2],
    [24, 3, 1],
    [27, 3, 1],
    [9, 3, 2],
    [28, 3, 0],
    [8, 3, 2],
    [26, 2, 0],
    [21, 3, 1],
  ];
  const p = {
    farms: demoFarms(),
    fuelTanks: {
      normal: {
        capacity: 100e12,
        total: 31.999999999999e12,
        fuels: [
          { egg: 9, name: "Tachyon", amount: 1.999999999999e12, limit: 2e12 },
          { egg: 11, name: "Dilithium", amount: 12e12, limit: null },
          { egg: 14, name: "Antimatter", amount: 12e12, limit: null },
          { egg: 15, name: "Dark Matter", amount: 6e12, limit: null },
        ],
      },
      virtue: null,
    },
    epic: COMPLETION_FACTS.epic
      .filter(({ id }) =>
        [
          "epic_multiplier",
          "epic_egg_laying",
          "epic_internal_incubators",
          "int_hatch_calm",
        ].includes(id),
      )
      .map(({ id, max }) => ({ id, level: max })),
    collectibles: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 },
    gold: 3245000,
    prestiges: 1842,
    currentFarm: 0,
    stonePool: [
      { ...catalogMap.get("39:1:0"), quantity: 4 },
      { ...catalogMap.get("34:2:0"), quantity: 4 },
      { ...catalogMap.get("37:2:0"), quantity: 3 },
      { ...catalogMap.get("32:2:0"), quantity: 4 },
      { ...catalogMap.get("33:2:0"), quantity: 6 },
      { ...catalogMap.get("38:2:0"), quantity: 6 },
      { ...catalogMap.get("31:2:0"), quantity: 8 },
      { ...catalogMap.get("1:2:0"), quantity: 6 },
      { ...catalogMap.get("36:2:0"), quantity: 6 },
    ],
    name: "The sample farm",
    te: 0,
    pe: 85,
    se: 2.4e17,
    slots: 4,
    soulBase: 1.5,
    prophecyBase: 0.1,
    synced: 0,
    demo: true,
    items: picks
      .map((s, i) => ({
        ...catalogMap.get(s.join(":")),
        uid: "demo" + i,
        quantity: 1,
        stones:
          i === 0
            ? [catalogMap.get("32:2:0"), catalogMap.get("34:2:0")]
            : i === 1
              ? [
                  catalogMap.get("39:1:0"),
                  catalogMap.get("39:1:0"),
                  catalogMap.get("37:2:0"),
                ]
              : [],
      }))
      .filter((a) => a.key),
  };
  p.rcb = researchRCB(p.farms[0], p.epic);
  const sample = {
    game: {
      eggMedalLevel: Array(18).fill(4).concat(0),
      epicResearch: p.epic,
      eggsOfProphecy: p.pe,
    },
    artifactsDb: { missionProgress: [{ ship: 10, points: 180, level: 3 }] },
    contracts: { archive: [], contracts: [] },
    virtue: { eovEarned: [0, 0, 0, 0, 0] },
  };
  const stones = p.stonePool.map((s) => ({
    key: s.key,
    domain: "normal",
    free: s.quantity,
    slotted: 0,
  }));
  p.completion = completionProgress(sample, p.items, stones);
  return p;
}

export { factors, value, stonePoolWithout, stonePlan, optimize, demoProfile };
