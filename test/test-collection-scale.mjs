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
import {
  restoreSnapshot,
  backfillProgressCharts,
} from "../src/server/history.js";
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
// Mix overdue, never collected, already done, cooling down and leased players.
sql
  .prepare(
    `WITH RECURSIVE ids(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM ids WHERE n<6000)
INSERT INTO player_accounts(eid,created_at,updated_at,last_collected_day,next_attempt_at,lease_until)
SELECT printf('EI%016d',n),0,0,CASE WHEN n<=1000 THEN ? WHEN n<=4500 THEN '2020-01-01' END,
CASE WHEN n BETWEEN 1001 AND 2000 THEN ? ELSE 0 END,
CASE WHEN n BETWEEN 2001 AND 3000 THEN ? ELSE 0 END FROM ids`,
  )
  .run(trackingDay(now), now + 3600, now + 300);
const prepare = db.prepare;
let claims = 0;
db.prepare = (query) => {
  if (query.includes("RETURNING eid,community_contracts") && claims++ === 0) {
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
  if (
    query.includes("FROM progress_snapshots") &&
    query.includes("ORDER BY eid,saved_at")
  ) {
    assert.ok(
      sql
        .prepare("EXPLAIN QUERY PLAN " + query)
        .all()
        .some((r) => r.detail.includes("progress_legacy_charts")),
    );
  }
  return prepare(query);
};
const visited = new Set();
const fetchBackup = async (eid) => {
  assert.ok(Number(eid.slice(2)) > 3000 && !visited.has(eid));
  visited.add(eid);
  return { ...structuredClone(backup), eiUserId: eid };
};
const collect = () =>
  refreshDailyProgress(db, false, fetchBackup, 1, {
    includeStatus: false,
    backfill: false,
    cleanup: false,
  });
for (let tick = 0; tick < 100; tick++) {
  const results = await Promise.all(Array.from({ length: 30 }, collect));
  assert.ok(results.every((r) => r.saved === 1));
}
assert.equal(visited.size, 3000);
assert.equal((await collect()).processed, 0);
assert.equal(await backfillProgressCharts(db), 0);
const row = sql.prepare("SELECT * FROM progress_snapshots LIMIT 1").get();
const restored = restoreSnapshot(row);
assert.equal(restored.ships.length, 10);
assert.deepEqual(projectChart(restored), JSON.parse(row.chart));
assert.ok(row.data.length < JSON.stringify(restored).length);
sql
  .prepare("UPDATE progress_snapshots SET chart=NULL WHERE eid=?")
  .run(row.eid);
const response = await worker.fetch(
  new Request("https://example.test/api/progress", {
    method: "POST",
    body: JSON.stringify({ eid: row.eid }),
  }),
  { DB: db },
);
assert.deepEqual((await response.json()).snapshots, [JSON.parse(row.chart)]);
assert.equal(await backfillProgressCharts(db), 1);
assert.equal(
  sql.prepare("SELECT chart FROM progress_snapshots WHERE eid=?").get(row.eid)
    .chart,
  row.chart,
);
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
  "3,000 distinct collections with 3,000 unavailable or current accounts. Source bytes before and after",
  JSON.stringify(restored).length,
  row.data.length,
  "chart bytes",
  row.chart.length,
);
sql.close();
