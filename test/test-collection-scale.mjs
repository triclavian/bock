import { mock } from "node:test";
import worker from "./helpers/worker.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { testDatabase } from "./helpers/sqlite-db.mjs";
import {
  markTrackingCollected,
  refreshDailyProgress,
  trackingDay,
} from "../src/server/tracking.js";
import { restoreSnapshot } from "../src/server/history.js";
import { projectChart } from "../src/server/chart.js";

const { db, sql } = testDatabase();
const now = 1792809583;
mock.method(Date, "now", () => now * 1000);
const backup = JSON.parse(readFileSync("test/fixtures/pov.json", "utf8"));
backup.approxTime = now;
backup.artifactsDb = {
  ...backup.artifactsDb,
  missionProgress: Array.from({ length: 10 }, (_, ship) => ({
    ship,
    level: 6,
    points: 1200,
  })),
};
// Keep the 6,000-row query plans and drain both due queues on every run.
// Two full ticks exercise concurrent claims and exhaustion. The full workload
// is still available for changes to collection or database performance.
const ticks = process.env.BOCK_COLLECTION_STRESS === "1" ? 100 : 2;
const due = ticks * 30;
const lastDue = 3000 + due;
sql
  .prepare(
    `WITH RECURSIVE ids(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM ids WHERE n<6000)
INSERT INTO player_accounts(eid,created_at,updated_at,last_collected_day,next_attempt_at,lease_until)
SELECT printf('EI%016d',n),0,0,CASE WHEN n<=1000 OR n>? THEN ? WHEN n<=? THEN '2020-01-01' END,
CASE WHEN n BETWEEN 1001 AND 2000 THEN ? ELSE 0 END,
CASE WHEN n BETWEEN 2001 AND 3000 THEN ? ELSE 0 END FROM ids`,
  )
  .run(lastDue, trackingDay(now), 3000 + due / 2, now + 3600, now + 300);
const prepare = db.prepare;
let claims = 0;
const historyPlans = new Set();
db.prepare = (query) => {
  if (/RETURNING\s+eid,\s*community_contracts/i.test(query) && claims++ === 0) {
    const plan = sql
      .prepare("EXPLAIN QUERY PLAN " + query)
      .all()
      .map((r) => r.detail);
    assert.equal(
      plan.filter(
        (d) =>
          d.includes("SEARCH") && d.includes("player_accounts_collection_due"),
      ).length,
      4,
      plan.join("\n"),
    );
    assert.ok(!plan.some((d) => /SCAN|TEMP B-TREE/.test(d)));
  }
  const operation = query.includes("INSERT INTO progress_snapshots")
    ? "save"
    : query.includes("WITH page AS")
      ? "page"
      : null;
  if (operation && !historyPlans.has(operation)) {
    const plan = sql
      .prepare("EXPLAIN QUERY PLAN " + query)
      .all()
      .map((r) => r.detail);
    assert.ok(
      plan.some(
        (d) =>
          d.includes("SEARCH") && d.includes("progress_snapshots_legendaries"),
      ),
      plan.join("\n"),
    );
    historyPlans.add(operation);
  }
  return prepare(query);
};
const visited = new Set();
const fetchBackup = async (eid) => {
  assert.ok(
    Number(eid.slice(2)) > 3000 &&
      Number(eid.slice(2)) <= lastDue &&
      !visited.has(eid),
  );
  visited.add(eid);
  return { ...structuredClone(backup), eiUserId: eid };
};
const collect = () =>
  refreshDailyProgress(db, false, fetchBackup, 1, {
    includeStatus: false,
    cleanup: false,
  });
for (let tick = 0; tick < ticks; tick++) {
  const results = await Promise.all(Array.from({ length: 30 }, collect));
  assert.ok(results.every((r) => r.saved === 1));
}
assert.equal(visited.size, due);
assert.ok(claims > 0, "the claim query plan was checked");
assert.equal((await collect()).processed, 0);
const row = sql
  .prepare(
    "SELECT p.*,a.eid FROM progress_snapshots p JOIN player_accounts a ON a.id=p.account_id LIMIT 1",
  )
  .get();
const restored = restoreSnapshot(row);
assert.equal(restored.ships.length, 10);
assert.ok(Number.isSafeInteger(row.ship_stars));
const response = await worker.fetch(
  new Request("https://example.test/api/progress", {
    method: "POST",
    body: JSON.stringify({ eid: row.eid }),
  }),
  { DB: db },
);
assert.deepEqual((await response.json()).snapshots, [projectChart(restored)]);
assert.deepEqual([...historyPlans], ["save", "page"]);
await markTrackingCollected(db, row.eid, false);
await markTrackingCollected(db, row.eid, false);
assert.equal(sql.prepare("SELECT changes() n").get().n, 0);
await markTrackingCollected(db, row.eid, true);
assert.equal(
  sql
    .prepare("SELECT community_contracts c FROM player_accounts WHERE eid=?")
    .get(row.eid).c,
  1,
);
await markTrackingCollected(db, row.eid, null);
assert.equal(
  sql
    .prepare("SELECT community_contracts c FROM player_accounts WHERE eid=?")
    .get(row.eid).c,
  1,
);
console.log(
  `${due} distinct collections with ${6000 - due} unavailable or current accounts.`,
);
sql.close();
