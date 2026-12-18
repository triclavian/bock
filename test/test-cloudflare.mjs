import assert from "node:assert/strict";
import { scheduled } from "../src/server/worker.js";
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
        { DB: "DB" },
        null,
        async (...args) => {
          assert.deepEqual(args, [
            "DB",
            false,
            undefined,
            1,
            { backfill: h === hours[0] && m === 0, includeStatus: false },
          ]);
          calls++;
          return { failed: 0 };
        },
      );
      assert.equal(calls, Number(hours.includes(h)));
    }
  }
}
