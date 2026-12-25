import assert from "node:assert/strict";
import test from "node:test";
import { Window } from "happy-dom";
import { accountReport } from "../src/domain/account-report.js";
import { orderedBoosts } from "../src/domain/boosts.js";
import { COMPLETION_FACTS } from "../src/domain/completion.js";
import { researchSpent } from "../src/domain/epic-research.js";
import { savedFuelTank } from "../src/domain/fuel-tank.js";
import {
  realWorldEggStats,
  realWorldFlockStats,
  realWorldGoldStats,
} from "../src/domain/fun-stats.js";
import {
  contractHeatmap,
  contractReport,
  rocketReport,
} from "../src/domain/tools.js";
import { decodeBackup, field, varint } from "../src/server/protocol.js";
import { loadTool } from "../src/server/tools.js";
import { reward } from "../src/tools/contract-details.js";
import { contractsView } from "../src/tools/contracts.js";
import { flightTime } from "../src/tools/details.js";
import { eggsView } from "../src/tools/eggs.js";
import { mountResearch } from "../src/tools/epic-research.js";
import { consumptionView, inventoryView } from "../src/tools/inventory.js";
import { profileView } from "../src/tools/profile.js";
import { rocketsView } from "../src/tools/rockets.js";

const int = (k, n) => [...varint(k * 8), ...varint(n)];
const dbl = (k, n) => {
  const b = Buffer.alloc(8);
  b.writeDoubleLE(n);
  return [...varint(k * 8 + 1), ...b];
};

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

const baseBackup = () =>
  decodeBackup(Uint8Array.from(field(1, field(15, []))), "profile");

test("Contracts view removes copy button, renders original-date heatmap, filters on click, and cleans note", (t) => {
  const $ = mount(t);
  const jan2022 = Date.UTC(2022, 0, 10) / 1000;
  const jan2026 = Date.UTC(2026, 0, 12) / 1000;
  const mar2023 = Date.UTC(2023, 2, 15) / 1000;
  const defs = [
    {
      identifier: "orig-2022",
      name: "Old Release",
      startTime: jan2022,
      expirationTime: jan2022 + 21 * 86400,
      goals: [{ targetAmount: 1e6, rewardType: 2, rewardAmount: 100 }],
    },
    {
      identifier: "orig-2022",
      name: "Old Release",
      startTime: jan2026,
      expirationTime: jan2026 + 7 * 86400,
      leggacy: true,
      goals: [{ targetAmount: 1e6, rewardType: 2, rewardAmount: 100 }],
    },
    {
      identifier: "mar-2023",
      name: "March Contract",
      startTime: mar2023,
      expirationTime: mar2023 + 21 * 86400,
      goals: [{ targetAmount: 1e6, rewardType: 2, rewardAmount: 100 }],
    },
  ];
  const rows = contractReport(
    defs,
    [
      {
        contractIdentifier: "orig-2022",
        timeAccepted: jan2026 + 100,
        goalsAchieved: 1,
        contract: defs[1],
      },
    ],
    [],
    jan2026 + 1000,
  );
  const map = contractHeatmap(rows);
  assert.equal(map.total, 2);
  assert.equal(map.completed, 1);
  assert.deepEqual(
    map.years.map((y) => y.year),
    [2022, 2023],
  );
  assert.equal(map.years[0].months[0].completed, 1);
  assert.equal(map.years[1].months[2].completed, 0);

  contractsView({
    rows,
    source: "archive",
    coverage: { active: 0, backup: 1, archive: 0 },
  });
  assert.equal($("#copy"), null);
  assert.doesNotMatch($(".note").textContent, /unconfirmed/);
  assert.doesNotMatch($(".note").textContent, /  ·/);
  assert.ok($('[data-month="2022-01"].level-4'));
  assert.ok($('[data-month="2023-03"].level-0'));

  $('[data-month="2022-01"]').click();
  assert.equal(
    $('[data-month="2022-01"]').getAttribute("aria-pressed"),
    "true",
  );
  assert.equal(document.querySelectorAll("#results .contract.line").length, 1);
  assert.match($("#results").textContent, /Old Release/);
  assert.equal($("#heatmap-clear").hidden, false);

  $("#heatmap-clear").click();
  assert.equal(document.querySelectorAll("#results .contract.line").length, 2);
  assert.equal($("#heatmap-clear").hidden, true);
});

test("Wasmegg trophy history credits mk2 and CarpetSage, separates earned vs unearned, and links ALC/ZLC to legendary luck", (t) => {
  const $ = mount(t);
  const b = baseBackup();
  b.artifacts = { craftingXp: 1e12 };
  const data = accountReport(b, [], {}, [], { trophies: null });
  profileView(data);
  assert.ok($('[data-badge="CL"].held'));
  assert.equal($('[data-badge="ALC"].held'), null);
  assert.ok($('[data-badge="ZLC"].held'));

  $("#badge-history").click();
  const story = $("dialog[open]").textContent;
  assert.match(story, /mk2/);
  assert.match(story, /CarpetSage/);
  $("dialog[open] button").click();

  for (const code of ["ALC", "ZLC"]) {
    $(`[data-badge="${code}"]`).click();
    const luck = $('dialog[open] a[href="/guides/legendary-luck"]');
    assert.ok(luck, code + " dialog should link to legendary luck");
    $("dialog[open] button").click();
  }
});

test("Boosts are ordered by category/tier with GE totals, no missing labels, and reward() formats all boosts", (t) => {
  const $ = mount(t);
  const summary = orderedBoosts([
    { id: "mystery_boost", level: 2 },
    { id: "quantum_bulb", level: 3 },
    { id: "jimbos_orange_big", level: 2 },
    { id: "jimbos_blue_v2", level: 4 },
    { id: "subsidy_application", level: 1 },
    { id: "boost_beacon_orange", level: 0 },
  ]);
  assert.equal(summary.totalCount, 12);
  assert.equal(summary.totalGe, 4 * 50 + 2 * 7500 + 200 + 3 * 10);
  assert.deepEqual(
    summary.items.map((x) => x.id),
    [
      "jimbos_blue_v2",
      "jimbos_orange_big",
      "subsidy_application",
      "quantum_bulb",
      "mystery_boost",
    ],
  );
  assert.equal(
    reward({ rewardType: 9, rewardSubType: "jimbos_blue_v2", rewardAmount: 2 }),
    "2 × 3× Bird Feed · 20m",
  );

  const b = baseBackup();
  b.game.boosts = [
    { id: "quantum_bulb", level: 3 },
    { id: "jimbos_blue_v2", level: 4 },
  ];
  profileView(accountReport(b, [], {}, [], { trophies: null }));
  const boostText = $(".boost-grid").textContent;
  assert.match(boostText, /Bird Feed.*Warming Bulbs/);
  assert.match(boostText, /200 GE/);
  assert.match(document.body.textContent, /Boosts \(shop value\)230/);
  assert.equal($(".boost-grid .unknown-reward"), null);
});

test("Epic Research displays GE spent in both the calculator header and Golden Eggs card", (t) => {
  const fresh = COMPLETION_FACTS.epic.map((r) => ({ ...r, level: 0 }));
  assert.equal(researchSpent(fresh, false), 0);
  const maxed = COMPLETION_FACTS.epic.map((r) => ({ ...r, level: r.max }));
  assert.equal(researchSpent(maxed, false), 16672479);
  assert.equal(researchSpent(maxed, true), 10837387);

  const $ = mount(t);
  mountResearch(document.getElementById("report"), maxed, 5000);
  assert.match(
    $("#report").textContent,
    /22 \/ 22 maxed · 16,672,479 GE spent at full price/,
  );

  const b = baseBackup();
  b.game.epicResearch = maxed.map(({ id, level }) => ({ id, level }));
  profileView(accountReport(b, [], {}, [], { trophies: null }));
  assert.match(
    document.body.textContent,
    /Epic Research \(full price\)16,672,479/,
  );
});

test("Fuel tank exposes level and renders marked progress bar and segmented fuel bars on Profile", (t) => {
  const $ = mount(t);
  assert.equal(savedFuelTank({ tankLevel: 4, tankFuels: [] }).level, 4);
  assert.equal(savedFuelTank({ tankLevel: 99, tankFuels: [] }).level, null);

  const b = baseBackup();
  b.artifacts = {
    tankLevel: 3,
    tankFuels: [20e12, 30e12],
    tankLimits: [],
  };
  profileView(accountReport(b, [], {}, [], { trophies: null }));
  assert.match($(".tank-level").textContent, /Level 3 \/ 7/);
  assert.ok($(".tank-gauge"));
  assert.equal(document.querySelectorAll(".tank-tick").length, 8);
  assert.equal(document.querySelectorAll(".tank-tick.passed").length, 3);
  assert.equal(document.querySelectorAll(".tank-tick.current").length, 1);
  assert.ok($(".tank-bar .fuel-tank-segment"));
  assert.ok($(".tank-bar .fuel-tank-space"));
});

test("Rockets compute and display cumulative flight time and omit empty capacity summary", (t) => {
  assert.equal(flightTime(null), "—");
  assert.equal(flightTime(0), "0s");
  assert.equal(flightTime(3600), "1h");
  assert.equal(flightTime(86400 * 3 + 7200), "3d 2h");
  assert.equal(flightTime(86400 * 370), "1y 5d");

  const mission = (id, status, seconds) => [
    ...int(1, 10),
    ...int(2, status),
    ...int(3, 2),
    ...field(7, id),
    ...dbl(5, seconds),
    ...int(9, 130),
    ...int(13, 10000),
  ];
  const save = Uint8Array.from(
    field(
      1,
      field(15, [
        ...field(5, mission("m1", 20, 86400 * 2)),
        ...field(5, mission("m2", 25, 86400 * 3)),
        ...field(4, mission("m3", 10, 86400)),
      ]),
    ),
  );
  const rocketsData = rocketReport(decodeBackup(save, "rockets"));
  const henliner = rocketsData.ships.find((s) => s.id === 10);
  assert.equal(henliner.flightSeconds, 86400 * 5);

  const profileData = accountReport(decodeBackup(save, "profile"), [], {}, [], {
    trophies: null,
  });
  assert.equal(profileData.rockets.flightSeconds, 86400 * 5);

  const $ = mount(t);
  rocketsView(rocketsData);
  assert.match($(".metrics").textContent, /Total flight time5d/);
  assert.match($(".metrics").textContent, /Launches3Home 3 · Virtue 0/);
  assert.match($(".ship.line").textContent, /5d/);
  assert.match($("#summary").textContent, /5d flight time/);
  assert.ok($('a[href="/guides/legendary-luck"]'));

  $("#state-filter").value = "Exploring";
  $("#state-filter").onchange();
  assert.doesNotMatch($("#summary").textContent, /Capacity unavailable/);

  profileView(profileData);
  assert.match(document.body.textContent, /Total flight time5d/);
});

test("Real-world stats calculate mass, length, solid gold value, and flock ratio on Profile and Eggs Laid", (t) => {
  assert.equal(realWorldEggStats(0), null);
  assert.equal(realWorldEggStats(null), null);
  assert.equal(realWorldGoldStats(0), null);
  assert.equal(realWorldFlockStats(0), null);

  const eggs = realWorldEggStats(1e18);
  assert.ok(eggs.massKg > 5e16);
  assert.equal(eggs.massComparison.label, "Mount Everest");
  assert.equal(eggs.lengthComparison.label, "to Proxima Centauri");
  const gold = realWorldGoldStats(1e6);
  assert.ok(gold.usd > 1e11);
  assert.ok(gold.massKg > 1e6);
  assert.equal(gold.massComparison.label, "Fort Knox");
  assert.ok(realWorldFlockStats(1e10).humanRatio > 1);

  const $ = mount(t);
  const b = baseBackup();
  b.stats.eggTotals = [1e18];
  b.stats.peaks = [1e10];
  b.game.goldenEggsEarned = 2e6;
  b.game.goldenEggsSpent = 1e6;
  profileView(accountReport(b, [], {}, [], { trophies: null }));
  const text = document.body.textContent;
  assert.match(text, /Real-world scale/);
  assert.match(text, /Mount Everest/);
  assert.match(text, /Proxima Centauri/);
  assert.match(text, /Solid gold GE owned\$/);
  assert.match(text, /Solid gold GE spent\$/);
  assert.match(text, /humanity/);
  assert.ok($('.craft-card a[href="/guides/legendary-luck"]'));

  inventoryView({ items: [] });
  assert.ok($('.inventory-bar a[href="/guides/legendary-luck"]'));

  eggsView({ eggs: [{ egg: 1, total: 1e18, peak: NaN }] });
  assert.match($(".eggs-fun").textContent, /Mount Everest/);
  assert.match($(".eggs-fun").textContent, /Proxima Centauri/);
  assert.doesNotMatch($("#report").textContent, /NaN|undefined/);
});

test("Peer-review fixes: loadTool avoids mutating cached archive, missing bestName omits separator, and consumption modal says Item", async (t) => {
  const eid = "EI" + "9".repeat(16);
  const past = [
    ...field(24, "c1"),
    ...dbl(3, 100),
    ...field(2, "coop-1"),
    ...int(14, 1),
  ];
  const archived = [
    ...field(24, "c2"),
    ...dbl(3, 200),
    ...field(2, "coop-2"),
    ...int(14, 1),
  ];
  let archiveCalls = 0;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith("bot_first_contact"))
      return new Response(
        Buffer.from(
          field(1, [...field(18, eid), ...field(13, field(2, past))]),
        ).toString("base64"),
      );
    if (url.endsWith("get_contracts_archive")) {
      archiveCalls++;
      return new Response(
        Buffer.from(field(1, field(1, archived))).toString("base64"),
      );
    }
    return new Response(Buffer.from(field(1, [])).toString("base64"));
  });
  const first = await loadTool("contracts", eid, false, 30_000);
  const second = await loadTool("contracts", eid, false, 30_000);
  assert.equal(first.coverage.backup, 1);
  assert.equal(second.coverage.backup, 1);
  assert.equal(archiveCalls, 1);

  const $ = mount(t);
  const b = baseBackup();
  const profile = accountReport(
    b,
    [
      {
        name: "Fallback Contract",
        runs: [{ evaluation: { cxp: 12345 }, definition: {} }],
      },
    ],
    {},
    [],
    { trophies: null },
  );
  assert.equal(profile.contracts.bestName, "Fallback Contract");
  profileView({
    ...profile,
    contracts: { ...profile.contracts, best: 500, bestName: null },
  });
  assert.doesNotMatch(document.body.textContent, /500 · /);

  consumptionView();
  $("[data-key]").click();
  assert.match($("dialog[open] h3").textContent, /^Expected per item$/);
  assert.doesNotMatch($("dialog[open]").textContent, /Inventory/);
});
