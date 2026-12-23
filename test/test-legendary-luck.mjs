import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize } from "../src/domain/profile.js";
import { legendaryLuck } from "../src/domain/legendary-luck.js";
import { distribution } from "../src/domain/legendary-distribution.js";
import { CRAFTING_FACTS, craftingRarityOdds } from "../src/domain/crafting.js";
import { Window } from "happy-dom";
import { collectionRows } from "../src/guides/luck-png.js";
import { mountLuck, luckSummary } from "../src/guides/luck.js";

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
  const recipe = CRAFTING_FACTS.tiers.find((t) => t.key === "12:2:0");
  let total = 0;
  for (let i = 0; i < 650; i++)
    total +=
      craftingRarityOdds(recipe, (xp * (i + 0.5)) / 650, i).outcomes.find(
        (o) => o.rarity === 3,
      ).percent / 100;
  assert.ok(Math.abs(total - t3.craft) < 1e-10);
  assert.equal(legendaryLuck(profile, {}), null);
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
  assert.equal(root.querySelectorAll("tbody tr").length, 22);
  const hero = root.querySelector(".luck-hero").textContent;
  root.querySelectorAll(".g-segmented button")[1].click();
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
  assert.ok(Math.abs(ships(17) / normal - (1 - 0.327) / (1 - 0.072)) < 0.002);
  assert.equal(ships(10000), normal);
  assert.ok(ships(0) < normal);
  assert.notEqual(ships(33), ships(46));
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
  assert.doesNotMatch(root.textContent, /Craft Lv/);
  mountLuck(root, { luck: { ...luck, rows: [{ ...t3, crafts: 1200 }] } });
  assert.equal(root.querySelector("td.luck-crafts").textContent, "1,200");
  assert.match(root.querySelector(".luck-mobile").textContent, /1,200/);
  window.close();
});

test("PNG gallery preserves every variant and count across collection sizes", () => {
  for (let n = 0; n <= 22; n++) {
    const rows = luck.rows.map((r, i) => ({ ...r, owned: i < n ? 1 : 0 }));
    if (n) rows[n - 1].owned = 201 - n;
    const lines = collectionRows(rows);
    assert.equal(lines.length, Math.ceil(n / 6));
    assert.ok(
      lines.every(
        (line) => line.length <= 6 && line.length >= lines[0].length - 1,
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
  const summary = luckSummary(luck);
  assert.equal(summary.owned, 5);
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
  assert.equal(
    root.querySelector(".luck-average").textContent,
    "Expected " + summary.expected,
  );
  assert.equal(
    root.querySelector(".luck-download").textContent,
    "Download PNG",
  );
  window.close();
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
