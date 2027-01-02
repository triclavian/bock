import { validPlayerId } from "../domain/shared.js";
import { fetchProfileBackup } from "./upstream.js";

import { normalize } from "../domain/profile.js";
import { saveProgress } from "./history.js";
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
    .prepare(
      `SELECT tracking_enabled,
        (last_collected_at IS NOT NULL
          OR EXISTS (SELECT 1 FROM progress_snapshots WHERE account_id=player_accounts.id)) AS has_history
       FROM player_accounts WHERE eid=?`,
    )
    .bind(eid)
    .first();
  const enabled = !!row?.tracking_enabled;
  const hasHistory = !!row?.has_history;
  return {
    enabled,
    known: enabled || hasHistory,
    hasHistory,
    available: true,
  };
}
async function setTracking(db, eid, enabled, community = false) {
  if (!db) throw Error("Progress tracking is temporarily unavailable.");
  if (!enabled) {
    // The account foreign key cascades to all saved progress atomically.
    await db.prepare("DELETE FROM player_accounts WHERE eid=?").bind(eid).run();
    return { enabled: false, known: false, hasHistory: false, available: true };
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
export async function clearExpiredEnrollments(db) {
  if (!db) return;
  const now = Math.floor(Date.now() / 1000);
  await db
    .prepare(
      `DELETE FROM player_accounts WHERE tracking_enabled=0
    AND lease_token LIKE 'enroll:%' AND lease_until<=?
    AND last_collected_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM progress_snapshots WHERE account_id=player_accounts.id)`,
    )
    .bind(now)
    .run();
  await db
    .prepare(
      `UPDATE player_accounts SET lease_token=NULL,lease_until=0
    WHERE tracking_enabled=0 AND lease_token LIKE 'enroll:%' AND lease_until<=?`,
    )
    .bind(now)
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
  const result = await db
    .prepare(
      `DELETE FROM player_accounts WHERE eid=? AND tracking_enabled=0 AND lease_token=?
    AND last_collected_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM progress_snapshots WHERE account_id=player_accounts.id)`,
    )
    .bind(eid, token)
    .run();
  if (!result.meta.changes) {
    await db
      .prepare(
        `UPDATE player_accounts SET lease_token=NULL,lease_until=0
      WHERE eid=? AND tracking_enabled=0 AND lease_token=?`,
      )
      .bind(eid, token)
      .run();
  }
}
async function markTrackingCollected(
  db,
  eid,
  community,
  { profile, savedAt = null, leaseToken = null } = {},
) {
  if (!db) return;
  const now = Math.floor(Date.now() / 1000);
  const day = trackingDay(now);
  const preference = community == null ? null : Number(Boolean(community));
  // Keep lifetime counts once per account. Only a validated save can
  // replace them, even when the save did not need another history row.
  // A profile visit can satisfy the daily collection and update consent in
  // one write. Coalesce repeated visits within the hour unless consent changes.
  await db
    .prepare(
      `UPDATE player_accounts SET last_collected_at=?,last_collected_day=?,
    total_crafts=CASE WHEN ? >= COALESCE(activity_saved_at,0) THEN ? ELSE total_crafts END,
    total_missions=CASE WHEN ? >= COALESCE(activity_saved_at,0) THEN ? ELSE total_missions END,
    activity_saved_at=CASE WHEN ? >= COALESCE(activity_saved_at,0) THEN ? ELSE activity_saved_at END,
    community_contracts=COALESCE(?,community_contracts),
    updated_at=CASE WHEN ? IS NULL THEN updated_at ELSE ? END,
    last_seen_at=CASE WHEN ? IS NULL THEN last_seen_at ELSE ? END,
    next_attempt_at=0,lease_until=0,lease_token=NULL WHERE eid=? AND tracking_enabled=1
    AND (? IS NULL OR lease_token=?)
    AND (last_collected_day IS NOT ? OR next_attempt_at<>0 OR lease_until<>0
      OR (activity_saved_at IS NULL AND ? IS NOT NULL)
      OR (? IS NOT NULL AND (community_contracts<>? OR last_seen_at IS NULL OR last_seen_at<=?)))`,
    )
    .bind(
      now,
      day,
      savedAt,
      profile?.totalCrafts ?? null,
      savedAt,
      profile?.totalMissions ?? null,
      savedAt,
      savedAt,
      preference,
      preference,
      now,
      preference,
      now,
      eid,
      leaseToken,
      leaseToken,
      day,
      savedAt,
      preference,
      preference,
      now - 3600,
    )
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
    AND NOT EXISTS (SELECT 1 FROM progress_snapshots WHERE account_id=player_accounts.id)`,
    )
    .bind(eid, token, token)
    .run();
  return result.meta.changes > 0;
}
async function pauseMissingTracking(db, eid, token = null) {
  if (!db) return false;
  // Preserve history while stopping nightly retries for a deleted game account.
  const now = Math.floor(Date.now() / 1000);
  const result = await db
    .prepare(
      `UPDATE player_accounts SET tracking_enabled=0,updated_at=?,
    next_attempt_at=0,lease_until=0,lease_token=NULL
    WHERE eid=? AND tracking_enabled=1 AND (? IS NULL OR lease_token=?)`,
    )
    .bind(now, eid, token, token)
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
  { includeStatus = true, cleanup = true } = {},
) {
  if (!db) throw Error("Progress database unavailable.");
  if (cleanup) await clearExpiredEnrollments(db);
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
    // Each branch seeks a separate range of the collection index. Active
    // leases and future retries never sit in front of the ready queue.
    const pending =
      "tracking_enabled=1 AND (last_collected_day IS NULL OR last_collected_day < ?)";
    // IS TRUE keeps SQLite on the small list of primary keys instead of
    // scanning the collection index for every enabled account.
    const manual = retries.length
      ? `SELECT id FROM player_accounts WHERE tracking_enabled IS TRUE
      AND (last_collected_day IS NULL OR last_collected_day < ?)
      AND eid IN (${retries.map(() => "?").join(",")}) AND lease_until<=? UNION ALL`
      : "";
    const account = await db
      .prepare(
        `UPDATE player_accounts SET lease_token=?,lease_until=?
      WHERE id=(
        ${manual}
        SELECT id FROM player_accounts WHERE tracking_enabled=1 AND lease_until=0
          AND next_attempt_at=0 AND last_collected_day IS NULL
        UNION ALL
        SELECT id FROM player_accounts WHERE tracking_enabled=1 AND lease_until=0
          AND next_attempt_at=0 AND last_collected_day < ?
        UNION ALL
        SELECT id FROM player_accounts WHERE ${pending}
          AND lease_until=0 AND next_attempt_at>0 AND next_attempt_at<=?
        UNION ALL
        SELECT id FROM player_accounts WHERE ${pending}
          AND lease_until>0 AND lease_until<=? AND next_attempt_at<=?
        LIMIT 1
      ) RETURNING eid,community_contracts`,
      )
      .bind(
        token,
        now + 300,
        ...(retries.length ? [day, ...retries, now] : []),
        day,
        day,
        now,
        day,
        now,
        now,
      )
      .first();
    if (!account) break;
    const retryIndex = retries.indexOf(account.eid);
    if (retryIndex !== -1) retries.splice(retryIndex, 1);
    processed++;
    try {
      const backup = await fetchBackup(
        account.eid,
        !!account.community_contracts,
        { includeCoops: false, cacheTtlMs: 0 },
      );
      if (backup.eiUserId !== account.eid)
        throw Error("Game backup ID mismatch.");
      const normalized = normalize(backup);
      // A lease can expire or be cleared by an opt-out during the fetch.
      // Require the original lease for both the snapshot and collection state.
      const progress = await saveProgress(
        db,
        backup,
        account.eid,
        normalized,
        token,
      );
      if (progress.status === "unavailable")
        throw Error("Snapshot write failed.");
      if (progress.status === "saved") saved++;
      await markTrackingCollected(db, account.eid, null, {
        profile: normalized,
        savedAt: progress.savedAt,
        leaseToken: token,
      });
    } catch (error) {
      failed++;
      const missingPlayer =
        error.code === "PLAYER_NOT_FOUND" && error.playerId === account.eid;
      const removedInvalid = missingPlayer
        ? await removeUnverifiedTracking(db, account.eid, token)
        : false;
      const pausedMissing =
        missingPlayer && !removedInvalid
          ? await pauseMissingTracking(db, account.eid, token)
          : false;
      const retired = removedInvalid || pausedMissing;
      const failure = {
        eid: "EI…" + account.eid.slice(-4),
        code: error.code || "COLLECTION_FAILED",
        message: "Collection failed. See server logs for details.",
        removedInvalid,
        pausedMissing,
        retryAt: retired ? null : now + 3600,
      };
      failures.push(failure);
      console.error("Daily progress collection failed", failure.code);
      if (!retired) {
        await db
          .prepare(
            `UPDATE player_accounts SET next_attempt_at=?,lease_until=0,lease_token=NULL
          WHERE eid=? AND lease_token=?`,
          )
          .bind(now + 3600, account.eid, token)
          .run();
      }
    }
  }
  return {
    processed,
    saved,
    failed,
    failures,
    ...(includeStatus ? await trackingStatus(db) : {}),
  };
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
  removeUnverifiedTracking,
  pauseMissingTracking,
  trackingStatus,
  refreshDailyProgress,
};
