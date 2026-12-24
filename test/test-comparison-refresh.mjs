import assert from "node:assert/strict";
import { test } from "node:test";
import {
  comparisonCutoff,
  parseSeedIds,
  retryDelay,
} from "../scripts/update-soul-comparison.mjs";

test("Private comparison seeds accept a single-column export and collapse repeated farms", () => {
  const a = "EI" + "0".repeat(16),
    b = "EI" + "1".repeat(16);
  assert.deepEqual(parseSeedIds(`\ufeffeid\r\n${a}\r\n${b}\r\n${a}\r\n`), [
    a,
    b,
  ]);
  assert.deepEqual(parseSeedIds(`\n${b}\n\n${a}`), [b, a]);
  for (const input of [
    "",
    "eid",
    "eid\ninvalid",
    a + ",other",
    a + "\n" + b.slice(1),
  ]) {
    assert.throws(() => parseSeedIds(input), {
      message: "Expected one Egg ID per line, with an optional eid header.",
    });
  }
});

test("Comparison lookback uses calendar months and clips at UTC month boundaries", () => {
  const since = (iso, n) =>
    new Date(comparisonCutoff(Date.parse(iso) / 1000, n) * 1000).toISOString();
  assert.equal(
    since("2026-12-24T05:38:16.034Z", 6),
    "2026-06-24T05:38:16.034Z",
  );
  assert.equal(since("2024-08-31T12:00:00Z", 6), "2024-02-29T12:00:00.000Z");
  assert.equal(since("2024-02-29T12:00:00Z", 12), "2023-02-28T12:00:00.000Z");
  for (const value of [NaN, -1, 0, 0.5, Infinity])
    assert.throws(() => comparisonCutoff(0, value), /months/);
});

test("Comparison collection shares rate-limit waits, bounds retries and skips unavailable co-ops", () => {
  const delays = [1000, 3000, 8000];
  assert.deepEqual(retryDelay({ status: 429 }, 0, delays), {
    shared: true,
    ms: 15000,
  });
  assert.deepEqual(
    retryDelay(Error("Egg, Inc. returned HTTP 403."), 2, delays),
    { shared: true, ms: 120000 },
  );
  assert.deepEqual(retryDelay({ status: 503 }, 1, delays), {
    shared: false,
    ms: 3000,
  });
  assert.deepEqual(retryDelay({ name: "TimeoutError" }, 2, delays), {
    shared: false,
    ms: 8000,
  });
  assert.equal(retryDelay({ status: 403 }, 3, delays), null);
  assert.equal(retryDelay(Error("Co-op unavailable"), 0, delays), null);
});
