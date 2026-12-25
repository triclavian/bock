import assert from "node:assert/strict";
import test from "node:test";
import worker from "./helpers/worker.mjs";
import {
  contractReport,
  rocketReport,
  inventoryTool,
} from "../src/domain/tools.js";
import {
  decodeBackup,
  decodeLocalContract,
  field,
  varint,
} from "../src/server/protocol.js";

const int = (k, n) => [...varint(k * 8), ...varint(n)];
const dbl = (k, n) => {
  const b = Buffer.alloc(8);
  b.writeDoubleLE(n);
  return [...varint(k * 8 + 1), ...b];
};
const pe = [...int(3, 4), ...dbl(5, 2)];
const run = Uint8Array.from([
  ...field(1, [
    ...field(1, "demo"),
    ...field(9, "Test"),
    ...field(16, [...field(1, []), ...field(1, pe)]),
    ...field(16, [...field(1, pe), ...field(1, [])]),
  ]),
  ...int(14, 1),
  ...int(15, 1),
  ...field(19, dbl(1, 2345)),
]);

test("legacy league rewards can precede completion and survive active replays", () => {
  const local = decodeLocalContract(run);
  const rows = contractReport(
    [local.contract, { identifier: "future", startTime: 100 }],
    [local],
    [{ ...local, goalsAchieved: 0 }],
    50,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, "Partial");
  assert.equal(rows[0].score, 2345);
  assert.equal(rows[0].earned, 2);
  assert.deepEqual(rows[0].rewards, [1]);
  const [elite] = contractReport([], [{ ...local, league: 0 }], []);
  assert.equal(elite.earned, 0);
  assert.equal(elite.pe, 2);
});
test("grade-specific rewards, unresolved progress and unplayed reruns", () => {
  const def = {
    identifier: "demo",
    gradeSpecs: [
      { grade: 3, goals: [{ prophecy: 1 }, {}] },
      { grade: 5, goals: [{}, { prophecy: 1 }] },
    ],
  };
  const local = {
    contractIdentifier: "demo",
    contract: def,
    evaluationGrade: 3,
    grade: 5,
    goalsAchieved: 1,
  };
  const [active] = contractReport([def], [], [local]);
  assert.equal(active.status, "Active");
  assert.equal(active.earned, 1);
  assert.equal(active.grade, "A");
  const [unknown] = contractReport([], [{ ...local, goalsAchieved: null }], []);
  assert.equal(unknown.earned, null);
  assert.equal(unknown.status, "Unknown");
  const unplayed = contractReport([def, { ...def, startTime: 100 }], [], []);
  assert.equal(unplayed.length, 1);
  assert.equal(unplayed[0].status, "Unplayed");
});

test("rocket totals separate in-flight points and deduplicate completed flights and tiers", () => {
  const flight = (uid, status) => [
    ...int(1, 10),
    ...int(2, status),
    ...int(3, 2),
    ...field(7, uid),
    ...int(9, 130),
  ];
  const inventory = (rarity) =>
    field(1, [
      ...field(2, field(1, [...int(1, 23), ...int(2, 3), ...int(3, rarity)])),
      ...dbl(3, 2),
    ]);
  const db = [
    ...field(4, flight("flying", 10)),
    ...field(5, flight("done", 20)),
    ...field(5, flight("done", 20)),
    ...inventory(0),
    ...inventory(3),
    ...field(12, [...field(1, int(1, 23)), ...int(6, 1)]),
  ];
  const backup = decodeBackup(Uint8Array.from(field(1, field(15, db))));
  const result = rocketReport(backup);
  const collection = inventoryTool(backup);
  for (const key of ["tiers", "inventory", "loadouts"])
    assert.ok(!(key in result));
  assert.ok("research" in result);
  assert.ok("tanks" in result);
  assert.equal(result.flights.length, 1);
  const ship = result.ships.at(-1);
  assert.equal(ship.completed, 1);
  assert.equal(ship.capacity, 130);
  assert.equal(ship.points, 3.6);
  assert.deepEqual(ship.counts, [0, 0, 1, 0]);
  assert.equal(collection.tiers.filter((t) => t.found).length, 2);
  const tier = collection.tiers.find((t) => t.quantity);
  assert.equal(tier.quantity, 4);
  assert.equal(tier.rarity, 3);
});

test("tool pages use CSP and are reachable from the uniform site navigation", async () => {
  const get = (path) =>
    worker.fetch(new Request("https://example.test" + path));
  for (const path of [
    "/tools",
    "/tools/profile",
    "/tools/contracts/",
    "/tools/rockets",
    "/tools/inventory",
    "/tools/consumption",
    "/tools/eggs-laid",
  ]) {
    const response = await get(path);
    assert.equal(response.status, 200);
    assert.match(
      response.headers.get("content-security-policy"),
      /script-src 'sha256-/,
    );
    assert.match(response.headers.get("x-robots-tag"), /noindex/);
  }
  for (const path of ["/", "/guides"])
    assert.match(await (await get(path)).text(), /href="\/tools\/contracts"/);
  assert.equal((await get("/tools/unknown")).status, 404);
});

test("contract history reads the game archive directly unless opted into community routing", async (t) => {
  const eid = "EI" + "0".repeat(16);
  let archiveCalls = 0;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith("/bot_first_contact"))
      return new Response(
        Buffer.from(field(1, field(18, eid))).toString("base64"),
      );
    if (
      url.endsWith("/get_contract_player_info") ||
      url.endsWith("/get_periodicals")
    )
      return new Response(Buffer.from(field(1, [])).toString("base64"));
    if (url === "https://www.auxbrain.com/ei_ctx/get_contracts_archive")
      return new Response(
        Buffer.from(field(1, field(1, run))).toString("base64"),
      );
    assert.equal(
      url,
      "https://egg-forwarder.carpet.workers.dev/?url=https://www.auxbrain.com/ei_ctx/get_contracts_archive",
    );
    if (++archiveCalls > 1) throw Error("offline");
    return new Response(
      Buffer.from(field(1, field(1, run))).toString("base64"),
    );
  });
  async function profile(tool, communityContracts) {
    const response = await worker.fetch(
      new Request("https://example.test/api/profile", {
        method: "POST",
        body: JSON.stringify({ eid, tool, communityContracts }),
      }),
    );
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.ok(!JSON.stringify(data).includes(eid));
    return data;
  }
  assert.equal((await profile("contracts", false)).source, "archive");
  assert.deepEqual((await profile("rockets", true)).flights, []);
  assert.equal(archiveCalls, 0);
  const result = await profile("contracts", true);
  assert.equal(result.source, "archive");
  assert.equal(result.rows.find((r) => r.id === "demo").earned, 2);
  assert.equal((await profile("contracts", true)).source, "unavailable");
});

test("saved runs expose the evaluated grade, rewards and teamwork without private IDs", () => {
  const goal = [
    ...dbl(2, 1e15),
    ...int(3, 9),
    ...field(4, "test_boost"),
    ...dbl(5, 3),
    ...dbl(6, 42),
  ];
  const definition = [
    ...field(1, "demo"),
    ...field(9, "Test"),
    ...field(10, "Description"),
    ...field(21, "private-key"),
    ...int(5, 10),
    ...dbl(15, 45),
    ...field(20, [...int(1, 4), ...field(2, goal), ...dbl(4, 3600)]),
    ...field(20, [...int(1, 5), ...field(2, pe)]),
  ];
  const entry = Uint8Array.from([
    ...field(1, definition),
    ...field(2, "test-coop"),
    ...field(13, "private-user"),
    ...field(21, "private-report"),
    ...int(18, 5),
    ...int(14, 1),
    ...int(12, 0),
    ...int(10, 0),
    ...field(19, [
      ...dbl(1, 400),
      ...int(3, 4),
      ...dbl(13, 8.25),
      ...int(8, 2),
      ...int(15, 0),
      ...int(19, 2),
      ...field(19, [4, 5]),
      ...field(12, "<test>"),
      ...varint(2 * 8),
      ...Array(9).fill(255),
      1,
    ]),
  ]);
  const local = decodeLocalContract(entry, true);
  const [row] = contractReport(
    [],
    [local, local],
    [{ ...local, goalsAchieved: 0 }],
  );
  assert.equal(row.runs.length, 2);
  assert.equal(row.grade, "AA");
  assert.equal(row.pe, 0);
  assert.equal(row.runs[1].active, true);
  const selected = row.runs[row.selectedRun];
  assert.equal(selected.coop, "test-coop");
  assert.equal(selected.boostsUsed, 0);
  assert.equal(selected.coopContributionFinalized, false);
  assert.equal(selected.evaluation.giftTokensSent, 2);
  assert.equal(selected.evaluation.giftTokensReceived, 0);
  assert.equal(selected.evaluation.teamworkScore, 8.25);
  assert.equal(selected.evaluation.gradePerformance, -1);
  assert.deepEqual(selected.evaluation.issues, [2, 4, 5]);
  assert.equal(selected.definition.minutesPerToken, 45);
  assert.equal(selected.definition.gradeSpecs[0].lengthSeconds, 3600);
  assert.equal(
    selected.definition.gradeSpecs[0].goals[0].rewardSubType,
    "test_boost",
  );
  assert.doesNotMatch(JSON.stringify(row), /private-/);
});

test("rocket details include fuel, logs and all statuses, preserving the active sort and aggregates", () => {
  const mission = (id, status, launch, type = 0) => [
    ...int(1, 10),
    ...int(2, status),
    ...int(3, 2),
    ...field(7, id),
    ...int(14, type),
    ...dbl(8, launch),
    ...dbl(5, 86400),
    ...int(9, 135),
    ...int(12, 4),
    ...int(13, 0),
    ...field(4, [...int(1, 9), ...dbl(2, 123456789.12)]),
    ...field(10, "<log>"),
    ...dbl(11, 0.025),
    ...int(15, 0),
  ];
  const fixture = Uint8Array.from(
    field(
      1,
      field(15, [
        ...field(4, mission("private-first", 10, 1800000000)),
        ...field(4, mission("private-second", 15, 1700000000, 1)),
        ...field(4, mission("private-third", 16, 1700000000)),
        ...field(5, mission("private-first", 25, 1800000000)),
        ...field(5, mission("private-first", 25, 1800000000, 1)),
        ...field(5, mission("private-abort", 30, 1600000000)),
        ...field(14, mission("private-fuel", 0, 0)),
      ]),
    ),
  );
  const normal = decodeBackup(fixture);
  assert.equal(normal.artifactsDb.missions, undefined);
  assert.doesNotMatch(JSON.stringify(normal), /private-|<log>/);
  const report = rocketReport(decodeBackup(fixture, "rockets"));
  assert.deepEqual(
    report.missions.map((m) => m.status),
    [10, 15, 16, 25, 30, 0],
  );
  assert.deepEqual(
    report.flights.map((m) => m.missionIndex),
    [1, 0],
  );
  assert.equal(report.ships.at(-1).completed, 1);
  assert.deepEqual(report.missions[0].fuel, [{ egg: 9, amount: 123456789.12 }]);
  assert.equal(report.missions[0].qualityBump, 0.025);
  assert.equal(report.missions[0].resetIndex, 0);
  assert.equal(report.missions[0].missionLog, "<log>");
  assert.doesNotMatch(JSON.stringify(report), /private-/);
});

test("details escape free text and distinguish earned goals from grade previews", async (t) => {
  const { Window } = await import("happy-dom");
  const { showContract } = await import("../src/tools/contract-details.js");
  const { missionDetails } = await import("../src/tools/missions.js");
  const window = new Window();
  const doc = window.document;
  globalThis.document = doc;
  t.after(() => {
    delete globalThis.document;
    window.close();
  });
  doc.body.innerHTML = '<div id="report"></div>';
  const definition = {
    description: "<img>",
    gradeSpecs: [
      {
        grade: 1,
        goals: [{ targetAmount: 1e6, rewardType: 2, rewardAmount: 2500 }],
      },
      {
        grade: 5,
        goals: [{ targetAmount: 1e9, rewardType: 4, rewardAmount: 1 }],
      },
    ],
  };
  showContract({
    name: "Test",
    id: "test",
    runs: [
      {
        definition,
        grade: 5,
        goalsAchieved: 1,
        evaluation: { notes: ["<script>"] },
      },
      { definition, grade: 1, goalsAchieved: 0 },
    ],
  });
  assert.equal(
    doc.querySelectorAll("dialog img:not([src^='/assets/']),dialog script")
      .length,
    0,
  );
  assert.match(doc.querySelector("#goals").textContent, /Prophecy Egg/);
  assert.equal(doc.querySelectorAll(".earned").length, 1);
  const selector = doc.querySelector(".goal-heading select");
  selector.selectedIndex = 0;
  selector.dispatchEvent(new window.Event("change"));
  assert.match(doc.querySelector("#goals").textContent, /Golden Eggs/);
  assert.equal(doc.querySelectorAll(".earned").length, 0);
  const attempt = doc.querySelector("#attempt");
  attempt.selectedIndex = 1;
  attempt.dispatchEvent(new window.Event("change"));
  assert.equal(doc.querySelector(".exact, pre"), null);
  assert.match(doc.querySelector("#run").textContent, /Goals0 \//);
  const markup = missionDetails({
    status: 30,
    targetArtifact: 0,
    fuel: [],
    missionLog: "<img>",
  });
  assert.match(markup, /Lunar totem/);
  assert.doesNotMatch(markup, /<img>|Scheduled return|Launch points/);
});

test("No record, absent goals, zero placeholders and conflicting completion never assert a missed PE", () => {
  const definition = {
    identifier: "sample",
    goals: [{ targetAmount: 100 }, { targetAmount: 200, prophecy: 1 }],
  };
  const report = (goalsAchieved, progress = {}, evaluation = null) =>
    contractReport(
      [definition],
      [{ contractIdentifier: "sample", goalsAchieved, progress, evaluation }],
      [],
    )[0];
  assert.equal(contractReport([definition], [], [])[0].earned, null);
  for (const count of [null, 0]) {
    assert.equal(report(count).earned, null);
    assert.equal(
      report(count, {}, { completionPercent: 1, status: 3, cxp: 1234 }).earned,
      null,
    );
    assert.equal(report(count, { lastAmountWhenRewardGiven: 200 }).earned, 1);
    assert.equal(
      report(count, { lastAmountWhenRewardGiven: 200, pointsReplay: true })
        .earned,
      null,
    );
    assert.equal(
      report(count, { lastAmountWhenRewardGiven: 200 }, { oldGoals: true })
        .earned,
      null,
    );
  }
  assert.equal(report(0, { cancelled: true }).earned, 0);
  assert.equal(report(1).earned, 0);
  assert.equal(report(1, {}, { completionPercent: 1 }).earned, null);
  assert.equal(report(2).earned, 1);
});

test("Compact runs match the accepted release, never guess a league or borrow newer grades", () => {
  const first = {
    identifier: "repeat",
    startTime: 10,
    expirationTime: 20,
    goalSets: [
      [{ prophecy: 2 }, {}],
      [{}, { prophecy: 1 }],
    ],
  };
  const next = {
    identifier: "repeat",
    startTime: 40,
    expirationTime: 50,
    gradeSpecs: [{ grade: 5, goals: [{ prophecy: 1 }] }],
  };
  const runAt = (timeAccepted, league) => ({
    timeAccepted,
    league,
    contractIdentifier: "repeat",
    goalsAchieved: 1,
  });
  const report = (...runs) => contractReport([first, next], runs, [], 60)[0];
  assert.equal(report(runAt(14, 0)).earned, 2);
  assert.equal(report(runAt(14, 1)).earned, 0);
  assert.equal(report(runAt(14, null)).earned, null);
  assert.equal(report(runAt(30, 0)).earned, null);
  assert.equal(report(runAt(null, 0)).earned, null);
  const row = report(runAt(14, 0), runAt(14, 0), { ...runAt(43, 0), grade: 5 });
  assert.equal(row.earned, 2);
  assert.equal(row.runs.length, 2);
  assert.equal(row.runs[row.selectedRun].timeAccepted, 14);
});

test("Season progress uses the starting grade, distinguishes last award from score and keeps replay links", async () => {
  const { seasonReport, prophecySources } =
    await import("../src/domain/tools.js");
  const season = "winter_2027";
  const player = field(15, [
    ...field(1, season),
    ...int(3, 5),
    ...dbl(4, 460000),
    ...dbl(5, 250000),
  ]);
  const fixture = Uint8Array.from(
    field(1, [
      ...field(7, [
        ...int(23, 90),
        ...int(28, 700),
        ...Array(19).fill(int(19, 5)).flat(),
      ]),
      ...field(13, field(5, player)),
    ]),
  );
  const backup = decodeBackup(fixture, "contracts");
  const rows = [
    {
      runs: [true, false].map((countedInSeason, i) => ({
        evaluation: { seasonId: season, countedInSeason, cxp: 200 + i },
        definition: {},
      })),
    },
  ];
  const seasons = seasonReport(rows, backup.contracts.player, 1798050000);
  const current = seasons[0];
  assert.equal(current.id, season);
  assert.equal(current.score, 460000);
  assert.equal(current.lastReward, 250000);
  assert.equal(current.goals.find((g) => g.rewardType === 4).score, 450000);
  assert.deepEqual(
    current.entries.map((e) => [e.credited, e.attempt]),
    [
      [true, 0],
      [false, 1],
    ],
  );
  assert.deepEqual(prophecySources(backup.game, seasons), {
    total: 90,
    trophies: 40,
    calendar: 24,
    awarded: 0,
  });
  assert.equal(seasons[1].score, null);
  assert.ok(seasons[1].previews);
});

test("Co-op lookup rejects reused codes, stale amounts, missing membership and unfinished members", async () => {
  const { verifiedTeam } = await import("../src/server/tools.js");
  const saved = {
    contractIdentifier: "demo",
    coopIdentifier: "Group",
    grade: 4,
    progress: { coopLastUploadedContribution: 150 },
  };
  const status = (amount, final = true) =>
    Uint8Array.from([
      ...field(1, "demo"),
      ...field(3, "group"),
      ...int(17, 4),
      ...field(4, [
        ...field(1, "private-self"),
        ...dbl(3, amount),
        ...int(22, 1),
      ]),
      ...field(4, [
        ...field(1, "private-player"),
        ...field(2, "Teammate"),
        ...dbl(3, 200),
        ...int(22, Number(final)),
        ...int(14, 0),
      ]),
    ]);
  const ids = ["private-self"];
  assert.equal(verifiedTeam(status(20), saved, ids), null);
  assert.equal(verifiedTeam(status(150), saved, []), null);
  assert.equal(verifiedTeam(status(150), { ...saved, grade: 3 }, ids), null);
  assert.equal(verifiedTeam(status(150, false), saved, ids), null);
  const team = verifiedTeam(status(150), saved, ids);
  assert.equal(team[0].name, "Teammate");
  assert.equal(team[0].spent, 0);
  assert.equal(team[0].rate, null);
  assert.equal(team[1].own, true);
  assert.doesNotMatch(JSON.stringify(team), /private-/);
});

test("Egg statistics skip the reserved slot and keep personal deliveries apart from co-op rewards", async () => {
  const { eggReport } = await import("../src/server/tools.js");
  const fixture = Uint8Array.from(
    field(1, [
      ...field(6, Array.from({ length: 25 }, (_, i) => dbl(8, i)).flat()),
      ...field(7, int(18, 12)),
    ]),
  );
  const { stats } = decodeBackup(fixture, "eggs-laid");
  const report = eggReport(stats, [
    {
      name: "Sample",
      runs: [
        { definition: { egg: 100 }, lastAmountWhenRewardGiven: 90 },
        {
          definition: { egg: 100 },
          coopLastUploadedContribution: 14,
          maxFarmSizeReached: 100,
        },
      ],
    },
  ]);
  assert.equal(report[0].total, 0);
  assert.equal(report[0].peak, 12);
  assert.equal(report[1].peak, null);
  assert.equal(report[19].egg, 50);
  assert.equal(report[19].total, 20);
  assert.equal(report.at(-1).total, 14);
  assert.equal(report.at(-1).peak, 100);
});

test("Inventory groups matching stones per farm without inventory IDs and consumption separates demotion", async () => {
  const { inventoryReport } = await import("../src/domain/tools.js");
  const { outcomes } = await import("../src/tools/inventory.js");
  const spec = { name: 23, level: 1, rarity: 2 };
  const item = {
    itemId: "private",
    artifact: { spec, stones: [] },
    quantity: 1,
  };
  const items = inventoryReport({
    inventoryItems: [
      item,
      item,
      {
        ...item,
        artifact: { spec, stones: [{ name: 33, level: 0, rarity: 0 }] },
      },
    ],
    virtueAfxDb: { inventoryItems: [item] },
  });
  assert.equal(items.length, 3);
  assert.equal(items[0].quantity, 2);
  assert.equal(items[2].farm, "Virtue");
  assert.doesNotMatch(JSON.stringify(items), /private/);
  assert.match(outcomes("0:1:1"), /Demotion/);
  assert.doesNotMatch(outcomes("0:1:1"), /Full consumption/);
  assert.match(outcomes("0:1:0"), /Lunar stone fragment/);
});

test("Saved co-op lookup verifies the selected attempt before returning gear without IDs", async (t) => {
  const { loadTool } = await import("../src/server/tools.js");
  const eid = "EI" + "1".repeat(16);
  const saved = [
    ...field(24, "demo"),
    ...field(2, "team"),
    ...dbl(3, 1234),
    ...dbl(11, 200),
    ...int(18, 4),
  ];
  const gear = [
    ...field(1, [...int(1, 23), ...int(2, 3), ...int(3, 3)]),
    ...field(2, int(1, 33)),
  ];
  const self = [
    ...field(1, eid),
    ...dbl(3, 200),
    ...int(22, 1),
    ...field(18, field(17, gear)),
  ];
  const other = [
    ...field(1, "private-member"),
    ...field(2, "Member"),
    ...dbl(3, 100),
    ...int(22, 1),
  ];
  const roster = [
    ...field(1, "demo"),
    ...field(3, "team"),
    ...int(17, 4),
    ...field(4, self),
    ...field(4, other),
  ];
  let requests = 0;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith("/get_contracts_archive"))
      return new Response(Buffer.from(field(1, [])).toString("base64"));
    const backup = url.endsWith("/bot_first_contact");
    if (!backup) {
      requests++;
      assert.equal(url, "https://www.auxbrain.com/ei/coop_status_bot");
    }
    const payload = backup
      ? [...field(18, eid), ...field(13, field(2, saved))]
      : roster;
    return new Response(Buffer.from(field(1, payload)).toString("base64"));
  });
  const selection = {
    id: "demo",
    coop: "team",
    active: false,
    timeAccepted: 1234,
  };
  const read = (team) => loadTool("contracts", eid, false, 0, team);
  assert.equal((await read({ ...selection, timeAccepted: 100 })).members, null);
  assert.equal(requests, 0);
  const { members } = await read(selection);
  assert.equal(requests, 1);
  assert.equal(members.length, 2);
  assert.deepEqual(members[0].equipment, [
    { key: "23:3:3", stones: ["33:0:0"] },
  ]);
  assert.ok(!JSON.stringify(members).includes(eid));
  assert.doesNotMatch(JSON.stringify(members), /private-member/);
});

test("Tool grids, loadouts, tier and item details use the shared animated rarity viewer", async (t) => {
  const { Window } = await import("happy-dom");
  const { inventoryView, consumptionView, equipmentRows } =
    await import("../src/tools/inventory.js");
  const { rocketsView } = await import("../src/tools/rockets.js");
  const window = new Window(),
    doc = window.document;
  globalThis.document = doc;
  t.after(() => {
    delete globalThis.document;
    window.close();
  });
  doc.body.innerHTML = '<div id="report"></div>';
  const items = [0, 1, 2, 3].map((r) => ({
    key: "23:3:" + r,
    quantity: 1,
    farm: "Home",
    equipped: true,
    stones: [],
  }));
  const glows = (parent) =>
    [...parent.querySelectorAll("artifact-glow")].map((el) =>
      Number(el.dataset.rarity),
    );
  const sample = doc.createElement("div");
  sample.innerHTML = equipmentRows(items);
  assert.deepEqual(glows(sample), [1, 2, 3]);
  inventoryView({ items });
  assert.deepEqual(glows(doc), [3, 2, 1]);
  const rarity = doc.querySelector("#rarity");
  rarity.value = "shiny";
  rarity.dispatchEvent(new window.Event("input"));
  assert.equal(doc.querySelectorAll("[data-stack]").length, 3);
  rarity.value = "";
  rarity.dispatchEvent(new window.Event("input"));
  doc.querySelector('[data-stack="0"]').click();
  assert.deepEqual(glows(doc.querySelector("dialog")), [3]);
  consumptionView();
  const candidate = doc.querySelector('[data-key="23:3:2"]');
  assert.deepEqual(glows(candidate), [2]);
  candidate.click();
  assert.deepEqual(glows(doc.querySelector("dialog")), [2]);
  const backup = decodeBackup(Uint8Array.from(field(1, [])), "rockets");
  const db = backup.artifactsDb;
  db.inventoryItems = [
    {
      itemId: "private-id",
      quantity: 1,
      artifact: { spec: { name: 23, level: 3, rarity: 3 }, stones: [] },
    },
  ];
  db.activeArtifactSets = [
    { slots: [{ occupied: true, itemId: "private-id" }] },
  ];
  db.artifactStatus = [
    { spec: { name: 23, level: 3 }, discovered: true, count: 40 },
  ];
  backup.farms = [{ farmType: 2, eggType: 1 }];
  backup.artifacts = { craftingXp: 15000 };
  const data = rocketReport(backup);
  assert.doesNotMatch(JSON.stringify(data), /private-id/);
  rocketsView(data);
  assert.equal(doc.querySelector("#mission-log").hidden, false);
  assert.ok(!doc.querySelector(".loadouts, .collection, #hide-log, .tank"));
  inventoryView(inventoryTool(backup));
  assert.deepEqual(glows(doc.querySelector(".collection")), [3]);
  doc.querySelector(".tier.Legendary").click();
  assert.deepEqual(glows(doc.querySelector("dialog")), [1, 2, 3]);
  assert.match(doc.querySelector("dialog").textContent, /Next craft/);
});

test("Complementary saved records are combined before counting PE, season runs or deliveries", () => {
  const def = {
    identifier: "demo",
    gradeSpecs: [
      { grade: 5, goals: [{ prophecy: 1 }, {}] },
      { grade: 2, goals: [{}, { prophecy: 1 }] },
    ],
  };
  const part = {
    contractIdentifier: "demo",
    timeAccepted: 11,
    coopIdentifier: "group",
  };
  const progress = {
    ...part,
    goalsAchieved: 1,
    progress: { coopLastUploadedContribution: 50 },
  };
  const evaluation = {
    ...part,
    coopIdentifier: "GROUP",
    evaluation: { grade: 5, cxp: 4500, seasonId: "winter_2027" },
    score: 4500,
  };
  for (const pair of [
    [progress, evaluation],
    [evaluation, progress],
  ]) {
    const [row] = contractReport([def], pair, []);
    assert.equal(row.earned, 1);
    assert.equal(row.score, 4500);
    assert.equal(row.runs.length, 1);
    assert.equal(row.runs[0].coopLastUploadedContribution, 50);
    assert.equal(row.runs[0].evaluation.cxp, 4500);
  }
});

test("A new active release picks up its egg and graded goals from direct periodicals", async (t) => {
  const { loadTool } = await import("../src/server/tools.js");
  const eid = "EI" + "0".repeat(16);
  const local = [
    ...field(24, "new-release"),
    ...dbl(3, 120),
    ...int(14, 1),
    ...int(18, 5),
  ];
  const definition = [
    ...field(1, "new-release"),
    ...int(2, 5),
    ...dbl(17, 100),
    ...dbl(6, 500),
    ...field(20, [
      ...int(1, 5),
      ...field(2, pe),
      ...field(2, int(3, 2)),
      ...field(2, int(3, 2)),
    ]),
  ];
  t.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(new URL(url).hostname, "www.auxbrain.com");
    const body = url.endsWith("bot_first_contact")
      ? [...field(18, eid), ...field(13, field(1, local))]
      : field(3, field(1, definition));
    return new Response(Buffer.from(field(1, body)).toString("base64"));
  });
  const result = await loadTool("contracts", eid, false, 0);
  const r = result.rows.find((row) => row.id === "new-release");
  assert.deepEqual([r.egg, r.total, r.achieved, r.earned], [5, 3, 1, 2]);
});

test("A masked roster needs the matching run deadline and never guesses between members", async () => {
  const { verifiedTeam } = await import("../src/server/tools.js");
  const saved = {
    contractIdentifier: "demo",
    coopIdentifier: "Group",
    grade: 5,
    progress: { coopSharedEndTime: 1200, coopLastUploadedContribution: 30 },
  };
  const roster = (other) =>
    Uint8Array.from([
      ...field(1, "demo"),
      ...field(3, "group"),
      ...int(17, 5),
      ...dbl(5, 200),
      ...[30, other].flatMap((n) =>
        field(4, [
          ...field(1, "masked"),
          ...field(2, "Farmer"),
          ...dbl(3, n),
          ...int(22, 1),
        ]),
      ),
    ]);
  const team = verifiedTeam(roster(20), saved, ["self"], 1000);
  assert.equal(team.length, 2);
  assert.equal(team[0].own, true);
  assert.equal(verifiedTeam(roster(20), saved, ["self"], 1050), null);
  assert.equal(
    verifiedTeam(roster(30), saved, ["self"], 1000).some((m) => m.own),
    false,
  );
  assert.equal(
    verifiedTeam(
      roster(20),
      { ...saved, active: true },
      ["self"],
      1000,
      "Farmer",
    ).some((m) => m.own),
    false,
  );
});

test("Every published goal and milestone uses versioned artwork and all tools use Bock's icon", async () => {
  const { rewardIcon } = await import("../src/tools/contract-details.js");
  const { default: definitions } = await import(
    "../src/data/contract-facts.json",
    { with: { type: "json" } }
  );
  const { default: facts } = await import("../src/data/season-facts.json", {
    with: { type: "json" },
  });
  const goals = definitions.flatMap((d) => [
    ...d.goals,
    ...(d.goalSets || []).flat(),
    ...d.gradeSpecs.flatMap((g) => g.goals),
  ]);
  for (const g of [
    ...goals,
    ...facts.flatMap((s) => Object.values(s.grades).flat()),
  ]) {
    if (g.rewardType)
      assert.match(
        rewardIcon(g),
        /src="\/assets\/[^"]+\.png\?v=/,
        JSON.stringify(g),
      );
  }
  const html = await (
    await worker.fetch(new Request("https://example.test/tools/rockets"))
  ).text();
  assert.match(html, /rel="icon" href="\/favicon.svg\?v=/);
});

test("Virtue collection and tier dialog use only Virtue copies and animate their rarity", async (t) => {
  const { Window } = await import("happy-dom");
  const { inventoryView } = await import("../src/tools/inventory.js");
  const win = new Window();
  const doc = win.document;
  globalThis.document = doc;
  t.after(() => {
    delete globalThis.document;
    win.close();
  });
  doc.body.innerHTML = '<div id="report"></div>';
  const backup = decodeBackup(Uint8Array.from(field(1, [])), "rockets");
  const item = (quantity, rarity) => ({
    quantity,
    artifact: { spec: { name: 23, level: 3, rarity }, stones: [] },
  });
  backup.artifactsDb.inventoryItems = [item(9, 0)];
  const spec = { name: 23, level: 3, rarity: 0 };
  backup.artifactsDb.artifactStatus = [
    { spec, count: 42, recipeDiscovered: true },
  ];
  backup.artifacts = { craftingXp: 15000 };
  backup.artifactsDb.virtueAfxDb = {
    inventoryItems: [item(2, 2)],
    artifactStatus: [{ spec, count: 0, recipeDiscovered: false }],
  };
  const data = inventoryTool(backup);
  inventoryView(data);
  const home = data.tiers.find((x) => x.key === "23:3:0");
  const virtue = data.virtueTiers.find((x) => x.key === "23:3:0");
  assert.equal(virtue.crafts, 42);
  assert.equal(virtue.recipeDiscovered, false);
  assert.ok(home.odds?.length);
  assert.deepEqual(virtue.odds, home.odds);
  const select = doc.getElementById("farm-filter");
  select.value = "Virtue";
  select.dispatchEvent(new win.Event("change"));
  const tile = doc.querySelector(".collection .Epic");
  assert.match(tile.textContent, /2/);
  assert.ok(tile.querySelector('artifact-glow[data-rarity="2"]'));
  tile.click();
  assert.match(doc.querySelector("dialog").textContent, /2 owned/);
  assert.doesNotMatch(doc.querySelector("dialog").textContent, /9 owned/);
});

test("Opening a run automatically loads its team and shows delivery progress", async (t) => {
  const { Window } = await import("happy-dom");
  const { showContract } = await import("../src/tools/contract-details.js");
  const win = new Window();
  const doc = win.document;
  globalThis.document = doc;
  t.after(() => {
    delete globalThis.document;
    win.close();
  });
  doc.body.innerHTML = '<div id="report"></div>';
  const definition = {
    identifier: "test",
    egg: 5,
    goals: [{ targetAmount: 100, rewardType: 14, rewardAmount: 7 }],
  };
  showContract(
    {
      id: "test",
      name: "Test",
      runs: [{ timeAccepted: 30, active: true, coop: "group", definition }],
    },
    async () => ({
      members: [
        {
          name: "Member",
          eggs: 45,
          equipment: [{ key: "23:3:3", stones: [] }],
        },
      ],
    }),
  );
  await Promise.resolve();
  assert.match(doc.querySelector(".teammates").textContent, /Member/);
  assert.match(doc.querySelector("#goals").textContent, /45% delivered/);
  assert.equal(
    doc.querySelector(".reward-track .confirmed").style.width,
    "45%",
  );
  assert.equal(
    doc.querySelectorAll(".member-loadout .artifact.rarity-3").length,
    1,
  );
});

test("Season PE links open the paying season and the backup view prioritizes personal deliveries", async (t) => {
  const { Window } = await import("happy-dom");
  const { contractsView } = await import("../src/tools/contracts.js");
  const win = new Window();
  const doc = win.document;
  globalThis.document = doc;
  t.after(() => {
    delete globalThis.document;
    win.close();
  });
  doc.body.innerHTML = '<div id="report"></div>';
  const rows = [1, 2].map((n) => ({
    id: "sample" + n,
    name: "Sample " + n,
    grade: "A",
    earned: 0,
    total: 3,
    achieved: 3,
    status: "Complete",
    runs: [
      { coopLastUploadedContribution: n * 1e12, boostsUsed: n, definition: {} },
    ],
  }));
  const data = {
    rows,
    source: "backup",
    seasons: [
      { id: "current", current: true, name: "Current", entries: [], goals: [] },
    ],
  };
  contractsView(data);
  assert.equal(doc.querySelector(".columns .score").textContent, "Delivered");
  const order = doc.getElementById("order");
  order.value = "delivered";
  order.dispatchEvent(new win.Event("input"));
  assert.equal(doc.querySelector("[data-contract]").textContent, "Sample 2");
  data.seasons.push({
    id: "past",
    name: "Past",
    grade: 5,
    score: 500,
    lastReward: 400,
    entries: [],
    goals: [{ score: 400, rewardType: 4, rewardAmount: 1 }],
  });
  win.happyDOM.setURL("https://example.test/tools/contracts?season=past");
  contractsView(data);
  assert.equal(doc.querySelector(".source-panel"), null);
  assert.equal(doc.getElementById("season").selectedIndex, 1);
  assert.match(doc.querySelector(".milestone").textContent, /Awarded/);
});

test("Tracked tools recover two season PE from game records when the backup has no CPI", async (t) => {
  const eid = "EI" + "1".repeat(16);
  const season = (id, score, awarded) =>
    field(15, [
      ...field(1, id),
      ...int(3, 5),
      ...dbl(4, score),
      ...(awarded == null ? [] : dbl(5, awarded)),
    ]);
  const responses = {
    bot_first_contact: field(1, [...field(18, eid), ...field(7, int(23, 2))]),
    get_periodicals: field(
      1,
      field(7, [
        ...season("spring_2026", 450000, 400000),
        ...season("summer_2026", 510000, 250000),
      ]),
    ),
    get_contract_player_info: field(1, [
      ...season("spring_2026", 450000, 400000),
      ...season("fall_2026", 500000),
    ]),
    get_contracts_archive: field(1, []),
  };
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    calls.push(url);
    return new Response(
      Buffer.from(responses[url.split("/").at(-1)]).toString("base64"),
    );
  });
  const DB = {
    prepare: () => ({
      bind: () => ({ first: async () => ({ tracking_enabled: 1 }) }),
    }),
  };
  const result = await worker.fetch(
    new Request("https://example.test/api/profile", {
      method: "POST",
      body: JSON.stringify({ eid, tool: "contracts" }),
    }),
    { DB },
  );
  const data = await result.json();
  const profile = await worker.fetch(
    new Request("https://example.test/api/profile", {
      method: "POST",
      body: JSON.stringify({ eid, tool: "profile" }),
    }),
    { DB },
  );
  const { contracts } = await profile.json();
  assert.equal(contracts.awarded, data.prophecy.awarded);
  assert.deepEqual(
    contracts.seasonAwards.map((s) => [s.id, s.count, s.byScore]),
    [
      ["fall_2026", 1, true],
      ["spring_2026", 1, false],
    ],
  );
  assert.equal(data.prophecy.awarded, 2);
  assert.equal(data.source, "archive");
  assert.equal(data.seasons.filter((s) => s.id === "spring_2026").length, 1);
  assert.ok(
    calls.includes("https://www.auxbrain.com/ei_ctx/get_contract_player_info"),
  );
  assert.ok(calls.every((url) => new URL(url).hostname === "www.auxbrain.com"));
  assert.ok(!JSON.stringify(data).includes(eid));
});

test("Egg tables join legacy and custom deliveries, keep zeroes, and show precise peaks", async (t) => {
  const { Window } = await import("happy-dom");
  const { productionRows, eggsView } = await import("../src/tools/eggs.js");
  const win = new Window(),
    doc = win.document;
  globalThis.document = doc;
  t.after(() => {
    delete globalThis.document;
    win.close();
  });
  doc.body.innerHTML = '<div id="report"></div>';
  const eggs = [
    { egg: 1, total: 0, peak: 10220000000 },
    { egg: 100, total: 10, peak: 30, runs: [{ name: "First" }] },
    {
      egg: 200,
      custom: "chocolate",
      total: 15,
      peak: 20,
      runs: [{ name: "Second" }],
    },
  ];
  const rows = productionRows(eggs);
  const chocolate = rows.filter((x) => x.name === "Chocolate");
  assert.equal(chocolate.length, 1);
  assert.equal(chocolate[0].total, 25);
  assert.equal(chocolate[0].peak, 30);
  assert.equal(chocolate[0].runs.length, 2);
  assert.equal(rows.filter((x) => x.total != null).length, 2);
  eggsView({ eggs });
  assert.equal(doc.querySelectorAll(".egg-table").length, 3);
  assert.match(doc.querySelector(".egg-table").textContent, /10\.22 B/);
  assert.equal(doc.querySelectorAll(".metrics img").length, 0);
  assert.match(
    doc.querySelector(".egg-table:last-child").textContent,
    /Eggs delivered/,
  );
});

test("PNG export keeps 500 different stone arrangements and bounds larger collections by page", async (t) => {
  const { Window } = await import("happy-dom");
  const { exportStacks, openInventoryExport, catalog } =
    await import("../src/ui/inventory-export.js");
  const win = new Window(),
    doc = win.document;
  globalThis.document = doc;
  t.after(() => {
    delete globalThis.document;
    win.close();
  });
  const keys = [...catalog.values()]
    .filter((a) => a.kind === "Stone")
    .map((a) => a.key);
  const items = [];
  for (const a of keys)
    for (const b of keys)
      for (const c of keys) {
        if (items.length < 501 && a <= b && b <= c)
          items.push({
            key: "23:3:3",
            farm: "Home",
            stones: [a, b, c],
            equipped: false,
            quantity: 1,
          });
      }
  assert.equal(exportStacks(items.slice(0, 500), 3, true).length, 500);
  assert.equal(exportStacks(items, 3, false)[0].quantity, 501);
  assert.equal(
    exportStacks(
      [items[1], { ...items[1], stones: items[1].stones.toReversed() }],
      3,
      true,
    )[0].quantity,
    2,
  );
  openInventoryExport(items, { name: "Farm name" });
  const name = doc.querySelector("#inventory-name");
  assert.equal(name.value, "Farm name");
  doc.querySelector(".completion-export-presets button:nth-child(2)").click();
  assert.equal(name.value, "Pluck Norris");
  doc.querySelector(".completion-export-clear").click();
  assert.equal(name.value, "");
  assert.equal(doc.querySelector("#export-page").options.length, 2);
  doc.querySelector("#export-sockets").click();
  assert.equal(doc.querySelector("#export-page").options.length, 1);
  assert.match(doc.querySelector("small").textContent, /501 items · 1 stack/);
});

test("Counted evaluations recover two season milestones across promotions without double-counting replays", async () => {
  const { seasonReport, prophecySources } =
    await import("../src/domain/tools.js");
  const row = (seasonId, ...scores) => ({
    runs: scores.map(([grade, cxp, time, countedInSeason = true]) => ({
      timeAccepted: 999,
      grade: 5,
      definition: {},
      evaluation: {
        grade,
        cxp,
        seasonId,
        evaluationStartTime: time,
        countedInSeason,
      },
    })),
  });
  const rows = [
    row("summer_2026", [3, 10000, 5], [3, 12000, 4], [1, 500000, 1, false]),
    row("summer_2026", [1, 3500, 2]),
    row("fall_2026", [4, 225000, 10]),
    row("winter_2027", [5, 50000, 11]),
  ];
  const seasons = seasonReport(rows, {}, 1798050000);
  const summer = seasons.find((s) => s.id === "summer_2026");
  assert.equal(summer.grade, 1);
  assert.equal(summer.score, 15500);
  assert.ok(summer.estimatedGrade && summer.reconstructed);
  assert.equal(prophecySources({}, seasons).awarded, 2);
  const live = seasonReport(
    rows,
    {
      seasons: [{ id: "summer_2026", grade: 5, score: 700000, lastReward: 0 }],
      seasonScore: 0,
    },
    1798050000,
  );
  assert.equal(live[0].score, 0);
  assert.equal(prophecySources({}, live).awarded, 1);
});

test("A scored roster survives a cancelled replay only with matching evaluation timing and size", async () => {
  const { verifiedTeam } = await import("../src/server/tools.js");
  const evaluation = {
    status: 3,
    originalLength: 1000,
    completionTime: 350.123,
    coopSize: 2,
    contributionRatio: 1.6,
    evaluationStartTime: 1800,
  };
  const saved = {
    contractIdentifier: "sample",
    coopIdentifier: "pair",
    grade: 4,
    progress: {
      coopSharedEndTime: 5000,
      coopLastUploadedContribution: 1,
      lastAmountWhenRewardGiven: 100,
    },
    evaluation,
  };
  const status = Uint8Array.from([
    ...field(1, "sample"),
    ...field(3, "pair"),
    ...int(17, 4),
    ...int(14, 1),
    ...dbl(5, 249.877),
    ...dbl(16, 400),
    ...[80, 30].flatMap((n) => field(4, [...dbl(3, n), ...int(22, 1)])),
  ]);
  const read = (changes) =>
    verifiedTeam(
      status,
      { ...saved, evaluation: { ...evaluation, ...changes } },
      [],
      2000,
    );
  assert.equal(read({})[0].own, true);
  assert.equal(read({ completionTime: 350.5 }), null);
  assert.equal(read({ coopSize: 4 }), null);
  assert.equal(read({ evaluationStartTime: 1400 }), null);
  assert.equal(
    read({ contributionRatio: 1.1 }).some((m) => m.own),
    false,
  );
  assert.equal(
    verifiedTeam(status, { ...saved, active: true }, [], 2000),
    null,
  );
});

test("Mission loot requests are bound to completed flights, aggregate copies and never expose identifiers", async (t) => {
  const eid = "EI" + "6".repeat(16);
  const record = (status, index) =>
    field(5, [
      ...int(1, 9),
      ...int(2, status),
      ...field(7, "private-flight-" + index),
      ...dbl(8, 1700000000 + index),
    ]);
  const save = field(1, [
    ...field(18, eid),
    ...field(15, [10, 15, 16, 20, 25, 30].flatMap(record)),
  ]);
  let reads = 0;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.endsWith("bot_first_contact"))
      return new Response(Buffer.from(save).toString("base64"));
    assert.equal(url, "https://www.auxbrain.com/ei_afx/complete_mission");
    const { wire, nested, str } = await import("../src/server/protocol.js");
    const req = wire(Buffer.from(init.body.get("data"), "base64"));
    assert.equal(str(req, 3), eid);
    const id = str(nested(req, 2), 7);
    assert.ok(["private-flight-3", "private-flight-4"].includes(id));
    reads++;
    const contents = [
      ...int(1, 1),
      ...field(2, field(7, reads > 2 ? "wrong" : id)),
      ...[3, 0, 3].flatMap((r) =>
        field(3, [
          ...field(1, [...int(1, 23), ...int(2, 3), ...int(3, r)]),
          ...field(2, "private-item"),
        ]),
      ),
    ];
    return new Response(Buffer.from(field(1, contents)).toString("base64"));
  });
  const read = async (mission) => {
    const res = await worker.fetch(
      new Request("https://example.test/api/profile", {
        method: "POST",
        body: JSON.stringify({ eid, tool: "rockets", mission }),
      }),
    );
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.doesNotMatch(JSON.stringify(data), /private-|EI\d{16}/);
    return data;
  };
  const { missions } = await read();
  for (const i of [0, 1, 2, 5])
    assert.equal((await read(missions[i])).loot, null);
  assert.equal(
    (await read({ ...missions[4], startTimeDerived: 1 })).loot,
    null,
  );
  assert.equal(reads, 0);
  for (const i of [3, 4])
    assert.deepEqual((await read(missions[i])).loot, [
      { key: "23:3:3", quantity: 2 },
      { key: "23:3:0", quantity: 1 },
    ]);
  assert.equal((await read(missions[4])).loot, null);
  const { lootGrid } = await import("../src/tools/missions.js");
  const html = lootGrid([
    { key: "23:3:3", quantity: 2 },
    { key: "17:1:0", quantity: 4 },
  ]);
  assert.match(html, /Returned items · 6/);
  assert.match(html, /2 Legendary/);
  assert.match(html, /Gold meteorite/);
});

test("Profile shows account counters, crafting spend and both farms without private fields", async (t) => {
  const eid = "EI" + "4".repeat(16);
  const craft = field(12, [
    ...field(1, [...int(1, 23), ...int(2, 1)]),
    ...int(3, 2),
  ]);
  const save = field(1, [
    ...field(18, eid),
    ...field(17, "private-device"),
    ...field(6, [...int(6, 500), ...int(11, 1)]),
    ...field(7, [
      ...field(9, [...field(1, "afx_mission_time"), ...int(2, 59)]),
      ...int(2, 400),
      ...int(3, 50),
      ...int(7, 100),
      ...dbl(34, 1000),
      ...int(23, 1),
      ...int(28, 56),
    ]),
    ...field(14, dbl(17, 10000)),
    ...field(15, [
      ...craft,
      ...field(5, [
        ...int(2, 25),
        ...int(14, 1),
        ...field(7, "private-mission"),
      ]),
    ]),
    ...field(29, [...int(3, 2), ...int(3, 4)]),
  ]);
  t.mock.method(
    globalThis,
    "fetch",
    async (url) =>
      new Response(
        Buffer.from(
          url.endsWith("bot_first_contact") ? save : field(1, []),
        ).toString("base64"),
      ),
  );
  const res = await worker.fetch(
    new Request("https://example.test/api/profile", {
      method: "POST",
      body: JSON.stringify({ eid, tool: "profile" }),
    }),
  );
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.doesNotMatch(JSON.stringify(data), /private-|EI\d{16}/);
  assert.equal(data.te, 6);
  assert.equal(
    data.research.find((r) => r.id === "afx_mission_time").level,
    59,
  );
  assert.equal(data.research.find((r) => r.id === "hold_to_hatch").level, 0);
  assert.equal(data.economy.ge, 350);
  assert.equal(data.economy.piggy, 125);
  assert.equal(data.economy.tickets, null);
  assert.equal(data.crafting.total, 2);
  assert.ok(data.crafting.cost > 0);
  assert.equal(data.contracts.calendar, 2);
  assert.deepEqual(data.rockets.counts, [0, 1]);
  assert.equal(data.activity.numPrestiges, null);
  const { Window } = await import("happy-dom");
  const win = new Window();
  globalThis.document = win.document;
  t.after(() => {
    delete globalThis.document;
    win.close();
  });
  document.body.innerHTML = '<div id="report"></div>';
  const { profileView } = await import("../src/tools/profile.js");
  profileView(data);
  assert.match(document.body.textContent, /Drones downed500/);
  assert.doesNotMatch(document.body.textContent, /NaN|undefined/);
  assert.match(
    document.querySelector(".source-panel").textContent,
    /Season records unavailable/,
  );
  profileView({
    ...data,
    pe: 10,
    contracts: {
      ...data.contracts,
      total: 10,
      trophies: 1,
      contractPE: 3,
      seasonEvidence: true,
      awarded: 2,
      seasonAwards: [
        { id: "spring_2026", name: "Spring", count: 1, byScore: false },
        { id: "fall_2026", name: "Fall", count: 1, byScore: true },
      ],
    },
  });
  assert.deepEqual(
    Array.from(
      document.querySelectorAll(".source-list > div"),
      (el) => el.textContent,
    ),
    [
      `Contract goals3 / ${data.contracts.contractMax}`,
      `Seasons2 / ${data.contracts.seasonMax}`,
      "Trophies1 / 40",
      "Daily gifts2 / 24",
      "Unattributed2",
    ],
  );
  const awards = document.querySelectorAll(".season-links a");
  assert.equal(
    awards[0].getAttribute("href"),
    "/tools/contracts?season=spring_2026",
  );
  assert.equal(awards[1].textContent, "Fall");
  document.getElementById("all-crafts").click();
  assert.match(document.querySelector("dialog").textContent, /T2 Puzzle cube/);
});
