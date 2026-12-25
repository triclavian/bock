import test from "node:test";
import assert from "node:assert/strict";
import { Window } from "happy-dom";
import definitions from "../src/data/contract-facts.json" with { type: "json" };
import {
  contractReport,
  inventoryTool,
  rocketReport,
} from "../src/domain/tools.js";
import { decodeBackup, field } from "../src/server/protocol.js";
import { matchingRun, contractsView } from "../src/tools/contracts.js";
import { inventoryView, consumptionView } from "../src/tools/inventory.js";
import { eggsView, productionRows } from "../src/tools/eggs.js";
import { rocketsView } from "../src/tools/rockets.js";
import { profileView } from "../src/tools/profile.js";
import { duration } from "../src/tools/details.js";
import { metric } from "../src/tools/grid.js";
import { accountReport } from "../src/domain/account-report.js";
import {
  exportStacks,
  openInventoryExport,
} from "../src/ui/inventory-export.js";

function mount(t) {
  const win = new Window();
  globalThis.document = win.document;
  t.after(() => {
    delete globalThis.document;
    win.close();
  });
  document.body.innerHTML = '<div id="report"></div>';
  return (selector) => document.querySelector(selector);
}
const backup = () => decodeBackup(Uint8Array.from(field(1, [])), "profile");
test("Bake Sale filters and team lookup select the same replay without replacing the earned PE", async (t) => {
  const $ = mount(t);
  const versions = definitions.filter((d) => d.identifier === "bake-sale-2022");
  const run = (contract, coopIdentifier, goalsAchieved, seasonId) => ({
    contract,
    contractIdentifier: contract.identifier,
    timeAccepted: contract.startTime + 1,
    grade: 5,
    goalsAchieved,
    coopIdentifier,
    evaluation: { seasonId, cxp: 0, notes: [] },
    score: 0,
  });
  const past = run(versions[1], "first", 3, "spring_2024");
  const active = run(versions[2], "later", 0, "summer_2025");
  const [row] = contractReport(versions, [past], [active], active.timeAccepted);
  assert.equal(row.earned, 1);
  assert.equal(matchingRun(row, "later", "", "spring_2024"), null);
  assert.equal(matchingRun(row, "", "", "summer_2025").selectedRun, 1);
  assert.equal(matchingRun(row, "first", "Active", ""), null);
  const calls = [];
  contractsView({ rows: [row] }, async (team) => {
    calls.push(team);
    return { members: [{ name: "Test", eggs: 0 }] };
  });
  $("#status").value = "Active";
  $("#status").oninput();
  assert.match($("#results").textContent, /later/);
  $("[data-contract]").click();
  await Promise.resolve();
  assert.equal($("#attempt").selectedIndex, 1);
  assert.equal(calls[0].timeAccepted, active.timeAccepted);
  assert.equal(calls[0].active, true);
  assert.match($(".teammates").textContent, /0 eggs delivered/);
  assert.equal(row.selectedRun, 0);
  assert.equal(row.earned, 1);
});
test("Inventory separates equipped copies until the export hides equipped markers", (t) => {
  const $ = mount(t),
    b = backup(),
    db = b.artifactsDb;
  const spec = { name: 23, level: 3, rarity: 0 };
  db.artifactStatus = [{ spec, count: 0, recipeDiscovered: true }];
  db.activeArtifactSets = [{ slots: [{ occupied: true, itemId: 7 }] }];
  db.inventoryItems = [
    {
      itemId: 7,
      quantity: 10,
      artifact: { spec: { ...spec, level: 2 }, stones: [] },
    },
  ];
  const data = inventoryTool(b);
  assert.deepEqual(
    data.items.map((x) => [x.equipped, x.quantity]),
    [
      [true, 1],
      [false, 9],
    ],
  );
  assert.deepEqual(
    exportStacks(data.items, 0, false).map((x) => x.quantity),
    [10],
  );
  inventoryView(data);
  $("#inventory-mode").selectedIndex = 1;
  $("#order").selectedIndex = 3;
  $("#order").oninput();
  assert.equal($("[data-stack] b").textContent, "×1");
});
test("New contract eggs survive catalog lag and missing totals stay distinct from zero", (t) => {
  const $ = mount(t);
  const eggs = [{ egg: 200, custom: "new-egg", peak: 200, total: 0 }];
  const row = productionRows(eggs).find((x) => x.name === "new-egg");
  assert.equal(row.total, 0);
  eggsView({ eggs });
  $("#search").value = "new-egg";
  $("#search").oninput();
  assert.match($("#egg-list").textContent, /new-egg/);
  $("#search").value = "no matches";
  $("#search").oninput();
  assert.ok($("#copy").disabled);
  assert.doesNotMatch(metric("Unknown", null, 5), /progress/);
  assert.match(metric("Known", 0, 5), /value="0"/);
  assert.equal(duration(-0.1), "0s");
});
test("Mission sort resets pagination, preserves loot identity and keeps missing dates last", async (t) => {
  const $ = mount(t),
    b = backup();
  b.game.epicResearch = [{ id: "afx_mission_time", level: 0 }];
  b.artifactsDb.missions = Array.from({ length: 22 }, (_, i) => ({
    missionIndex: i,
    ship: 9,
    status: 20,
    type: i % 2,
    durationType: 1,
    capacity: i,
    targetArtifact: i === 0 ? 10000 : null,
    fuel: [],
    startTimeDerived: i === 0 ? 1 : 1700000000 + i,
  }));
  const requests = [];
  rocketsView(rocketReport(b), async (m) => {
    requests.push(m.missionIndex);
    return [
      { key: "23:3:3", quantity: 2 },
      { key: "39:2:0", quantity: 1 },
    ];
  });
  assert.match($("#summary").textContent, /21 targets unknown/);
  $("#target-filter").value = "Untargeted";
  $("#target-filter").onchange();
  assert.equal($("[data-mission]").dataset.mission, "0");
  assert.equal(document.querySelectorAll("[data-mission]").length, 1);
  $("#reset-missions").click();
  $("#next-page").click();
  assert.doesNotMatch($("#mission-results").textContent, /1970/);
  $("#mission-order").selectedIndex = 1;
  $("#mission-order").onchange();
  assert.ok($("#prev-page").disabled);
  $("[data-mission]").click();
  await Promise.resolve();
  assert.deepEqual(requests, [1]);
  assert.match($("[data-loot]").textContent, /2 artifacts · 1 stone/);
  $("#reset-missions").click();
  assert.equal($("[data-mission]").dataset.mission, "21");
});
test("Refresh keeps the last usable report on failure, switching farms clears the dashboard fallback", async (t) => {
  const { TOOLS_PAGE } = await import("../build/tools.js");
  const window = new Window({
    url: "https://example.test/tools/eggs-laid",
    settings: {
      enableJavaScriptEvaluation: true,
      suppressInsecureJavaScriptEnvironmentWarning: true,
      disableJavaScriptFileLoading: true,
      disableCSSFileLoading: true,
    },
  });
  t.after(() => window.close());
  const doc = window.document,
    $ = (id) => doc.getElementById(id);
  doc.write(TOOLS_PAGE.replace(/<script>[\s\S]*?<\/script>/, ""));
  const sample = "EI" + "0".repeat(16);
  window.localStorage.setItem("egg-forge-eid", sample);
  let calls = 0;
  window.fetch = async () =>
    ++calls === 2
      ? new window.Response("Unavailable", { status: 503 })
      : new window.Response(
          JSON.stringify({ name: "Sample", eggs: [{ egg: 1, total: 0 }] }),
        );
  window.eval(TOOLS_PAGE.match(/<script>([\s\S]*?)<\/script>/)[1]);
  const idle = async () => {
    for (let i = 0; i < 10 && $("refresh").disabled; i++)
      await new Promise((resolve) => setImmediate(resolve));
  };
  await idle();
  const search = $("search");
  assert.ok(search);
  $("refresh").click();
  assert.equal($("refresh").disabled, true);
  await idle();
  assert.match($("message").textContent, /previous save/);
  assert.equal($("search"), search);
  $("refresh").click();
  await idle();
  assert.equal($("message").textContent, "");
  assert.equal(calls, 3);
  $("change").click();
  assert.equal(window.sessionStorage.getItem("bock-tools-eid"), "");
  assert.equal($("eid").value, "");
  assert.equal($("search"), null);
});
test("Profile totals and peaks ignore reserved positions and preserve real zeros", () => {
  const b = backup();
  b.stats.eggTotals = b.stats.peaks = Array(26).fill(null);
  const report = () => accountReport(b, [], {}, [], {}).progress;
  assert.equal(report().peak, null);
  b.stats.peaks[19] = 5000;
  b.stats.peaks[25] = 8000;
  b.stats.peaks[24] = 0;
  assert.equal(report().laid, 0);
  assert.equal(report().peak, 0);
  b.stats.peaks[20] = 103;
  assert.equal(report().peak, 103);
  assert.equal(report().laid, 103);
});

test("Profile craft search and sort recalculate matching subtotals", (t) => {
  const $ = mount(t),
    b = backup();
  b.artifactsDb.artifactStatus = [1, 2].map((level) => ({
    spec: { name: 23, level },
    count: level,
  }));
  const data = accountReport(b, [], {}, [], { trophies: null });
  profileView(data);
  $("#all-crafts").click();
  $("#craft-search").value = "T2";
  $("#craft-search").oninput();
  assert.equal($("#craft-results").children.length, 1);
  assert.match($("#craft-summary").textContent, /^1 craft · 1 tier/);
  $("#craft-search").value = "";
  $("#craft-order").selectedIndex = 2;
  $("#craft-order").onchange();
  assert.equal($("#craft-results").children.length, 2);
  assert.match($("#craft-summary").textContent, /^3 crafts · 2 tiers/);
});

test("Consumption source order describes the selected yield and clears with the product", (t) => {
  const $ = mount(t);
  consumptionView();
  $("#product").selectedIndex = 1;
  $("#product").oninput();
  assert.equal($("#order").options[0].textContent, "Most units");
  const amounts = Array.from(
    document.querySelectorAll(".yield-product span[aria-label]"),
    (el) => parseFloat(el.textContent.slice(1)),
  );
  assert.ok(amounts.length);
  assert.deepEqual(
    amounts,
    amounts.toSorted((a, b) => b - a),
  );
  $("#product").selectedIndex = 0;
  $("#product").oninput();
  assert.equal($("#order").options[0].textContent, "Catalog order");
});

test("Season receipts survive missing scores and are distinct from projected or score-only PE", (t) => {
  const $ = mount(t);
  document.defaultView.happyDOM.setURL(
    "https://example.test/tools/contracts?season=paid",
  );
  const goals = [
    { rewardType: 4, rewardAmount: 1, score: 200 },
    { rewardType: 4, rewardAmount: 1, score: 500 },
  ];
  const season = { goals, grade: 5, entries: [] };
  contractsView({
    rows: [],
    seasons: [
      {
        ...season,
        id: "current",
        name: "Now",
        current: true,
        score: 100,
        lastReward: 200,
      },
      { ...season, id: "paid", name: "Past", score: null, lastReward: 200 },
      { ...season, id: "estimated", name: "Estimated", score: 500 },
    ],
  });
  assert.equal($("#season").selectedIndex, 1);
  assert.match($(".milestone small").textContent, /Awarded/);
  assert.doesNotMatch($("#season-body").textContent, /Missed/);
  assert.match($("#season").options[2].textContent, /PE earned/);
  assert.doesNotMatch($("#season").options[2].textContent, /by score/);
  $("#season").selectedIndex = 0;
  $("#season").dispatchEvent(new document.defaultView.Event("change"));
  assert.match(document.location.search, /season=current/);
  assert.match($(".pe-target").textContent, /400 CXP/);
});

test("Enter in the PNG name field saves instead of copying and respects empty filters", (t) => {
  const $ = mount(t);
  openInventoryExport(
    [{ farm: "Home", key: "23:3:0", stones: [], quantity: 1 }],
    {},
  );
  const input = $("#inventory-name");
  const submitted = [];
  $("form").requestSubmit = (button) => submitted.push(button);
  const enter = () =>
    input.dispatchEvent(
      new document.defaultView.KeyboardEvent("keydown", {
        key: "Enter",
        cancelable: true,
      }),
    );
  enter();
  $("#export-rarity").value = "3";
  $("#export-rarity").onchange();
  enter();
  assert.deepEqual(submitted, [$(".completion-export-submit")]);
});

test("past seasons count actual releases once even with replay attempts", async (t) => {
  const $ = mount(t);
  const { seasonReport } = await import("../src/domain/tools.js");
  const { mountSeasons } = await import("../src/tools/seasons.js");
  const def = definitions.find((d) => d.seasonId === "spring_2023");
  const run = {
    contractIdentifier: def.identifier,
    contract: def,
    grade: 5,
    goalsAchieved: 3,
  };
  const now = Date.UTC(2024, 0, 1) / 1000;
  const rows = contractReport(
    definitions,
    [1, 2].map((i) => ({ ...run, timeAccepted: def.startTime + i })),
    [],
    now,
  );
  const seasons = seasonReport(rows, {}, now);
  $("#report").innerHTML = '<section id="seasons"></section>';
  mountSeasons(seasons, rows);
  for (const [id, expected] of [
    ["spring_2023", "1 / 8"],
    ["summer_2023", "0 / 14"],
    ["winter_2024", "0 / 13"],
  ]) {
    $("#season").selectedIndex = seasons.findIndex((s) => s.id === id);
    $("#season").onchange();
    assert.equal(
      $(".season-overview").textContent.trim(),
      expected + " contracts completed",
    );
  }
});

test("matching backup and archive runs merge per co-op at the same timestamp", () => {
  const run = (coopIdentifier, amount) => ({
    contractIdentifier: "test",
    timeAccepted: 42,
    coopIdentifier,
    contract: { identifier: "test", egg: 100, goals: [{}] },
    progress: { coopLastUploadedContribution: amount },
  });
  const [row] = contractReport(
    [],
    [run("first", 20), run("second", 30)],
    [run("SECOND", 35)],
  );
  assert.equal(row.runs.length, 2);
  assert.equal(row.runs[0].coopLastUploadedContribution, 20);
  assert.equal(row.runs[1].coopLastUploadedContribution, 35);
  assert.equal(row.runs[1].active, true);
});
