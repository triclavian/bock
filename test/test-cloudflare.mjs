import assert from "node:assert/strict";
import { mock } from "node:test";
import { scheduled, collector } from "../src/server/worker.js";
import { testDatabase } from "./helpers/sqlite-db.mjs";
const { db, sql } = testDatabase();
const url = "https://collector.invalid/next";
const backfill = "https://collector.invalid/backfill";
const event = { scheduledTime: Date.parse("2026-07-18T02:00:00Z") };
let now = event.scheduledTime;
mock.method(Date, "now", () => now);
const run = (fetch, tick = event) =>
  scheduled(tick, { DB: db, COLLECTOR: { fetch } });
for (const [day, hours] of [
  ["2026-12-18", [3, 4]],
  ["2026-07-18", [2, 3]],
]) {
  for (const h of [1, 2, 3, 4, 5]) {
    for (const m of [0, 1]) {
      const calls = [];
      await run(
        async (target, options) => {
          calls.push([target, options.method]);
          return new Response(null);
        },
        {
          scheduledTime:
            Date.parse(day + "T00:00:00Z") + h * 3600000 + m * 60000,
        },
      );
      const expected = Array(hours.includes(h) ? 30 : 0).fill([url, "POST"]);
      if (h === hours[0] && m === 0) expected.push([backfill, "POST"]);
      assert.deepEqual(calls, expected);
    }
  }
}
// A lost invocation and a deferred account do not stop the next claim or
// prevent the independent maintenance call from rebuilding an old chart.
sql.exec(`INSERT INTO player_accounts(eid,created_at,updated_at,last_collected_day)
 VALUES ('EI0000000000000001',0,0,'2099-01-01');
 INSERT INTO progress_snapshots(eid,saved_at,recorded_at,base_eb,soul_eggs,prophecy_eggs,truth_eggs,golden_eggs,prestiges,data)
 VALUES ('EI0000000000000001',1,1,'1','1',1,0,'1',0,'{"savedAt":1}');`);
let calls = 0;
await assert.rejects(
  run(async (target, options) => {
    if (target === url) {
      calls++;
      if (calls === 1) throw Error("fixture rejection");
      if (calls === 2) return new Response(null, { status: 503 });
    }
    return collector.fetch(new Request(target, options), { DB: db });
  }),
  /deferred/,
);
assert.ok(calls >= 3 && calls <= 4);
assert.ok(sql.prepare("SELECT chart FROM progress_snapshots").get().chart);

let attempts = 0;
await assert.rejects(
  run(async (target) => {
    if (target === url) attempts++;
    throw Error("outage");
  }),
  /deferred/,
);
assert.ok(attempts >= 3 && attempts <= 4);

// One slow request may finish after the deadline. No new claims start then.
let release;
const slow = new Promise((resolve) => {
  release = resolve;
});
let count = 0,
  maintenance = 0;
await run(async (target) => {
  if (target === backfill) {
    maintenance++;
    throw Error("maintenance unavailable");
  }
  count++;
  if (count === 1) await slow;
  else {
    now += 55000;
    release();
  }
  return new Response(null);
});
assert.equal(count, 2);
assert.equal(maintenance, 1);
assert.equal(
  (
    await collector.fetch(
      new Request("https://example.com/next", { method: "POST" }),
      { DB: db },
    )
  ).status,
  404,
);
sql.close();
