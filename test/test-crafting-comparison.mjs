import assert from "node:assert/strict";
import {
  CATALOG,
  CRAFTING_FACTS,
  STONE_RECIPES,
  craftableCount,
} from "../src/domain/index.js";
// Anonymous quantities supplied for comparison with wasmegg. This budget allows
// shiny demotion; the app keeps shiny, slotted and equipped artifacts reserved.
const rows = [
  ["Light of Eggendil", [25, 2, 0, 0], [5, 1]],
  ["Book of Basan", [22, 0, 0, 0], [3]],
  ["Tachyon deflector", [49, 6, 0, 0], [8, 1]],
  ["Ship in a bottle", [145, 11, 0, 0], [12, 2]],
  ["Titanium actuator", [168, 28, 0, 0], [42, 4]],
  ["Dilithium monocle", [162, 24, 1, 0], [32, 7]],
  ["Quantum metronome", [149, 57, 2, 0], [29, 11, 1]],
  ["Phoenix feather", [179, 53, 5, 0], [29, 8]],
  ["The chalice", [152, 93, 22, 0], [38, 21, 4]],
  ["Interstellar compass", [152, 68, 12, 0], [25, 11, 1]],
  ["Carved rainstick", [141, 76, 11, 0], [28, 14, 2]],
  ["Beak of Midas", [136, 78, 42, 1], [34, 22, 7]],
  ["Mercury's lens", [145, 99, 31, 0], [24, 15, 2]],
  ["Neodymium medallion", [112, 90, 49, 5], [28, 23, 11]],
  ["Gusset", [118, 95, 23, 0], [23, 19, 5]],
  ["Tungsten ankh", [112, 111, 30, 0], [18, 18, 5]],
  ["Aurelian brooch", [90, 93, 66, 4], [18, 15, 8]],
  ["Vial of Martian dust", [98, 83, 29, 1], [19, 14, 5]],
  ["Demeters necklace", [72, 78, 96, 6], [24, 20, 19]],
  ["Lunar totem", [53, 70, 74, 0], [17, 14, 14]],
  ["Puzzle cube", [20, 49, 62, 1], [6, 7, 6]],
];
const pool = new Map();
for (const [name, quantities] of rows) {
  const id = CATALOG.find((a) => a.family === name).id;
  quantities.forEach((q, level) => pool.set(`${id}:${level}:0`, q));
}
const ingredients = [
  [43, [247, 144, 0], [24, 14]],
  [18, [209, 71, 0], [17, 6]],
  [17, [292, 231, 0], [32, 23]],
];
for (const [id, quantities] of ingredients)
  quantities.forEach((q, level) => pool.set(`${id}:${level}:0`, q));
const recipes = new Map(
  [...CRAFTING_FACTS.tiers, ...CRAFTING_FACTS.materials].map((t) => [t.key, t]),
);
let checks = 0;
function compare(id, expected) {
  for (const [i, want] of expected.entries()) {
    const t = recipes.get(`${id}:${i + 1}:0`);
    assert.equal(craftableCount(t, pool, recipes), want, t.key);
    checks++;
  }
}
for (const [name, , expected] of rows)
  compare(CATALOG.find((a) => a.family === name).id, expected);
for (const [id, , expected] of ingredients) compare(id, expected);
console.log(
  `${checks} artifact and ingredient reference counts match with shiny copies available for demotion.`,
);

const stoneRows = [
  ["Prophecy", [57, 2, 0], [2, 0, 0]],
  ["Clarity", [52, 3, 0], [2, 0, 0]],
  ["Life", [65, 12, 1], [3, 1, 0]],
  ["Quantum", [59, 8, 10], [2, 0, 0]],
  ["Dilithium", [61, 9, 1], [3, 1, 0]],
  ["Soul", [42, 12, 0], [2, 0, 0]],
  ["Terra", [58, 14, 8], [2, 1, 0]],
  ["Tachyon", [48, 8, 7], [2, 0, 0]],
  ["Shell", [62, 11, 8], [3, 0, 0]],
  ["Lunar", [75, 8, 11], [3, 0, 0]],
];
// Fragment IDs differ from full stones; resolve both from their recipes.
const stonePool = new Map();
for (const [name, amounts] of stoneRows) {
  const id = CATALOG.find((a) => a.family === name + " stone").id;
  const fragment = STONE_RECIPES.get(`${id}:0:0`).ingredients[0].key;
  stonePool.set(fragment, amounts[0]);
  amounts.slice(1).forEach((q, i) => stonePool.set(`${id}:${i}:0`, q));
}
for (const [name, , expected] of stoneRows) {
  const id = CATALOG.find((a) => a.family === name + " stone").id;
  expected.forEach((want, i) =>
    assert.equal(
      craftableCount(
        STONE_RECIPES.get(`${id}:${i}:0`),
        stonePool,
        STONE_RECIPES,
      ),
      want,
      name + " tier " + (i + 2),
    ),
  );
}
const freePool = new Map(stonePool);
freePool.set("37:0:0", 13);
freePool.set("37:1:0", 7);
freePool.set("31:0:0", 3);
freePool.set("31:1:0", 0);
assert.equal(
  craftableCount(STONE_RECIPES.get("37:1:0"), freePool, STONE_RECIPES),
  1,
  "Terra uses 13 free Regular stones plus 2 crafted from fragments",
);
assert.equal(
  craftableCount(STONE_RECIPES.get("31:1:0"), freePool, STONE_RECIPES),
  0,
  "slotted Dilithium stones stay reserved",
);
console.log(
  "30 stone reference counts match; recursive free-stone crafting preserves socketed stones.",
);
