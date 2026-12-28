import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  refreshDailyProgress,
  markTrackingCollected,
} from "../src/server/tracking.js";
import { test } from "node:test";
import { testDatabase } from "./helpers/sqlite-db.mjs";
import { setupDom } from "./helpers/dom.mjs";
import worker from "./helpers/worker.mjs";

const url = "https://example.test/api/community-stats";
const load = async (db) => {
  const response = await worker.fetch(new Request(url), { DB: db });
  assert.equal(response.status, 200);
  return response.json();
};

function seed(sql, count) {
  const account =
    sql.prepare(`INSERT INTO player_accounts (id,eid,created_at,updated_at)
    VALUES (?,printf('EI%016d',?),0,0)`);
  const save = sql.prepare(`INSERT INTO progress_snapshots
    (account_id,saved_at,base_eb,soul_eggs,truth_eggs,prophecy_eggs,prestiges,golden_eggs,is_home_only,legendaries)
    VALUES (?,?,?,?,?,?,?,?,1,?)`);
  for (let i = 1; i <= count; i++) {
    account.run(i, i);
    save.run(i, 1, 1e12, 0, 0, 0, 0, 0, i <= 20 ? "{}" : '{"21:3":2,"4:3":3}');
    save.run(
      i,
      2,
      i <= 40 ? 1e21 : 1e33,
      i <= 30 ? 1e15 : 1e18,
      i <= 15 ? 60 : i <= 35 ? 1 : 0,
      i <= 12 ? 200 : 199,
      i <= 4 ? 0 : i <= 25 ? 10 : i <= 57 ? 100 : 1500,
      i <= 20 ? 5e4 : i <= 40 ? 5e5 : 2e8,
      i > 50 ? "null" : null,
    );
  }
}

test("one latest save per enabled farm, using indexed history and independent rounded distributions", async (t) => {
  const { sql, db } = testDatabase();
  t.after(() => sql.close());
  seed(sql, 80);
  // Fourteen older enrollments are disabled. Twelve enabled farms await a save.
  sql.exec(`UPDATE player_accounts SET tracking_enabled=0 WHERE id>66;
    DELETE FROM progress_snapshots WHERE account_id BETWEEN 55 AND 66`);
  const prepare = db.prepare;
  let plan;
  db.prepare = (query) => {
    if (query.includes("FROM player_accounts"))
      plan = sql
        .prepare("EXPLAIN QUERY PLAN " + query)
        .all()
        .map((r) => r.detail)
        .join("\n");
    return prepare(query);
  };
  const data = await load(db);
  assert.match(plan, /SEARCH h USING INDEX progress_snapshots_legendaries/);
  assert.match(plan, /SEARCH p USING PRIMARY KEY/);
  assert.match(plan, /SEARCH s USING PRIMARY KEY/);
  assert.deepEqual(data, {
    tracked: 70,
    truth: 65,
    prophecy: 22,
    eb: [
      { start: 0, percent: 74 },
      { start: 1e24, percent: 26 },
    ],
    se: [
      { start: 0, percent: 56 },
      { start: 1e18, percent: 44 },
    ],
    te: [
      { start: 0, percent: 35 },
      { start: 1, percent: 37 },
      { start: 25, percent: 28 },
    ],
    ge: [
      { start: 0, percent: 37 },
      { start: 1e5, percent: 37 },
      { start: 1e6, percent: 26 },
    ],
    legendaries: [
      { start: 0, percent: 40 },
      { start: 1, percent: 60 },
    ],
    crafts: [],
    missions: [],
    prestiges: [
      { start: 0, percent: 46 },
      { start: 50, percent: 54 },
    ],
  });
  const stored = sql.prepare("SELECT report FROM community_stats").get();
  assert.deepEqual(JSON.parse(stored.report), data);
  // A cached same-day report missing newly added distributions refreshes once.
  const legacy = { ...data };
  delete legacy.te;
  delete legacy.ge;
  sql
    .prepare("UPDATE community_stats SET report=? WHERE id=1")
    .run(JSON.stringify(legacy));
  plan = null;
  assert.deepEqual(await load(db), data);
  assert.ok(plan);
  sql.exec("DELETE FROM player_accounts");
  plan = null;
  assert.deepEqual(await load(db), data);
  assert.equal(plan, null);
  sql.exec("UPDATE community_stats SET day='2000-01-01'");
  assert.deepEqual(await load(db), {
    tracked: null,
    truth: null,
    prophecy: null,
    eb: [],
    se: [],
    te: [],
    ge: [],
    legendaries: [],
    prestiges: [],
    crafts: [],
    missions: [],
  });
  assert.equal(
    sql.prepare("SELECT count(*) AS n FROM community_stats").get().n,
    1,
  );
});

test("small samples, minority complements and thin tails stay private", async (t) => {
  const { sql, db } = testDatabase();
  t.after(() => sql.close());
  seed(sql, 60);
  sql.exec("UPDATE player_accounts SET tracking_enabled=0 WHERE id>49");
  assert.deepEqual(await load(db), {
    tracked: 50,
    truth: null,
    prophecy: null,
    eb: [],
    se: [],
    te: [],
    ge: [],
    legendaries: [],
    prestiges: [],
    crafts: [],
    missions: [],
  });
  sql.exec(`UPDATE player_accounts SET tracking_enabled=1;
    UPDATE progress_snapshots SET truth_eggs=(account_id<=9), prophecy_eggs=200*(account_id<=51);
    DELETE FROM community_stats`);
  const stats = await load(db);
  assert.equal(stats.truth, null);
  assert.equal(stats.prophecy, null);
  assert.deepEqual(stats.prestiges, [
    { start: 0, percent: 42 },
    { start: 50, percent: 58 },
  ]);
});

test("stats reject filters, cross-site and write requests and fail closed without D1", async () => {
  for (const [path, options, status] of [
    ["?limit=1", {}, 400],
    ["", { headers: { origin: "https://other.test" } }, 403],
    ["", { method: "POST" }, 405],
    ["", {}, 503],
  ])
    assert.equal(
      (await worker.fetch(new Request(url + path, options))).status,
      status,
    );
});

test("the footer opens stats on demand without a profile and recovers after an error", async (t) => {
  const { sql, db } = testDatabase();
  t.after(() => sql.close());
  seed(sql, 60);
  sql.exec(`UPDATE player_accounts SET
              total_crafts=CASE WHEN id<=15 THEN 100 WHEN id<=30 THEN 7500 WHEN id<=45 THEN 15000 ELSE 25000 END,
              total_missions=CASE WHEN id<=12 THEN 100 WHEN id<=24 THEN 1500 WHEN id<=36 THEN 2500 WHEN id<=48 THEN 3500 ELSE 5500 END`);
  const html = await (
    await worker.fetch(new Request("https://example.test/"))
  ).text();
  const { window } = setupDom(html, new Map(), "https://example.test/", false);
  t.after(() => window.happyDOM.close());
  let calls = 0;
  window.fetch = async (path) => {
    assert.equal(path, "/api/community-stats");
    return worker.fetch(new Request(url), ++calls === 1 ? {} : { DB: db });
  };
  for (const [, code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))
    window.eval(code);
  const button = window.document.querySelector(
    "#tools-menu [data-community-stats]",
  );
  const dialog = window.document.getElementById("community-dialog");
  assert.ok(button);
  assert.equal(calls, 0);
  const flush = () => new Promise((resolve) => setImmediate(resolve));
  button.click();
  await flush();
  await flush();
  assert.ok(dialog.open);
  assert.match(dialog.textContent, /unavailable/);
  dialog.close();
  button.click();
  await flush();
  await flush();
  assert.equal(calls, 2);
  assert.match(dialog.textContent, /58%With Truth Eggs/);
  assert.equal(dialog.querySelectorAll("section").length, 8);
  assert.match(dialog.textContent, /Truth Eggs/);
  assert.match(dialog.textContent, /Golden Eggs/);
  assert.match(dialog.textContent, /100k to <1M/);
  assert.match(dialog.textContent, /Legendary artifacts/);
  assert.match(dialog.textContent, /Lifetime crafts/);
  assert.match(dialog.textContent, /10,000–19,999/);
  assert.match(dialog.textContent, /Completed missions/);
  assert.match(dialog.textContent, /2,000–2,999/);
  assert.match(dialog.textContent, /5,000\+/);
  assert.doesNotMatch(dialog.textContent, /EI\d{16}|NaN|undefined/);
});

test("visits and nightly collection populate counts without new history rows, stale writes or missing-as-zero", async (t) => {
  const { sql, db } = testDatabase();
  t.after(() => sql.close());
  seed(sql, 60);
  const accounts = sql
    .prepare("SELECT eid FROM player_accounts ORDER BY id")
    .all();
  const backup = JSON.parse(readFileSync("test/fixtures/pov.json", "utf8"));
  backup.approxTime = 2;
  backup.artifactsDb.artifactStatus = [
    { spec: { name: 3, level: 2 }, count: 425 },
  ];
  backup.artifactsDb.lootGroups = [{ count: 520 }, { count: 210 }];
  const result = await refreshDailyProgress(
    db,
    false,
    async (eid) => ({ ...backup, eiUserId: eid }),
    1,
  );
  assert.equal(result.processed, 1);
  assert.equal(result.failed, 0);
  assert.equal(result.saved, 0);
  const activity = sql
    .prepare(
      "SELECT eid,total_crafts,total_missions FROM player_accounts WHERE activity_saved_at=2",
    )
    .get();
  assert.equal(activity.total_crafts, 425);
  assert.equal(activity.total_missions, 730);
  await markTrackingCollected(db, activity.eid, true, {
    savedAt: 1,
    profile: { totalCrafts: 1, totalMissions: 1 },
  });
  assert.equal(
    sql
      .prepare("SELECT total_crafts FROM player_accounts WHERE eid=?")
      .get(activity.eid).total_crafts,
    425,
  );
  const remaining = accounts.filter((a) => a.eid !== activity.eid);
  for (const [i, { eid }] of remaining.entries()) {
    await markTrackingCollected(db, eid, false, {
      savedAt: 5,
      profile: {
        totalCrafts: i < 19 ? 0 : i < 49 ? 425 : null,
        totalMissions: i < 29 ? 0 : i < 49 ? 730 : null,
      },
    });
  }
  const report = await load(db);
  assert.deepEqual(report.crafts, [
    { start: 0, percent: 38 },
    { start: 250, percent: 62 },
  ]);
  assert.deepEqual(report.missions, [
    { start: 0, percent: 58 },
    { start: 250, percent: 42 },
  ]);
  sql.exec("UPDATE player_accounts SET total_missions=NULL WHERE id<=2");
  sql.exec("DELETE FROM community_stats");
  assert.deepEqual((await load(db)).missions, []);
});
