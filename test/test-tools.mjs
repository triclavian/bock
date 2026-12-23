import assert from "node:assert/strict";
import test from "node:test";
import worker from "./helpers/worker.mjs";
import { contractReport, rocketReport } from "../src/domain/tools.js";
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
  const result = rocketReport(
    decodeBackup(Uint8Array.from(field(1, field(15, db)))),
  );
  assert.equal(result.flights.length, 1);
  const ship = result.ships.at(-1);
  assert.equal(ship.completed, 1);
  assert.equal(ship.capacity, 130);
  assert.equal(ship.points, 3.6);
  assert.deepEqual(ship.counts, [0, 0, 1, 0]);
  assert.equal(result.tiers.filter((t) => t.found).length, 2);
  const tier = result.tiers.find((t) => t.quantity);
  assert.equal(tier.quantity, 4);
  assert.equal(tier.rarity, 3);
});

test("hidden pages use CSP and stay out of public navigation", async () => {
  const get = (path) =>
    worker.fetch(new Request("https://example.test" + path));
  for (const path of ["/tools", "/tools/contracts/", "/tools/rockets"]) {
    const response = await get(path);
    assert.equal(response.status, 200);
    assert.match(
      response.headers.get("content-security-policy"),
      /script-src 'sha256-/,
    );
    assert.match(response.headers.get("x-robots-tag"), /noindex/);
  }
  for (const path of ["/", "/guides"])
    assert.doesNotMatch(await (await get(path)).text(), /href=["']\/tools/);
  assert.equal((await get("/tools/inventory")).status, 404);
});

test("only opted-in contract lookups read the archive, with a backup fallback", async (t) => {
  const eid = "EI" + "0".repeat(16);
  let archiveCalls = 0;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith("/bot_first_contact"))
      return new Response(
        Buffer.from(field(1, field(18, eid))).toString("base64"),
      );
    assert.ok(url.endsWith("/get_contracts_archive"));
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
  assert.equal((await profile("contracts", false)).source, "backup");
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
  assert.equal(doc.querySelectorAll("dialog img,dialog script").length, 0);
  assert.match(doc.querySelector("#goals").textContent, /Prophecy Eggs/);
  assert.equal(doc.querySelectorAll(".earned").length, 1);
  const selector = doc.querySelector(".goal-heading select");
  selector.selectedIndex = 0;
  selector.dispatchEvent(new window.Event("change"));
  assert.match(doc.querySelector("#goals").textContent, /Golden Eggs/);
  assert.equal(doc.querySelectorAll(".earned").length, 0);
  const attempt = doc.querySelector("#attempt");
  attempt.selectedIndex = 1;
  attempt.dispatchEvent(new window.Event("change"));
  assert.match(doc.querySelector(".exact").textContent, /"goalsAchieved": 0/);
  const markup = missionDetails({
    status: 30,
    targetArtifact: 0,
    fuel: [],
    missionLog: "<img>",
  });
  assert.match(markup, /Lunar totem/);
  assert.doesNotMatch(markup, /<img>|Scheduled return|Launch points/);
});
