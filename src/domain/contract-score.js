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
// Replaying 513 timed buff histories confirmed 7.5% for a 12% AA/AAA
// Deflector, versus 4.5% for the same Deflector in C–A.
function buffPoints(lay, earnings, modern) {
  const deflector = Math.max(0, lay - 1);
  const ship = Math.max(0, earnings - 1);
  if (!modern) return 5 * (7.5 * deflector + 0.75 * ship);
  return 5 * (12.5 * Math.min(0.12, deflector) + 0.75 * Math.min(0.5, ship));
}

function artifactBonus(c, elapsed, ready, modern, since = 0) {
  const duration = elapsed - since + ready;
  if (!(duration > 0)) return null;
  const history = c.player.isOwn ? c.contributors?.[0]?.buffHistory : null;
  // Integrate from newest to oldest. Relative stamps are ages in seconds.
  // Keep the current buffs through the projected finish, and ignore buffs
  // changed after a completed contract finished.
  let end = since - ready,
    total = 0;
  for (let i = (history?.length ?? 0) - 1; i >= 0; i--) {
    const {
      serverTimestamp: stamp,
      eggLayingRate = 1,
      earnings = 1,
    } = history[i];
    // A server clock ahead of the snapshot gives the latest buff zero past uptime.
    const age = stamp > 1e9 ? Math.max(0, c.observedAt - stamp) : stamp;
    if (!nonnegative(age)) break;
    if (since > 0 && age < since) continue;
    if (age < end) break;
    const start = Math.min(age, elapsed);
    total += (start - end) * buffPoints(eggLayingRate, earnings, modern);
    end = start;
    if (end === elapsed || i === 0) return total / duration;
  }
  // Masked rosters lack a personal history. Approximate uptime from saved gear.
  return c.savedBuffs
    ? buffPoints(c.savedBuffs.lay, c.savedBuffs.earnings, modern)
    : null;
}

const gradeMultipliers = [null, 1, 2, 3.5, 5, 7];

// For active and recently closed seasonal and leggacy contracts the live feed
// doesn't report total runs sent, so compute both endpoints instead of guessing.
export function contractScore({ c, ready, checkInDelay = 0 }) {
  const {
    player,
    grade,
    lengthSeconds: length,
    maxCoopSize: size,
    secondsRemaining: left,
    target,
  } = c;
  if (
    c.officialScore > 0 ||
    !player ||
    !Number.isInteger(grade) ||
    !gradeMultipliers[grade] ||
    !Number.isInteger(size) ||
    size < 2 ||
    !Number.isFinite(length) ||
    !Number.isFinite(left) ||
    !(target > 0) ||
    !nonnegative(player.shipped)
  )
    return null;
  const complete = contractComplete(c);
  if (complete) {
    const since = c.allGoalsAchieved ? c.secondsSinceAllGoalsAchieved : 0;
    if (
      !nonnegative(since) ||
      (!c.allGoalsAchieved && (!nonnegative(left) || left > length))
    )
      return null;
    const elapsed = length - left;
    const duration = elapsed - since;
    if (!(duration > 0) || duration > length) return null;
    const buffs = artifactBonus(c, elapsed, 0, grade >= 4, since);
    if (buffs === null) return null;
    return scoreFromTotals({
      grade,
      length,
      duration,
      ratio: (player.shipped * size) / target,
      members: c.production?.length || size,
      buffs,
    });
  }
  if (
    !nonnegative(left) ||
    left > length ||
    !nonnegative(ready) ||
    !nonnegative(checkInDelay) ||
    ready > left ||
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
  const buffs = artifactBonus(c, elapsed, ready, grade >= 4);
  if (buffs === null) return null;
  return scoreFromTotals({
    grade,
    length,
    // Waiting for a check-in costs speed. Don't credit extra eggs or
    // artifact uptime after the coop already has enough to finish.
    duration: Math.min(length, duration + checkInDelay),
    // Fair share uses capacity. Chicken runs use the participating roster.
    ratio: (eggs * size) / target,
    members: c.production?.length || size,
    buffs,
  });
}

// Live estimates show full run credit. A historical replay can supply the
// actual run count without using the game's awarded teamwork score.
// 30,341 of 31,050 final scores matched exactly with recorded runs and
// buff time (2026 releases, #139). See docs/game-api.md for the replay.
export function scoreFromTotals({
  grade,
  length,
  duration,
  ratio,
  members,
  buffs,
  runs,
}) {
  if (
    !Number.isInteger(grade) ||
    !gradeMultipliers[grade] ||
    !Number.isInteger(members) ||
    members < 1 ||
    !Number.isFinite(length) ||
    !Number.isFinite(duration) ||
    duration <= 0 ||
    duration > length ||
    !nonnegative(ratio) ||
    !nonnegative(buffs) ||
    (runs !== undefined && (!Number.isSafeInteger(runs) || runs < 0))
  )
    return null;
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
  const artifacts = Math.min(10, buffs);
  // Keep fractional thresholds until after pricing partial runs in C–A.
  // Token transfer timing is unavailable, so omit token credit.
  // A player alone at the finish may have sent runs before others left.
  const threshold = Math.min(
    20,
    modern ? Math.max(1, members - 1) : (members * length) / (2 * 86400),
  );
  const runCap = members === 1 && !runs ? 0 : Math.ceil(threshold);
  const runBonus = (modern ? 5 : 6) * Math.min(1, (runs ?? runCap) / threshold);
  const flatBonus = modern ? 5 : 0;
  // The AA/AAA multiplier applies to teamwork too. Round only once.
  const points = (credit) =>
    Math.ceil(base * (1 + (artifacts + credit) / 100) * (1 + flatBonus / 100));
  const score = points(runBonus);
  if (!Number.isFinite(score)) return null;
  return {
    score,
    runBonus,
    flatBonus,
    noRuns: points(0),
    runCap,
    ratio,
    speed,
    artifacts,
  };
}
