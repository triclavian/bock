import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { demoProfile } from "../src/domain/engine.js";
import { prestigeEstimates } from "../src/domain/prestige.js";
import { state } from "../src/browser/state.js";
import { displayNumber } from "../src/ui/display.js";
import { setupDom } from "./helpers/dom.mjs";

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

test("Settings applies calibration immediately, preserves it per profile, and rejects invalid edits", async () => {
  const { window, storage } = setupDom(readFileSync("src/page.html", "utf8"));
  try {
    const { setProfile, selectGoal } = await import("../src/browser/app.js");
    const profile = { ...demoProfile(), sourceEid: "calibration-profile-a" };
    const other = { ...demoProfile(), sourceEid: "calibration-profile-b" };
    const input = window.document.getElementById("prestige-calibration");
    const result = window.document.getElementById("prestige-estimate");
    const key = "egg-forge-view-v1:" + profile.sourceEid;
    setProfile(profile);
    selectGoal("prestige");
    assert.equal(input.value, "1");
    assert.equal(state.prestigeCalibration, 1);
    assert.ok(input.closest("#assumptions-panel"));
    assert.ok(
      window.document.getElementById(input.getAttribute("aria-describedby")),
    );
    assert.equal(result.querySelector(".preload-calibration"), null);
    const originalPlan = state.result;
    const change = (value) => {
      input.value = value;
      input.dispatchEvent(new window.Event("input", { bubbles: true }));
    };
    change("0.8");
    assert.equal(state.prestigeCalibration, 0.8);
    assert.equal(
      state.result,
      originalPlan,
      "calibration changes the estimate without rerunning artifact optimization",
    );
    const expected = preloadEstimate(
      { ...state.profile, rcb: state.params.rcb },
      state.result.items,
      state.prestigeEvent,
      0.8,
    );
    assert.equal(
      result.querySelector(".preload-stats b").textContent,
      displayNumber(expected.gain) + " SE",
    );
    assert.match(result.textContent, /Calibration: 0.8×/);
    assert.equal(JSON.parse(storage.get(key)).prestigeCalibration, 0.8);
    const calibratedText = result.textContent;
    for (const invalid of ["", "0", "-1", "1e999"]) {
      change(invalid);
      assert.equal(state.prestigeCalibration, 0.8);
      assert.equal(input.getAttribute("aria-invalid"), "true");
      assert.equal(result.textContent, calibratedText);
      assert.equal(JSON.parse(storage.get(key)).prestigeCalibration, 0.8);
    }
    change("1.2");
    assert.equal(input.checkValidity(), true);
    assert.equal(state.prestigeCalibration, 1.2);
    setProfile(other);
    assert.equal(input.value, "1");
    assert.equal(state.prestigeCalibration, 1);
    setProfile(profile);
    assert.equal(input.value, "1.2");
    assert.equal(state.prestigeCalibration, 1.2);
    assert.match(result.textContent, /Calibration: 1.2×/);
    const saved = JSON.parse(storage.get(key));
    saved.prestigeCalibration = -1;
    storage.set(key, JSON.stringify(saved));
    setProfile(profile);
    assert.equal(state.prestigeCalibration, 1);
    assert.equal(input.value, "1");
    assert.equal(result.querySelector(".preload-calibration"), null);
  } finally {
    await window.happyDOM.close();
  }
});
