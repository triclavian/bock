import assert from "node:assert/strict";
import { mock } from "node:test";
import { scheduled, collector } from "../src/server/worker.js";
import { testDatabase } from "./helpers/sqlite-db.mjs";
const { db, sql } = testDatabase();
const url = "https://collector.invalid/next";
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
      assert.deepEqual(calls, expected);
    }
  }
}
// A lost invocation and a deferred account do not stop the next claim.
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
let count = 0;
await run(async () => {
  count++;
  if (count === 1) await slow;
  else {
    now += 55000;
    release();
  }
  return new Response(null);
});
assert.equal(count, 2);

assert.equal(
  (
    await collector.fetch(
      new Request("https://example.com/next", { method: "POST" }),
      { DB: db },
    )
  ).status,
  404,
);
// A definitive missing-player response retires the account without deferring.
const missingEid = "EI0000000000000042";
sql
  .prepare(
    "INSERT INTO player_accounts(eid,tracking_enabled,created_at,updated_at,last_collected_at,last_collected_day) VALUES (?,1,0,0,100,'2020-01-01')",
  )
  .run(missingEid);
const missingMsg = Buffer.from(
  "user does not exist with user id " + missingEid,
);
const originalFetch = globalThis.fetch;
try {
  globalThis.fetch = async () =>
    new Response(
      Buffer.concat([
        Buffer.from([42, missingMsg.length]),
        missingMsg,
      ]).toString("base64"),
    );
  const res = await collector.fetch(new Request(url, { method: "POST" }), {
    DB: db,
  });
  assert.equal(res.status, 200);
  assert.equal(
    sql
      .prepare("SELECT tracking_enabled FROM player_accounts WHERE eid=?")
      .get(missingEid).tracking_enabled,
    0,
  );
} finally {
  globalThis.fetch = originalFetch;
}
sql.close();
