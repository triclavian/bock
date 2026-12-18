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
      version: 1,
      virtue: { shiftCount: 6 },
      inventory: { retained: true },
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
const tables = ["player_accounts", "progress_snapshots", "contract_snapshots"];
const rows = () =>
  Object.fromEntries(
    tables.map((table) => [
      table,
      db.prepare("SELECT * FROM " + table + " ORDER BY eid").all(),
    ]),
  );
const before = rows();
for (const row of before.progress_snapshots) row.chart = null;
for (const file of migrations.filter((f) => f >= "0003")) migrate(file);
assert.deepEqual(
  rows(),
  before,
  "all values, precision, JSON and timestamps survive the upgrade",
);
assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
for (const table of tables.slice(1)) {
  const fk = db.prepare("PRAGMA foreign_key_list(" + table + ")").get();
  assert.equal(fk.table, "player_accounts");
  assert.equal(fk.on_delete, "CASCADE");
  assert.throws(
    () =>
      db
        .prepare(
          "UPDATE " +
            table +
            " SET eid='EI9999999999999999' WHERE eid='EI0000000000000001'",
        )
        .run(),
    /FOREIGN KEY/,
  );
  assert.throws(
    () => db.prepare("UPDATE " + table + " SET data='invalid-json'").run(),
    /CHECK constraint/,
  );
}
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
assert.throws(
  () => db.exec("UPDATE contract_snapshots SET observed_at=0"),
  /CHECK constraint/,
);

// These are the access paths used by the collector, chart history, and co-op history.
const plans = [
  [
    "SELECT eid FROM player_accounts WHERE tracking_enabled=1 AND (last_collected_day IS NULL OR last_collected_day < '2026-10-27') AND next_attempt_at<=100 AND lease_until<=100",
    "player_accounts_collection_due",
  ],
  [
    "SELECT base_eb FROM progress_snapshots WHERE eid='EI0000000000000001' AND saved_at>=0 ORDER BY saved_at",
    "sqlite_autoindex_progress_snapshots",
  ],
  [
    "SELECT data FROM contract_snapshots WHERE eid='EI0000000000000001' AND contract_id='contract' AND coop_id='coop' ORDER BY observed_at DESC LIMIT 1",
    "sqlite_autoindex_contract_snapshots",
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

// Delete only the parent: the database must remove both histories and isolate users.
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
