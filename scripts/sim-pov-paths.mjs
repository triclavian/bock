// Seeded coupled drop + craft + calendar replay simulator for PoV sample paths.
// Usage:
//   node scripts/sim-pov-paths.mjs [--trials 200] [--seed 20260000]
//   node scripts/sim-pov-paths.mjs --compare /path/to/other-pov-paths.mjs [--trials 200]
import path from "node:path";
import { fileURLToPath } from "node:url";
import { povPaths as currentPaths } from "../src/guides/content/pov-paths.js";
import { runCoupledTrial } from "../src/domain/pov-sim.js";

export { runCoupledTrial };

function pct(arr, q) {
  const sorted = [...arr].sort((a, b) => a - b);
  if (q === 0.5 && sorted.length % 2 === 0)
    return (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
}

const configs = [
  { craftLevel: 23, priorCrafts: 75, time2x: true },
  { craftLevel: 30, priorCrafts: 350, time2x: true },
  { craftLevel: 23, priorCrafts: 75, time2x: true },
];

function evaluateSuite(label, paths, trials, baseSeed) {
  console.log(
    `\n==================== ${label} (${trials} seeded coupled trials, baseSeed=${baseSeed}) ====================`,
  );
  const summary = [];
  for (let idx = 0; idx < 3; idx++) {
    const p = paths[idx];
    const cfg = configs[idx];
    const days = [];
    const metCounts = p.rows.map((r) => ({
      stage: `${r.from}->${r.to}`,
      e: 0,
      d: 0,
      b: 0,
    }));
    for (let t = 0; t < trials; t++) {
      const res = runCoupledTrial(p, idx, {
        ...cfg,
        seed: baseSeed + t,
      });
      days.push(res.totalDays);
      res.stageMet.forEach((m, i) => {
        if (m.earningsOk) metCounts[i].e++;
        if (m.deliveryOk) metCounts[i].d++;
        if (m.bothOk) metCounts[i].b++;
      });
    }
    summary.push({
      path: p.title,
      shifts: p.shifts,
      p25: +pct(days, 0.25).toFixed(1),
      median: +pct(days, 0.5).toFixed(1),
      p75: +pct(days, 0.75).toFixed(1),
      finalJointPct: +((100 * metCounts.at(-1).b) / trials).toFixed(1),
    });
    console.log(
      `\n${p.title} (CL${cfg.craftLevel}, prior=${cfg.priorCrafts}, 2x-timed=${cfg.time2x}): P25=${pct(days, 0.25).toFixed(1)}d | Median=${pct(days, 0.5).toFixed(1)}d | P75=${pct(days, 0.75).toFixed(1)}d`,
    );
    console.table(
      metCounts.map((m) => ({
        stage: m.stage,
        "earn>=listed": ((100 * m.e) / trials).toFixed(1) + "%",
        "deliv>=listed": ((100 * m.d) / trials).toFixed(1) + "%",
        "both>=listed": ((100 * m.b) / trials).toFixed(1) + "%",
      })),
    );
  }
  return summary;
}

// Pick an observed, equipable set. Favor common artifact tiers and rarities,
// breaking ties with the frequency of the complete socket layout.
function representativeSet(sets) {
  if (!sets.length) return undefined;
  const artifacts = new Map();
  const layouts = new Map();
  const layout = ([key, ...stones]) => [key, ...stones.sort()].join("/");
  for (const set of sets) {
    for (const piece of set) {
      artifacts.set(piece[0], (artifacts.get(piece[0]) ?? 0) + 1);
      const key = layout(piece);
      layouts.set(key, (layouts.get(key) ?? 0) + 1);
    }
  }
  let best;
  let bestPieces = -1;
  let bestLayout = -1;
  for (const set of sets) {
    const pieces = set.reduce((n, p) => n + artifacts.get(p[0]), 0);
    const sockets = set.reduce((n, p) => n + layouts.get(layout(p)), 0);
    if (
      pieces > bestPieces ||
      (pieces === bestPieces && sockets > bestLayout)
    ) {
      best = set;
      bestPieces = pieces;
      bestLayout = sockets;
    }
  }
  return best;
}

export function summarizeRoute(results) {
  const sorted = [...results].sort((a, b) => a.totalDays - b.totalDays);
  const middle = sorted.slice(
    Math.floor(sorted.length / 4),
    Math.max(1, Math.ceil((sorted.length * 3) / 4)),
  );
  return {
    rows: sorted[0].rows.map((_, i) => {
      const sample = middle.map((r) => r.rows[i]);
      const days = sorted.map((r) => r.rows[i].day).sort((a, b) => a - b);
      const median =
        (days[Math.floor((days.length - 1) / 2)] +
          days[Math.floor(days.length / 2)]) /
        2;
      return {
        day: Number(median.toFixed(2)),
        ...Object.fromEntries(
          ["equip", "gear", "next"]
            .map((key) => [
              key,
              representativeSet(sample.map((r) => r[key]).filter(Boolean)),
            ])
            .filter(([, set]) => set),
        ),
      };
    }),
  };
}

function guideSummaries(trials, baseSeed) {
  return currentPaths.map((route, i) =>
    summarizeRoute(
      Array.from({ length: trials }, (_, offset) =>
        runCoupledTrial(route, i, {
          ...configs[i],
          seed: baseSeed + offset,
          record: true,
        }),
      ),
    ),
  );
}

function workedExamples(trials, baseSeed) {
  return currentPaths.map((route, i) => {
    const results = Array.from({ length: trials }, (_, offset) => {
      const seed = baseSeed + offset;
      const { totalDays, rows } = runCoupledTrial(route, i, {
        ...configs[i],
        seed,
        record: true,
        recordLaunches: true,
      });
      return { seed, totalDays, rows };
    }).sort((a, b) => a.totalDays - b.totalDays);
    const { seed, rows } = results[Math.floor(trials / 2)];
    return { seed, rows };
  });
}

async function main(args) {
  const trialsArg = args.includes("--trials")
    ? Number(args[args.indexOf("--trials") + 1])
    : 200;
  const seedArg = args.includes("--seed")
    ? Number(args[args.indexOf("--seed") + 1])
    : 20260000;
  const compareIdx = args.indexOf("--compare");
  if (args.includes("--worked-examples")) {
    console.log(JSON.stringify(workedExamples(trialsArg, seedArg), null, 2));
  } else if (args.includes("--guide-summaries")) {
    console.log(JSON.stringify(guideSummaries(trialsArg, seedArg), null, 2));
  } else if (compareIdx >= 0) {
    const { povPaths: otherPaths } = await import(args[compareIdx + 1]);
    const oldSum = evaluateSuite("BASELINE", otherPaths, trialsArg, seedArg);
    const newSum = evaluateSuite("CANDIDATE", currentPaths, trialsArg, seedArg);
    console.log(
      "\n==================== SIDE-BY-SIDE COUPLED MEDIAN COMPARISON ====================",
    );
    console.table(
      newSum.map((n, i) => ({
        path: n.path,
        shifts: `${oldSum[i].shifts} -> ${n.shifts}`,
        oldP25: oldSum[i].p25,
        newP25: n.p25,
        oldMedian: oldSum[i].median,
        newMedian: n.median,
        deltaDays: +(n.median - oldSum[i].median).toFixed(1),
        oldP75: oldSum[i].p75,
        newP75: n.p75,
        oldFinalJoint: oldSum[i].finalJointPct + "%",
        newFinalJoint: n.finalJointPct + "%",
      })),
    );
  } else {
    evaluateSuite("CURRENT PATHS", currentPaths, trialsArg, seedArg);
  }
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await main(process.argv.slice(2));
