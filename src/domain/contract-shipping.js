import { MAX_OFFLINE_SECONDS } from "./shared.js";

export const nonnegative = (n) => Number.isFinite(n) && n >= 0;
function contractComplete(coop) {
  return (
    !!coop.allGoalsAchieved ||
    (coop.target > 0 && coop.totalAmount >= coop.target)
  );
}
function completionTime(coop) {
  if (
    !contractComplete(coop) ||
    !Number.isFinite(coop.observedAt) ||
    !nonnegative(coop.secondsSinceAllGoalsAchieved)
  )
    return null;
  return coop.observedAt - coop.secondsSinceAllGoalsAchieved;
}
function checkedInAfterFinish(member, coop) {
  const finish = completionTime(coop);
  return (
    !!member.finalized ||
    (finish !== null &&
      Number.isFinite(member.lastFarmSaveAt) &&
      member.lastFarmSaveAt > 0 &&
      member.lastFarmSaveAt >= finish)
  );
}

// Reported delivery already accounts for laying versus shipping limits.
// Only estimate active contracts: later check-ins replace the timestamps needed
// to reconstruct unreported eggs at completion.
function estimateBacklog(member, coop, at = coop.observedAt) {
  const complete = contractComplete(coop);
  const observed = Number.isFinite(coop.observedAt) ? coop.observedAt : null;
  let asOf = complete
    ? completionTime(coop)
    : Number.isFinite(at)
      ? at
      : observed;
  if (!complete && observed !== null && asOf !== null) {
    asOf = Math.max(observed, asOf);
    if (Number.isFinite(coop.secondsRemaining))
      asOf = Math.min(asOf, observed + coop.secondsRemaining);
  }
  const result = {
    pending: null,
    offlineSeconds: null,
    rate: nonnegative(member.rate) ? member.rate : null,
    asOf,
  };
  const lastSave =
    Number.isFinite(member.lastFarmSaveAt) && member.lastFarmSaveAt > 0
      ? member.lastFarmSaveAt
      : null;
  if (complete) return result;
  if (member.finalized) return { ...result, pending: 0, offlineSeconds: 0 };
  let age =
    lastSave !== null && asOf !== null
      ? Math.max(0, asOf - lastSave)
      : member.offlineSeconds > 0 && Number.isFinite(member.offlineSeconds)
        ? Math.max(
            0,
            member.offlineSeconds +
              (asOf !== null && observed !== null ? asOf - observed : 0),
          )
        : null;
  if (age === null || result.rate === null) return result;
  age = Math.min(
    MAX_OFFLINE_SECONDS,
    nonnegative(member.siloSeconds) ? member.siloSeconds : MAX_OFFLINE_SECONDS,
    age,
  );
  const pending = age * result.rate;
  return {
    ...result,
    pending: nonnegative(pending) ? pending : null,
    offlineSeconds: age,
  };
}

function teamShipping(coop, at = coop.observedAt) {
  const members = coop.production || [];
  const shipped = Math.max(
    nonnegative(coop.totalAmount) ? coop.totalAmount : 0,
    members.reduce((n, m) => n + (nonnegative(m.shipped) ? m.shipped : 0), 0),
  );
  const complete = contractComplete(coop);
  const backlogs = complete
    ? []
    : members.map((m) => estimateBacklog(m, coop, at));
  return {
    shipped,
    pending: backlogs.reduce(
      (n, m) => n + (nonnegative(m.pending) ? m.pending : 0),
      0,
    ),
    known: backlogs.filter((m) => nonnegative(m.pending)).length,
    complete,
    checkedIn: complete
      ? members.filter((m) => checkedInAfterFinish(m, coop)).length
      : 0,
  };
}

export {
  contractComplete,
  completionTime,
  checkedInAfterFinish,
  estimateBacklog,
  teamShipping,
};
