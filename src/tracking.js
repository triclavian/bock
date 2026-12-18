import { pendingTruthEggs, POV_FACTS } from "./pov.js";
import { validPlayerId } from "./shared.js";
import { fetchProfileBackup } from "./upstream.js";

import { normalize } from "./profile.js";
import {
  saveProgress,
  saveContractProgress,
  backfillProgressCharts,
} from "./history.js";
const TRACKING_TIMEZONE = "America/Chicago";

function trackingDay(time = Date.now() / 1000) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TRACKING_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(time * 1000));
  return ["year", "month", "day"]
    .map((key) => parts.find((p) => p.type === key).value)
    .join("-");
}
async function trackingSettings(db, eid) {
  if (!db) return { enabled: false, available: false };
  const row = await db
    .prepare("SELECT tracking_enabled FROM player_accounts WHERE eid=?")
    .bind(eid)
    .first();
  return {
    enabled: !!row?.tracking_enabled,
    known: !!row?.tracking_enabled,
    available: true,
  };
}
async function setTracking(db, eid, enabled, community = false) {
  if (!db) throw Error("Progress tracking is temporarily unavailable.");
  if (!enabled) {
    await db.batch([
      db.prepare("DELETE FROM progress_snapshots WHERE eid=?").bind(eid),
      db.prepare("DELETE FROM contract_snapshots WHERE eid=?").bind(eid),
      db.prepare("DELETE FROM player_accounts WHERE eid=?").bind(eid),
    ]);
    return { enabled: false, known: false, available: true };
  }
  const now = Math.floor(Date.now() / 1000);
  await db
    .prepare(
      `INSERT INTO player_accounts
    (eid,tracking_enabled,community_contracts,created_at,updated_at)
    VALUES (?,?,?,?,?) ON CONFLICT(eid) DO UPDATE SET
    tracking_enabled=excluded.tracking_enabled,
    community_contracts=excluded.community_contracts,updated_at=excluded.updated_at`,
    )
    .bind(eid, enabled ? 1 : 0, community ? 1 : 0, now, now)
    .run();
  return { enabled, available: true };
}
async function touchTracking(db, eid, community) {
  if (!db) return;
  const now = Math.floor(Date.now() / 1000);
  await db
    .prepare(
      `UPDATE player_accounts SET community_contracts=?,updated_at=?,last_seen_at=?
       WHERE eid=? AND tracking_enabled=1`,
    )
    .bind(community ? 1 : 0, now, now, eid)
    .run();
}
async function clearExpiredEnrollments(db) {
  if (!db) return;
  await db
    .prepare(
      `DELETE FROM player_accounts WHERE tracking_enabled=0
    AND lease_token LIKE 'enroll:%' AND lease_until<=?`,
    )
    .bind(Math.floor(Date.now() / 1000))
    .run();
}
// Reserve only explicit opt-ins while validating their game ID. Deleting the
// reservation cancels enrollment: the completion step updates, never inserts.
async function beginTracking(db, eid, community) {
  await clearExpiredEnrollments(db);
  const now = Math.floor(Date.now() / 1000),
    token = "enroll:" + crypto.randomUUID();
  const row = await db
    .prepare(
      `INSERT INTO player_accounts
    (eid,tracking_enabled,community_contracts,created_at,updated_at,lease_token,lease_until)
    VALUES (?,0,?,?,?,?,?) ON CONFLICT(eid) DO UPDATE SET
    community_contracts=excluded.community_contracts,updated_at=excluded.updated_at,
    lease_token=excluded.lease_token,lease_until=excluded.lease_until
    WHERE tracking_enabled=0 AND lease_until<=? RETURNING eid`,
    )
    .bind(eid, community ? 1 : 0, now, now, token, now + 300, now)
    .first();
  if (!row)
    throw Object.assign(
      Error("Tracking enrollment is already in progress. Please retry."),
      { status: 409 },
    );
  return token;
}
async function finishTracking(db, eid, token) {
  const result = await db
    .prepare(
      `UPDATE player_accounts SET tracking_enabled=1,
    lease_token=NULL,lease_until=0 WHERE eid=? AND tracking_enabled=0 AND lease_token=?`,
    )
    .bind(eid, token)
    .run();
  return result.meta.changes > 0;
}
async function cancelTracking(db, eid, token) {
  await db
    .prepare(
      "DELETE FROM player_accounts WHERE eid=? AND tracking_enabled=0 AND lease_token=?",
    )
    .bind(eid, token)
    .run();
}
async function markTrackingCollected(db, eid) {
  if (!db) return;
  const now = Math.floor(Date.now() / 1000);
  await db
    .prepare(
      `UPDATE player_accounts SET last_collected_at=?,last_collected_day=?,
    next_attempt_at=0,lease_until=0,lease_token=NULL WHERE eid=? AND tracking_enabled=1`,
    )
    .bind(now, trackingDay(now), eid)
    .run();
}
const dueTrackingSql = `tracking_enabled=1 AND (last_collected_day IS NULL OR last_collected_day < ?)
  AND next_attempt_at<=? AND lease_until<=?`;
async function removeUnverifiedTracking(db, eid, token = null) {
  if (!db) return false;
  // A definitive missing-player response may discard enrollment, never history.
  const result = await db
    .prepare(
      `DELETE FROM player_accounts WHERE eid=? AND tracking_enabled=1
    AND last_collected_at IS NULL AND (? IS NULL OR lease_token=?)
    AND NOT EXISTS (SELECT 1 FROM progress_snapshots WHERE eid=player_accounts.eid)
    AND NOT EXISTS (SELECT 1 FROM contract_snapshots WHERE eid=player_accounts.eid)`,
    )
    .bind(eid, token, token)
    .run();
  return result.meta.changes > 0;
}
async function trackingStatus(db) {
  if (!db) throw Error("Progress database unavailable.");
  const now = Math.floor(Date.now() / 1000);
  const totals = await db
    .prepare(
      `SELECT COUNT(*) AS accounts,
    COALESCE(SUM(tracking_enabled),0) AS enabled FROM player_accounts`,
    )
    .first();
  const due = await db
    .prepare(
      `SELECT COUNT(*) AS count FROM player_accounts WHERE ${dueTrackingSql}`,
    )
    .bind(trackingDay(now), now, now)
    .first();
  const pending = await db
    .prepare(
      `SELECT COUNT(*) AS count, MIN(CASE WHEN next_attempt_at>? THEN next_attempt_at END) AS next_retry_at
    FROM player_accounts WHERE tracking_enabled=1 AND (last_collected_day IS NULL OR last_collected_day < ?)`,
    )
    .bind(now, trackingDay(now))
    .first();
  return {
    ...totals,
    due: due.count,
    pending: pending.count,
    nextRetryAt: pending.next_retry_at,
    day: trackingDay(now),
    timezone: TRACKING_TIMEZONE,
  };
}
async function refreshDailyProgress(
  db,
  retryDeferred = false,
  fetchBackup = fetchProfileBackup,
  limit = 10,
) {
  if (!db) throw Error("Progress database unavailable.");
  await clearExpiredEnrollments(db);
  let processed = 0,
    saved = 0,
    failed = 0;
  const failures = [];
  const startedAt = Math.floor(Date.now() / 1000);
  // An explicit owner refresh can retry delayed failures now. Take a bounded
  // snapshot so each delayed account is attempted only once in this invocation.
  const retries = retryDeferred
    ? (
        await db
          .prepare(
            `SELECT eid FROM player_accounts
    WHERE tracking_enabled=1 AND (last_collected_day IS NULL OR last_collected_day < ?)
    AND next_attempt_at>? AND lease_until<=? ORDER BY eid LIMIT 10`,
          )
          .bind(trackingDay(startedAt), startedAt, startedAt)
          .all()
      ).results.map((a) => a.eid)
    : [];
  // Bounded batches are safe to repeat; a lease prevents concurrent daily runs.
  for (let i = 0; i < limit; i++) {
    const now = Math.floor(Date.now() / 1000),
      day = trackingDay(now);
    const token = crypto.randomUUID();
    const eligible = retries.length
      ? `tracking_enabled=1 AND (last_collected_day IS NULL OR last_collected_day < ?)
        AND (next_attempt_at<=? OR eid IN (${retries.map(() => "?").join(",")})) AND lease_until<=?`
      : dueTrackingSql;
    const args = [day, now, ...retries, now];
    const account = await db
      .prepare(
        `UPDATE player_accounts SET lease_token=?,lease_until=?
      WHERE eid=(SELECT eid FROM player_accounts WHERE ${eligible} ORDER BY eid LIMIT 1)
      AND ${eligible} RETURNING eid,community_contracts`,
      )
      .bind(token, now + 300, ...args, ...args)
      .first();
    if (!account) break;
    const retryIndex = retries.indexOf(account.eid);
    if (retryIndex !== -1) retries.splice(retryIndex, 1);
    processed++;
    try {
      const backup = await fetchBackup(
        account.eid,
        !!account.community_contracts,
      );
      if (backup.eiUserId !== account.eid)
        throw Error("Game backup ID mismatch.");
      const normalized = normalize(backup);
      const progress = await saveProgress(db, backup, account.eid, normalized);
      const contracts = await saveContractProgress(
        db,
        backup,
        account.eid,
        normalized,
      );
      if (
        progress.status === "unavailable" ||
        contracts.status === "unavailable"
      )
        throw Error("Snapshot write failed.");
      if (progress.status === "saved") saved++;
      const finishedAt = Math.floor(Date.now() / 1000);
      await db
        .prepare(
          `UPDATE player_accounts SET last_collected_at=?,last_collected_day=?,
        next_attempt_at=0,lease_until=0,lease_token=NULL WHERE eid=? AND lease_token=? AND tracking_enabled=1`,
        )
        .bind(finishedAt, trackingDay(finishedAt), account.eid, token)
        .run();
    } catch (error) {
      failed++;
      const removedInvalid =
        error.code === "PLAYER_NOT_FOUND" && error.playerId === account.eid
          ? await removeUnverifiedTracking(db, account.eid, token)
          : false;
      const failure = {
        eid: "EI…" + account.eid.slice(-4),
        code: error.code || "COLLECTION_FAILED",
        message: "Collection failed. See server logs for details.",
        removedInvalid,
        retryAt: removedInvalid ? null : now + 3600,
      };
      failures.push(failure);
      console.error("Daily progress collection failed", failure.code);
      await db
        .prepare(
          `UPDATE player_accounts SET next_attempt_at=?,lease_until=0,lease_token=NULL
        WHERE eid=? AND lease_token=?`,
        )
        .bind(now + 3600, account.eid, token)
        .run();
    }
  }
  let chartsBackfilled = 0;
  try {
    chartsBackfilled = await backfillProgressCharts(db);
  } catch (error) {
    console.error("Chart backfill failed");
  }
  return {
    processed,
    saved,
    failed,
    failures,
    chartsBackfilled,
    ...(await trackingStatus(db)),
  };
}
async function truthEggReport(db) {
  const { results } = await db
    .prepare(
      `
    SELECT s.truth_eggs AS locked, s.pov_shifts AS shifts,
      json_extract(s.data, '$.virtue.lockedByEgg') AS earned,
      json_extract(s.data, '$.virtue.deliveredByEgg') AS delivered
    FROM player_accounts a
    JOIN progress_snapshots s ON s.eid=a.eid AND s.saved_at=(
      SELECT MAX(saved_at) FROM progress_snapshots WHERE eid=a.eid
    )
    WHERE a.tracking_enabled=1
    ORDER BY s.truth_eggs DESC, s.pov_shifts
  `,
    )
    .all();
  return results.map(({ locked, shifts, earned, delivered }) => {
    const counts = JSON.parse(earned);
    const eggs = JSON.parse(delivered);
    const known =
      Array.isArray(counts) &&
      Array.isArray(eggs) &&
      counts.reduce((n, x) => n + x, 0) === locked;
    const pending = known
      ? POV_FACTS.eggs.reduce(
          (n, _, i) => n + pendingTruthEggs(eggs[i] ?? 0, counts[i] ?? 0),
          0,
        )
      : null;
    return { locked, pending, shifts };
  });
}
export {
  TRACKING_TIMEZONE,
  validPlayerId,
  trackingDay,
  trackingSettings,
  setTracking,
  touchTracking,
  beginTracking,
  finishTracking,
  cancelTracking,
  markTrackingCollected,
  dueTrackingSql,
  removeUnverifiedTracking,
  trackingStatus,
  refreshDailyProgress,
  truthEggReport,
};
