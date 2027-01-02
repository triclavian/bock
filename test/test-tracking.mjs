import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mock } from "node:test";
import * as tracking from "../src/server/tracking.js";
import { saveProgress } from "../src/server/history.js";
import { testDatabase } from "./helpers/sqlite-db.mjs";
const { db, sql } = testDatabase();
let now = Date.parse("2026-10-26T17:00:00Z");
mock.method(Date, "now", () => now);
const backup = JSON.parse(readFileSync("test/fixtures/pov.json", "utf8"));
const eid = "EI0000000000000001";
backup.eiUserId = eid;
backup.approxTime = now / 1000;
const lookups = [];
let failLookup = false,
  lookupError,
  duringLookup;
const fetchBackup = async (id, community, options) => {
  lookups.push({ id, community, options });
  if (lookupError) throw lookupError;
  if (failLookup) throw Error("Fixture outage");
  if (duringLookup) await duringLookup(id);
  return { ...structuredClone(backup), eiUserId: id };
};
const t = {
  ...tracking,
  saveProgress,
  refreshDailyProgress: (database, retry = false) =>
    tracking.refreshDailyProgress(database, retry, fetchBackup),
};
assert.equal((await t.trackingSettings(db, eid)).enabled, false);
await t.setTracking(db, eid, true, false);
assert.equal((await t.saveProgress(db, backup, eid)).status, "saved");
await t.markTrackingCollected(db, eid);
assert.equal(
  (await t.refreshDailyProgress(db)).processed,
  0,
  "already visited today",
);
assert.equal(lookups.length, 0);
sql.exec(
  "CREATE TRIGGER block_delete BEFORE DELETE ON player_accounts BEGIN SELECT RAISE(ABORT,'fixture'); END",
);
await assert.rejects(t.setTracking(db, eid, false));
assert.equal(
  sql
    .prepare(
      "SELECT COUNT(*) AS n FROM progress_snapshots WHERE account_id=(SELECT id FROM player_accounts WHERE eid=?)",
    )
    .get(eid).n,
  1,
  "deletion rolls back on failure",
);
assert.equal(
  sql.prepare("SELECT COUNT(*) AS n FROM player_accounts WHERE eid=?").get(eid)
    .n,
  1,
);
sql.exec("DROP TRIGGER block_delete");
await t.setTracking(db, eid, false);
for (const table of ["progress_snapshots", "player_accounts"])
  assert.equal(
    sql.prepare("SELECT COUNT(*) AS n FROM " + table).get().n,
    0,
    table + " removed",
  );
backup.approxTime += 86400;
assert.equal(
  (await t.saveProgress(db, backup, eid)).status,
  "skipped",
  "opt-out enforced in snapshot SQL",
);
assert.equal(
  (await t.refreshDailyProgress(db)).processed,
  0,
  "disabled account is not fetched",
);
assert.equal(
  (await t.trackingSettings(db, eid)).enabled,
  false,
  "collection cannot restore an opted-out account",
);
await t.touchTracking(db, eid, false);
assert.equal(
  sql.prepare("SELECT COUNT(*) AS n FROM player_accounts WHERE eid=?").get(eid)
    .n,
  0,
  "an old profile response cannot re-register a deleted ID",
);
const pendingId = "EI0000000000000098";
const pendingToken = await t.beginTracking(db, pendingId, false);
await t.setTracking(db, pendingId, false);
assert.equal(await t.finishTracking(db, pendingId, pendingToken), false);
assert.equal(
  sql
    .prepare("SELECT COUNT(*) AS n FROM player_accounts WHERE eid=?")
    .get(pendingId).n,
  0,
);
const expiredId = "EI0000000000000099";
const expiredToken = await t.beginTracking(db, expiredId, false);
now += 301000;
assert.equal((await t.refreshDailyProgress(db)).processed, 0);
assert.equal(await t.finishTracking(db, expiredId, expiredToken), false);
assert.equal(
  sql
    .prepare("SELECT COUNT(*) AS n FROM player_accounts WHERE eid=?")
    .get(expiredId).n,
  0,
  "interrupted validation reservations expire without collection",
);
await t.setTracking(db, eid, true, true);
now += 86400000;
backup.approxTime = now / 1000;
let result = await t.refreshDailyProgress(db);
assert.equal(result.processed, 1);
assert.equal(result.saved, 1);
assert.equal(result.due, 0);
assert.equal(lookups.at(-1).community, true);
assert.equal(lookups.at(-1).options.includeCoops, false);
assert.equal(lookups.at(-1).options.cacheTtlMs, 0);
assert.equal(
  (await t.refreshDailyProgress(db)).processed,
  0,
  "daily runs are idempotent",
);
now += 86400000;
backup.approxTime = now / 1000;
result = await t.refreshDailyProgress(db);
assert.equal(result.processed, 1);
assert.equal(result.saved, 0);
assert.equal(result.due, 0);
assert.equal(
  sql.prepare("SELECT last_collected_day FROM player_accounts").get()
    .last_collected_day,
  t.trackingDay(),
);
assert.equal(
  sql.prepare("SELECT count(*) n FROM progress_snapshots").get().n,
  1,
);
// An opt-out during the remote fetch blocks both history writes and collection.
now += 86400000;
backup.approxTime = now / 1000;
duringLookup = async (id) => t.setTracking(db, id, false);
await t.refreshDailyProgress(db);
assert.equal(
  sql.prepare("SELECT COUNT(*) AS n FROM progress_snapshots").get().n,
  0,
);
assert.equal((await t.trackingSettings(db, eid)).enabled, false);
// Re-enrollment can reuse the same numeric ID. A stale collector still
// must not write its old backup or mark the new enrollment collected.
await t.setTracking(db, eid, true);
duringLookup = async (id) => {
  await t.setTracking(db, id, false);
  await t.setTracking(db, id, true);
};
const stale = await tracking.refreshDailyProgress(db, false, fetchBackup, 1);
assert.equal(stale.saved, 0);
assert.equal(stale.due, 1);
assert.equal(
  sql.prepare("SELECT count(*) n FROM progress_snapshots").get().n,
  0,
);
duringLookup = null;
// An unusable save must not satisfy today's collection.
backup.approxTime = 0;
const invalidSave = await t.refreshDailyProgress(db);
assert.equal(invalidSave.failed, 1);
assert.equal(invalidSave.pending, 1);
assert.equal(invalidSave.saved, 0);
assert.equal(invalidSave.nextRetryAt, now / 1000 + 3600);
now += 3600000;
backup.approxTime = now / 1000;
failLookup = true;
result = await t.refreshDailyProgress(db);
assert.equal(result.failed, 1);
assert.equal(result.failures[0].eid, "EI…0001");
assert.equal(
  result.failures[0].message,
  "Collection failed. See server logs for details.",
);
assert.equal(result.failures[0].retryAt, now / 1000 + 3600);
assert.equal(
  result.pending,
  1,
  "cooldown is still pending, not a successful collection",
);
assert.equal(result.nextRetryAt, now / 1000 + 3600);
assert.equal(
  (await t.refreshDailyProgress(db)).processed,
  0,
  "failure backoff prevents repeat fetches",
);
const beforeRetry = lookups.length;
const retried = await t.refreshDailyProgress(db, true);
assert.equal(
  retried.processed,
  1,
  "explicit owner retry can bypass the cooldown",
);
assert.equal(
  lookups.length,
  beforeRetry + 1,
  "a failed retry is not repeated within the batch",
);
assert.equal(retried.pending, 1);
failLookup = false;
now += 3600000;
backup.approxTime = now / 1000;
assert.equal(
  (await t.refreshDailyProgress(db)).processed,
  1,
  "failed account can retry",
);
// A second opted-in account is independent of the first player's history.
const legacy = "EI0000000000000002";
await t.setTracking(db, legacy, true);
assert.equal((await t.trackingStatus(db)).accounts, 2);
assert.equal((await t.trackingSettings(db, legacy)).enabled, true);
// Calendar days use Chicago, including UTC midnight and daylight saving changes.
assert.equal(
  t.trackingDay(Date.parse("2026-10-27T02:00:00Z") / 1000),
  "2026-10-26",
);
assert.equal(
  t.trackingDay(Date.parse("2026-11-01T07:30:00Z") / 1000),
  "2026-11-01",
);
// A live lease prevents another collector from fetching the same account.
sql
  .prepare(
    "UPDATE player_accounts SET last_collected_day=NULL,lease_until=? WHERE eid=?",
  )
  .run(now / 1000 + 300, legacy);
assert.equal((await t.refreshDailyProgress(db)).processed, 0);
now += 301000;
// A crashed collector must not put its expired lease ahead of fresh work.
sql
  .prepare(
    "UPDATE player_accounts SET last_collected_day='2020-01-01' WHERE eid=?",
  )
  .run(eid);
assert.equal((await t.refreshDailyProgress(db)).processed, 2);
assert.deepEqual(
  lookups.slice(-2).map((row) => row.id),
  [eid, legacy],
);

const invalid = "EI0000000000000003";
await t.setTracking(db, invalid, true, false);
lookupError = Object.assign(
  Error("user does not exist with user id " + invalid),
  {
    code: "PLAYER_NOT_FOUND",
    playerId: invalid,
  },
);
result = await t.refreshDailyProgress(db);
assert.equal(result.failed, 1);
assert.equal(result.failures[0].removedInvalid, true);
assert.equal(result.failures[0].retryAt, null);
assert.equal((await t.trackingSettings(db, invalid)).known, false);
assert.equal(
  (await t.refreshDailyProgress(db)).processed,
  0,
  "nonexistent player is not retried forever",
);
await t.setTracking(db, invalid, true, false);
assert.equal(
  (
    await t.saveProgress(
      db,
      { ...backup, eiUserId: invalid, approxTime: now / 1000 },
      invalid,
    )
  ).status,
  "saved",
);
assert.equal(
  await t.removeUnverifiedTracking(db, invalid),
  false,
  "existing progress history is never discarded",
);
result = await t.refreshDailyProgress(db);
assert.equal(result.failed, 1);
assert.equal(result.failures[0].removedInvalid, false);
assert.equal(result.failures[0].pausedMissing, true);
assert.equal(result.failures[0].retryAt, null);
assert.equal(result.pending, 0);
const pausedSettings = await t.trackingSettings(db, invalid);
assert.equal(pausedSettings.enabled, false);
assert.equal(pausedSettings.known, true);
assert.equal(pausedSettings.hasHistory, true);
assert.equal(
  sql
    .prepare(
      "SELECT COUNT(*) AS n FROM progress_snapshots WHERE account_id=(SELECT id FROM player_accounts WHERE eid=?)",
    )
    .get(invalid).n,
  1,
  "pausing a missing account keeps its saved history",
);
assert.equal(
  (await t.refreshDailyProgress(db)).processed,
  0,
  "paused missing account is not retried",
);
// Failed or expired re-enrollment attempts must not delete preserved history.
const retryEnrollToken = await t.beginTracking(db, invalid, false);
await t.cancelTracking(db, invalid, retryEnrollToken);
assert.equal(
  sql
    .prepare(
      "SELECT COUNT(*) AS n FROM progress_snapshots WHERE account_id=(SELECT id FROM player_accounts WHERE eid=?)",
    )
    .get(invalid).n,
  1,
  "canceling re-enrollment preserves prior history",
);
const expiredReenroll = await t.beginTracking(db, invalid, false);
now += 301000;
await t.clearExpiredEnrollments(db);
assert.equal(await t.finishTracking(db, invalid, expiredReenroll), false);
assert.equal(
  sql
    .prepare(
      "SELECT COUNT(*) AS n FROM progress_snapshots WHERE account_id=(SELECT id FROM player_accounts WHERE eid=?)",
    )
    .get(invalid).n,
  1,
  "expiring re-enrollment preserves prior history",
);
const resumeToken = await t.beginTracking(db, invalid, false);
assert.equal(await t.finishTracking(db, invalid, resumeToken), true);
assert.equal((await t.trackingSettings(db, invalid)).enabled, true);
await t.setTracking(db, invalid, false);
lookupError = null;

const worker = (await import("./helpers/worker.mjs")).default;
const env = { DB: db };
let res = await worker.fetch(
  new Request("https://example.test/api/tracking", {
    method: "POST",
    body: JSON.stringify({ eid, enabled: false }),
  }),
  env,
);
assert.equal((await res.json()).enabled, false);
res = await worker.fetch(
  new Request("https://example.test/api/tracking?eid=" + eid),
  env,
);
assert.equal((await res.json()).enabled, false);
res = await worker.fetch(
  new Request("https://example.test/api/tracking", {
    method: "POST",
    body: JSON.stringify({ eid, enabled: "yes" }),
  }),
  env,
);
assert.equal(res.status, 400);
// A malformed or nonexistent ID must not remain enrolled after a failed lookup.
const originalFetch = globalThis.fetch;
const missingText = "user does not exist with user id " + invalid;
const missingBytes = Buffer.from(missingText);
try {
  globalThis.fetch = async () =>
    new Response(
      Buffer.concat([
        Buffer.from([42, missingBytes.length]),
        missingBytes,
      ]).toString("base64"),
    );
  res = await worker.fetch(
    new Request("https://example.test/api/profile", {
      method: "POST",
      body: JSON.stringify({ eid: invalid, trackProgress: true }),
    }),
    env,
  );
  assert.equal(res.status, 404);
  assert.equal((await t.trackingSettings(db, invalid)).known, false);
  globalThis.fetch = async () => new Response("Outage", { status: 503 });
  res = await worker.fetch(
    new Request("https://example.test/api/profile", {
      method: "POST",
      body: JSON.stringify({ eid: invalid, trackProgress: true }),
    }),
    env,
  );
  assert.equal(res.status, 502);
  assert.equal(
    (await t.trackingSettings(db, invalid)).known,
    false,
    "a transient outage does not enroll an unverified new ID",
  );
} finally {
  globalThis.fetch = originalFetch;
}
sql.close();
console.log(
  "Tracking passes atomic full deletion, in-flight write blocking, defaults, account isolation, daily deduplication, Chicago day boundaries, leases, failure backoff and community consent.",
);
