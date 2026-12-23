import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize } from "../src/domain/profile.js";
import { legendaryLuck } from "../src/domain/legendary-luck.js";
import { distribution } from "../src/domain/legendary-distribution.js";
import { CRAFTING_FACTS, craftingRarityOdds } from "../src/domain/crafting.js";
import { Window } from "happy-dom";
import { mountLuck } from "../src/guides/luck.js";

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
  root.querySelectorAll("button")[1].click();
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
