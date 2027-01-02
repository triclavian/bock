import { readFileSync } from "node:fs";
import { setupDom } from "./helpers/dom.mjs";
import { state } from "../src/browser/state.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { catalogMap } from "../src/domain/catalog.js";
import { demoProfile, optimize, value } from "../src/domain/engine.js";
import { prestigeEstimates, prestigePresets } from "../src/domain/prestige.js";

const gear = (key, ...stones) => ({
  ...catalogMap.get(key),
  uid: key,
  quantity: 1,
  stones: stones.map((k) => catalogMap.get(k)),
});
const base = {
  pe: 110,
  se: 1e16,
  soulBase: 1.5,
  prophecyBase: 0.1,
  rcb: 540,
  feedBoost: true,
  soulBoost: true,
  slots: 4,
};
const near = (a, b) => assert.ok(Math.abs(a / b - 1) < 1e-10, `${a} vs ${b}`);

test("Smart Assistant reference loadouts for both permits, multi and lunar", () => {
  // wasmegg-carpet/egg 52e9b404: recommendArtifactSet followed by
  // artifactSetVirtualEarningsMultiplier on this synthetic inventory.
  const items = [
    "11:3:1",
    "6:3:2",
    "12:2:1",
    "9:3:3",
    "8:3:3",
    "0:3:1",
    "7:3:1",
    "28:3:2",
    "10:2:0",
    "24:3:0",
  ].map((key) => gear(key));
  const stonePool = [
    "39:2:0",
    "34:2:0",
    "37:2:0",
    "33:2:0",
    "32:2:0",
    "38:2:0",
  ].map((key) => ({
    ...catalogMap.get(key),
    quantity: key === "38:2:0" ? 12 : 1,
  }));
  for (const [mode, virtual, ids] of [
    [{ slots: 2 }, 48.18968135843683, [6, 11]],
    [{}, 195.6859753982643, [6, 10, 11, 12]],
    [{ multistige: true }, 227.13550715869968, [6, 10, 11, 28]],
    [{ away: true }, 24.46074692478304, [0, 6, 10, 11]],
  ]) {
    const p = { ...base, ...mode, resocket: true, stonePool };
    const plan = optimize(items, "prestige", p);
    // Bock compares against bare gear in the same mode. Smart Assistant
    // compares even lunar sets against active play with running chickens.
    near(plan.score, (virtual * (mode.away ? p.rcb : 1)) ** 0.21);
    assert.deepEqual(
      plan.items.map((a) => a.id).sort((a, b) => a - b),
      ids,
    );
    near(value(plan.items, "prestige", p), plan.score);
  }
});
test("preloads fill habs, fresh legs grow, and lunar uses away earnings", () => {
  const gusset = gear("8:3:3"),
    chalice = gear("9:3:3", "38:2:0"),
    monocle = gear("28:3:0"),
    totem = gear("0:3:1", "33:2:0"),
    vial = gear("7:3:1", "37:2:0");
  for (const away of [true, false]) {
    const p = { ...base, away, slots: 2 },
      multi = { ...p, multistige: true };
    const candidates = [chalice, gusset, monocle];
    near(optimize(candidates, "prestige", p).score, (1.25 * 1.2 ** 2) ** 0.21);
    near(
      optimize(candidates, "prestige", multi).score,
      (1.4 * 1.04 * 1.2 ** 3) ** 0.21,
    );
    near(
      value([monocle], "prestige", {
        ...multi,
        feedBoost: false,
        soulBoost: false,
      }),
      1,
    );
    near(
      value([totem, vial], "prestige", multi),
      (away ? 100 * 1.4 : 940 / 540) ** 0.21,
    );
  }
  const [active] = prestigeEstimates(base, [totem, vial]);
  const [away] = prestigeEstimates({ ...base, away: true }, [totem, vial]);
  assert.ok(away.gain < active.gain);
  assert.ok(
    away.gain > prestigeEstimates({ ...base, away: true }, [vial])[0].gain,
  );
  assert.equal(
    away.gain,
    prestigeEstimates({ ...base, away: true }, [totem])[0].gain,
  );
});

test("ten-minute presets respect permit limits and boost the right families", () => {
  const slotCount = (combo) => {
    const feedSlots = combo.feed
      ? combo.feed >= 50
        ? combo.feed / 50
        : combo.feed / 10
      : 0;
    const beaconSlots = combo.beacon
      ? combo.beacon >= 50
        ? combo.beacon / 50
        : combo.beacon >= 10
          ? combo.beacon / 10
          : combo.beacon / 2
      : 0;
    return (
      feedSlots + Number(!!combo.prism) + Number(!!combo.soul) + beaconSlots
    );
  };
  for (const multi of [false, true]) {
    const free = prestigePresets(2, multi);
    const pro = prestigePresets(4, multi);
    assert.equal(Object.keys(free).length, 3);
    for (const [key, combo] of Object.entries(pro)) {
      assert.equal(slotCount(combo), key in free ? 2 : 5);
      assert.equal(!!combo.prism, multi);
      if (key in free) assert.deepEqual(combo, free[key]);
    }
    assert.equal(pro.extraFeed.feed, multi ? 100 : 150);
    assert.equal(pro.extraFeed.beacon, 50);
    assert.equal(pro.double.beacon, 100);
    assert.equal(pro.budget.beacon, 20);
    assert.equal(pro.singleBudget.beacon, 10);
  }
  const preload = prestigePresets(4, false);
  const { double, triple, extraFeed } = preload;
  assert.deepEqual(triple, { feed: 50, soul: 500, beacon: 150 });
  assert.equal("beaconSoul" in preload, false);
  const payout = (boosts, items = []) =>
    prestigeEstimates({ ...base, prestigeBoosts: boosts }, items)[0].gain;
  // One feed and three beacons produce 0.5 × 1.5² = 1.125 of double beacon's virtual earnings.
  near(payout(triple), payout({ ...double, feed: double.feed * 1.125 }));
  assert.ok(payout(triple) > payout(double));
  // Three feeds and one beacon produce 1.5 × 0.5² of double beacon's virtual earnings.
  near(payout(extraFeed), payout({ ...double, feed: double.feed * 0.375 }));
  const free = prestigePresets(2, false);
  assert.equal(Object.keys(free)[0], "feedSoul");
  assert.equal("beaconSoul" in free, false);
  // Feed + Soul ties Boost + Soul without a Monocle and strictly beats it with one.
  const monocle = [gear("28:3:0")];
  near(payout(free.feedSoul), payout({ soul: 500, beacon: 50 }));
  assert.ok(
    payout(free.feedSoul, monocle) > payout({ soul: 500, beacon: 50 }, monocle),
  );
});

test("prestige picks persist per profile, permit and strategy without stale gear", async () => {
  const { window } = setupDom(readFileSync("src/page.html", "utf8"));
  try {
    const { setProfile, selectGoal } = await import("../src/browser/app.js");
    const profile = { ...demoProfile(), sourceEid: "boost-fixture" };
    const doc = window.document;
    const preset = () => doc.querySelector("[data-prestige-preset]");
    const change = (el, v) => {
      el.value = v;
      el.dispatchEvent(new window.Event("change", { bubbles: true }));
    };
    const assertNamedOptions = () => {
      for (const opt of preset().options) {
        assert.ok(
          opt.textContent && opt.textContent !== "undefined",
          opt.value,
        );
      }
    };
    setProfile(profile);
    selectGoal("prestige");
    assertNamedOptions();
    const collect = () => doc.querySelector(".preload-stats b").textContent;
    const original = collect();
    change(preset(), "extraFeed");
    assert.notEqual(collect(), original);
    assert.equal(state.params.prestigeBoosts.feed, 150);
    assert.equal(preset().querySelector("option[selected]").value, "extraFeed");
    change(preset(), "triple");
    assert.equal(preset().value, "triple");
    assert.equal(state.params.prestigeBoosts.beacon, 150);
    const multi = doc.getElementById("multistige");
    multi.click();
    assertNamedOptions();
    assert.equal(preset().value, "double");
    change(preset(), "budget");
    change(doc.querySelector("[data-prestige-rebuild]"), "75");
    change(doc.querySelector("[data-prestige-running]"), "85");
    doc.querySelector('[data-multistige="false"]').click();
    assert.equal(preset().value, "triple");
    change(doc.getElementById("slots"), "2");
    assertNamedOptions();
    assert.equal(preset().options.length, 3);
    assert.equal(preset().value, "feedSoul");
    assert.equal(state.params.feedBoost, true);
    change(preset(), "smallSoul");
    assert.equal(preset().value, "smallSoul");
    assert.equal(state.params.prestigeBoosts.soul, 50);
    assert.equal(state.params.feedBoost, true);
    change(doc.getElementById("slots"), "4");
    assert.equal(preset().value, "triple");
    setProfile({ ...profile, sourceEid: "another-fixture" });
    selectGoal("prestige");
    assert.equal(preset().value, "double");
    assert.equal(state.prestigeRebuild, null);
    assert.equal(state.prestigeRunning, 90);
    setProfile(profile);
    assert.equal(state.prestigeRebuild, 75);
    assert.equal(state.prestigeRunning, 85);
    assert.equal(preset().value, "triple");
    multi.click();
    assert.equal(preset().querySelector("option[selected]").value, "budget");
    assert.equal(state.params.prestigeBoosts.beacon, 20);
  } finally {
    await window.happyDOM.close();
  }
});
