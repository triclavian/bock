import assert from "node:assert/strict";
import { test } from "node:test";
import {
  historyTableMarkup,
  uniqueRows,
  dailyRows,
} from "../src/ui/progress-table.js";
import {
  linScale,
  logScale,
  linTicks,
  countTicks,
  stepPath,
  nearest,
} from "../src/ui/progress-geometry.js";
import { progressDemo } from "../src/domain/progress-demo.js";
import { ProgressData } from "../src/domain/progress-data.js";
import { meaningfulChange, progressChanged } from "../src/domain/comparison.js";
import { multiplier } from "../src/ui/progress-format.js";

test("count axes use round ceiling ticks rather than an inventory's exact maximum", () => {
  assert.deepEqual(countTicks(5457), [0, 5000, 10000]);
  assert.deepEqual(countTicks(109), [0, 100, 200]);
  assert.deepEqual(countTicks(19), [0, 10, 20]);
  assert.deepEqual(countTicks(14), [0, 10, 20]);
  assert.deepEqual(countTicks(0), [0, 1]);
});

test("numeric callouts require 0.01% while single-count milestones remain visible", () => {
  for (const base of [1, 100, 6.8061e16, 3.568e34]) {
    for (const direction of [-1, 1]) {
      assert.equal(
        meaningfulChange(base, base * (1 + direction * 0.000099)),
        false,
      );
      assert.equal(
        meaningfulChange(base, base * (1 + direction * 0.0001)),
        true,
      );
    }
  }
  assert.equal(meaningfulChange(0, 1), true);
  assert.equal(meaningfulChange(0, 0), false);
  assert.equal(meaningfulChange(null, 1), false);
  assert.equal(meaningfulChange(1, Infinity), false);
  assert.equal(progressChanged("pe", 100000, 100001), true);
  assert.equal(progressChanged("te", 100000, 100001), true);
  assert.equal(progressChanged("completion", 99, 99.0001), false);
  assert.equal(multiplier(10000, 10001), "×1.0001");
  assert.equal(multiplier(10000, 9999), "×0.9999");
});

test("history suppresses screenshot-sized changes and preserves raw snapshots", () => {
  const base = {
    ...ProgressData.derive(progressDemo())[0],
    t: 100,
    events: [],
  };
  const snap = {
    ...base,
    t: 200,
    eb: base.eb * 1.0000005,
    se: base.se * 1.0000019,
  };
  const html = historyTableMarkup([{ snap, prev: base }]);
  assert.doesNotMatch(html, /class="chg|<small>/);
  assert.equal(ProgressData.same(base, snap), true);
  assert.equal(uniqueRows([base, snap], [base, snap]).length, 1);
  assert.equal(snap.se, base.se * 1.0000019);
  const earned = { ...snap, pe: base.pe + 1 };
  assert.match(
    historyTableMarkup([{ snap: earned, prev: base }]),
    /<small>\+1<\/small>/,
  );
  const prestige = ProgressData.derive([
    base,
    { ...snap, prestiges: base.prestiges + 1 },
  ]);
  assert.equal(
    prestige[1].events.find((e) => e.type === "prestige").label,
    "Prestige",
  );
  assert.equal(
    ProgressData.weekly([base, snap], 100, 200, (s) => s.se, true)[0].value,
    0,
  );
  const meaningful = { ...base, t: 200, eb: base.eb * 1.1, se: base.se * 1.01 };
  const visible = historyTableMarkup([{ snap: meaningful, prev: base }]);
  assert.match(visible, /<small>\+10%<\/small>/);
  assert.match(visible, /<small>\+1%<\/small>/);
});

test("history folds repeated snapshots without losing the comparison before a range", () => {
  const [original] = ProgressData.derive(progressDemo());
  const a = { ...original, t: 100, se: 10, events: [] };
  const b = { ...a, t: 200, se: 20, events: [{ type: "prestige" }] };
  const c = { ...b, t: 300, events: [] };
  const d = { ...c, t: 400, se: 40, events: [] };
  const rows = uniqueRows([b, c, d], [a, b, c, d]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].prev, a);
  assert.deepEqual(rows[0].hidden, [c]);
  assert.equal(rows[1].prev, b);
  assert.equal(rows[0].events[0].type, "prestige");
});

test("history deltas handle zero, missing metrics and decreases without nonsense", () => {
  const base = ProgressData.derive(progressDemo())[0];
  const prev = { ...base, eb: 0, se: 0, completion: null };
  const snap = { ...base, eb: 100, se: 200, completion: 5 };
  const html = historyTableMarkup([{ snap, prev }]);
  assert.doesNotMatch(html, /Infinity|NaN/);
  assert.match(html, /<small>\+100%<\/small>/);
  assert.match(html, /<small>\+200<\/small>/);
  assert.doesNotMatch(html, /<small>\+5<\/small>/);
  const decreasing = historyTableMarkup([
    { snap: { ...snap, se: 100 }, prev: snap },
  ]);
  assert.match(decreasing, /−50%/);
  assert.doesNotMatch(decreasing, /\+-/);
  assert.match(html, /<col class="history-date"><col span="12">/);
});

test("chart scales, steps and snapshot lookup preserve chart coordinates", () => {
  const linear = linScale(0, 100, 20, 220);
  assert.equal(linear(50), 120);
  assert.equal(linear.inv(120), 50);
  assert.equal(logScale(1, 100, 0, 100)(10), 50);
  assert.deepEqual(linTicks(0, 4, 4, true), [0, 1, 2, 3, 4]);
  assert.equal(
    stepPath(
      [
        [10, 20],
        [30, 40],
      ],
      50,
    ),
    "M10.0 20.0H30.0V40.0H50.0",
  );
  const points = [{ t: 10 }, { t: 30 }];
  assert.equal(nearest(points, 29), points[0]);
  assert.equal(nearest(points, 30), points[1]);
  assert.equal(nearest([], 10), null);
});

test("daily history keeps each day's last save and compares against the previous day's last save", () => {
  const at = (day, hour) => new Date(2026, 9, day, hour).getTime() / 1000;
  const snap = (day, hour, shifts, events = []) => ({
    t: at(day, hour),
    povShifts: shifts,
    events,
  });
  const a = snap(25, 21, 10);
  const b = snap(26, 8, 11, [{ type: "te", label: "Claimed TE" }]);
  const c = snap(26, 22, 14);
  const d = snap(27, 9, 14);
  const e = snap(27, 23, 16);
  const f = snap(28, 12, 16);
  const all = [a, b, c, d, e, f];
  const rows = dailyRows(all.slice(1), all);
  assert.deepEqual(
    rows.map((r) => r.snap),
    [c, e, f],
  );
  assert.deepEqual(
    rows.map((r) => r.prev),
    [a, c, e],
  );
  assert.deepEqual(rows[0].hidden, [b]);
  assert.deepEqual(rows[0].events, b.events);
  assert.equal(
    rows[2].snap.povShifts,
    rows[2].prev.povShifts,
    "unchanged days still appear",
  );
  const partial = dailyRows([c, d, e], all);
  assert.equal(
    partial[0].prev,
    a,
    "do not use an earlier intraday save as the daily baseline",
  );
  assert.deepEqual(dailyRows([], all), []);
  const localMidnight = [snap(26, 23, 10), snap(27, 0, 11)];
  assert.equal(dailyRows(localMidnight, localMidnight).length, 2);
});

test("shift-only changes stay visible and unknown shift totals have no invented delta", () => {
  const base = {
    ...ProgressData.derive(progressDemo())[0],
    t: 100,
    povShifts: 12,
    events: [],
  };
  const snap = { ...base, t: 200, povShifts: 15 };
  assert.equal(uniqueRows([base, snap], [base, snap]).length, 2);
  const html = historyTableMarkup([{ snap, prev: base }]);
  assert.match(html, /PoV shifts/);
  assert.match(html, /15<small>\+3<\/small>/);
  const unknown = historyTableMarkup([
    { snap: { ...snap, povShifts: null }, prev: base },
  ]);
  assert.match(unknown, /<td>—<\/td>/);
  assert.doesNotMatch(unknown, /NaN|Infinity|−12/);
});
