import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import {
  restoreSnapshot,
  progressSnapshot,
  saveProgress,
  trackedAscensionShifts,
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
const data = restoreSnapshot(row);
assert.deepEqual(
  { ...row },
  { account_id: 1, ...progressSnapshot(backup, eid) },
);
assert.equal(row.legendaries, "{}");
assert.equal(row.is_home_only, 0);
assert.equal(row.ship_stars, null);
assert.equal(row.score_x10, data.completion.score * 10);

sql.exec("SAVEPOINT compact");
const initial = { shiftCount: 0, resets: 0, eovEarned: [0, 0, 0, 0, 0] };
for (const virtue of [initial, null]) {
  const sample = structuredClone(backup);
  sample.approxTime += 3600;
  sample.virtue = virtue;
  sample.artifactsDb = {
    missionProgress: [
      { ship: 1, level: 1, points: 10.799999999999999 },
      { ship: 2, level: 1, points: 0 },
      { ship: 2, level: 0, points: 20 - 1e-9 },
      { ship: 2, level: 1, points: 0 },
      { ship: 9, level: 0, points: 0 },
      { ship: 10, level: 8, points: 0 },
      { ship: 10, level: 0, points: 0 },
    ],
  };
  assert.equal((await saveProgress(db, sample, eid)).status, "saved");
  const stored = sql
    .prepare("SELECT * FROM progress_snapshots ORDER BY saved_at DESC LIMIT 1")
    .get();
  assert.equal(stored.te_4, virtue ? 0 : null);
  assert.equal(stored.pov_resets, virtue ? 0 : null);
  assert.equal(stored.legendaries, null);
  assert.deepEqual(restoreSnapshot(stored).ships, [
    { ship: 1, level: 1 },
    { ship: 2, level: 2 },
    { ship: 9, level: 0 },
    { ship: 10, level: 8 },
  ]);
  sql.exec("ROLLBACK TO compact");
}
sql.exec("RELEASE compact");
assert.equal(data.virtue.shiftCount, 120);
assert.equal(data.virtue.lockedByEgg.length, 5);
assert.ok(!("deliveredByEgg" in data.virtue));
assert.equal(data.te, 58);
assert.equal(Number(row.base_eb), earningsBonus(normalize(backup)));
assert.equal(data.inventory.normal.total, 1);
assert.ok(!("virtue" in data.inventory));
assert.deepEqual(data.legendaryMap, {});
assert.equal(typeof data.completion.score, "number");
assert.ok(!("categories" in data.completion));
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
  sql
    .prepare(
      "SELECT COUNT(*) n FROM progress_snapshots WHERE account_id=(SELECT id FROM player_accounts WHERE eid=?)",
    )
    .get(eid).n,
  2,
);

// Routine saves are hourly, but each milestone remains visible.
const routine = structuredClone(changed);
routine.game.soulEggsD *= 2;
routine.approxTime += 60;
assert.equal((await saveProgress(db, routine, eid)).status, "skipped");
routine.approxTime = changed.approxTime + 3599;
assert.equal((await saveProgress(db, routine, eid)).status, "skipped");
routine.approxTime++;
assert.equal((await saveProgress(db, routine, eid)).status, "saved");
routine.approxTime += 86400;
assert.equal(
  (await saveProgress(db, routine, eid)).status,
  "skipped",
  "unchanged daily save",
);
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
// A baseline must match the actual nonzero reset count.
home.approxTime += 7200;
home.virtue.resets = 2;
active.approxTime = home.approxTime + 100;
active.virtue.resets = 2;
assert.equal((await saveProgress(db, home, ascensionId)).status, "saved");
assert.equal(
  await trackedAscensionShifts(db, ascensionId, normalize(active)),
  8,
  "home baseline after resets",
);

const daily = structuredClone(routine);
const items = daily.artifactsDb.inventoryItems;
for (const name of [4, 21]) {
  items.push({
    itemId: name,
    quantity: 2,
    artifact: { spec: { name, level: 3, rarity: 3 } },
  });
}
const nextDay = async (expected) => {
  daily.approxTime += 86400;
  assert.equal((await saveProgress(db, daily, eid)).status, expected);
  return sql
    .prepare(
      "SELECT * FROM progress_snapshots WHERE account_id=? ORDER BY saved_at DESC LIMIT 1",
    )
    .get(row.account_id);
};
const withLegends = await nextDay("saved");
assert.equal(withLegends.legendaries, '{"21:3":2,"4:3":2}');
assert.deepEqual(restoreSnapshot(withLegends).inventory.normal, {
  total: 5,
  rarities: [1, 0, 0, 4],
  uniqueT4Legendary: 2,
});
items.reverse();
await nextDay("skipped");
daily.game.goldenEggsEarned = 0;
assert.equal(
  (await nextDay("saved")).legendaries,
  null,
  "unknown GE becomes known",
);
daily.game.goldenEggsSpent = 0;
assert.equal((await nextDay("saved")).legendaries, null);
await nextDay("skipped");
items[0].quantity++;
assert.equal((await nextDay("saved")).legendaries, '{"21:3":3,"4:3":2}');
items.splice(0, 2);
assert.equal((await nextDay("saved")).legendaries, "{}");
sql.close();
console.log(
  "Progress history passes real SQLite migration/inserts, per-ID save deduplication, PoV shifts, exact base EB, inventory domains and database failure isolation.",
);
