import { createProgressClient } from "../src/browser/progress-client.js";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  progressSnapshot,
  restoreSnapshot,
  saveProgress,
} from "../src/server/history.js";
import { progressDemo } from "../src/domain/progress-demo.js";
import { ProgressData as P, CATALOG } from "../src/domain/index.js";
import { testDatabase } from "./helpers/sqlite-db.mjs";
const html = readFileSync("src/page.html", "utf8");
const ids = [...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
assert.equal(new Set(ids).size, ids.length, "every UI element has a unique ID");
const sampleHistory = (count, days) =>
  Array.from({ length: count }, (_, i) => ({
    t: 100 + (i / (count - 1)) * days * 86400,
  }));
assert.equal(P.sparseHistory([]), true);
assert.equal(
  P.sparseHistory(sampleHistory(9, 30)),
  true,
  "few snapshots still suggest demo",
);
assert.equal(
  P.sparseHistory(sampleHistory(30, 13)),
  true,
  "short history still suggests demo",
);
assert.equal(
  P.sparseHistory(sampleHistory(10, 14)),
  false,
  "both thresholds met",
);
assert.equal(P.sparseHistory(sampleHistory(30, 30)), false);
const base = {
  t: 100,
  eb: 900,
  se: 100,
  pe: 1,
  te: [0, 0, 0, 0, 0],
  teTotal: 0,
  ge: 50,
  geEarned: 100,
  geSpent: 50,
  prestiges: 2,
  common: 10,
  rare: 3,
  epic: 2,
  legendary: 0,
  artifacts: 15,
  ships: {},
  legendaryMap: {},
  completion: 2,
};
assert.equal(
  P.same(base, { ...base, t: base.t + 86400 * 5 }),
  true,
  "identical runs fold across multi-day gaps",
);
for (const key of [
  "se",
  "pe",
  "ge",
  "prestiges",
  "common",
  "rare",
  "epic",
  "legendary",
  "completion",
  "eb",
])
  assert.equal(P.same(base, { ...base, [key]: base[key] + 1 }), false, key);
assert.equal(P.same(base, { ...base, te: [0, 0, 0, 0, 1] }), false);
assert.equal(P.same(base, { ...base, ships: { Henerprise: 0 } }), false);
// Published community thresholds are percentages, two powers above Wasmegg's
// underlying multiplier exponents. Check every rank and both sides of its edge.
const roleFamilies = [
  "Farmer",
  "Kilofarmer",
  "Megafarmer",
  "Gigafarmer",
  "Terafarmer",
  "Petafarmer",
  "Exafarmer",
  "Zettafarmer",
  "Yottafarmer",
  "Xennafarmer",
  "Weccafarmer",
  "Vendafarmer",
  "Uadafarmer",
  "Treidafarmer",
  "Quadafarmer",
  "Pendafarmer",
  "Exedafarmer",
];
const roleNames = roleFamilies.flatMap((name) => [
  name,
  name + " II",
  name + " III",
]);
roleNames.push("Infinifarmer");
for (let i = 0; i < roleNames.length; i++) {
  const threshold = 10 ** (i + 2);
  assert.equal(P.roleOf(threshold).name, roleNames[i]);
  assert.equal(P.roleOf(threshold * 1.00001).name, roleNames[i]);
  assert.equal(P.roleOf(threshold).index, i);
  if (i) {
    assert.equal(
      P.roleOf(threshold * (1 - Number.EPSILON)).name,
      roleNames[i - 1],
    );
    assert.equal(P.roleOf(threshold * 0.99999).name, roleNames[i - 1]);
  }
  const next = P.roleOf(threshold).nextEb;
  assert.equal(next, i === 51 ? null : 10 ** (i + 3));
  if (next !== null) assert.equal(P.roleOf(next).name, roleNames[i + 1]);
}
assert.equal(P.roleOf(0).name, "Farmer");
assert.equal(P.roleOf(1e24).name, "Zettafarmer II"); // 1S%
assert.equal(P.roleOf(1e26).name, "Yottafarmer"); // 100S%
assert.equal(P.roleOf(1e27).name, "Yottafarmer II"); // 1o%
assert.equal(P.roleOf(1e53).name, "Infinifarmer"); // 100sd%
const legend = CATALOG.find((a) => a.tier === 4 && a.rarity === 3),
  key = legend.id + ":" + legend.level;
const changed = {
  ...base,
  t: 200,
  eb: 1100,
  se: 108,
  pe: 2,
  te: [0, 0, 0, 0, 2],
  prestiges: 3,
  legendaryMap: { [key]: 1 },
  ships: { Henerprise: 0 },
  artifacts: 14,
};
const timeline = P.derive([
  changed,
  base,
  { ...changed, t: 300, legendaryMap: { [key]: 2 }, ships: { Henerprise: 7 } },
]);
assert.equal(timeline[0].events.length, 0);
for (const type of [
  "role",
  "legendary",
  "ship",
  "te",
  "pe",
  "prestige",
  "cleanup",
])
  assert.ok(
    timeline[1].events.some((e) => e.type === type),
    type,
  );
assert.ok(
  timeline[1].events.some((e) => e.label === "Claimed 2 Truth Eggs · Kindness"),
);
assert.ok(
  timeline[1].events.some(
    (e) => e.label === "First T4 Legendary " + legend.family && e.big,
  ),
);
assert.ok(
  timeline[2].events.some(
    (e) => e.label === "T4 Legendary " + legend.family && !e.big,
  ),
);
assert.ok(
  timeline[2].events.some((e) => e.label === "Henerprise reached 7 stars"),
);
const monday = new Date(2026, 9, 12).getTime() / 1000;
const points = [
  { t: monday, se: 100 },
  { t: monday + 7 * 86400, se: 150 },
  { t: monday + 9 * 86400, se: 180 },
];
const weeks = P.weekly(points, monday, monday + 10 * 86400, (s) => s.se, true);
assert.equal(weeks.length, 2);
assert.equal(weeks[0].value, 50);
assert.equal(Math.round(weeks[1].value), 20);
assert.equal(new Date(weeks[0].start * 1000).getDay(), 1);
assert.equal(
  P.weekly(
    [
      { t: monday, geEarned: null },
      { t: monday + 86400, geEarned: 500 },
    ],
    monday,
    monday + 86400,
    (s) => s.geEarned,
  )[0].value,
  null,
  "unknown GE baseline is not zero income",
);
const large = Array.from({ length: 5000 }, (_, i) => ({
  ...base,
  t: 100 + i * 60,
  events: i === 2222 ? [{ type: "pe" }] : [],
}));
assert.ok(P.thin(large).some((s) => s.t === large[2222].t));
assert.ok(P.thin(large).length < 3000);
const raw = JSON.parse(readFileSync("test/fixtures/pov.json", "utf8"));
raw.eiUserId = "EI0000000000000001";
raw.game.goldenEggsEarned = 1234;
raw.game.goldenEggsSpent = 234;
const snapshot = restoreSnapshot(progressSnapshot(raw, raw.eiUserId));
const projection = P.fromSnapshot(snapshot);
assert.deepEqual(projection.te, [...snapshot.virtue.lockedByEgg]);
assert.equal(projection.geEarned, 1234);
assert.equal(projection.povShifts, snapshot.virtue.shiftCount);
assert.equal(P.fromSnapshot({ ...snapshot, virtue: null }).povShifts, null);
assert.equal(projection.geSpent, 234);
const old = P.fromSnapshot({
  ...snapshot,
  geEarned: undefined,
  geSpent: undefined,
});
assert.equal(old.geEarned, null);
assert.equal(old.geSpent, null);
const demo = progressDemo();
assert.ok(demo.length > 240);
for (const s of demo) assert.ok(Number.isFinite(s.eb));
assert.ok(demo.some((s) => s.events.some((e) => e.type === "legendary")));
// Endpoint projects only the requested player's chart fields; imports/demo never write.
const { db, sql } = testDatabase();
for (const eid of [raw.eiUserId, "EI0000000000000002"]) {
  sql
    .prepare(
      "INSERT INTO player_accounts(eid,created_at,updated_at) VALUES (?,0,0)",
    )
    .run(eid);
  const sample = {
    ...raw,
    eiUserId: eid,
    approxTime: 100.75,
    privateFixture: "must never leave server",
  };
  assert.equal((await saveProgress(db, sample, eid)).status, "saved");
}
const worker = (await import("./helpers/worker.mjs")).default;
const request = (body) =>
  new Request("https://example.test/api/progress", {
    method: "POST",
    body: JSON.stringify(body),
  });
let response = await worker.fetch(request({ eid: raw.eiUserId }), { DB: db });
assert.equal(response.status, 200);
assert.equal(response.headers.get("cache-control"), "no-store");
let body = await response.json();
assert.equal(body.snapshots.length, 1);
assert.equal(body.snapshots[0].t, 100);
assert.equal(body.snapshots[0].povShifts, snapshot.virtue.shiftCount);
assert.deepEqual(body.snapshots[0], { ...projection, t: 100, v: 2 });
assert.ok(!JSON.stringify(body).includes("privateFixture"));
assert.ok(!JSON.stringify(body).includes("EI0000000000000002"));
response = await worker.fetch(request({ eid: raw.eiUserId, before: 100 }), {
  DB: db,
});
assert.equal((await response.json()).snapshots.length, 0);
assert.equal(
  (await worker.fetch(request({ eid: "invalid" }), { DB: db })).status,
  400,
);
assert.equal(
  (await worker.fetch(request({ eid: raw.eiUserId, before: -1 }), { DB: db }))
    .status,
  400,
);
assert.equal(
  (
    await worker.fetch(new Request("https://example.test/api/progress"), {
      DB: db,
    })
  ).status,
  405,
);
// Full pages use the final save timestamp as an exclusive keyset cursor.
const insert = sql.prepare(
  `INSERT INTO progress_snapshots(account_id,saved_at,base_eb,soul_eggs,prophecy_eggs,truth_eggs,golden_eggs,prestiges,is_home_only,inv_common,inv_rare,inv_epic,legendaries)
   SELECT id,?,1,1,1,1,1,1,0,3,2,1,? FROM player_accounts WHERE eid=?`,
);
const maps = new Map([
  [101, '{"21:3":2}'],
  [400, "{}"],
  [450, '{"4:3":1,"8:2":2}'],
]);
for (let i = 101; i <= 601; i++)
  insert.run(i, maps.get(i) ?? null, raw.eiUserId);
insert.run(351, '{"7:3":99}', "EI0000000000000002");
response = await worker.fetch(request({ eid: raw.eiUserId }), { DB: db });
body = await response.json();
assert.equal(body.snapshots.length, 250);
assert.equal(body.nextCursor, 352);
assert.deepEqual(body.snapshots.at(-1).legendaryMap, { "21:3": 2 });
assert.equal(body.snapshots.at(-1).artifacts, 8);
assert.deepEqual(body.snapshots.find((s) => s.t === 400).legendaryMap, {});
assert.equal(body.snapshots.find((s) => s.t === 449).legendary, 0);
assert.equal(body.snapshots[0].legendary, 3);
assert.equal(body.snapshots[0].t4l, 1);
assert.equal(body.snapshots[0].artifacts, 9);
for (const cursor of [102, null]) {
  response = await worker.fetch(
    request({ eid: raw.eiUserId, before: body.nextCursor }),
    { DB: db },
  );
  body = await response.json();
  assert.equal(body.nextCursor, cursor);
  assert.deepEqual(body.snapshots[0].legendaryMap, { "21:3": 2 });
}
assert.deepEqual(
  body.snapshots.map((s) => s.t),
  [101, 100],
);
assert.equal(body.nextCursor, null);
// Exclusive lower cursor serves only new rows, including paged refreshes.
response = await worker.fetch(request({ eid: raw.eiUserId, after: 600 }), {
  DB: db,
});
body = await response.json();
assert.deepEqual(
  body.snapshots.map((s) => s.t),
  [601],
);
assert.deepEqual(body.snapshots[0].legendaryMap, { "4:3": 1, "8:2": 2 });
assert.equal(
  (await worker.fetch(request({ eid: raw.eiUserId, after: -1 }), { DB: db }))
    .status,
  400,
);
const client = createProgressClient((path, options) =>
  worker.fetch(new Request("https://example.test" + path, options), { DB: db }),
);
const times = (observations) => observations.map((p) => p.t);
assert.deepEqual(
  times(await client.load(raw.eiUserId)),
  Array.from({ length: 502 }, (_, i) => 100 + i),
);
for (let i = 602; i <= 852; i++) insert.run(i, null, raw.eiUserId);
assert.deepEqual(
  times(await client.load(raw.eiUserId)),
  Array.from({ length: 753 }, (_, i) => 100 + i),
);
assert.throws(
  () => sql.exec("UPDATE progress_snapshots SET legendaries='invalid-json'"),
  /CHECK constraint/,
);
sql.close();
console.log(
  "Progress passes identical runs, derived milestones, role names, claimed TE-only projection, weekly buckets, sparse GE history, thinning, demo generation and per-ID API isolation.",
);
