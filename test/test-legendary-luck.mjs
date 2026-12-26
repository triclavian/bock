import { capturePng } from "./helpers/png.mjs";
import model from "../src/data/guide-loot.json" with { type: "json" };
import calibration from "../src/data/legendary-loot.json" with { type: "json" };
import {
  offTargetScale,
  targetedItemRate,
  untargetedItemRate,
} from "../src/domain/guide-loot.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize } from "../src/domain/profile.js";
import { guideProfile } from "../src/domain/guide-profile.js";
import { legendaryLuck } from "../src/domain/legendary-luck.js";
import {
  distribution,
  distinctDistribution,
} from "../src/domain/legendary-distribution.js";
import { CRAFTING_FACTS, craftingRarityOdds } from "../src/domain/crafting.js";
import { Window } from "happy-dom";
import { comparisonBars, tickStride } from "../src/guides/luck-chart.js";
import {
  collectionRows,
  craftMisses,
  downloadLuck,
} from "../src/guides/luck-png.js";
import { FUN_NAMES, mountLuck, luckSummary } from "../src/guides/luck.js";

const ankh = (level, quantity) => ({
  artifact: { spec: { name: 12, level, rarity: 3 } },
  quantity,
});
const xp = 250000000;
const mission = {
  ship: 10,
  level: 7,
  durationType: 2,
  capacity: 200,
  target: null,
  count: 5,
};
const backup = {
  artifacts: { craftingXp: xp },
  game: { epicResearch: [] },
  artifactsDb: {
    inventoryItems: [ankh(2, 3), ankh(3, 1)],
    virtueAfxDb: { inventoryItems: [ankh(2, 1)] },
    artifactStatus: [{ spec: { name: 12, level: 2 }, count: 650 }],
    lootGroups: [mission],
  },
};
const profile = normalize(backup);
const luck = legendaryLuck(profile, backup);
const t3 = luck.rows.find((r) => r.tier === 3);
test("Legendary luck keeps both Ankhs, duplicates, Virtue and cumulative craft odds", () => {
  assert.equal(luck.rows.length, 22);
  assert.equal(t3.name, "Ankh");
  assert.equal(t3.owned, 4);
  assert.equal(
    luck.rows.find((r) => r.name === "Ankh" && r.tier === 4).owned,
    1,
  );
  assert.equal(t3.crafts, 650);
  // At 250M XP the first 18 levels are complete, with 4.057M XP at Lv. 19.
  const mult = (455730125 + 4057000 * 2.25) / xp;
  let total = 0,
    miss = 1;
  for (let i = 0; i < 650; i++) {
    const chance = (mult / 1000) ** (1 - 0.3 * Math.min(i / 400, 1));
    total += chance;
    miss *= 1 - chance;
  }
  assert.ok(Math.abs(1 - miss - t3.craftChance) < 1e-12);
  assert.ok(
    luck.rows.filter((r) => !r.crafts).every((r) => r.craftChance === 0),
  );
  assert.ok(Math.abs(total - t3.craft) < 1e-10);
  assert.equal(legendaryLuck(profile, {}), null);
});
test("Lifetime odds weight partial levels and XP earned after reaching Lv. 30", () => {
  const recipe = CRAFTING_FACTS.tiers.find((t) => t.key === "12:2:0");
  const oneCraft = (craftingXp) =>
    legendaryLuck(
      { ...profile, craftCounts: { [recipe.key]: 1 } },
      { ...backup, artifacts: { craftingXp } },
    ).rows.find((r) => r.tier === 3).craft;
  assert.equal(oneCraft(0), 1 / 1000);
  assert.equal(oneCraft(500), 1 / 1000);
  assert.equal(oneCraft(1000), 1.025 / 1000);
  const cap = CRAFTING_FACTS.levels
    .slice(0, -1)
    .reduce((n, l) => n + l.xpRequired, 0);
  const current =
    craftingRarityOdds(recipe, cap, 0).outcomes.find((o) => o.rarity === 3)
      .percent / 100;
  assert.ok(oneCraft(cap) < current);
  assert.ok(
    Math.abs(oneCraft(cap * 2) - (oneCraft(cap) + current) / 2) < 1e-12,
  );
});
test("Ship expectation scales with capacity and uses the matching target", () => {
  const expected = (changes) =>
    legendaryLuck(profile, {
      ...backup,
      artifactsDb: { lootGroups: [{ ...mission, ...changes }] },
    }).rows.find((r) => r.tier === 3).ships;
  assert.ok(t3.ships > 0);
  assert.equal(expected({ capacity: 100 }), t3.ships / 2);
  assert.ok(expected({ target: 12 }) > t3.ships);
  assert.equal(expected({ level: 0, ship: 0 }), 0);
});
test("Poisson midrank, probability mass, no history and large collections", () => {
  assert.equal(distribution(0, 0), null);
  assert.ok(Math.abs(distribution(1, 0).rank - 50 / Math.E) < 1e-9);
  assert.ok(Math.abs(distribution(1, 1).mass(0, 2) - 2 / Math.E) < 1e-9);
  assert.ok(Math.abs(distribution(2000, 2000).rank - 50) < 1);
});
test("Guide requires a farm and filters only the table", () => {
  const window = new Window();
  const root = window.document.createElement("div");
  mountLuck(root, null);
  assert.match(root.textContent, /Enter Egg ID/);
  mountLuck(root, { luck });
  const report = root.querySelector(".luck-actions details a");
  assert.equal(report.getAttribute("href"), "/guide-data/legendary-luck.pdf");
  assert.equal(report.target, "_blank");
  assert.equal(root.querySelectorAll("tbody tr").length, 22);
  assert.equal(
    root.querySelectorAll('.luck-name artifact-glow[data-rarity="3"]').length,
    2,
  );
  assert.equal(
    root.querySelectorAll(".luck-name img:not(.found) + artifact-glow").length,
    0,
  );
  const hero = root.querySelector(".luck-hero").textContent;
  root.querySelectorAll(".luck-table .g-segmented button")[1].click();
  assert.equal(root.querySelectorAll("tbody tr").length, 2);
  assert.equal(root.querySelector(".luck-hero").textContent, hero);
  window.close();
});
test("Targeting reserves extra slots without counting the normal target share twice", () => {
  const ships = (target) =>
    legendaryLuck(profile, {
      ...backup,
      artifactsDb: { lootGroups: [{ ...mission, level: 8, target }] },
    }).rows.find((r) => r.tier === 3).ships;
  const normal = ships(null);
  const voyage = model.ships[10].voyages[2];
  const ankhFamily = model.artifacts.find((a) => a.id === 12);
  const slots = mission.count * mission.capacity;
  const uCal = calibration.post.untargeted["10:2"];
  assert.equal(
    normal,
    slots *
      (uCal.byTier["12:2"] ?? uCal.pooled) *
      (uCal.byStar[8] ?? 1) *
      untargetedItemRate(model.constants, voyage, 8, ankhFamily, 3, 3),
  );
  assert.equal(
    ships(12),
    slots * targetedItemRate(model.constants, voyage, 8, ankhFamily, 3, 3),
  );
  const reserved = offTargetScale(model, voyage, 8, 17);
  assert.ok(Math.abs(reserved - (1 - 0.317) / (1 - 0.071)) < 0.002);
  assert.ok(ships(17) < normal * reserved);
  assert.equal(ships(10000), normal);
  assert.ok(ships(0) < normal);
  assert.notEqual(ships(33), ships(46));
});
test("Legendary estimates track post-crossover and pre-crossover wasmegg extended Henliner buckets", () => {
  assert.equal(calibration.revision, model.revision);
  // Aggregate slot counts across untargeted and targeted buckets. No farm data.
  for (const [pre, level, target, capacity, observed] of [
    [false, 3, null, 19439721, 6981],
    [false, 6, null, 30806266, 14281],
    [false, 8, null, 30372088, 14767],
    [false, 6, 10, 7948831, 2948],
    [false, 8, 10, 66246122, 25934],
    [false, 8, 17, 7437309, 2018],
    [true, 3, null, 28465928, 7327],
    [true, 6, null, 28347194, 8438],
    [true, 6, 10, 20239202, 5315],
  ]) {
    const { rows } = legendaryLuck(profile, {
      ...backup,
      artifactsDb: {
        lootGroups: [
          {
            ...mission,
            level,
            target,
            capacity,
            ...(pre && { pre: true }),
            count: 1,
          },
        ],
      },
    });
    const predicted = rows.reduce((n, r) => n + r.ships, 0);
    assert.ok(
      Math.abs(predicted / observed - 1) < 0.06,
      `${pre ? "pre" : "post"} ${level} stars, target ${target}: ${predicted} vs ${observed}`,
    );
  }
  const totalFor = (lootGroups) =>
    legendaryLuck(profile, {
      ...backup,
      artifactsDb: { lootGroups },
    }).rows.reduce((n, r) => n + r.ships, 0);
  const preSum = totalFor([{ ...mission, level: 5, pre: true }]);
  const postSum = totalFor([{ ...mission, level: 5 }]);
  assert.ok(postSum > preSum * 1.25);
  assert.ok(
    Math.abs(
      totalFor([
        { ...mission, level: 5, pre: true },
        { ...mission, level: 5 },
      ]) -
        (preSum + postSum),
    ) < 1e-12,
  );
});
test("Archived extended Henerprise uses the pre-targeting drops only", () => {
  const group = {
    ...mission,
    ship: 9,
    legacy: true,
    capacity: 8389863,
    count: 1,
  };
  const { rows } = legendaryLuck(profile, {
    ...backup,
    artifactsDb: { lootGroups: [group] },
  });
  assert.equal(
    rows.reduce((n, r) => n + r.ships, 0),
    1919,
  );
  assert.equal(rows.find((r) => r.tier === 3).ships, 642);
  assert.equal(rows.find((r) => r.name === "Lunar Totem").ships, 0);
});
test("Ship-only farms retain mission luck without inventing a crafting level", () => {
  const raw = {
    ...backup,
    artifacts: { craftingXp: null },
    artifactsDb: { ...backup.artifactsDb, artifactStatus: [] },
  };
  const result = legendaryLuck(normalize(raw), raw);
  assert.equal(result.level, null);
  assert.equal(result.rows.find((r) => r.tier === 3).ships, t3.ships);
  assert.equal(legendaryLuck(profile, raw), null);
  const window = new Window();
  const root = window.document.createElement("div");
  mountLuck(root, { luck: result });
  assert.doesNotMatch(
    root.querySelector(".luck-meta").textContent,
    /Crafting level/i,
  );
  mountLuck(root, { luck: { ...luck, rows: [{ ...t3, crafts: 1200 }] } });
  assert.match(root.querySelector(".luck-meta").textContent, /Crafting level /);
  assert.equal(root.querySelector("td.luck-crafts").textContent, "1,200");
  assert.match(root.querySelector(".luck-mobile").textContent, /1,200/);
  window.close();
});

test("PNG gallery preserves every variant and count across collection sizes", () => {
  for (let n = 0; n <= 22; n++) {
    const rows = luck.rows.map((r, i) => ({ ...r, owned: i < n ? 1 : 0 }));
    if (n) rows[n - 1].owned = 201 - n;
    const lines = collectionRows(rows);
    assert.equal(lines.length, Math.ceil(n / 4));
    assert.ok(
      lines.every(
        (line) => line.length <= 4 && line.length >= lines[0].length - 1,
      ),
    );
    assert.equal(new Set(lines.flat()).size, n);
    assert.equal(
      lines.flat().reduce((s, r) => s + r.owned, 0),
      n ? 200 : 0,
    );
    if (n) assert.equal(lines[0][0].owned, 201 - n);
    assert.equal(rows.length, 22);
  }
});
test("Export and guide share expected values and collection-wide markers", () => {
  const summary = luckSummary(luck, new Set(), true);
  assert.equal(summary.owned, 2);
  assert.equal(summary.copies, 5);
  assert.equal(summary.bins.filter((b) => b.here).length, 1);
  assert.equal(summary.bins.filter((b) => b.expected).length, 1);
  const empty = luckSummary({ rows: [], missions: 0, level: null });
  assert.equal(empty.percentile, null);
  assert.deepEqual(empty.bins, []);
  const window = new Window();
  const root = window.document.createElement("div");
  mountLuck(root, null);
  assert.equal(root.querySelector(".luck-download"), null);
  mountLuck(root, { luck });
  const distinctBtn = root.querySelector('[data-mode="distinct"]');
  assert.equal(distinctBtn.textContent, "Unique artifacts");
  distinctBtn.click();
  assert.equal(
    root.querySelector(".luck-meta strong").textContent,
    "Unique artifacts",
  );
  assert.equal(
    root.querySelector(".luck-average").textContent,
    "Expected " + summary.expected,
  );
  assert.ok(root.querySelector(".luck-expected-line"));
  assert.equal(
    root.querySelector(".luck-download").textContent,
    "Download PNG",
  );
  window.close();
});

test("Owned and Expected share a scale, including one-source and empty farms", () => {
  const bars = (owned, craft, ships) =>
    comparisonBars({ owned, mean: craft + ships, craft });
  assert.deepEqual(bars(2, 0.4, 2.8), {
    ownedWidth: 2 / (0.4 + 2.8),
    expectedWidth: 1,
    craftShare: 0.4 / (0.4 + 2.8),
  });
  assert.deepEqual(bars(8, 1, 3), {
    ownedWidth: 1,
    expectedWidth: 0.5,
    craftShare: 0.25,
  });
  assert.deepEqual(bars(0, 0, 3), {
    ownedWidth: 0,
    expectedWidth: 1,
    craftShare: 0,
  });
  assert.equal(bars(2, 2, 0).craftShare, 1);
  assert.deepEqual(bars(0, 0, 0), {
    ownedWidth: 0,
    expectedWidth: 0,
    craftShare: 0,
  });
});

test("The signed difference follows the shorter bar and disappears at a tie", () => {
  const window = new Window();
  const root = window.document.createElement("div");
  const show = (owned, ships) => {
    const rows = [{ ...t3, owned, ships, craft: 0.4 }];
    mountLuck(root, { luck: { ...luck, rows } });
    root.querySelector('[data-mode="copies"]').click();
    return [...root.querySelectorAll(".luck-bar")].map(
      (bar) => bar.textContent,
    );
  };
  assert.deepEqual(show(2, 2.8), ["−1.2", ""]);
  assert.match(
    root.querySelector(".luck-verdict").textContent,
    /28th percentile/,
  );
  assert.equal(
    root.querySelectorAll(".luck-chart text:not([fill])").length,
    10,
  );
  assert.deepEqual(show(8, 2.8), ["", "+4.8"]);
  assert.deepEqual(show(2, 1.6), ["", ""]);
  assert.equal(root.querySelector(".luck-gap"), null);
  root.querySelector("tbody button").click();
  assert.equal(root.querySelector(".luck-bar"), null);
  assert.match(
    root.querySelector(".luck-chart").textContent,
    /No artifacts selected/,
  );
  window.close();
});

test("Tick spacing uses the available plot width and number of digits", () => {
  const bins = (n, start) =>
    Array.from({ length: n }, (_, i) => ({ i: i + start }));
  assert.equal(tickStride(bins(10, 0), 324, 11), 1);
  assert.equal(tickStride(bins(21, 10), 628, 16), 1);
  assert.ok(tickStride(bins(21, 10), 324, 11) > 1);
  assert.ok(tickStride(bins(21, 100), 628, 16) > 1);
});

test("Highlights rank by percentile, include missing drops and skip unknown odds", () => {
  const row = (name, owned, mean) => ({
    name,
    tier: 4,
    owned,
    crafts: 0,
    craft: 0,
    ships: mean,
  });
  const best = row("Rare", 1, 0.01),
    worst = row("Missing", 0, 4);
  const cards = (...rows) => luckSummary({ rows, missions: 15 }).highlights;
  const [a, b] = cards(
    row("Common", 15, 12),
    row("Unknown", 25, 0),
    best,
    worst,
  );
  assert.equal(a.title, "Biggest win");
  assert.equal(b.title, "Biggest miss");
  assert.equal(a.name, "T4L Rare");
  assert.equal(a.percentile, "99th");
  assert.equal(b.percentile, "1st");
  const { ranked } = luckSummary({
    rows: [best, worst, row("Unknown", 1, 0)],
    missions: 15,
  });
  assert.deepEqual(
    ranked.map((r) => [r.percentile, r.tone]),
    [
      ["99th", "good"],
      ["1st", "bad"],
      [null, ""],
    ],
  );
  assert.equal(a.gap, "1.0 ahead");
  assert.equal(b.name, "T4L Missing");
  assert.equal(b.gap, "4.0 behind");
  assert.deepEqual(cards(worst), [b]);
  assert.deepEqual(cards(best), [a]);
  assert.deepEqual(cards(row("Even", 1, 1)), []);
});

test("Exclusions rebuild all luck stats and keep the full gallery for export", () => {
  const rows = [
    { ...t3, owned: 17, name: "Bottle", tier: 4, craft: 52.8, ships: 0 },
    { ...t3, owned: 7, name: "Rainstick", tier: 4, craft: 1, ships: 2.3 },
    { ...t3, owned: 2, crafts: 5, craft: 1, ships: 2 },
  ];
  const selected = luckSummary({ ...luck, rows }, new Set([0, 1]));
  const onlyAnkh = luckSummary({ ...luck, rows: rows.slice(2) });
  for (const key of [
    "owned",
    "mean",
    "craft",
    "ships",
    "difference",
    "rank",
    "percentile",
    "bins",
    "verdict",
    "highlights",
    "meta",
  ])
    assert.deepEqual(selected[key], onlyAnkh[key], key);
  assert.equal(selected.excludedCount, 2);
  assert.deepEqual(
    collectionRows(selected.ranked)
      .flat()
      .map((r) => [r.owned, r.excluded]),
    [
      [17, true],
      [7, true],
      [2, false],
    ],
  );
  const none = luckSummary({ ...luck, rows }, new Set([0, 1, 2]));
  assert.equal(none.owned, 0);
  assert.equal(none.percentile, null);
  assert.deepEqual(none.bins, []);
  assert.deepEqual(none.highlights, []);
  assert.equal(none.emptyMessage, "No artifacts selected for luck.");
});

test("Possible demotions are reversible across filters, sorts and Ankh tiers", () => {
  const window = new Window();
  const root = window.document.createElement("div");
  window.document.body.append(root);
  const variant = (name, owned, ships, tier = 4) =>
    Object.freeze({ ...t3, name, owned, tier, ships, craft: 0 });
  const rows = Object.freeze([
    variant("Bottle", 17, 52.8),
    variant("Beak of Midas", 2, 10.1),
    variant("Deflector", 0, 45),
    variant("Ankh", 1, 4, 3),
    variant("Ankh", 6, 10),
    variant("Medallion", 30, 40),
    variant("Necklace", 5, 9),
  ]);
  mountLuck(root, { luck: { ...luck, rows } });
  root.querySelector('[data-mode="copies"]').click();
  root.querySelector(".luck-keep").click();
  const row = (i) => root.querySelector(`tr[data-index="${i}"]`);
  const owned = () => root.querySelector(".luck-numbers b").textContent;
  const notice = root.querySelector(".luck-notice");
  assert.equal(root.querySelectorAll(".is-excluded").length, 2);
  assert.match(notice.textContent, /2 likely demoted/);
  assert.equal(owned(), "42");
  row(0).querySelector("td").click();
  assert.equal(owned(), "59");
  const button = row(3).querySelector("button");
  button.focus();
  button.click();
  assert.equal(window.document.activeElement, button);
  assert.equal(button.getAttribute("aria-pressed"), "true");
  assert.equal(
    row(4).querySelector("button").getAttribute("aria-pressed"),
    "false",
  );
  assert.equal(owned(), "58");
  const status = notice.querySelector('[role="status"]');
  const announcement = status.firstChild;
  const select = root.querySelector(".luck-table select");
  select.value = "Luckiest first";
  select.dispatchEvent(new window.Event("change"));
  root.querySelectorAll(".luck-table .g-segmented button")[2].click();
  assert.equal(root.querySelectorAll("tbody tr").length, 1);
  assert.ok(
    status.firstChild === announcement,
    "Sorting and filtering leave the live region untouched",
  );
  row(2).click();
  assert.match(status.textContent, /3 excluded/);
  assert.equal(owned(), "58");
  assert.equal(
    root.querySelector(".luck-average").textContent,
    "Expected 111.8",
  );
  root.querySelectorAll(".luck-table .g-segmented button")[0].click();
  assert.equal(root.querySelectorAll(".is-excluded").length, 3);
  assert.ok(row(3).classList.contains("is-excluded"));
  notice.querySelector("button").click();
  assert.equal(root.querySelectorAll(".is-excluded").length, 0);
  assert.equal(owned(), "61");
  assert.equal(select.value, "Luckiest first");
  assert.equal(notice.querySelector("button").hidden, true);
  window.close();
});

test("A fresh load excludes shortfalls on common artifacts and keeps both Ankh tiers", () => {
  const window = new Window();
  const root = window.document.createElement("div");
  const rows = [
    ["Medallion", 33, 50.5],
    ["Ankh", 32, 37.5, 3],
    ["Necklace", 19, 31.7],
    ["Beak of Midas", 2, 10.1],
    ["Ankh", 9, 9],
    ["Mercury's Lens", 1, 7.3],
  ].map(([name, owned, mean, tier = 4]) => ({
    ...t3,
    name,
    tier,
    owned,
    craft: mean / 2,
    ships: mean / 2,
  }));
  window.document.body.append(root);
  mountLuck(root, { luck: { ...luck, rows } });
  root.querySelector('[data-mode="copies"]').click();
  root.querySelector(".luck-keep").click();
  const notice = root.querySelector(".luck-notice");
  assert.equal(
    notice.previousElementSibling,
    root.querySelector(".luck-overview"),
  );
  assert.match(notice.textContent, /Auto-excluded 4 likely demoted artifacts/);
  assert.deepEqual(
    [...root.querySelectorAll(".is-excluded")].map((row) =>
      Number(row.dataset.index),
    ),
    [0, 2, 3, 5],
  );
  assert.equal(root.querySelector(".luck-numbers b").textContent, "41");
  assert.equal(
    root.querySelector(".luck-average").textContent,
    "Expected 46.5",
  );
  notice.querySelector("button").click();
  assert.equal(
    notice.previousElementSibling,
    root.querySelector(".luck-table"),
  );
  assert.equal(root.querySelector(".luck-numbers b").textContent, "96");
  root.querySelector("tbody button").click();
  assert.equal(root.lastElementChild, notice);
  assert.match(notice.textContent, /1 excluded/);
  window.close();
});

test("Auto-exclusion uses the raw percentile and requires a shortfall of at least three", () => {
  const window = new Window();
  const root = window.document.createElement("div");
  const rows = [
    ["Lunar Totem", 0, 3],
    ["Brooch", 0, 2.99],
    ["Puzzle Cube", 1, 4.2], // 4.65th, displayed as 5th
    ["Ankh", 1, 4.05], // 5.27th, also displayed as 5th
    ["Feather", 0, 20],
    ["Deflector", 0, 20],
  ].map(([name, owned, ships]) => ({
    ...t3,
    name,
    owned,
    tier: 4,
    craft: 0,
    ships,
  }));
  window.document.body.append(root);
  mountLuck(root, { luck: { ...luck, rows } });
  root.querySelector('[data-mode="copies"]').click();
  root.querySelector(".luck-keep").click();
  assert.deepEqual(
    [...root.querySelectorAll(".is-excluded")]
      .map((row) => Number(row.dataset.index))
      .sort(),
    [0, 2],
  );
  const remaining = rows.slice(3);
  mountLuck(root, { luck: { ...luck, rows: remaining } });
  assert.ok(root.lastElementChild.classList.contains("luck-notice"));
  assert.equal(root.querySelector(".is-excluded"), null);
  window.close();
});

test("PNG export dialog prefills player name, supports fun presets, clearing and errors", async () => {
  assert.equal(
    guideProfile(normalize({ ...backup, userName: "FarmerJane" })).name,
    "FarmerJane",
  );
  assert.equal(guideProfile(normalize(backup)).name, "");
  assert.ok(FUN_NAMES.includes("Cluck Norris"));

  const window = new Window();
  const root = window.document.createElement("div");
  window.document.body.append(root);
  const calls = [];
  let failNext = false;
  const save = async (summary, name) => {
    if (failNext) throw new Error("boom");
    calls.push({ owned: summary.owned, name });
  };
  mountLuck(root, { name: "FarmerJane", luck }, save);
  root.querySelector('[data-mode="copies"]').click();
  const dialog = root.querySelector(".luck-export-dialog");
  const input = dialog.querySelector("#luck-export-name");
  const clear = dialog.querySelector(".luck-export-clear");
  const form = dialog.querySelector("form");
  const submit = () => {
    form.dispatchEvent(
      new window.Event("submit", { bubbles: true, cancelable: true }),
    );
    return new Promise((resolve) => setTimeout(resolve, 0));
  };

  root.querySelector(".luck-download").click();
  assert.equal(dialog.open, true);
  assert.equal(input.value, "FarmerJane");
  assert.equal(clear.hidden, false);

  const cluck = [
    ...dialog.querySelectorAll(".luck-export-presets button"),
  ].find((b) => b.textContent === "Cluck Norris");
  cluck.click();
  assert.equal(input.value, "Cluck Norris");
  assert.equal(cluck.getAttribute("aria-pressed"), "true");
  await submit();
  assert.equal(dialog.open, false);
  assert.deepEqual(calls.at(-1), { owned: 5, name: "Cluck Norris" });

  // Reopening remembers the chosen name; Clear omits the name on export.
  root.querySelector(".luck-download").click();
  assert.equal(input.value, "Cluck Norris");
  clear.click();
  assert.equal(input.value, "");
  assert.equal(clear.hidden, true);
  assert.equal(cluck.getAttribute("aria-pressed"), "false");
  await submit();
  assert.equal(dialog.open, false);
  assert.deepEqual(calls.at(-1), { owned: 5, name: "" });

  root.querySelector(".luck-download").click();
  input.value = "Jane ei" + "0".repeat(16);
  await submit();
  assert.equal(calls.at(-1).name, "Jane");

  // Errors stay inside the open dialog so the user can retry.
  failNext = true;
  root.querySelector(".luck-download").click();
  await submit();
  assert.equal(dialog.open, true);
  assert.match(dialog.querySelector('[role="alert"]').textContent, /Couldn’t/);
  window.close();
});

test("Distinct tier distribution combines independent first-copy probabilities and splits ties", () => {
  const means = [Math.log(2), Math.log(4), 0];
  const d = distinctDistribution(means, 1);
  assert.equal(d.expected, 1.25);
  assert.equal(d.max, 2);
  assert.equal(d.mass(0, 1), 0.125);
  assert.equal(d.mass(1, 2), 0.5);
  assert.equal(d.mass(2, 3), 0.375);
  assert.equal(d.mass(0, 23), 1);
  assert.equal(d.rank, 37.5);
  assert.equal(distinctDistribution([0], 0), null);
  assert.equal(distinctDistribution([2000], 1).rank, 50);
});
test("Distinct scoring keeps variants, ignores duplicates and uses its own exclusions", () => {
  const rows = [
    { ...t3, owned: 6, craft: 0, ships: 24 },
    { ...t3, owned: 2, tier: 4, craft: Math.log(2), ships: 0 },
  ];
  const l = { ...luck, rows };
  const distinct = luckSummary(l, new Set(), true);
  assert.equal(distinct.owned, 2);
  assert.equal(distinct.copies, 8);
  assert.equal(distinct.highlights.length, 1);
  assert.equal(distinct.highlights[0].name, "T4L Ankh");
  assert.equal(distinct.highlights[0].gap, "50.0%");
  const missing = luckSummary(
    { ...l, rows: [rows[0], { ...rows[1], owned: 0 }] },
    new Set(),
    true,
  );
  assert.equal(missing.highlights[1].name, "T4L Ankh");
  assert.equal(missing.highlights[1].title, "Biggest miss");
  assert.equal(distinct.bins.at(-1).i, 2);
  assert.equal(
    distinct.rank,
    luckSummary(
      { ...l, rows: rows.map((r) => ({ ...r, owned: 1 })) },
      new Set(),
      true,
    ).rank,
  );
  assert.equal(distinct.ranked[0].owned, 6);
  assert.equal(luckSummary(l, new Set([0, 1]), true).percentile, null);
  const window = new Window(),
    root = window.document.createElement("div");
  window.document.body.append(root);
  mountLuck(root, { luck: l });
  const owned = () => root.querySelector(".luck-numbers b").textContent;
  assert.equal(owned(), "2");
  assert.equal(root.querySelector(".is-excluded"), null);
  root.querySelector('tr[data-index="1"]').click();
  assert.equal(owned(), "1");
  root.querySelector('[data-mode="copies"]').click();
  root.querySelector(".luck-keep").click();
  assert.equal(owned(), "2");
  assert.match(
    root.querySelector(".luck-notice").textContent,
    /Auto-excluded 1/,
  );
  root.querySelector(".luck-notice button").click();
  assert.equal(owned(), "8");
  root.querySelector('[data-mode="distinct"]').click();
  assert.equal(owned(), "1");
  assert.equal(root.querySelector(".luck-sources"), null);
  root.querySelector(".luck-notice button").click();
  assert.equal(owned(), "2");
  window.close();
});

test("Default uses lifetime expectations before exclusions and alerts only on first seeing automatic exclusions", () => {
  const window = new Window();
  const root = window.document.createElement("div");
  window.document.body.append(root);
  const render = (mean) =>
    mountLuck(root, {
      luck: {
        ...luck,
        rows: [
          { ...t3, craft: 2, ships: 8, owned: 1 },
          {
            ...t3,
            name: "Deflector",
            tier: 4,
            craft: mean - 10,
            ships: 0,
            owned: 3,
          },
        ],
      },
    });
  const mode = () =>
    root.querySelector('.luck-mode [aria-pressed="true"]').dataset.mode;
  const popup = () => root.querySelector(".luck-auto-dialog");
  render(14.99);
  assert.equal(mode(), "copies");
  assert.equal(popup().open, true);
  assert.equal(popup().querySelectorAll("li").length, 1);
  assert.match(popup().textContent, /T3L Ankh.*1 owned · 10.0 expected/s);
  root.querySelector(".luck-include").click();
  assert.equal(popup().open, false);
  assert.equal(root.querySelector(".is-excluded"), null);
  assert.equal(root.querySelector(".luck-numbers b").textContent, "4");
  render(15);
  assert.equal(mode(), "distinct");
  assert.equal(popup().open, false);
  root.querySelector('[data-mode="copies"]').click();
  assert.equal(popup().open, true);
  root.querySelector(".luck-keep").click();
  assert.equal(popup().open, false);
  root.querySelector('[data-mode="distinct"]').click();
  root.querySelector('[data-mode="copies"]').click();
  assert.equal(popup().open, false);
  assert.equal(root.querySelectorAll(".is-excluded").length, 1);
  mountLuck(root, { luck: { ...luck, rows: [{ ...t3, craft: 1, ships: 0 }] } });
  assert.equal(popup().open, false);
  root.querySelector("tbody button").click();
  root.querySelector('[data-mode="distinct"]').click();
  root.querySelector('[data-mode="copies"]').click();
  assert.equal(popup().open, false);
  window.close();
});

test("PNG misses include hard-to-craft tiers at ten attempts, ordered by craft-only odds", () => {
  const names = ["Book of Basan", "Deflector", "Light of Eggendil"];
  const targets = luck.rows.filter((r) => names.includes(r.name));
  const craftCounts = Object.fromEntries(
    targets.map((r) => {
      const id = model.artifacts.find((a) => a.name === r.name).id;
      return [`${id}:3:0`, 10];
    }),
  );
  const result = legendaryLuck({ ...profile, craftCounts }, backup);
  const misses = craftMisses(result.rows);
  assert.deepEqual(misses.map((r) => r.name).sort(), names);
  const rows = [
    { ...t3, owned: 0, crafts: 9, craftChance: 0.9 },
    { ...t3, owned: 0, crafts: 11, craftChance: 0.2, ships: 100 },
    { ...t3, owned: 0, crafts: 10, craftChance: 0.3, ships: 0 },
    { ...t3, owned: 0, excluded: true },
    t3,
  ];
  assert.deepEqual(craftMisses(rows), [rows[2], rows[1]]);
  assert.deepEqual(craftMisses(rows, 1), [rows[0], rows[2], rows[1]]);
  assert.deepEqual(craftMisses(rows, 0), []);
});

test("PNG options use the whole selection, independent of the visible table", async () => {
  const window = new Window();
  const root = window.document.createElement("div");
  window.document.body.append(root);
  const calls = [];
  const counts = [1, 10, 24, 25, 49, 50, 74, 75, 99, 100];
  const rows = counts.map((crafts, i) => ({
    ...luck.rows[i],
    owned: 0,
    crafts,
    craft: 0.1,
    craftChance: 0.1,
    ships: 0,
  }));
  mountLuck(root, { luck: { ...luck, rows } }, (summary, _name, min) =>
    calls.push([min, craftMisses(summary.ranked, min).length]),
  );
  root.querySelectorAll(".luck-table .g-segmented button")[1].click();
  const open = () => root.querySelector(".luck-download").click();
  const options = root.querySelector("#luck-misses");
  const expected = [
    [10, 9],
    [25, 7],
    [50, 5],
    [75, 3],
    [100, 1],
    [1, 10],
    [0, 0],
  ];
  for (const [minimum, count] of expected) {
    open();
    assert.equal(options.parentElement.hidden, false);
    if (minimum === 10) assert.equal(options.value, "10");
    options.value = String(minimum);
    const label = minimum === 1 ? "Any crafts" : `${minimum}+ crafts`;
    assert.equal(
      options.selectedOptions[0].textContent,
      minimum ? `${label} (${count})` : "Hide",
    );
    root.querySelector(".luck-export-submit").click();
    await Promise.resolve();
  }
  assert.deepEqual(calls, expected);
  root.querySelectorAll(".luck-table .g-segmented button")[0].click();
  root.querySelectorAll(".luck-table .g-segmented button")[3].click();
  for (const row of root.querySelectorAll("tbody tr")) row.click();
  open();
  assert.equal(options.parentElement.hidden, true);
  window.close();
});

test("Legendary Luck download shows both Ankh tiers and their copy counts in unique mode", async (t) => {
  const files = capturePng(t);
  await downloadLuck(luckSummary(luck, new Set(), true), "Hen Solo");
  assert.equal(files.length, 1);
  const [{ name, labels }] = files;
  assert.equal(name, "Bock-Legendary-Luck.png");
  for (const label of ["Hen Solo", "2 of 22 legendaries", "×4", "×1"])
    assert.ok(labels.includes(label), label);
  assert.doesNotMatch(labels.join(" "), /undefined|NaN/);
});
