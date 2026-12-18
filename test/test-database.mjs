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
for (const file of migrations.filter((f) => f >= "0008")) {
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
assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
const fk = db.prepare("PRAGMA foreign_key_list(progress_snapshots)").get();
assert.equal(fk.table, "player_accounts");
assert.equal(fk.on_delete, "CASCADE");
assert.throws(
  () =>
    db
      .prepare(
        "UPDATE progress_snapshots SET eid='EI9999999999999999' WHERE eid='EI0000000000000001'",
      )
      .run(),
  /FOREIGN KEY/,
);
assert.throws(
  () => db.prepare("UPDATE progress_snapshots SET data='invalid-json'").run(),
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
  () => db.exec("UPDATE progress_snapshots SET snapshot_version=0"),
  /CHECK constraint/,
);

// These are the access paths used by the collector and chart history.
const plans = [
  [
    "SELECT eid FROM player_accounts WHERE tracking_enabled=1 AND (last_collected_day IS NULL OR last_collected_day < '2026-10-27') AND next_attempt_at<=100 AND lease_until<=100",
    "player_accounts_collection_due",
  ],
  [
    "SELECT base_eb FROM progress_snapshots WHERE eid='EI0000000000000001' AND saved_at>=0 ORDER BY saved_at",
    "sqlite_autoindex_progress_snapshots",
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
  assert.equal(
    db
      .prepare("SELECT COUNT(*) AS n FROM " + table + " WHERE eid=?")
      .get(ids[0]).n,
    0,
  );
  assert.equal(
    db
      .prepare("SELECT COUNT(*) AS n FROM " + table + " WHERE eid=?")
      .get(ids[1]).n,
    1,
  );
}
assert.equal(db.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
db.close();
console.log(
  "Database upgrade preserves existing records and verifies foreign keys, atomic account cascades, user isolation, validation and indexed queries.",
);
