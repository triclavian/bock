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
