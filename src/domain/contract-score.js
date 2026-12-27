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
    return Number.isFinite(coop.observedAt) &&
      Number.isFinite(coop.secondsRemaining) &&
      Math.abs(coop.observedAt + coop.secondsRemaining - deadline) <= 30
      ? member
      : null;
  return member.shipped > 0 &&
    member.shipped === progress.coopLastUploadedContribution
    ? member
    : null;
}

// C through A credit the full buffs, capped after averaging their uptime.
// AA and AAA cap each artifact at T3 common before averaging.
function buffPoints(lay, earnings, modern) {
  const deflector = Math.max(0, lay - 1);
  const ship = Math.max(0, earnings - 1);
  if (!modern) return 5 * (7.5 * deflector + 0.75 * ship);
  return 5 * (7.5 * Math.min(0.12, deflector) + 0.75 * Math.min(0.5, ship));
}

function artifactBonus(c, elapsed, ready, modern) {
  const history = c.player.isOwn ? c.contributors?.[0]?.buffHistory : null;
  // Integrate from newest to oldest. Relative stamps are ages in seconds.
  // Keep the current buffs through the projected finish.
  let end = -ready,
    total = 0;
  for (let i = (history?.length ?? 0) - 1; i >= 0; i--) {
    const {
      serverTimestamp: stamp,
      eggLayingRate = 1,
      earnings = 1,
    } = history[i];
    // A server clock ahead of the snapshot gives the latest buff zero past uptime.
    const age = stamp > 1e9 ? Math.max(0, c.observedAt - stamp) : stamp;
    if (!nonnegative(age) || age < end) break;
    const start = Math.min(age, elapsed);
    total += (start - end) * buffPoints(eggLayingRate, earnings, modern);
    end = start;
    if (end === elapsed || i === 0) return total / (elapsed + ready);
  }
  // Masked rosters lack a personal history. Approximate uptime from saved gear.
  return c.savedBuffs
    ? buffPoints(c.savedBuffs.lay, c.savedBuffs.earnings, modern)
    : null;
}

const gradeMultipliers = [null, 1, 2, 3.5, 5, 7];

// For active seasonal and leggacy contracts the live feed doesn't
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
    !Number.isInteger(grade) ||
    !gradeMultipliers[grade] ||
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
    gradeMultipliers[grade] *
    (1 + length / 259200) *
    contribution *
    speed;
  const modern = grade >= 4;
  const buffs = artifactBonus(c, elapsed, ready, modern);
  if (buffs === null || !Number.isFinite(base + buffs)) return null;
  const artifacts = Math.min(10, buffs);
  // In C–A each run earns max(0.3, 12 / (size × days)) up to 6%.
  // Token transfer timing is unavailable, so omit token credit.
  const runCap = Math.min(
    20,
    modern ? size - 1 : Math.ceil((size * length) / (2 * 86400)),
  );
  const runBonus = modern ? 5 : 6;
  const flatBonus = modern ? 5 : 0;
  const points = (runs) =>
    Math.ceil((base * (100 + flatBonus + artifacts + runs)) / 100);
  return {
    score: points(runBonus),
    runBonus,
    flatBonus,
    noRuns: points(0),
    runCap,
    ratio,
    speed,
    artifacts,
  };
}
