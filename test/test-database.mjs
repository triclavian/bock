import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

// Apply the actual incremental migrations to a populated version-61 database.
// D1 always enforces foreign keys, including inside migration transactions.
const db = new DatabaseSync(":memory:");
db.exec("PRAGMA foreign_keys=ON");
const migrations = readdirSync("drizzle")
  .filter((f) => f.endsWith(".sql"))
  .sort();
const migrate = (file) => {
  const sql = readFileSync("drizzle/" + file, "utf8");
  db.exec("BEGIN");
  try {
    db.exec(sql);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  assert.equal(db.prepare("PRAGMA foreign_keys").get().foreign_keys, 1);
};
for (const file of migrations.filter((f) => f < "0003")) migrate(file);
const ids = ["EI0000000000000001", "EI0000000000000002"];
db.exec("CREATE TABLE bock_import (id INTEGER PRIMARY KEY)");
for (const id of ids) {
  db.prepare(
    "INSERT INTO player_accounts(eid,created_at,updated_at,last_collected_day) VALUES (?,100,100,'2026-10-26')",
  ).run(id);
  db.prepare(
    `INSERT INTO progress_snapshots
    (eid,saved_at,recorded_at,base_eb,soul_eggs,prophecy_eggs,truth_eggs,golden_eggs,prestiges,pov_shifts,data)
    VALUES (?,100,101,'1.4623487692162387e+21','68060944449900820',50,20,'31283',47,6,?)`,
  ).run(
    id,
    JSON.stringify({
      version: 2,
      savedAt: 100.5,
      baseEb: 1.4623487692162387e21,
      se: 68060944449900820,
      pe: 50,
      te: 20,
      gold: 31283,
      geEarned: 500000,
      geSpent: 468717,
      prestiges: 47,
      ships: [{ ship: 9, level: 8, points: 1420 }],
      epicResearch: { hold_to_hatch: 15 },
      completion: {
        score: 0.7512345678901234,
        categories: [{ key: "pe", progress: 0.5 }],
      },
      virtue: {
        shiftCount: 6,
        resets: 0,
        lockedByEgg: [4, 4, 4, 4, 4],
        deliveredByEgg: [1, 2, 3, 4, 5],
      },
      inventory: {
        normal: {
          total: 4,
          rarities: [1, 1, 1, 1],
          uniqueT4Legendary: 1,
          byTier: { "21:3:3": 1, "21:3:0": 3 },
        },
        virtue: { total: 5 },
      },
      farms: [
        {
          type: 2,
          eggId: 19,
          equipment: [{ key: "21:3:3" }],
          research: [{ id: "comfortable_nests", level: 50 }],
        },
      ],
    }),
  );
  db.prepare(
    "INSERT INTO contract_snapshots VALUES (?,'contract','coop',100,?)",
  ).run(
    id,
    JSON.stringify({
      version: 1,
      complete: false,
      delivered: 1e17,
      members: [{ member: "scoped-hash", rate: 1e12 }],
    }),
  );
}
const tables = ["player_accounts", "progress_snapshots"];
const rows = () =>
  Object.fromEntries(
    tables.map((table) => [
      table,
      db.prepare("SELECT * FROM " + table + " ORDER BY eid").all(),
    ]),
  );
const before = rows();
for (const row of before.progress_snapshots) row.chart = null;
for (const file of migrations.filter((f) => f >= "0003" && f < "0008"))
  migrate(file);
assert.deepEqual(
  rows(),
  before,
  "all values, precision, JSON and timestamps survive through 0007",
);
for (const file of migrations.filter((f) => f >= "0008" && f < "0010")) {
  if (file.startsWith("0009"))
    db.exec(`UPDATE progress_snapshots SET chart='{"v":2}'`);
  migrate(file);
}
assert.equal(
  db.prepare("SELECT COUNT(chart) n FROM progress_snapshots").get().n,
  0,
);
const after = rows();
const { projectChart } = await import("../src/server/chart.js");
assert.deepEqual(
  after.progress_snapshots.map(({ data }) => projectChart(JSON.parse(data))),
  before.progress_snapshots.map(({ data }) => projectChart(JSON.parse(data))),
  "rebuilding the chart after compaction must preserve every series",
);
assert.deepEqual(after.player_accounts, before.player_accounts);
for (let i = 0; i < after.progress_snapshots.length; i++) {
  const {
    data: afterData,
    snapshot_version: afterVersion,
    ...afterRest
  } = after.progress_snapshots[i];
  const {
    data: beforeData,
    snapshot_version: beforeVersion,
    ...beforeRest
  } = before.progress_snapshots[i];
  assert.deepEqual(afterRest, beforeRest);
  assert.equal(beforeVersion, 1);
  assert.equal(afterVersion, 3);
  assert.ok(afterData.length < beforeData.length);
  const parsed = JSON.parse(afterData);
  assert.equal(parsed.version, 3);
  assert.deepEqual(parsed.legendaryMap, { "21:3": 1 });
  assert.deepEqual(parsed.farms, [{ type: 2, eggId: 19 }]);
  assert.deepEqual(parsed.virtue, {
    shiftCount: 6,
    resets: 0,
    lockedByEgg: [4, 4, 4, 4, 4],
  });
  assert.deepEqual(parsed.inventory, {
    normal: { total: 4, rarities: [1, 1, 1, 1], uniqueT4Legendary: 1 },
  });
  assert.deepEqual(parsed.completion, { score: 0.7512345678901234 });
  assert.ok(!("epicResearch" in parsed));
}
assert.deepEqual(
  db
    .prepare(
      "SELECT name FROM sqlite_master WHERE name IN ('contract_snapshots','teammate_history','bock_import')",
    )
    .all(),
  [],
  "migrations drop contract_snapshots, teammate_history and bock_import",
);
// Exercise each payload still present at 0009, including a map whose
// insertion order changes and a known empty collection after several saves.
const insert = db.prepare(`INSERT INTO progress_snapshots
  (eid,saved_at,recorded_at,base_eb,soul_eggs,prophecy_eggs,truth_eggs,golden_eggs,prestiges,pov_shifts,snapshot_version,data)
  VALUES (?, ?, 200, '1e40', '1e30', 55, 0, '100', 48, 0, ?, ?)`);
const compact = {
  ships: [
    [0, 0, 0],
    [2, 0, 19.999999999],
    [2, 1, 0],
    [10, 1, 1420],
    [10, 0, 0],
  ],
  score: 87.4,
  geEarned: 120,
  geSpent: 20,
  legendaryMap: { "4:3": 2, "21:3": 1 },
};
insert.run(
  ids[0],
  200.25,
  4,
  JSON.stringify({
    ...compact,
    inventory: { normal: { rarities: [3, 2, 1, 3] } },
    virtue: { shiftCount: 0, resets: 2, lockedByEgg: [0, 0, 0, 0, 0] },
    farms: [{ type: 2, eggId: 1 }],
  }),
);
const packed = {
  ...compact,
  inventory: [9, [3, 2, 1, 3], 2],
  virtue: [],
  farms: [
    [2, 1],
    [2, 50],
  ],
  legendaryMap: { "21:3": 1, "4:3": 2 },
};
insert.run(ids[0], 300.1, 5, JSON.stringify({ ...packed, score: 1 }));
insert.run(ids[0], 300.9, 5, JSON.stringify(packed));
insert.run(
  ids[0],
  400,
  5,
  JSON.stringify({
    inventory: [1, [1, 0, 0, 0], 0],
    farms: [[2, 19]],
    virtue: [0, 3, [0, 0, 0, 0, 0]],
  }),
);
db.exec("UPDATE progress_snapshots SET pov_shifts=NULL WHERE saved_at=100");
for (const file of migrations.filter((f) => f >= "0010")) migrate(file);
const { restoreSnapshot } = await import("../src/server/history.js");
const accounts = db.prepare("SELECT * FROM player_accounts ORDER BY eid").all();
for (const [i, account] of accounts.entries()) {
  const { id, ...fields } = account;
  assert.ok(Number.isInteger(id));
  assert.deepEqual(fields, {
    ...before.player_accounts[i],
    activity_saved_at: null,
    total_crafts: null,
    total_missions: null,
  });
}
const history = db.prepare(
  "SELECT * FROM progress_snapshots WHERE account_id=? ORDER BY saved_at",
);
const [legacy, v4, v5, empty] = history.all(accounts[0].id);
assert.equal(legacy.legendaries, '{"21:3":1}');
assert.equal(history.get(accounts[1].id).legendaries, legacy.legendaries);
assert.deepEqual(projectChart(restoreSnapshot(legacy)), {
  ...projectChart(JSON.parse(after.progress_snapshots[0].data)),
  t: 100,
  completion: 0.8,
});
assert.equal(legacy.is_home_only, 1);
assert.equal(v4.saved_at, 200);
assert.equal(v4.legendaries, '{"21:3":1,"4:3":2}');
assert.equal(v4.base_eb, 1e40);
assert.equal(v4.soul_eggs, 1e30);
assert.equal(v4.pov_resets, 2);
assert.equal(v4.is_home_only, 1);
assert.deepEqual(projectChart(restoreSnapshot(v4)).ships, {
  0: 0,
  "Chicken Heavy": 2,
  "Atreggies Henliner": 8,
});
assert.equal(v5.ship_stars, v4.ship_stars);
assert.equal(v5.score_x10, 874);
assert.equal(v5.legendaries, null);
assert.equal(v5.is_home_only, 0);
assert.equal(v5.pov_resets, 0);
assert.equal(v5.te_4, 0);
assert.equal(v5.inv_epic, 1);
assert.equal(empty.legendaries, "{}");
assert.equal(empty.pov_resets, 3);
assert.equal(empty.is_home_only, 1);
assert.equal(empty.ship_stars, null);
assert.equal(empty.score_x10, null);
assert.equal(empty.ge_earned, null);
assert.throws(
  () => db.prepare("SELECT rowid FROM progress_snapshots"),
  /no such column/,
);
assert.throws(
  () => db.prepare("UPDATE player_accounts SET eid=?").run(ids[0]),
  /UNIQUE/,
);
assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
const fk = db.prepare("PRAGMA foreign_key_list(progress_snapshots)").get();
assert.equal(fk.table, "player_accounts");
assert.equal(fk.on_delete, "CASCADE");
assert.throws(
  () =>
    db
      .prepare("UPDATE progress_snapshots SET account_id=-1 WHERE saved_at=200")
      .run(),
  /FOREIGN KEY/,
);
assert.throws(
  () =>
    db
      .prepare("UPDATE progress_snapshots SET legendaries='invalid-json'")
      .run(),
  /CHECK constraint/,
);
assert.throws(
  () => db.exec("UPDATE player_accounts SET tracking_enabled=2"),
  /CHECK constraint/,
);
assert.throws(
  () => db.exec("UPDATE player_accounts SET community_contracts=-1"),
  /CHECK constraint/,
);
assert.throws(
  () =>
    db.exec(
      "INSERT INTO player_accounts(eid,created_at,updated_at) VALUES ('not-an-egg-id',0,0)",
    ),
  /CHECK constraint/,
);
assert.throws(
  () => db.exec("UPDATE progress_snapshots SET truth_eggs=-1"),
  /CHECK constraint/,
);
assert.throws(
  () => db.exec("UPDATE progress_snapshots SET is_home_only=2"),
  /CHECK constraint/,
);

// These are the access paths used by the collector and chart history.
const plans = [
  [
    "SELECT eid FROM player_accounts WHERE tracking_enabled=1 AND (last_collected_day IS NULL OR last_collected_day < '2026-10-27') AND next_attempt_at<=100 AND lease_until<=100",
    "player_accounts_collection_due",
  ],
  [
    "SELECT base_eb FROM progress_snapshots WHERE account_id=1 AND saved_at>=0 ORDER BY saved_at",
    "PRIMARY KEY",
  ],
];
for (const [query, index] of plans)
  assert.ok(
    db
      .prepare("EXPLAIN QUERY PLAN " + query)
      .all()
      .some((row) => row.detail.includes(index)),
    query,
  );

// Delete only the parent: the database must remove history and isolate users.
db.prepare("DELETE FROM player_accounts WHERE eid=?").run(ids[0]);
for (const table of tables) {
  const key = table === "player_accounts" ? "id" : "account_id";
  assert.equal(
    db
      .prepare("SELECT COUNT(*) AS n FROM " + table + " WHERE " + key + "=?")
      .get(accounts[0].id).n,
    0,
  );
  assert.equal(
    db
      .prepare("SELECT COUNT(*) AS n FROM " + table + " WHERE " + key + "=?")
      .get(accounts[1].id).n,
    1,
  );
}
assert.equal(db.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
db.close();
console.log(
  "Database upgrade preserves existing records and verifies foreign keys, atomic account cascades, user isolation, validation and indexed queries.",
);
