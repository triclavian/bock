import {
  contractComplete,
  estimateBacklog,
  nonnegative,
} from "./contract-shipping.js";

// Public rosters can mask both IDs. Require a unique name plus corroborating
// evidence from this attempt before attributing a teammate's eggs to the player.
export function scoreMember(coop, name, progress) {
  const members = coop.production || [];
  const own = members.filter((m) => m.isOwn);
  if (own.length) return own.length === 1 ? own[0] : null;
  if (!name || !progress) return null;
  const matches = members.filter((m) => m.name === name);
  if (matches.length !== 1) return null;
  const [member] = matches;
  const deadline = progress.coopSharedEndTime;
  if (deadline > 0)
    return Math.abs(coop.observedAt + coop.secondsRemaining - deadline) <= 30
      ? member
      : null;
  return member.shipped > 0 &&
    member.shipped === progress.coopLastUploadedContribution
    ? member
    : null;
}

// T3 common caps affect only score credit, never actual delivery rates.
function buffPoints(lay, earnings) {
  return (
    5 *
    (7.5 * Math.min(0.12, Math.max(0, lay - 1)) +
      0.75 * Math.min(0.5, Math.max(0, earnings - 1)))
  );
}

function artifactBonus(c, elapsed, ready) {
  const history = c.player.isOwn ? c.contributors?.[0]?.buffHistory : null;
  // Integrate from newest to oldest. Relative stamps are ages in seconds.
  // Keep the current buffs through the projected finish.
  let end = -ready,
    total = 0;
  for (let i = (history?.length ?? 0) - 1; i >= 0; i--) {
    const { serverTimestamp: stamp, eggLayingRate, earnings } = history[i];
    const age = stamp > 1e9 ? c.observedAt - stamp : stamp;
    if (!nonnegative(age) || age < end) break;
    const start = Math.min(age, elapsed);
    total += (start - end) * buffPoints(eggLayingRate, earnings);
    end = start;
    if (end === elapsed || i === 0) return total / (elapsed + ready);
  }
  // Masked rosters lack a personal history. Approximate uptime from saved gear.
  return c.savedBuffs
    ? buffPoints(c.savedBuffs.lay, c.savedBuffs.earnings)
    : null;
}

// Current AA/AAA seasonal and leggacy contracts. The live feed doesn't
// report total runs sent, so compute both endpoints instead of guessing a count.
export function contractScore({ c, ready }) {
  const {
    player,
    grade,
    lengthSeconds: length,
    maxCoopSize: size,
    secondsRemaining: left,
    target,
  } = c;
  if (
    !player ||
    (grade !== 4 && grade !== 5) ||
    !Number.isInteger(size) ||
    size < 2 ||
    !Number.isFinite(length) ||
    !nonnegative(left) ||
    left > length ||
    !nonnegative(ready) ||
    ready > left ||
    contractComplete(c) ||
    !(target > 0) ||
    !nonnegative(player.shipped) ||
    !nonnegative(player.rate)
  )
    return null;
  const elapsed = length - left;
  const duration = elapsed + ready;
  if (!(duration > 0)) return null;
  const eggs =
    player.shipped +
    (estimateBacklog(player, c).pending ?? 0) +
    player.rate * ready;
  const ratio = (eggs * size) / target;
  const contribution =
    1 +
    (ratio <= 2.5
      ? 3 * ratio ** 0.15
      : 3.386486 + 0.02221 * Math.min(ratio, 12.5));
  const speed = 1 + 4 * (1 - duration / length) ** 3;
  const base =
    187.5 *
    (grade === 5 ? 7 : 5) *
    (1 + length / 259200) *
    contribution *
    speed;
  const artifacts = artifactBonus(c, elapsed, ready);
  if (artifacts === null || !Number.isFinite(base + artifacts)) return null;
  const runCap = Math.min(size - 1, 20);
  // Flat five points on the base, plus up to five for chicken runs.
  const points = (runs) => Math.ceil((base * (105 + artifacts + runs)) / 100);
  return {
    score: points(5),
    noRuns: points(0),
    runCap,
    ratio,
    speed,
    artifacts,
  };
}
