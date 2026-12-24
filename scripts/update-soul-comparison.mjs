// Refresh src/data/soul-comparison.json from D1 or stdin seed IDs and Auxbrain co-op lookups.
// Never logs, prints, or persists Egg IDs, player names, or co-op names.
//
// Usage:
//   node scripts/update-soul-comparison.mjs
//
// Optional flags:
//   --stdin          Read one Egg ID per line from stdin instead of D1 (optional eid header)
//   --months <n>     Include the last n calendar months (default 6)
//   --dry-run        Run collection, diagnostics, and fitting without writing the JSON output
//   --lambda-se <n>  Override SE roughness penalty (default 1e-5)
//   --lambda-z <n>   Override TE zero-share roughness penalty (default 1e-4)
//   --lambda-pos <n> Override positive-TE roughness penalty (default 1e-4)

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  fetchDecodedBackup,
  gameMessage,
  publicCoopRequest,
} from "../src/server/upstream.js";
import { decodeCoop } from "../src/server/protocol.js";
import { validPlayerId } from "../src/domain/shared.js";
import {
  inferredTruthEggs,
  resolveMemberArtifact,
} from "../src/domain/member-progress.js";

const DAY = 86400;
const STEP = 5;
const SE_PERCENTILES = [
  1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95,
  99,
];
const TE_POS_PERCENTILES = [
  5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 75, 80, 85, 90, 95, 99,
];
const PLACEHOLDER_NAMES = new Set([
  "",
  "unknown",
  "[android unknown]",
  "[ios unknown]",
  "android unknown",
  "ios unknown",
]);

const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const OUTPUT_PATH = path.join(REPO_ROOT, "src/data/soul-comparison.json");

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    stdin: false,
    months: 6,
    lambdaSe: 1e-5,
    lambdaZ: 1e-4,
    lambdaPos: 1e-4,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") opts.dryRun = true;
    else if (arg === "--stdin") opts.stdin = true;
    else if (arg === "--months") opts.months = Number(argv[++i]);
    else if (arg === "--lambda-se") opts.lambdaSe = Number(argv[++i]);
    else if (arg === "--lambda-z") opts.lambdaZ = Number(argv[++i]);
    else if (arg === "--lambda-pos") opts.lambdaPos = Number(argv[++i]);
    else throw Error("Unknown argument. Pass Egg IDs through --stdin.");
  }
  return opts;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// All co-op readers share the same upstream limit. Allow a full cooldown
// before retrying so a burst of denials doesn't lose a block of rosters.
let retryAfter = 0;
export function retryDelay(error, attempt, delaysMs) {
  if (attempt >= delaysMs.length) return null;
  const status =
    error.status ?? Number(error.message?.match(/HTTP (\d{3})\b/)?.[1]);
  if (status === 403 || status === 429)
    return { shared: true, ms: [15000, 45000, 120000][attempt] ?? 120000 };
  if (status >= 500 || error.name === "TimeoutError")
    return { shared: false, ms: delaysMs[attempt] };
  return null;
}

async function runPool(items, concurrency, delayMs, worker) {
  let index = 0;
  const runners = Array.from(
    { length: Math.min(concurrency, items.length) },
    async () => {
      while (index < items.length) {
        const i = index++;
        await worker(items[i], i);
        if (delayMs > 0) await sleep(delayMs);
      }
    },
  );
  await Promise.all(runners);
}

async function withRetries(fn, delaysMs) {
  for (let attempt = 0; ; attempt++) {
    while (retryAfter > Date.now()) await sleep(retryAfter - Date.now());
    try {
      return await fn();
    } catch (error) {
      const delay = retryDelay(error, attempt, delaysMs);
      if (!delay) throw error;
      if (delay.shared)
        retryAfter = Math.max(retryAfter, Date.now() + delay.ms);
      else await sleep(delay.ms);
    }
  }
}

async function fetchCoop(contractId, coopId) {
  const request = publicCoopRequest({
    contractIdentifier: contractId,
    coopIdentifier: coopId,
  });
  return withRetries(async () => {
    const bytes = await gameMessage("coop_status_bot", request);
    return decodeCoop(bytes, []);
  }, [1000, 3000, 8000]);
}

function normalizeName(name) {
  if (typeof name !== "string") return "";
  const cleaned = name.trim().toLowerCase();
  if (!cleaned || PLACEHOLDER_NAMES.has(cleaned)) return "";
  return cleaned;
}

function isValidSe(se) {
  return Number.isFinite(se) && se > 0 && se <= 1e24;
}

function isValidPe(pe) {
  return Number.isSafeInteger(pe) && pe >= 0 && pe <= 500;
}

function quantile(sorted, q) {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos),
    hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function createObservationStore() {
  return { se: new Map(), te: new Map() };
}

export function memberObservationTime(member, fallbackTime, now) {
  const saveAt = member?.lastFarmSaveAt;
  if (Number.isFinite(saveAt) && saveAt > 1e9 && saveAt <= now + DAY) {
    return saveAt;
  }
  return fallbackTime;
}

export function recordObservation(store, key, obs) {
  const { pe, se, te, time } = obs;
  const prevSe = store.se.get(key);
  if (
    !prevSe ||
    time > prevSe.time ||
    (time === prevSe.time &&
      (pe > prevSe.pe || (pe === prevSe.pe && se > prevSe.se)))
  ) {
    store.se.set(key, { pe, se, time });
  }
  if (te !== null) {
    // Keep PE paired with its own TE observation so arrival order never mixes snapshots.
    const prevTe = store.te.get(key);
    if (
      !prevTe ||
      time > prevTe.time ||
      (time === prevTe.time &&
        (pe > prevTe.pe || (pe === prevTe.pe && te > prevTe.te)))
    ) {
      store.te.set(key, { pe, te, time });
    }
  }
}

export function storeToTuples(store) {
  const seTuples = [...store.se.values()].map((v) => [
    v.pe,
    Number(Math.log10(v.se).toFixed(4)),
  ]);
  const teTuples = [...store.te.values()].map((v) => [v.pe, v.te]);
  return { seTuples, teTuples };
}

export function parseSeedIds(input) {
  const ids = input.trim().split(/\s+/);
  if (ids[0].toLowerCase() === "eid") ids.shift();
  if (!ids.length || !ids.every(validPlayerId))
    throw Error("Expected one Egg ID per line, with an optional eid header.");
  return [...new Set(ids)];
}

export function comparisonCutoff(now, months) {
  if (!Number.isSafeInteger(months) || months < 1)
    throw Error("Expected a positive whole number for --months.");
  const date = new Date(now * 1000);
  const day = date.getUTCDate();
  // Clip to the end of a shorter month instead of rolling into the next one.
  date.setUTCMonth(date.getUTCMonth() - months + 1, 0);
  date.setUTCDate(Math.min(day, date.getUTCDate()));
  if (!Number.isFinite(date.getTime())) throw Error("Invalid --months range.");
  return date.getTime() / 1000;
}

async function seedIds(stdin) {
  if (stdin) return parseSeedIds(readFileSync(0, "utf8"));
  const { database } = await import("../ops/cloudflare.mjs");
  const db = await database(false);
  const rows = await db.query("SELECT eid FROM player_accounts");
  return rows.map(({ eid }) => eid);
}

async function collectTuples({ stdin, months }) {
  const now = Date.now() / 1000;
  const cutoff = comparisonCutoff(now, months);
  const ids = await seedIds(stdin);
  console.log(`Seed accounts: ${ids.length} | Lookback: ${months} months`);
  const directCoops = new Map();
  const store = createObservationStore();

  let backupsOk = 0,
    backupsErr = 0;
  await runPool(ids, 1, 450, async (eid) => {
    try {
      const b = await withRetries(
        () => fetchDecodedBackup(eid),
        [3000, 8000, 15000],
      );
      backupsOk++;
      const pe = b.game?.eggsOfProphecy;
      const se = b.game?.soulEggsD;
      const te = Array.isArray(b.virtue?.eovEarned)
        ? b.virtue.eovEarned.reduce((a, x) => a + x, 0)
        : null;
      const name = normalizeName(b.userName);
      if (name && isValidPe(pe) && isValidSe(se)) {
        recordObservation(store, name, {
          pe,
          se,
          te: Number.isSafeInteger(te) && te >= 0 ? te : null,
          time: b.approxTime || now,
        });
      }
      const all = [
        ...(b.contracts?.contracts || []),
        ...(b.contracts?.archive || []),
      ];
      for (const c of all) {
        if (!c.contractIdentifier || !c.coopIdentifier) continue;
        const t = c.timeAccepted || 0;
        if (t <= cutoff) continue;
        const cid = c.contractIdentifier;
        const coop = c.coopIdentifier.toLowerCase();
        const k = cid + "\0" + coop;
        const prev = directCoops.get(k);
        if (!prev || t > prev.timeAccepted) {
          directCoops.set(k, {
            contractId: cid,
            coopId: coop,
            timeAccepted: t,
          });
        }
      }
    } catch {
      backupsErr++;
    }
  });
  console.log(
    `Backups: ${backupsOk} ok, ${backupsErr} err | Unique co-ops: ${directCoops.size}`,
  );
  if (backupsOk === 0) {
    throw Error("No seed backups could be fetched (possible rate limit)");
  }

  const coops = [...directCoops.values()].sort(
    (a, b) => b.timeAccepted - a.timeAccepted,
  );
  let ok = 0,
    stale = 0,
    err = 0;
  await runPool(coops, 5, 40, async (c) => {
    try {
      const decoded = await fetchCoop(c.contractId, c.coopId);
      if (!decoded?.production?.length) return;
      ok++;
      for (const m of decoded.production) {
        const key = normalizeName(m.name);
        if (!key || !isValidPe(m.pe) || !isValidSe(m.se)) continue;
        const obsTime = memberObservationTime(m, c.timeAccepted, now);
        if (obsTime < cutoff) {
          stale++;
          continue;
        }
        const items = m.artifacts
          ? m.artifacts.map(resolveMemberArtifact)
          : null;
        const inferred = inferredTruthEggs(m, items);
        const te =
          Number.isSafeInteger(inferred) && inferred >= 0 ? inferred : null;
        recordObservation(store, key, {
          pe: m.pe,
          se: m.se,
          te,
          time: obsTime,
        });
      }
    } catch {
      err++;
    }
  });

  const tuples = storeToTuples(store);
  console.log(
    `Direct co-ops: ${coops.length} queried, ${ok} ok, ${stale} stale members skipped, ${err} err | Unique SE=${tuples.seTuples.length}, TE=${tuples.teTuples.length}`,
  );
  return tuples;
}

// ---------- Cubic I-spline basis (Ramsay 1988) ----------
// Order k=3 quadratic M-splines integrated -> piecewise cubic C^2 I-splines in [0, 1].
function buildISplineKnots(maxPE) {
  const baseInterior = [6, 12, 18, 26, 36, 52, 80, 115, 155, 195, 222].filter(
    (k) => k < maxPE,
  );
  const k = 3;
  const t = [...Array(k).fill(0), ...baseInterior, ...Array(k).fill(maxPE)];
  const tExt = [0, ...t, maxPE];
  return { k, t, tExt, numBasis: t.length - k };
}

function evalBSplinesOrder(t, order, x) {
  const m = t.length - order;
  const maxX = t[t.length - 1];
  const clamped = Math.max(t[0], Math.min(maxX, x));
  const b = new Float64Array(t.length - 1);
  for (let i = 0; i < b.length; i++) {
    if (
      (clamped >= t[i] && clamped < t[i + 1]) ||
      (clamped === maxX && t[i] < t[i + 1] && t[i + 1] === maxX)
    ) {
      b[i] = 1;
      break;
    }
  }
  for (let p = 2; p <= order; p++) {
    for (let i = 0; i < t.length - p; i++) {
      const d1 = t[i + p - 1] - t[i];
      const d2 = t[i + p] - t[i + 1];
      const left = d1 > 0 ? ((clamped - t[i]) / d1) * b[i] : 0;
      const right = d2 > 0 ? ((t[i + p] - clamped) / d2) * b[i + 1] : 0;
      b[i] = left + right;
    }
  }
  return b.subarray(0, m);
}

function buildISplineTable(maxPE) {
  const { k, t, tExt, numBasis } = buildISplineKnots(maxPE);
  const table = [];
  for (let pe = 0; pe <= maxPE; pe++) {
    const row = new Float64Array(numBasis + 1);
    row[0] = 1;
    const b4 = evalBSplinesOrder(tExt, k + 1, pe);
    for (let m = 0; m < numBasis; m++) {
      if (pe <= t[m]) {
        row[m + 1] = 0;
      } else if (pe >= t[m + k]) {
        row[m + 1] = 1;
      } else {
        let sum = 0;
        const hi = Math.min(b4.length - 1, m + k);
        for (let i = m + 1; i <= hi; i++) sum += b4[i];
        row[m + 1] = Math.max(0, Math.min(1, sum));
      }
    }
    table.push(row);
  }
  for (let m = 1; m <= numBasis; m++) {
    if (table[0][m] > 1e-9 || Math.abs(table[maxPE][m] - 1) > 1e-9) {
      throw Error(`I-spline basis ${m} boundary check failed`);
    }
    for (let pe = 1; pe <= maxPE; pe++) {
      if (table[pe][m] + 1e-9 < table[pe - 1][m]) {
        throw Error(`I-spline basis ${m} monotonicity failed at PE=${pe}`);
      }
    }
  }
  return { table, numCols: numBasis + 1 };
}

function addRoughnessPenalty(c, grad, lambda) {
  let loss = 0;
  for (let m = 1; m <= c.length - 3; m++) {
    const d = c[m + 2] - 2 * c[m + 1] + c[m];
    loss += lambda * d * d;
    const g = 2 * lambda * d;
    grad[m] += g;
    grad[m + 1] -= 2 * g;
    grad[m + 2] += g;
  }
  return loss;
}

function solveProjectedFista(evalLossGrad, cInit, maxIter = 2000) {
  const n = cInit.length;
  let x = Float64Array.from(cInit);
  let y = Float64Array.from(cInit);
  const g = new Float64Array(n);
  const xNext = new Float64Array(n);
  const gNext = new Float64Array(n);
  let t = 1;
  let step = 1.0;

  let fy = evalLossGrad(y, g);
  for (let iter = 0; iter < maxIter; iter++) {
    let accepted = false;
    for (let ls = 0; ls < 30; ls++) {
      xNext[0] = y[0] - step * g[0];
      for (let m = 1; m < n; m++) xNext[m] = Math.max(0, y[m] - step * g[m]);
      const fx = evalLossGrad(xNext, gNext);
      let q = fy;
      for (let m = 0; m < n; m++) {
        const d = xNext[m] - y[m];
        q += g[m] * d + (0.5 / step) * d * d;
      }
      if (fx <= q + 1e-12) {
        accepted = true;
        break;
      }
      step *= 0.5;
    }
    if (!accepted) break;

    let maxDiff = 0;
    let restartDot = 0;
    for (let m = 0; m < n; m++) {
      const diff = xNext[m] - x[m];
      if (Math.abs(diff) > maxDiff) maxDiff = Math.abs(diff);
      restartDot += (y[m] - xNext[m]) * diff;
    }
    if (maxDiff < 1e-7 && iter > 20) {
      x.set(xNext);
      break;
    }
    if (restartDot > 0) {
      t = 1;
      y.set(xNext);
    } else {
      const tNext = 0.5 * (1 + Math.sqrt(1 + 4 * t * t));
      const beta = (t - 1) / tNext;
      for (let m = 0; m < n; m++) {
        y[m] = xNext[m] + beta * (xNext[m] - x[m]);
      }
      t = tNext;
    }
    x.set(xNext);
    fy = evalLossGrad(y, g);
    step = Math.min(step * 1.1, 10);
  }
  return x;
}

function fitMonotoneQuantile(points, basis, tau, lambda, delta = 0.02) {
  const { table, numCols } = basis;
  const invN = 1 / points.length;
  const inv2d = 1 / (2 * delta);
  const inv4d = 1 / (4 * delta);

  const ys = points.map((p) => p[1]).sort((a, b) => a - b);
  const cInit = new Float64Array(numCols);
  cInit[0] = quantile(ys, 0.1) ?? 0;
  const spread = Math.max(0, (quantile(ys, 0.9) ?? 0) - cInit[0]);
  for (let m = 1; m < numCols; m++) cInit[m] = spread / (numCols - 1);

  return solveProjectedFista((c, grad) => {
    grad.fill(0);
    let loss = 0;
    for (let i = 0; i < points.length; i++) {
      const [pe, val] = points[i];
      const row = table[pe];
      let pred = 0;
      for (let m = 0; m < numCols; m++) pred += c[m] * row[m];
      const r = val - pred;
      let dLoss;
      if (r <= -delta) {
        loss += (tau - 1) * r;
        dLoss = -(tau - 1);
      } else if (r >= delta) {
        loss += tau * r;
        dLoss = -tau;
      } else {
        loss += (tau - 0.5) * r + r * r * inv4d + 0.25 * delta;
        dLoss = -(tau - 0.5 + r * inv2d);
      }
      const w = dLoss * invN;
      for (let m = 0; m < numCols; m++) grad[m] += w * row[m];
    }
    return loss * invN + addRoughnessPenalty(c, grad, lambda);
  }, cInit);
}

function fitMonotoneZeroShare(tePoints, basis, lambda) {
  const { table, numCols } = basis;
  const invN = 1 / tePoints.length;
  const cInit = new Float64Array(numCols);
  cInit[0] = 3;
  for (let m = 1; m < numCols; m++) cInit[m] = 0.5;

  return solveProjectedFista((c, grad) => {
    grad.fill(0);
    let loss = 0;
    for (let i = 0; i < tePoints.length; i++) {
      const [pe, isZero] = tePoints[i];
      const row = table[pe];
      let eta = c[0];
      for (let m = 1; m < numCols; m++) eta -= c[m] * row[m];
      const max0 = eta > 0 ? eta : 0;
      loss += max0 + Math.log1p(Math.exp(-Math.abs(eta))) - isZero * eta;
      const prob = 1 / (1 + Math.exp(-eta));
      const w = (prob - isZero) * invN;
      grad[0] += w;
      for (let m = 1; m < numCols; m++) grad[m] -= w * row[m];
    }
    return loss * invN + addRoughnessPenalty(c, grad, lambda);
  }, cInit);
}

function evalCurve(basis, c, pe, sign = 1) {
  const row = basis.table[pe];
  let val = c[0];
  for (let m = 1; m < basis.numCols; m++) val += sign * c[m] * row[m];
  return val;
}

function fitAllModels({ seTuples, teTuples }, maxPE, opts) {
  const knots = [];
  for (let p = 0; p <= maxPE; p += STEP) knots.push(p);
  const basis = buildISplineTable(maxPE);

  const sePoints = seTuples;
  const teAllPoints = teTuples.map(([pe, te]) => [pe, te === 0 ? 1 : 0]);
  const tePosPoints = teTuples
    .filter(([, te]) => te > 0)
    .map(([pe, te]) => [pe, Math.sqrt(te)]);

  console.log(
    `Fitting models: SE n=${sePoints.length}, TE n=${teAllPoints.length} (positive n=${tePosPoints.length}), maxPE=${maxPE}, knots=${knots.length}`,
  );

  const seCoefs = SE_PERCENTILES.map((p) =>
    fitMonotoneQuantile(sePoints, basis, p / 100, opts.lambdaSe, 0.02),
  );
  const logSE = knots.map((pe) => {
    const row = seCoefs.map((c) => evalCurve(basis, c, pe, 1));
    row.sort((a, b) => a - b);
    for (let j = 1; j < row.length; j++) {
      if (row[j] < row[j - 1] + 0.002) row[j] = row[j - 1] + 0.002;
    }
    return row.map((v) => Number(v.toFixed(3)));
  });
  for (let j = 0; j < SE_PERCENTILES.length; j++) {
    for (let i = 1; i < logSE.length; i++) {
      if (logSE[i][j] < logSE[i - 1][j]) logSE[i][j] = logSE[i - 1][j];
    }
  }
  for (let i = 0; i < logSE.length; i++) {
    for (let j = 1; j < SE_PERCENTILES.length; j++) {
      if (logSE[i][j] <= logSE[i][j - 1]) {
        logSE[i][j] = Number((logSE[i][j - 1] + 0.002).toFixed(3));
      }
    }
  }

  const zCoef = fitMonotoneZeroShare(teAllPoints, basis, opts.lambdaZ);
  const zero = knots.map((pe) => {
    const eta = evalCurve(basis, zCoef, pe, -1);
    return Number((1 / (1 + Math.exp(-eta))).toFixed(3));
  });
  for (let i = 1; i < zero.length; i++) {
    if (zero[i] > zero[i - 1]) zero[i] = zero[i - 1];
  }

  const posCoefs = TE_POS_PERCENTILES.map((p) =>
    fitMonotoneQuantile(tePosPoints, basis, p / 100, opts.lambdaPos, 0.05),
  );
  const pos = knots.map((pe) => {
    const row = posCoefs.map((c) => {
      const s = Math.max(1, evalCurve(basis, c, pe, 1));
      return s * s;
    });
    row.sort((a, b) => a - b);
    return row.map((v) => Number(v.toFixed(1)));
  });
  for (let j = 0; j < TE_POS_PERCENTILES.length; j++) {
    for (let i = 1; i < pos.length; i++) {
      if (pos[i][j] < pos[i - 1][j]) pos[i][j] = pos[i - 1][j];
    }
  }

  const nBins = Math.floor(maxPE / STEP) + 1;
  const seBinCounts = new Array(nBins).fill(0);
  const seBins = new Map();
  for (const [pe, logVal] of seTuples) {
    const i = Math.floor(pe / STEP);
    seBinCounts[i]++;
    const j = Math.floor(logVal * 2);
    const seKey = `${i},${j}`;
    seBins.set(seKey, (seBins.get(seKey) || 0) + 1);
  }
  const teBinCounts = new Array(nBins).fill(0);
  const teBins = new Map();
  for (const [pe, te] of teTuples) {
    const i = Math.floor(pe / STEP);
    teBinCounts[i]++;
    const tj = te === 0 ? 0 : Math.floor((te - 1) / 5) * 5 + 3;
    const teKey = `${i},${tj}`;
    teBins.set(teKey, (teBins.get(teKey) || 0) + 1);
  }
  const toPoints = (binMap) =>
    [...binMap.entries()]
      .filter(([, n]) => n >= 5)
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => {
        const [i, j] = k.split(",").map(Number);
        return [i, j, n];
      });

  const collectedAt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date());

  return {
    collectedAt,
    step: STEP,
    maxPE,
    count: sePoints.length,
    binCounts: seBinCounts,
    percentiles: SE_PERCENTILES,
    logSE,
    density: toPoints(seBins),
    truth: {
      count: teAllPoints.length,
      binCounts: teBinCounts,
      percentiles: TE_POS_PERCENTILES,
      zero,
      pos,
      points: toPoints(teBins),
    },
  };
}

function pchipAt(values, pe, step) {
  const n = values.length;
  const x = Math.max(0, Math.min(n - 1, pe / step));
  const i = Math.min(n - 2, Math.floor(x));
  const t = x - i;
  if (t === 0) return values[i];
  const d = [];
  for (let k = 0; k < n - 1; k++) d.push(values[k + 1] - values[k]);
  const m = new Array(n).fill(0);
  if (n === 2) {
    m[0] = d[0];
    m[1] = d[0];
  } else {
    for (let k = 1; k < n - 1; k++) {
      if (d[k - 1] * d[k] > 0) m[k] = 2 / (1 / d[k - 1] + 1 / d[k]);
    }
    const edge = (d0, d1) => {
      let val = (3 * d0 - d1) / 2;
      if (Math.sign(val) !== Math.sign(d0)) val = 0;
      else if (Math.abs(val) > 3 * Math.abs(d0)) val = 3 * d0;
      return val;
    };
    m[0] = edge(d[0], d[1]);
    m[n - 1] = edge(d[n - 2], d[n - 3]);
  }
  const t2 = t * t,
    t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * values[i] +
    (t3 - 2 * t2 + t) * m[i] +
    (-2 * t3 + 3 * t2) * values[i + 1] +
    (t3 - t2) * m[i + 1]
  );
}

const logit = (p) => Math.log(p / (1 - p));
const sigmoid = (z) => 1 / (1 + Math.exp(-z));

function invertSePercentile(summary, pe, logVal) {
  const ps = summary.percentiles;
  const qs = ps.map((_, j) =>
    pchipAt(
      summary.logSE.map((row) => row[j]),
      pe,
      summary.step,
    ),
  );
  if (logVal <= qs[0]) {
    const slope = (logit(ps[1] / 100) - logit(ps[0] / 100)) / (qs[1] - qs[0]);
    return 100 * sigmoid(logit(ps[0] / 100) + slope * (logVal - qs[0]));
  }
  const last = qs.length - 1;
  if (logVal >= qs[last]) {
    const slope =
      (logit(ps[last] / 100) - logit(ps[last - 1] / 100)) /
      (qs[last] - qs[last - 1]);
    return 100 * sigmoid(logit(ps[last] / 100) + slope * (logVal - qs[last]));
  }
  for (let k = 0; k < last; k++) {
    if (logVal <= qs[k + 1]) {
      const f = (logVal - qs[k]) / (qs[k + 1] - qs[k]);
      return (
        100 *
        sigmoid(
          logit(ps[k] / 100) +
            f * (logit(ps[k + 1] / 100) - logit(ps[k] / 100)),
        )
      );
    }
  }
  return 50;
}

function printFitDiagnostics({ seTuples, teTuples }, summary) {
  const maxPE = summary.maxPE;
  const seErr20 = [],
    seErr50 = [],
    seErr80 = [],
    zErr = [];
  for (let lo = 0; lo <= maxPE; lo += STEP) {
    const hi = Math.min(maxPE, lo + STEP - 1);
    const subSe = seTuples.filter((r) => r[0] >= lo && r[0] <= hi);
    if (subSe.length >= 30) {
      const meanPe = subSe.reduce((a, r) => a + r[0], 0) / subSe.length;
      const seVals = subSe.map((r) => r[1]).sort((a, b) => a - b);
      const qAt = (idx) =>
        pchipAt(
          summary.logSE.map((r) => r[idx]),
          meanPe,
          summary.step,
        );
      seErr20.push(
        Math.abs(qAt(summary.percentiles.indexOf(20)) - quantile(seVals, 0.2)),
      );
      seErr50.push(
        Math.abs(qAt(summary.percentiles.indexOf(50)) - quantile(seVals, 0.5)),
      );
      seErr80.push(
        Math.abs(qAt(summary.percentiles.indexOf(80)) - quantile(seVals, 0.8)),
      );
    }
    const teVals = teTuples.filter((r) => r[0] >= lo && r[0] <= hi);
    if (teVals.length >= 30) {
      const meanPe = teVals.reduce((a, r) => a + r[0], 0) / teVals.length;
      const empZ = teVals.filter((r) => r[1] === 0).length / teVals.length;
      const fitZ = pchipAt(summary.truth.zero, meanPe, summary.step);
      zErr.push(Math.abs(fitZ - empZ));
    }
  }
  const mae = (arr) =>
    arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
  const rmse = (arr) =>
    arr.length ? Math.sqrt(arr.reduce((a, b) => a + b * b, 0) / arr.length) : 0;
  console.log("Fit vs 5-PE empirical bins (at bin mean PE):");
  console.log(
    `  logSE MAE: p20=${mae(seErr20).toFixed(3)}, p50=${mae(seErr50).toFixed(3)}, p80=${mae(seErr80).toFixed(3)} | p50 RMSE=${rmse(seErr50).toFixed(3)}`,
  );
  console.log(
    `  TE zero-share MAE: ${(100 * mae(zErr)).toFixed(2)} pp | RMSE: ${(100 * rmse(zErr)).toFixed(2)} pp`,
  );

  const checks = [5, 10, 20, 50, 80, 90, 95];
  const bands = [
    ["all", 0, maxPE],
    ["0-49", 0, 49],
    ["50-129", 50, 129],
    ["130-209", 130, 209],
    [`210-${maxPE}`, 210, maxPE],
  ];
  console.log("SE empirical calibration (% with est. pct <= target):");
  console.log(
    "  band     | " + checks.map((c) => String(c).padStart(5)).join(" "),
  );
  for (const [label, lo, hi] of bands) {
    const sub = seTuples.filter((r) => r[0] >= lo && r[0] <= hi);
    const ests = sub.map(([pe, logSE]) =>
      invertSePercentile(summary, pe, logSE),
    );
    const vals = checks.map((t) =>
      ((100 * ests.filter((e) => e <= t).length) / ests.length)
        .toFixed(1)
        .padStart(5),
    );
    console.log(`  ${label.padEnd(8)} | ${vals.join(" ")}`);
  }

  const posChecks = [10, 25, 50, 75, 90];
  const tePos = teTuples.filter((r) => r[1] > 0);
  const posEsts = tePos.map(([pe, te]) => {
    const ps = summary.truth.percentiles;
    const qs = ps.map((_, j) =>
      pchipAt(
        summary.truth.pos.map((row) => row[j]),
        pe,
        summary.step,
      ),
    );
    if (te <= qs[0]) return (ps[0] * te) / qs[0];
    const last = qs.length - 1;
    if (te >= qs[last])
      return (
        ps[last] + ((100 - ps[last]) * (te - qs[last])) / (te - qs[last] + 20)
      );
    for (let k = 0; k < last; k++) {
      if (te <= qs[k + 1]) {
        const span = qs[k + 1] - qs[k];
        const f = span > 0 ? (te - qs[k]) / span : 0.5;
        return ps[k] + f * (ps[k + 1] - ps[k]);
      }
    }
    return 50;
  });
  console.log(
    "Positive-TE calibration (target / actual%): " +
      posChecks
        .map(
          (t) =>
            `${t}→${((100 * posEsts.filter((e) => e <= t).length) / posEsts.length).toFixed(1)}%`,
        )
        .join(", "),
  );
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const raw = await collectTuples(opts);

  const peCounts = new Map();
  for (const [pe] of raw.seTuples)
    peCounts.set(pe, (peCounts.get(pe) || 0) + 1);
  let rawMaxPE = 0;
  for (const [pe, n] of peCounts) if (n >= 10 && pe > rawMaxPE) rawMaxPE = pe;
  const maxPE = Math.floor(rawMaxPE / STEP) * STEP;
  const tuples = {
    seTuples: raw.seTuples.filter((r) => r[0] <= maxPE),
    teTuples: raw.teTuples.filter((r) => r[0] <= maxPE),
  };
  console.log(
    `Filtered to pe <= ${maxPE} (highest PE with >=10 obs was ${rawMaxPE}): SE=${tuples.seTuples.length}, TE=${tuples.teTuples.length}`,
  );

  const summary = fitAllModels(tuples, maxPE, opts);
  printFitDiagnostics(tuples, summary);

  const json = JSON.stringify(summary) + "\n";
  console.log(`Summary JSON size: ${json.length} bytes`);
  if (opts.dryRun) {
    console.log("Dry run complete; output not written.");
    return;
  }
  writeFileSync(OUTPUT_PATH, json);
  console.log(`Wrote ${OUTPUT_PATH}`);
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
