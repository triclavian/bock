import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  bockTrophyProgress,
  bockTrophies,
  trophyTiers,
} from "../src/domain/bock-trophies.js";
import { accountReport } from "../src/domain/account-report.js";
import { seasonReport } from "../src/domain/contract-report.js";
import { decodeBackup, field } from "../src/server/protocol.js";
import { mountBockTrophies } from "../src/tools/bock-trophies.js";
import assets from "../src/data/assets.json" with { type: "json" };
import { setupDom } from "./helpers/dom.mjs";

const ids = [
  "summer_2025",
  "fall_2025",
  "winter_2026",
  "spring_2026",
  "summer_2026",
  "fall_2026",
];
const seasons = (scores) => scores.map((score, i) => ({ id: ids[i], score }));

test("all 18 provisional thresholds are inclusive and use raw units", () => {
  const levels = [
    [25000, 250, 1e20, 5e17, 2e6, 160],
    [75000, 750, 1e21, 2e18, 2.5e6, 250],
    [150000, 1500, 1e22, 5e18, 3e6, 400],
  ];
  for (const [i, targets] of levels.entries()) {
    for (const exact of [false, true]) {
      const [drones, numPrestiges, se, minimum, cxp, te] = targets.map((n) =>
        exact ? n : n - Math.max(1, n * Number.EPSILON),
      );
      const report = {
        activity: { drones, numPrestiges, eliteDrones: 1e6 },
        se,
        te,
        progress: { pendingSE: 1e25 },
        virtue: { shifts: 500 },
      };
      const scores = bockTrophyProgress(
        report,
        [...Array(18).fill(1e20), minimum, 0, 0],
        seasons(Array(4).fill(cxp / 4)),
      );
      assert.deepEqual(
        scores.map((s) => s.level),
        Array(6).fill(i + Number(exact)),
      );
    }
  }
});

test("profile inputs exclude pending eggs and elite drones, with an optional observed SE peak", () => {
  const b = decodeBackup(Uint8Array.from(field(1, field(15, []))), "profile");
  b.stats.drones = 25000;
  b.stats.eliteDrones = 80000;
  b.stats.numPrestiges = 0;
  b.game.soulEggsD = 1e19;
  b.virtue = { eovEarned: [32, 32, 32, 32, 32], shiftCount: 301 };
  const report = accountReport(b, [], {}, [], { trophies: null });
  const progress = bockTrophyProgress(report, b.stats.eggTotals, [], 1e21);
  assert.deepEqual(
    progress.map((x) => x.level),
    [1, 0, 2, null, null, 1],
  );
  assert.equal(bockTrophyProgress(report)[2].level, 0);
  for (const missing of [
    Array(18).fill(1e20),
    Array(19),
    [null, ...Array(18).fill(1e20)],
  ]) {
    assert.equal(bockTrophyProgress(report, missing)[3].value, null);
  }
  assert.ok(
    bockTrophyProgress({}).every((x) => x.level === null && x.value === null),
  );
});

test("Four Seasons uses the best contiguous calendar window, even across winter", () => {
  const best = (rows) => bockTrophyProgress({}, [], rows)[4].value;
  const rows = seasons([1, 800000, 700000, 900000, 600000, 1]);
  const report = seasonReport(
    [],
    { seasons: rows },
    Date.UTC(2026, 10, 1) / 1000,
  );
  assert.equal(best(report), 3000000);
  assert.equal(best(rows.slice(2)), 2200001);
  assert.equal(
    best([...rows, rows[1], { id: "unknown", score: 1e8 }]),
    3000000,
  );
  assert.equal(best(rows.filter((_, i) => i !== 2)), null);
  for (const gap of [0, null, NaN, Infinity, -1])
    assert.equal(best(seasons([1e6, 1e6, gap, 1e6, 1e6])), null);
});

function webpSize(bytes) {
  assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
  assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
  assert.equal(bytes.toString("ascii", 12, 16), "VP8X");
  return [1 + bytes.readUIntLE(24, 3), 1 + bytes.readUIntLE(27, 3)];
}

test("null or missing inputs never throw", () => {
  for (const args of [[], [null, null, null], [{}, [], [null, { id: 42 }]]]) {
    const scores = bockTrophyProgress(...args);
    assert.equal(scores.length, 6);
    assert.ok(scores.every((x) => x.level === null && x.value === null));
  }
});

test("six preview badges, all SVGs and 224x358 WebPs available offline, no public trophy assets or profile code", (t) => {
  const { window } = setupDom('<div id="report"><section></section></div>');
  t.after(() => window.close());
  const root = document.querySelector("section");
  const progress = bockTrophyProgress({
    activity: { drones: 1, numPrestiges: 250 },
    se: 1e22,
    te: 250,
  });
  mountBockTrophies(root, progress, (file) => "/" + file);
  assert.equal(root.querySelectorAll("button").length, 6);
  assert.equal(root.querySelectorAll(".locked").length, 3);
  assert.equal(root.querySelector(".trophy-count").textContent, "3/6");
  assert.deepEqual(
    Array.from(root.querySelectorAll("[data-badge]"), (el) => el.dataset.badge),
    [
      "soul-harvester",
      "truth-seeker",
      "phoenix-rising",
      "drone-hunter",
      "the-full-omelette",
      "four-seasons",
    ],
  );
  assert.match(root.querySelector("img").src, /soul-harvester-gold.webp$/);
  assert.equal(
    root.querySelector('[data-badge="soul-harvester"] small').textContent,
    "✓ Gold",
  );
  assert.equal(
    root.querySelector('[data-badge="drone-hunter"] small').textContent,
    "1 / 25,000",
  );
  assert.equal(
    root.querySelector('[data-badge="four-seasons"] small').textContent,
    "No record",
  );
  root.querySelector('[data-badge="soul-harvester"]').click();
  assert.equal(document.querySelectorAll("dialog[open] .badge-row").length, 3);
  assert.match(document.querySelector("dialog").textContent, /10 s/);
  document.querySelector("dialog[open] button").click();
  root.querySelector('[data-badge="truth-seeker"]').click();
  assert.equal(document.querySelectorAll("dialog[open] .badge-row").length, 4);
  assert.match(document.querySelector("dialog").textContent, /To Gold.*150/);
  document.querySelector("dialog[open] button").click();

  const expectedItems = {
    "soul-harvester": ["egg_soul"],
    "truth-seeker": ["egg_truth"],
    "the-full-omelette": [
      "egg_edible",
      "egg_tachyon",
      "egg_dilithium",
      "egg_antimatter",
      "egg_enlightenment",
    ],
  };
  const bundle = readFileSync("build/worker.js", "utf8");
  for (const { name, id } of bockTrophies) {
    assert.ok(!bundle.includes(name));
    for (const tier of trophyTiers) {
      const stem = id + "-" + tier.toLowerCase();
      const svg = readFileSync(
        "artwork/trophies/bock/" + stem + ".svg",
        "utf8",
      );
      assert.match(
        svg,
        /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="320" height="512" viewBox="0 0 320 512">/,
      );
      const items = [...svg.matchAll(/data-item="([^"]+)"/g)].map((m) => m[1]);
      assert.deepEqual(items, expectedItems[id] || []);
      for (const item of items) assert.ok(assets[item + ".webp"], item);
      const file = stem + ".webp";
      const bytes = readFileSync("artwork/trophies/bock/" + file);
      assert.deepEqual(webpSize(bytes), [224, 358]);
      assert.ok(!bundle.includes(file));
      assert.ok(!bundle.includes(stem + ".svg"));
    }
  }
});
