import assert from "node:assert/strict";
import { test } from "node:test";
import { demoProfile } from "../src/domain/engine.js";
import { prestigeEstimates } from "../src/domain/prestige.js";

const preloadEstimate = (p, items, event, calibration) =>
  prestigeEstimates(p, items, { event, calibration })[0];

test("calibration scales collected SE and its increase, adding only the calibrated gain to the balance", () => {
  const p = demoProfile(),
    items = p.items.slice(0, 4);
  const original = preloadEstimate(p, items, 2);
  assert.deepEqual(preloadEstimate(p, items, 2, 1), original);
  for (const calibration of [0.8, 1.2, 2]) {
    const estimate = preloadEstimate(p, items, 2, calibration);
    assert.ok(Math.abs(estimate.gain / original.gain - calibration) < 1e-12);
    assert.ok(
      Math.abs(estimate.percent / original.percent - calibration) < 1e-12,
    );
    assert.equal(estimate.total, p.se + estimate.gain);
  }
  const event = preloadEstimate(p, items, 4, 0.8);
  assert.ok(Math.abs(event.gain / original.gain - 1.6) < 1e-12);
});

test("invalid calibration values fall back to the unchanged estimate", () => {
  const p = demoProfile(),
    items = p.items.slice(0, 4);
  const original = preloadEstimate(p, items, 2);
  for (const invalid of [0, -1, null, undefined, "0.8", NaN, Infinity])
    assert.deepEqual(preloadEstimate(p, items, 2, invalid), original);
});
