import assert from "node:assert/strict";
import test from "node:test";
import { baseBackup } from "./helpers/tool-report.mjs";
import { BOOST_CATALOG } from "../src/domain/boosts.js";
import {
  filterShipHistory,
  rocketReport,
  starForecast,
} from "../src/domain/rocket-report.js";
import { savedArtifactCrafting } from "../src/domain/crafting.js";
import { inventoryTool } from "../src/domain/inventory-report.js";
import { decodeBackup, field } from "../src/server/protocol.js";
import { rewardIcon } from "../src/tools/contract-details.js";
import { exportStacks } from "../src/ui/inventory-export.js";
import { int, dbl } from "./helpers/wire.mjs";

test("Every catalog boost resolves to an official icon image without fallback symbols", () => {
  for (const boost of BOOST_CATALOG) {
    assert.equal(boost.symbol, undefined);
    const html = rewardIcon({ rewardType: 9, rewardSubType: boost.id });
    assert.match(html, /<img /);
    assert.doesNotMatch(html, /unknown-reward/);
  }
});

test("Rockets separate Home and Virtue history and expose research and next ship unlock", () => {
  const mission = (id, ship, type, status, seconds) => [
    ...int(1, ship),
    ...int(2, status),
    ...int(3, 2),
    ...int(14, type),
    ...field(7, id),
    ...dbl(5, seconds),
    ...int(9, 100),
    ...int(13, 10000),
  ];
  const save = Uint8Array.from(
    field(1, [
      ...field(7, [
        ...field(9, [...field(1, "afx_mission_time"), ...int(2, 45)]),
        ...field(9, [...field(1, "afx_mission_capacity"), ...int(2, 8)]),
      ]),
      ...field(14, [...int(15, 4), ...dbl(16, 10e12)]),
      ...field(15, [
        ...field(5, mission("h1", 9, 0, 20, 86400)),
        ...field(5, mission("h2", 9, 0, 25, 86400 * 2)),
        ...field(5, mission("v1", 9, 1, 20, 86400 * 3)),
      ]),
    ]),
  );
  const data = rocketReport(decodeBackup(save, "rockets"));
  assert.deepEqual(data.research, { ftl: 45, zeroG: 8 });
  assert.equal(data.nextShip.to, "Atreggies Henliner");
  assert.equal(data.nextShip.remaining, 37);

  const homeShips = filterShipHistory(data.ships, data.missions, "home");
  const virtueShips = filterShipHistory(data.ships, data.missions, "virtue");
  assert.equal(homeShips.find((s) => s.id === 9).completed, 2);
  assert.equal(homeShips.find((s) => s.id === 9).flightSeconds, 86400 * 3);
  assert.equal(virtueShips.find((s) => s.id === 9).completed, 1);
  assert.equal(virtueShips.find((s) => s.id === 9).flightSeconds, 86400 * 3);
});

test("Inventory PNG export excludes materials, fragments, and loose stones while keeping slotted stones", () => {
  const items = [
    {
      key: "23:3:3",
      farm: "Home",
      quantity: 1,
      equipped: true,
      stones: ["31:2:0"],
    },
    { key: "31:2:0", farm: "Home", quantity: 5, equipped: false, stones: [] },
    { key: "31:0:0", farm: "Home", quantity: 20, equipped: false, stones: [] },
    { key: "43:2:0", farm: "Home", quantity: 12, equipped: false, stones: [] },
  ];
  const stacks = exportStacks(items, 0, true);
  assert.equal(stacks.length, 1);
  assert.equal(stacks[0].key, "23:3:3");
  assert.deepEqual(stacks[0].stones, ["31:2:0"]);
});

test("Collection tier costs and odds match dashboard crafting math", () => {
  const b = decodeBackup(Uint8Array.from(field(1, field(15, []))), "inventory");
  b.artifacts = { craftingXp: 50000 };
  b.artifactsDb.artifactStatus = [
    {
      spec: { name: 23, level: 3, rarity: 0 },
      count: 2,
      recipeDiscovered: true,
      discovered: true,
    },
    { spec: { name: 23, level: 2, rarity: 0 }, recipeDiscovered: true },
  ];
  b.artifactsDb.inventoryItems = [
    [23, 2, 9],
    [23, 1, 7],
    [8, 0, 2],
    [17, 2, 2],
  ].map(([name, level, quantity], index) => ({
    itemId: String(index),
    quantity,
    artifact: { spec: { name, level, rarity: 0 }, stones: [] },
  }));
  const data = inventoryTool(b);
  const t4 = data.tiers.find((x) => x.key === "23:3:0");
  const dash = savedArtifactCrafting(b).find((x) => x.key === t4.key);
  assert.equal(t4.nextCost, dash.cost.item);
  assert.equal(t4.withIngredients, dash.cost.total);
  assert.deepEqual(t4.odds, dash.odds.outcomes);
});

test("Ship star forecast uses launch batches and saved FTL", () => {
  const data = rocketReport(baseBackup());
  const hen = data.ships.at(-1);
  hen.points = 848;
  hen.stars = { ...hen.stars, stars: 6, next: 0.76 };
  assert.deepEqual(starForecast(hen, 2, 3, 60), {
    required: 300,
    next: { flights: 40, wait: 13 * 138240 },
    maximum: { flights: 318, wait: 105 * 138240 },
  });
  assert.equal(starForecast(hen, 2, 1, 60).next.wait, 39 * 138240);
  assert.equal(starForecast({ ...hen, points: 914.6 }, 2, 3, 60).next.wait, 0);
});
