import assert from "node:assert/strict";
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
    VALUES (?,?,?,?,?,?,?,0,1,?)`);
  for (let i = 1; i <= count; i++) {
    account.run(i, i);
    save.run(i, 1, 1e12, 0, 0, 0, 0, i <= 20 ? "{}" : '{"21:3":2,"4:3":3}');
    save.run(
      i,
      2,
      i <= 40 ? 1e21 : 1e33,
      i <= 30 ? 1e15 : 1e18,
      i <= 35 ? 1 : 0,
      i <= 12 ? 200 : 199,
      i <= 4 ? 0 : i <= 25 ? 10 : i <= 57 ? 100 : 1500,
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
    legendaries: [
      { start: 0, percent: 40 },
      { start: 1, percent: 60 },
    ],
    prestiges: [
      { start: 0, percent: 46 },
      { start: 50, percent: 54 },
    ],
  });
  const stored = sql.prepare("SELECT report FROM community_stats").get();
  assert.deepEqual(JSON.parse(stored.report), data);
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
    legendaries: [],
    prestiges: [],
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
    legendaries: [],
    prestiges: [],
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
  window.eval(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
  const button = window.document.querySelector("footer #community-btn");
  const dialog = window.document.getElementById("community-dialog");
  assert.equal(calls, 0);
  await button.onclick();
  assert.ok(dialog.open);
  assert.match(dialog.textContent, /unavailable/);
  dialog.close();
  await button.onclick();
  assert.equal(calls, 2);
  assert.match(dialog.textContent, /58%With Truth Eggs/);
  assert.equal(dialog.querySelectorAll("section").length, 4);
  assert.match(dialog.textContent, /Legendary artifacts/);
  assert.doesNotMatch(dialog.textContent, /EI\d{16}|NaN|undefined/);
});
