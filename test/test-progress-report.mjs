import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { progressReport } from "../ops/progress-report.mjs";
process.env.TZ = "America/Chicago";
const db = new DatabaseSync(":memory:");
db.exec(
  `CREATE TABLE player_accounts(id INTEGER PRIMARY KEY, tracking_enabled, created_at, last_collected_day, last_collected_at, next_attempt_at);
   CREATE TABLE progress_snapshots(account_id)`,
);
const query = (sql, params) =>
  db.prepare(sql).all({ 1: params[0], 2: params[1], 3: params[2] });
const winter = new Date("2026-12-24T05:17Z");
assert.ok((await progressReport(query, winter)).failed);
db.exec(`INSERT INTO player_accounts(tracking_enabled, created_at, last_collected_day, last_collected_at, next_attempt_at) VALUES
(1,0,'2026-12-23',unixepoch('2026-12-24 03:00'),0),
(0,0,NULL,NULL,0),
(0,0,'2026-12-20',unixepoch('2026-12-21 03:00'),0),
(0,0,NULL,NULL,0),
(1,unixepoch('2026-12-24 05:00'),NULL,NULL,0);
INSERT INTO progress_snapshots(account_id) VALUES (4)`);
const healthy = await progressReport(query, winter);
assert.equal(healthy.failed, false);
assert.match(healthy.summary, /Central \| 1/);
assert.match(healthy.summary, /Paused \(missing in game\) \| 2/);
db.exec(`INSERT INTO player_accounts(tracking_enabled, created_at, last_collected_day, last_collected_at, next_attempt_at) VALUES
(1,0,'2026-12-24',0,0),
(1,0,'2026-12-22',0,33),
(1,0,NULL,NULL,0)`);
const bad = await progressReport(query, new Date("2026-12-24T14:00Z"));
assert.ok(bad.failed);
assert.equal(bad.status, "2 overdue");
assert.match(bad.summary, /retry recorded \| 1/);
assert.match(bad.summary, /later day \| 1/);
for (const [time, day] of [
  ["2026-07-02T05:17Z", "2026-07-01"],
  ["2026-03-08T10:00Z", "2026-03-07"],
  ["2026-11-01T10:00Z", "2026-10-31"],
  ["2026-12-24T04:59Z", "2026-12-22"],
]) {
  await progressReport((sql, params) => {
    assert.equal(params[0], day);
    return query(sql, params);
  }, new Date(time));
}
await assert.rejects(progressReport(() => [], winter));
db.close();
