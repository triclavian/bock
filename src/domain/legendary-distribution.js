// Compute relative Poisson weights outwards from the mode so large
// collections don't underflow. Ignore tails beyond ten standard deviations.
export function distribution(mean, owned) {
  if (!(mean > 0)) return null;
  const mode = Math.floor(mean),
    span = Math.ceil(10 * Math.sqrt(mean) + 12);
  const start = Math.max(0, mode - span),
    end = mode + span;
  const weights = new Array(end - start + 1);
  weights[mode - start] = 1;
  for (let i = mode; i > start; i--)
    weights[i - start - 1] = (weights[i - start] * i) / mean;
  for (let i = mode; i < end; i++)
    weights[i - start + 1] = (weights[i - start] * mean) / (i + 1);
  let total = 0,
    below = 0;
  weights.forEach((w, i) => {
    total += w;
    if (i + start < owned) below += w;
    if (i + start === owned) below += w / 2;
  });
  return {
    rank: (100 * below) / total,
    mass(from, to) {
      let sum = 0;
      for (let k = Math.max(from, start); k < Math.min(to, end + 1); k++)
        sum += weights[k - start];
      return sum / total;
    },
  };
}

// Under the same Poisson model, P(at least one copy) = 1 - exp(-mean).
// Each tier contributes either zero or one, with its own probability.
// Convolve the Bernoulli outcomes to get the Poisson-binomial distribution.
export function distinctDistribution(means, owned) {
  if (!means.some((mean) => mean > 0)) return null;
  const weights = [1];
  let expected = 0;
  for (const mean of means) {
    if (!(mean > 0)) continue;
    const p = -Math.expm1(-mean);
    expected += p;
    weights.push(0);
    for (let i = weights.length - 1; i > 0; i--)
      weights[i] = weights[i] * (1 - p) + weights[i - 1] * p;
    weights[0] *= 1 - p;
  }
  const mass = (from, to) =>
    weights
      .slice(Math.max(0, from), Math.max(0, to))
      .reduce((s, p) => s + p, 0);
  return {
    expected,
    max: weights.length - 1,
    rank: 100 * (mass(0, owned) + (weights[owned] ?? 0) / 2),
    mass,
  };
}
