import assert from "node:assert/strict";
import { scheduled, collector } from "../src/server/worker.js";
import { testDatabase } from "./helpers/sqlite-db.mjs";
const { db, sql } = testDatabase();
const url = "https://collector.invalid/next";
for (const [day, hours] of [
  ["2026-12-18", [3, 4]],
  ["2026-07-18", [2, 3]],
]) {
  for (const h of [1, 2, 3, 4, 5]) {
    for (const m of [0, 1]) {
      let calls = 0;
      await scheduled(
        {
          scheduledTime:
            Date.parse(day + "T00:00:00Z") + h * 3600000 + m * 60000,
        },
        {
          DB: db,
          COLLECTOR: {
            async fetch(target, options) {
              assert.equal(target, url);
              assert.equal(options.method, "POST");
              calls++;
              return new Response(null);
            },
          },
        },
      );
      assert.equal(calls, hours.includes(h) ? 30 : 0);
    }
  }
}
const event = { scheduledTime: Date.parse("2026-07-18T02:00:00Z") };
let calls = 0;
const env = {
  DB: db,
  COLLECTOR: {
    async fetch(target, options) {
      calls++;
      if (calls === 1) return new Response(null, { status: 503 });
      return collector.fetch(new Request(target, options), { DB: db });
    },
  },
};
await assert.rejects(scheduled(event, env), /deferred/);
assert.equal(calls, 2);
assert.equal(
  (
    await collector.fetch(
      new Request("https://example.com/next", { method: "POST" }),
      env,
    )
  ).status,
  404,
);
sql.close();
