import assert from "node:assert/strict";
import test from "node:test";
import { baseBackup, mount } from "./helpers/tool-report.mjs";
import { accountReport } from "../src/domain/account-report.js";
import { BOOST_CATALOG } from "../src/domain/boosts.js";
import { contractReport } from "../src/domain/contract-report.js";
import {
  filterShipHistory,
  rocketReport,
  starForecast,
} from "../src/domain/rocket-report.js";
import { savedArtifactCrafting } from "../src/domain/crafting.js";
import { inventoryTool } from "../src/domain/inventory-report.js";
import { fedTarget, nahTarget } from "../src/domain/wasmegg.js";
import { decodeBackup, field } from "../src/server/protocol.js";
import { rewardIcon } from "../src/tools/contract-details.js";
import { contractsView } from "../src/tools/contracts.js";
import { eggsView } from "../src/tools/eggs.js";
import { consumptionView, inventoryView } from "../src/tools/inventory.js";
import { profileView } from "../src/tools/profile.js";
import { rocketsView } from "../src/tools/rockets.js";
import {
  exportStacks,
  openInventoryExport,
} from "../src/ui/inventory-export.js";

import { int, dbl } from "./helpers/wire.mjs";

test("Every catalog boost resolves to an official icon image without fallback symbols", () => {
  for (const boost of BOOST_CATALOG) {
    assert.equal(
      boost.symbol,
      undefined,
      boost.id + " should not use fallback symbol",
    );
    const html = rewardIcon({ rewardType: 9, rewardSubType: boost.id });
    assert.match(html, /<img /, boost.id + " should render an image icon");
    assert.doesNotMatch(
      html,
      /unknown-reward/,
      boost.id + " should be bundled",
    );
  }
});

test("Profile shows earned Wasmegg trophy count, Crafting level 30 bar, Colleggtibles, Virtue TE bars, and omits 1 PE on season awards", (t) => {
  const $ = mount(t);
  const b = baseBackup();
  b.artifacts = { craftingXp: 1_000_000_000 };
  b.virtue = {
    shiftCount: 3,
    resets: 1,
    eovEarned: [2, 0, 0, 0, 0],
    eggsDelivered: [1.5e10, 2.5e7, 0, 0, 0],
  };
  b.contracts.colleggtibleMaxFarmSizeReached = [
    { eggId: "carbon-fiber", maxFarmSizeReached: 1e10 },
    { eggId: "chocolate", maxFarmSizeReached: 1e8 },
  ];
  const data = accountReport(b, [], {}, [], {
    trophies: 40,
    calendar: 24,
    awarded: 0,
    total: 100,
  });
  data.contracts.seasonAwards = [
    { id: "spring_2026", name: "Spring 2026", count: 1, byScore: false },
    { id: "double_test", name: "Double PE", count: 2, byScore: false },
  ];
  data.contracts.seasonEvidence = true;

  profileView(data);
  assert.equal($(".trophy-count").textContent, "1 / 7");
  assert.match($(".xp-goal").textContent, /Level 30 · 19\.7%/);
  assert.ok($('.xp-goal progress[aria-label="Progress to crafting level 30"]'));
  assert.equal(
    document.querySelectorAll(".season-links a")[0].textContent,
    "Spring 2026",
  );
  assert.equal(
    document.querySelectorAll(".season-links a")[1].textContent,
    "Double PE · 2 PE",
  );
  assert.match($(".colleggtible-list").textContent, /Carbon Fiber/);
  assert.equal(
    document.querySelectorAll(".colleggtible-row .tier-pip.maxed").length,
    4,
  );
  const firstCollChildren = [...$(".colleggtible-row").children];
  assert.equal(firstCollChildren[0].className, "colleggtible-name");
  assert.equal(firstCollChildren[1].tagName.toLowerCase(), "b");
  assert.equal(firstCollChildren[2].className, "tier-pips");
  assert.ok($(".virtue-line progress"));
  assert.match($(".virtue-line").textContent, /\+1/);
});

test("Rockets aligns Completed flights metric, switches Home/Virtue/Both history, and shows FTL/Zero-G, fuel tank, and next ship unlock", (t) => {
  const $ = mount(t);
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

  rocketsView(data);
  assert.equal($(".loot-link > div"), null);
  assert.equal($(".loot-link strong").textContent, "3");
  assert.match($(".rocket-research").textContent, /45 \/ 60 · −45% time/);
  assert.match($(".rocket-research").textContent, /8 \/ 10 · \+40% slots/);
  assert.match($(".rocket-research").textContent, /Unlock Atreggies Henliner/);
  assert.ok($(".rocket-tanks .tank-gauge"));

  $('[data-history-scope="virtue"]').click();
  assert.equal(
    $('[data-history-scope="virtue"]').getAttribute("aria-pressed"),
    "true",
  );
  const henerpriseRow = [
    ...document.querySelectorAll("#ship-history-rows .ship.line"),
  ].find((el) => el.textContent.includes("Henerprise"));
  assert.match(henerpriseRow.querySelector(".total").textContent, /^1$/);
  henerpriseRow.querySelector("[data-ship-log]").click();
  assert.equal($("#ship-filter").value, "Henerprise");
  assert.equal($("#farm-filter").value, "Virtue");
});

test("Inventory PNG export excludes materials, fragments, and loose stones while keeping slotted stones on artifacts", (t) => {
  const $ = mount(t);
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

  openInventoryExport(items, { name: "Test" });
  assert.match($("dialog small").textContent, /1 item · 1 stack/);
  $("dialog").remove();

  inventoryView({ items });
  $("#kind").value = "Material";
  $("#kind").oninput();
  assert.equal($("#download").disabled, true);
  $("#kind").value = "Artifact";
  $("#kind").oninput();
  assert.equal($("#download").disabled, false);
});

test("Collection tier modal exposes next craft GE cost and recipe availability; Consumption modal supports batch estimates", (t) => {
  const $ = mount(t);
  const b = decodeBackup(Uint8Array.from(field(1, field(15, []))), "inventory");
  b.artifacts = { craftingXp: 50000 };
  b.artifactsDb.artifactStatus = [
    {
      spec: { name: 23, level: 3, rarity: 0 },
      count: 2,
      recipeDiscovered: true,
      discovered: true,
    },
  ];
  b.artifactsDb.artifactStatus.push({
    spec: { name: 23, level: 2, rarity: 0 },
    recipeDiscovered: true,
  });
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
  assert.ok(t4.nextCost > 0);
  assert.ok(t4.ingredients.length > 0);

  inventoryView(data);
  const dash = savedArtifactCrafting(b).find((x) => x.key === t4.key);
  assert.equal(t4.nextCost, dash.cost.item);
  assert.equal(t4.withIngredients, dash.cost.total);
  assert.deepEqual(t4.odds, dash.odds.outcomes);
  assert.ok(data.tiers.find((x) => x.key === "23:1:0").odds.length > 1);
  assert.equal(
    $('[data-tier="23:0:0"]').hasAttribute("aria-describedby"),
    false,
  );
  const tile = $('[data-tier="23:3:0"]');
  const tip = document.getElementById(tile.getAttribute("aria-describedby"));
  const rows = (el) =>
    [...el.querySelectorAll(".craft-tip-row")].map((x) => x.textContent);
  assert.match(
    tip.textContent,
    /Item craft.* GE.*With ingredients.* GE.*Common.*%.*Rare.*%.*Epic.*%.*Legendary.*%/,
  );
  tile.click();
  assert.deepEqual(rows($("dialog[open] .tier-next")), rows(tip));
  assert.match($("dialog[open]").textContent, /Direct recipe/);
  $("dialog[open] button").click();

  consumptionView();
  $("[data-key]").click();
  const input = $("dialog[open] #batch-qty");
  assert.ok(input);
  input.value = "10";
  input.oninput();
  assert.match(
    $("dialog[open]").textContent,
    /Expected for 10 items|10 common copies/,
  );
});

test("Contracts mark solo runs and Eggs Laid marks FED/NAH completion", (t) => {
  const $ = mount(t);
  const defs = [
    {
      identifier: "solo-1",
      name: "Solo Run",
      coopAllowed: false,
      maxCoopSize: 1,
      startTime: 1_700_000_000,
      goals: [{ targetAmount: 1e6, rewardType: 2, rewardAmount: 100 }],
    },
  ];
  const rows = contractReport(defs, [], [], 1_800_000_000);
  contractsView({ rows, source: "backup" });
  assert.equal($(".solo-tag").textContent, "Solo");

  eggsView({
    eggs: [
      { egg: 1, total: 1e15, peak: fedTarget },
      { egg: 19, total: 1e14, peak: nahTarget },
    ],
  });
  assert.equal(document.querySelectorAll(".fed-met").length, 2);
});

test("Ship stars use launch batches, saved FTL and independent farm filters", (t) => {
  const $ = mount(t);
  const data = rocketReport(baseBackup());
  const hen = data.ships.at(-1);
  hen.points = 848;
  hen.stars = { ...hen.stars, stars: 6, next: 0.76 };
  data.research.ftl = 60;
  assert.deepEqual(starForecast(hen, 2, 3, 60), {
    required: 300,
    next: { flights: 40, wait: 13 * 138240 },
    maximum: { flights: 318, wait: 105 * 138240 },
  });
  assert.equal(starForecast(hen, 2, 1, 60).next.wait, 39 * 138240);
  assert.equal(starForecast({ ...hen, points: 914.6 }, 2, 3, 60).next.wait, 0);
  const maxed = data.ships[1];
  maxed.stars.stars = maxed.stars.max;
  rocketsView(data);
  assert.match($("#rocket-stars summary").textContent, /1 maxed ship/);
  assert.match($("#ship-history-rows .rocket-rating").textContent, /6 \/ 8/);
  assert.match(
    $("#mission-history .columns").textContent,
    /FlightsPointsTotal items/,
  );
  const goal = () => $("#star-estimates .star-goal").textContent;
  assert.match(goal(), /20d 19h40 launches/);
  $('[data-slots="1"]').click();
  assert.match(goal(), /62d 10h40 launches/);
  $('[data-voyage="0"]').click();
  assert.match(goal(), /56d 19h72 launches/);
  $('[data-history-scope="virtue"]').click();
  assert.match(goal(), /56d 19h72 launches/);
});
test("Collection shows every tier, farm-specific copies and shared lifetime crafts", (t) => {
  const $ = mount(t);
  const backup = baseBackup();
  const db = backup.artifactsDb;
  const stack = (name, level, rarity, quantity) => ({
    artifact: { spec: { name, level, rarity }, stones: [] },
    quantity,
  });
  db.inventoryItems = [
    stack(8, 3, 0, 42),
    stack(8, 3, 2, 7),
    stack(8, 3, 3, 4),
    { ...stack(8, 3, 3, 1), itemId: "equipped" },
    stack(8, 2, 0, 1064),
    stack(8, 1, 0, 100),
    stack(30, 1, 0, 6),
    stack(17, 2, 0, 399),
  ];
  db.activeArtifactSets = [{ slots: [{ occupied: true, itemId: "equipped" }] }];
  db.artifactStatus = [
    { spec: { name: 8, level: 0 }, count: 0 },
    { spec: { name: 8, level: 3 }, count: 400 },
  ];
  db.virtueAfxDb = { inventoryItems: [stack(8, 3, 2, 2)], artifactStatus: [] };
  const data = inventoryTool(backup);
  inventoryView(data);
  assert.equal(
    document.querySelectorAll("[data-tier]").length,
    data.tiers.length,
  );
  const tile = () => $('[data-tier="8:3:0"]');
  assert.deepEqual(
    [
      ...tile().querySelectorAll(".tier-info > .Legendary, .tier-info > .Epic"),
    ].map((x) => x.textContent),
    ["5 Legendary", "7 Epic"],
  );
  assert.match(tile().textContent, /Crafted 400 Can craft 133/);
  const first = $('[data-tier="8:0:0"]');
  assert.doesNotMatch(first.textContent, /Legendary|Crafted|Can craft/);
  first.click();
  assert.doesNotMatch($("dialog[open] .tier-summary").textContent, /Crafted/);
  $("dialog[open] button").click();
  assert.doesNotMatch($('[data-tier="8:2:0"]').textContent, /Crafted/);
  assert.match($('[data-tier="8:2:0"]').textContent, /Can craft 3/);
  tile().click();
  const card = () => $("dialog[open] .tier-summary");
  assert.match(
    card().textContent,
    /T4 Gusset × 54\s+5 Legendary 7 Epic\s+Crafted 400 Can craft 133/,
  );
  assert.equal(card().querySelector(".earned").textContent, "Can craft 133");
  $("dialog[open] button").click();
  $("#farm-filter").value = "Virtue";
  $("#farm-filter").onchange();
  tile().click();
  assert.match(card().textContent, /T4 Gusset × 2\s+2 Epic\s+Crafted 400/);
  assert.doesNotMatch(tile().textContent, /Legendary|Can craft/);
  assert.doesNotMatch(card().textContent, /Can craft/);
  assert.equal(card().querySelector(".earned"), null);
});

test("Items and stones displays all matching stacks on first render", (t) => {
  mount(t);
  const items = Array.from({ length: 73 }, () => ({
    farm: "Home",
    key: "8:3:0",
    quantity: 1,
    stones: [],
  }));
  inventoryView({ items });
  assert.equal(document.querySelectorAll("[data-stack]").length, items.length);
});

test("Collection opens tier details without an item list", (t) => {
  const $ = mount(t);
  const { tiers } = inventoryTool(baseBackup());
  inventoryView({ tiers });
  $('[data-tier="8:3:0"]').click();
  assert.match($("dialog[open] .tier-summary").textContent, /T4 Gusset × 0/);
  assert.equal($("#download").disabled, true);
});
