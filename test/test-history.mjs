import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import {
  progressSnapshot,
  saveProgress,
  trackedAscensionShifts,
  saveContractProgress,
  coopMemberIds,
  freshCoopStatuses,
} from "../src/server/history.js";
import { earningsBonus, normalize } from "../src/domain/index.js";
const sql = new DatabaseSync(":memory:");
for (const file of readdirSync("drizzle")
  .filter((f) => f.endsWith(".sql"))
  .sort())
  sql.exec(readFileSync("drizzle/" + file, "utf8"));
const db = {
  prepare(query) {
    return {
      bind(...args) {
        return {
          async first() {
            return sql.prepare(query).get(...args) || null;
          },
          async run() {
            const r = sql.prepare(query).run(...args);
            return { meta: { changes: r.changes } };
          },
        };
      },
    };
  },
};
const eid = "EI0000000000000001";
const backup = JSON.parse(readFileSync("test/fixtures/pov.json", "utf8"));
backup.eiUserId = eid;
for (const id of [eid, "EI0000000000000002"])
  sql
    .prepare(
      "INSERT INTO player_accounts(eid,created_at,updated_at) VALUES (?,0,0)",
    )
    .run(id);
const before = JSON.stringify(backup);
const first = await saveProgress(db, backup, eid);
assert.equal(first.status, "saved");
assert.equal((await saveProgress(db, backup, eid)).status, "skipped");
const row = sql.prepare("SELECT * FROM progress_snapshots").get();
assert.equal(row.pov_shifts, 120);
const data = JSON.parse(row.data);
assert.equal(data.virtue.shiftCount, 120);
assert.equal(data.virtue.lockedByEgg.length, 5);
assert.equal(data.virtue.deliveredByEgg.length, 5);
assert.equal(data.te, 58);
assert.equal(Number(row.base_eb), earningsBonus(normalize(backup)));
assert.equal(data.inventory.normal.total, 1);
assert.equal(data.inventory.virtue.total, 7);
assert.equal(data.farms.length, 2);
assert.ok(data.farms.every((f) => f.equipment.length > 0));
assert.ok(data.farms.every((f) => f.deliveryPerMinute >= 0));
assert.ok(data.completion.categories.length > 0);
assert.equal(
  JSON.stringify(backup),
  before,
  "snapshot normalization leaves source unchanged",
);
assert.equal(
  progressSnapshot({ ...backup, eiUserId: "EI0000000000000002" }, eid),
  null,
  "never store another backup under the requested ID",
);
assert.equal(progressSnapshot({ ...backup, approxTime: 0 }, eid), null);
assert.equal((await saveProgress(null, backup, eid)).status, "unavailable");
assert.equal(
  (
    await saveProgress(
      {
        prepare() {
          throw Error("Database offline");
        },
      },
      backup,
      eid,
    )
  ).status,
  "unavailable",
);
const changed = structuredClone(backup);
changed.game.soulEggsD *= 2;
await saveProgress(db, changed, eid);
assert.equal(
  sql.prepare("SELECT COUNT(*) n FROM progress_snapshots").get().n,
  1,
  "same save never creates duplicate points",
);
changed.approxTime += 60;
changed.virtue.shiftCount++;
await saveProgress(db, changed, eid);
const latest = sql
  .prepare("SELECT * FROM progress_snapshots ORDER BY saved_at DESC LIMIT 1")
  .get();
assert.equal(latest.pov_shifts, 121);
assert.equal(Number(latest.base_eb), Number(row.base_eb) * 2);
const other = structuredClone(backup);
other.eiUserId = "EI0000000000000002";
await saveProgress(db, other, other.eiUserId);
assert.equal(
  sql.prepare("SELECT COUNT(*) n FROM progress_snapshots").get().n,
  3,
);
assert.equal(
  sql.prepare("SELECT COUNT(*) n FROM progress_snapshots WHERE eid=?").get(eid)
    .n,
  2,
);

// Routine saves are hourly, but each milestone remains visible.
const routine = structuredClone(changed);
routine.approxTime += 60;
assert.equal((await saveProgress(db, routine, eid)).status, "skipped");
routine.approxTime = changed.approxTime + 3599;
assert.equal((await saveProgress(db, routine, eid)).status, "skipped");
routine.approxTime++;
assert.equal((await saveProgress(db, routine, eid)).status, "saved");
const older = structuredClone(backup);
older.game.eggsOfProphecy = 999;
assert.equal(
  (await saveProgress(db, older, eid)).status,
  "skipped",
  "older saves cannot reintroduce milestones",
);
routine.stats ||= {};
for (const [container, field] of [
  [routine.game, "eggsOfProphecy"],
  [routine.stats, "numPrestiges"],
]) {
  routine.approxTime++;
  container[field] = (container[field] || 0) + 1;
  assert.equal((await saveProgress(db, routine, eid)).status, "saved", field);
}
routine.approxTime++;
routine.virtue.eovEarned[0]++;
assert.equal(
  (await saveProgress(db, routine, eid)).status,
  "saved",
  "locked TE gain",
);

// Co-op observations proceed even with an unchanged player backup.
const contractBackup = structuredClone(backup);
contractBackup.farms.push({
  farmType: 3,
  contractId: "history-contract",
  eggType: 1,
});
const status = {
  contractIdentifier: "history-contract",
  coopIdentifier: "Test-Coop",
  grade: 5,
  observedAt: 1800000000,
  totalAmount: 100,
  secondsRemaining: 86400,
  production: [
    {
      rate: 2,
      shipped: 75,
      population: 100,
      capacity: 200,
      lay: 2,
      ship: 3,
      ihr: 1,
      offlineSeconds: 10,
      lastFarmSaveAt: 1799999990,
      siloSeconds: 7200,
    },
  ],
};
contractBackup.contracts = {
  apiSource: "direct",
  currentCoopStatuses: [status],
  contracts: [
    {
      contractIdentifier: "history-contract",
      coopIdentifier: "Test-Coop",
      contract: {
        identifier: "history-contract",
        goals: [{ targetAmount: 10000 }],
      },
    },
  ],
};
const teammateId = "EI0000000000000042";
coopMemberIds.set(status.production[0], teammateId);
status.production[0].name = "display-only-teammate";
status.production[0].eb = 123;
status.production[0].pe = 42;
status.production[0].se = 1e18;
status.production[0].artifacts = [
  { spec: { name: 8, level: 3, rarity: 3 }, stones: [] },
];
assert.equal(
  (await saveContractProgress(db, contractBackup, eid)).saved,
  0,
  "embedded stale status is ignored",
);
freshCoopStatuses.add(status);
assert.equal((await saveContractProgress(db, contractBackup, eid)).saved, 1);
assert.equal((await saveContractProgress(db, contractBackup, eid)).saved, 0);
status.observedAt += 899;
status.totalAmount = 200;
assert.equal((await saveContractProgress(db, contractBackup, eid)).saved, 0);
status.observedAt++;
status.production[0].lastFarmSaveAt += 900;
assert.equal((await saveContractProgress(db, contractBackup, eid)).saved, 1);
const contracts = sql
  .prepare("SELECT * FROM contract_snapshots ORDER BY observed_at")
  .all();
assert.equal(contracts.length, 2);
const member0 = JSON.parse(contracts[0].data).members[0];
const member1 = JSON.parse(contracts[1].data).members[0];
assert.match(member0.member, /^[a-f0-9]{64}$/);
assert.equal(
  member0.member,
  member1.member,
  "stable pseudonym links observed check-ins",
);
assert.equal(member1.lastFarmSaveAt - member0.lastFarmSaveAt, 900);
assert.ok(!JSON.stringify(contracts).includes(teammateId));
assert.match(member0.playerKey, /^[a-f0-9]{64}$/);
assert.deepEqual(Object.values(member0.artifactTiers), [4]);
assert.deepEqual(member0.observedArtifacts, [
  { family: "Gusset", tier: 4, rarity: "Legendary" },
]);
assert.ok(!JSON.stringify(contracts).includes("display-only-teammate"));
assert.ok(!Object.hasOwn(member0, "artifacts"));
assert.equal(member0.eb, 123);
assert.equal(member0.pe, 42);
assert.equal(member0.se, 1e18);
assert.equal(member0.inferredTe, null);
assert.equal(JSON.parse(contracts[0].data).version, 5);
status.observedAt++;
status.allGoalsAchieved = true;
status.secondsSinceAllGoalsAchieved = 1;
assert.equal(
  (await saveContractProgress(db, contractBackup, eid)).saved,
  1,
  "completion is recorded without waiting 15 minutes",
);
const finished = JSON.parse(
  sql
    .prepare(
      "SELECT data FROM contract_snapshots ORDER BY observed_at DESC LIMIT 1",
    )
    .get().data,
);
assert.equal(finished.finishedAt, status.observedAt - 1);
assert.ok(!Object.hasOwn(finished.members[0], "backlogAtFinish"));
assert.equal(finished.members[0].finalized, false);
sql
  .prepare(
    `UPDATE contract_snapshots SET data = json_remove(json_set(data, '$.version', 4), '$.members[0].observedArtifacts')
  WHERE observed_at=?`,
  )
  .run(status.observedAt);
status.observedAt++;
assert.equal(
  (await saveContractProgress(db, contractBackup, eid)).saved,
  1,
  "a fresh completed co-op refresh captures artifact rarity missing from legacy history",
);
status.production[0].lastFarmSaveAt = status.observedAt + 10;
status.production[0].finalized = true;
status.production[0].shipped = 500;
status.observedAt += 86400;
assert.equal(
  (await saveContractProgress(db, contractBackup, eid)).saved,
  0,
  "finished contracts do not grow indefinitely",
);
freshCoopStatuses.delete(status);
assert.equal((await saveContractProgress(db, contractBackup, eid)).saved, 0);
assert.ok(!Object.hasOwn(status.production[0], "backlogAtFinish"));
freshCoopStatuses.add(status);
status.observedAt -= 86401;
status.allGoalsAchieved = false;
assert.equal(
  (await saveContractProgress(db, contractBackup, eid)).saved,
  0,
  "older observations cannot reopen a finished run",
);
status.observedAt += 86401;
assert.equal(
  (await saveContractProgress(db, contractBackup, eid)).saved,
  1,
  "a fresh incomplete run of the same co-op can be recorded",
);
status.observedAt++;
status.allGoalsAchieved = true;
status.secondsSinceAllGoalsAchieved = 0;
status.production[0].finalized = false;
status.production[0].lastFarmSaveAt = status.observedAt - 20;
status.production[0].rate = 3;
assert.equal((await saveContractProgress(db, contractBackup, eid)).saved, 1);
const replayFinish = JSON.parse(
  sql
    .prepare(
      "SELECT data FROM contract_snapshots ORDER BY observed_at DESC LIMIT 1",
    )
    .get().data,
);
assert.equal(replayFinish.finishedAt, status.observedAt);
assert.ok(!Object.hasOwn(replayFinish.members[0], "backlogAtFinish"));
status.coopIdentifier = "other-coop";
assert.equal((await saveContractProgress(db, contractBackup, eid)).saved, 1);
const otherCoop = JSON.parse(
  sql
    .prepare("SELECT data FROM contract_snapshots WHERE coop_id='other-coop'")
    .get().data,
);
assert.notEqual(
  otherCoop.members[0].member,
  member0.member,
  "member keys are co-op scoped",
);
assert.equal(otherCoop.members[0].playerKey, member0.playerKey);
sql
  .prepare(
    `UPDATE contract_snapshots SET data =
  json_remove(data, '$.members[0].playerKey', '$.members[0].se')
  WHERE observed_at=?`,
  )
  .run(contracts[0].observed_at);
const migrated = sql
  .prepare(
    "SELECT player_key, soul_eggs FROM teammate_history WHERE observed_at=?",
  )
  .get(contracts[0].observed_at);
assert.equal(migrated.player_key, member0.playerKey);
assert.equal(migrated.soul_eggs, null);
assert.equal(
  (await saveContractProgress(null, contractBackup, eid)).status,
  "unavailable",
);
sql
  .prepare("UPDATE player_accounts SET tracking_enabled=0 WHERE eid=?")
  .run(eid);
sql.prepare("DELETE FROM contract_snapshots WHERE eid=?").run(eid);
status.allGoalsAchieved = true;
status.observedAt += 1000;
assert.equal((await saveContractProgress(db, contractBackup, eid)).saved, 0);
assert.equal(
  sql
    .prepare("SELECT COUNT(*) AS n FROM contract_snapshots WHERE eid=?")
    .get(eid).n,
  0,
  "finished observations never restore opted-out history",
);
const ascensionId = "EI0000000000000002";
const home = structuredClone(backup);
home.eiUserId = ascensionId;
home.approxTime += 3600;
home.stats = { numPrestiges: 51 };
home.farms = home.farms.filter((f) => f.eggType < 50);
const active = structuredClone(backup);
active.eiUserId = ascensionId;
active.approxTime = home.approxTime + 100;
active.stats = home.stats;
active.virtue.shiftCount += 8;
assert.equal(
  await trackedAscensionShifts(db, ascensionId, normalize(active)),
  null,
);
assert.equal((await saveProgress(db, home, ascensionId)).status, "saved");
assert.equal(
  await trackedAscensionShifts(db, ascensionId, normalize(active)),
  8,
);
assert.equal((await saveProgress(db, active, ascensionId)).status, "saved");
assert.equal(
  await trackedAscensionShifts(
    db,
    ascensionId,
    normalize({ ...active, approxTime: active.approxTime + 1 }),
  ),
  8,
);
assert.equal(
  await trackedAscensionShifts(
    db,
    ascensionId,
    normalize({ ...active, stats: { numPrestiges: 52 } }),
  ),
  null,
);
assert.equal(
  await trackedAscensionShifts(
    db,
    ascensionId,
    normalize({ ...active, virtue: { ...active.virtue, resets: 1 } }),
  ),
  null,
);
assert.equal(await trackedAscensionShifts(db, eid, normalize(active)), null);
sql.close();
console.log(
  "Progress history passes real SQLite migration/inserts, per-ID save deduplication, PoV shifts, exact base EB, inventory domains and database failure isolation.",
);
