import assert from "node:assert/strict";
import { test } from "node:test";
import { progressCsv } from "../src/browser/progress-export.js";

test("CSV uses raw numbers, UTC times, blank unknowns and useful extra fields", () => {
  const csv = progressCsv([
    {
      t: 100,
      eb: 1.23456789e30,
      se: 123456789,
      pe: 0,
      teTotal: 5,
      povShifts: 42,
      te: [1, 2, null, 0, 2],
      completion: 12.34,
      geSpent: Infinity,
    },
    { t: null },
  ]);
  assert.ok(csv.startsWith("\ufeff"));
  const lines = csv.slice(1).trimEnd().split("\r\n");
  assert.equal(lines.length, 2);
  const headers = lines[0].split(",").map((s) => JSON.parse(s));
  const values = lines[1].split(",").map((s) => JSON.parse(s));
  const row = Object.fromEntries(headers.map((h, i) => [h, values[i]]));
  assert.equal(row.saved_at_utc, "1970-01-01T00:01:40.000Z");
  assert.equal(row.earnings_bonus_percent, "1.23456789e+30");
  assert.equal(row.soul_eggs, "123456789");
  assert.equal(row.prophecy_eggs, "0");
  assert.equal(row.pov_shifts, "42");
  assert.equal(row.truth_eggs_integrity, "2");
  assert.equal(row.truth_eggs_humility, "");
  assert.equal(row.golden_eggs, "");
  assert.equal(row.lifetime_golden_eggs_spent, "");
  assert.doesNotMatch(csv, /Infinity|NaN|undefined/);
  assert.equal(progressCsv([]).split("\r\n").length, 2);
});
