export const logit = (p) => Math.log(p / (1 - p));
export const sigmoid = (z) => 1 / (1 + Math.exp(-z));

// Monotone cubic interpolation on evenly spaced Prophecy Egg counts.
function pchipSlopes(values) {
  const n = values.length;
  const d = Array.from({ length: n - 1 }, (_, k) => values[k + 1] - values[k]);
  const m = new Array(n).fill(0);
  if (n === 2) return [d[0], d[0]];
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
  return m;
}

function makeInterpolator(values, step) {
  const slopes = pchipSlopes(values);
  const n = values.length;
  return (pe) => {
    const x = Math.max(0, Math.min(n - 1, pe / step));
    const i = Math.min(n - 2, Math.floor(x));
    const t = x - i;
    if (t === 0) return values[i];
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * values[i] +
      (t3 - 2 * t2 + t) * slopes[i] +
      (-2 * t3 + 3 * t2) * values[i + 1] +
      (t3 - t2) * slopes[i + 1]
    );
  };
}

// Build each column once, even when checking a whole calibration sample.
export function comparisonCurves({ logSE, step, truth }) {
  const columns = (rows) =>
    rows[0].map((_, j) =>
      makeInterpolator(
        rows.map((row) => row[j]),
        step,
      ),
    );
  return {
    seCurves: columns(logSE),
    zeroCurve: makeInterpolator(truth.zero, step),
    tePosCurves: columns(truth.pos),
  };
}

export function invertSePercentile(logVal, qs, seP) {
  const last = qs.length - 1;
  if (logVal <= qs[0]) {
    const slope = (logit(seP[1] / 100) - logit(seP[0] / 100)) / (qs[1] - qs[0]);
    return 100 * sigmoid(logit(seP[0] / 100) + slope * (logVal - qs[0]));
  }
  if (logVal >= qs[last]) {
    const slope =
      (logit(seP[last] / 100) - logit(seP[last - 1] / 100)) /
      (qs[last] - qs[last - 1]);
    return 100 * sigmoid(logit(seP[last] / 100) + slope * (logVal - qs[last]));
  }
  for (let k = 0; k < last; k++) {
    if (logVal <= qs[k + 1]) {
      const f = (logVal - qs[k]) / (qs[k + 1] - qs[k]);
      return (
        100 *
        sigmoid(
          logit(seP[k] / 100) +
            f * (logit(seP[k + 1] / 100) - logit(seP[k] / 100)),
        )
      );
    }
  }
  return 50;
}
