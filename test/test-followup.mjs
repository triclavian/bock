import assert from "node:assert/strict";
import { test } from "node:test";
import { performance } from "node:perf_hooks";
import {
  cachedAnalysis,
  analysisCache,
  cachedProductionAdvice,
} from "../src/browser/analysis.js";
import { demoProfile } from "../src/domain/engine.js";
import { POV_DRONE_RULES, povDroneEstimate } from "../src/domain/drones.js";
import { droneSummaryHtml } from "../src/ui/drones.js";
import { CATALOG } from "../src/domain/catalog.js";
import { effectOf, effectFamilies } from "../src/domain/effects.js";
import { projectChart } from "../src/server/chart.js";
import worker from "./helpers/worker.mjs";
import { testDatabase } from "./helpers/sqlite-db.mjs";
import { enrichBackup } from "../src/server/upstream.js";
import { field } from "../src/server/protocol.js";

test("analysis cache uses constant-size keys, profile isolation and explicit invalidation", () => {
  const p = demoProfile();
  p.items = Array.from({ length: 2500 }, (_, i) => ({
    ...p.items[i % p.items.length],
    uid: String(i),
  }));
  p.toJSON = () => {
    throw Error("profile must not be serialized");
  };
  const key = "production:1:1:true:false:4:false";
  let count = 0;
  const compute = () => ++count;
  assert.ok(key.length < 200);
  assert.equal(cachedAnalysis(p, key, compute), 1);
  const start = performance.now();
  for (let i = 0; i < 10000; i++) cachedAnalysis(p, key, compute);
  assert.ok((performance.now() - start) / 10000 < 0.1);
  assert.equal(count, 1);
  assert.equal(cachedAnalysis(p, key + ":override", compute), 2);
  assert.equal(cachedAnalysis({ ...p }, key, compute), 3);
  analysisCache.clear();
  assert.equal(cachedAnalysis(p, key, compute), 4);
  const profile = demoProfile(),
    farm = profile.farms[1];
  const a = cachedProductionAdvice(farm, profile, profile.items);
  assert.equal(cachedProductionAdvice(farm, profile, profile.items), a);
  assert.notEqual(
    cachedProductionAdvice({ ...farm, teamLay: 2 }, profile, profile.items),
    a,
  );
  assert.notEqual(
    cachedProductionAdvice(
      farm,
      { ...profile, required: true },
      profile.items,
      profile,
    ),
    a,
  );
});

test("known PoV rules enable absolute estimates and escape configured units", () => {
  const state = { goal: "drones", result: { items: [] }, params: {} };
  assert.equal(povDroneEstimate([], {}, POV_DRONE_RULES), null);
  assert.equal(droneSummaryHtml(state, true), "");
  const rules = {
    unit: "gems",
    regularPerHour: 100,
    elitePerHour: 10,
    regularDrop: 2,
    eliteDrop: 10,
    rewardChance: 0.3,
    researchMultiplier: 2,
    eventMultiplier: 3,
  };
  assert.equal(povDroneEstimate([], {}, rules).perHour, 540);
  assert.match(droneSummaryHtml(state, true, rules), /540 gems/);
  const beak = { ...CATALOG.find((a) => a.key === "4:3:3"), stones: [] };
  assert.equal(
    povDroneEstimate([beak], {}, { ...rules, rewardChance: 0.1 }).chance,
    1,
  );
  assert.match(
    droneSummaryHtml(state, true, { ...rules, unit: "<img>" }),
    /&lt;img&gt;/,
  );
  assert.equal(povDroneEstimate([], {}, { ...rules, eliteDrop: null }), null);
  assert.equal(povDroneEstimate([], {}, { ...rules, elitePerHour: -1 }), null);
});

test("catalog model mappings cover every formerly modeled family and guaranteed Beak", () => {
  const ids = [
    0, 6, 7, 21, 12, 8, 3, 4, 27, 9, 11, 24, 28, 10, 33, 32, 1, 37, 34, 31, 36,
    38, 39, 23,
  ];
  for (const id of ids)
    for (const item of CATALOG.filter((a) => a.id === id))
      assert.ok(effectOf(item));
  assert.deepEqual(
    effectFamilies(["egg", "lay", "soul", "prop"], 1),
    [32, 1, 34, 39],
  );
  assert.equal(CATALOG.find((a) => a.key === "4:3:3").guaranteed, true);
});

test("chart reads ignore even current cached projections and preserve raw history", async () => {
  const { db, sql } = testDatabase();
  try {
    const eid = "EI9999999999999999";
    sql
      .prepare(
        "INSERT INTO player_accounts(eid,created_at,updated_at) VALUES (?,0,0)",
      )
      .run(eid);
    const raw = JSON.stringify({
      savedAt: 100,
      se: 10,
      pe: 1,
      te: 0,
      gold: 5,
      prestiges: 2,
      baseEb: 100,
      virtue: { shiftCount: 77 },
      farms: [],
    });
    const insert = sql.prepare(
      "INSERT INTO progress_snapshots(eid,saved_at,recorded_at,base_eb,soul_eggs,prophecy_eggs,truth_eggs,golden_eggs,prestiges,data,chart) VALUES (?,?,0,'100','10',1,0,'5',2,?,?)",
    );
    const stale = JSON.stringify({ v: 2, obsolete: true });
    insert.run(eid, 100, raw, stale);
    insert.run(eid, 200, raw, null);
    const response = await worker.fetch(
      new Request("https://example.test/api/progress", {
        method: "POST",
        body: JSON.stringify({ eid }),
      }),
      { DB: db },
    );
    const expected = projectChart(JSON.parse(raw));
    assert.deepEqual((await response.json()).snapshots, [
      { ...expected, t: 200 },
      expected,
    ]);
    for (const row of sql
      .prepare("SELECT saved_at,data,chart FROM progress_snapshots")
      .all()) {
      assert.equal(row.data, raw);
      assert.equal(expected.povShifts, 77);
      assert.equal(row.chart, row.saved_at === 100 ? stale : null);
    }
  } finally {
    sql.close();
  }
});

test("co-op cache shares wire responses but isolates decoded observations and source routing", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  const bytes = field(1, [
    ...field(1, "cache-contract"),
    ...field(3, "cache-coop"),
  ]);
  globalThis.fetch = async () => {
    calls++;
    return new Response(Buffer.from(bytes).toString("base64"));
  };
  const backup = () => ({
    eiUserId: "EI8888888888888888",
    farms: [{ farmType: 3, contractId: "cache-contract" }],
    contracts: {
      contracts: [
        {
          contractIdentifier: "cache-contract",
          coopIdentifier: "cache-coop",
          contract: {
            identifier: "cache-contract",
            name: "Cache",
            goals: [{ targetAmount: 1 }],
          },
        },
      ],
      archive: [],
      currentCoopStatuses: [],
    },
  });
  try {
    const a = await enrichBackup(backup(), "EI8888888888888888");
    const b = await enrichBackup(backup(), "EI7777777777777777");
    assert.equal(calls, 1);
    const x = a.contracts.currentCoopStatuses[0],
      y = b.contracts.currentCoopStatuses[0];
    assert.ok(x && y);
    assert.notEqual(x, y);
    assert.equal(x.observedAt, y.observedAt);
    x.totalAmount = 999;
    assert.notEqual(y.totalAmount, 999);
    await enrichBackup(backup(), "EI7777777777777777", { community: true });
    assert.equal(calls, 2);
    await enrichBackup(backup(), "EI7777777777777777", { cacheTtlMs: 0 });
    assert.equal(calls, 3);
    await enrichBackup(backup(), "EI7777777777777777", {
      cacheTtlMs: 0,
      includeCoops: false,
    });
    assert.equal(calls, 3);
  } finally {
    globalThis.fetch = original;
  }
});
