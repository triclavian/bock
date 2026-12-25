import assert from "node:assert/strict";
import { normalize } from "../src/domain/index.js";
import { decodeBackup } from "../src/server/protocol.js";
const vi = (n) => {
  const out = [];
  do {
    let b = n & 127;
    n = Math.floor(n / 128);
    if (n) b |= 128;
    out.push(b);
  } while (n);
  return out;
};
const v = (k, n) => [...vi(k * 8), ...vi(n)],
  f = (k, b) => [...vi(k * 8 + 2), ...vi(b.length), ...b],
  str = (k, s) => f(k, [...new TextEncoder().encode(s)]);
const double = (key, value) => {
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setFloat64(0, value, true);
  return [...vi(key * 8 + 1), ...bytes];
};
const mission = (id, type, status, duration, level) => [
  ...str(7, id),
  ...v(1, 1),
  ...v(14, type),
  ...v(2, status),
  ...v(3, duration),
  ...v(12, level),
];
const game = [
  ...f(19, [5, 4, 3]),
  ...v(19, 2),
  ...f(9, [...str(1, "afx_mission_time"), ...v(2, 60)]),
  ...f(9, [...str(1, "afx_mission_capacity"), ...v(2, 10)]),
];
const db = [
  ...f(5, mission("done", 0, 25, 2, 1)),
  ...f(4, mission("done", 0, 25, 2, 1)),
  ...f(4, [
    ...mission("flight", 0, 10, 1, 1),
    ...double(5, 7200),
    ...double(8, 1799996400),
    ...v(9, 26),
    ...v(13, 0),
  ]),
  ...f(4, mission("flight", 0, 10, 1, 1)),
  ...f(4, [...mission("virtue-flight", 1, 10, 2, 1), ...double(6, 600)]),
  ...f(5, [...mission("virtue", 1, 25, 2, 1), ...v(13, 10000)]),
  ...f(5, mission("aborted", 0, 30, 2, 2)),
  ...f(4, mission("fuel", 0, 0, 2, 2)),
];
const backup = decodeBackup(
  new Uint8Array(f(1, [...double(3, 1800000000), ...f(7, game), ...f(15, db)])),
);
assert.deepEqual(Array.from(backup.game.eggMedalLevel), [5, 4, 3, 2]);
assert.equal(backup.game.epicResearch[0].level, 60);
assert.equal(backup.artifactsDb.missionProgress.length, 1);
assert.deepEqual(backup.artifactsDb.lootGroups, [
  {
    ship: 1,
    durationType: 2,
    level: 1,
    capacity: null,
    target: null,
    count: 2,
  },
]);
const ship = backup.artifactsDb.missionProgress[0];
assert.equal(ship.ship, 1);
assert.equal(ship.points, 3.2);
assert.equal(ship.level, 1);
assert.equal("identifier" in ship, false);
const p = normalize(backup);
assert.deepEqual(p.shipFlights, [
  {
    name: "Chicken Nine",
    voyage: "Extended",
    target: null,
    returned: false,
    virtue: true,
    returnsAt: 1800000600,
    durationSeconds: null,
    launchStars: 1,
    zeroG: 10,
    normalCapacity: 15,
    artifacts: null,
    milestones: {
      stars: 1,
      max: 2,
      next: { level: 2, flights: 4, flightSeconds: null },
      maximum: { level: 2, flights: 4, flightSeconds: null },
    },
  },
  {
    name: "Chicken Nine",
    voyage: "Standard",
    target: "Lunar totem",
    returned: false,
    virtue: false,
    returnsAt: 1800003600,
    durationSeconds: 7200,
    launchStars: 1,
    zeroG: 10,
    normalCapacity: 13,
    artifacts: 26,
    milestones: {
      stars: 1,
      max: 2,
      next: { level: 2, flights: 6, flightSeconds: 43200 },
      maximum: { level: 2, flights: 6, flightSeconds: 43200 },
    },
  },
]);
const returnedBackup = decodeBackup(
  new Uint8Array(
    f(1, [...f(15, f(4, [...mission("returned", 1, 15, 0, 0), ...v(13, 17)]))]),
  ),
);
const [returned] = normalize(returnedBackup).shipFlights;
assert.equal(returned.returned, true);
assert.equal(returned.target, "Gold meteorite");
assert.equal(returned.returnsAt, null);
assert.ok(backup.artifactsDb.missionInfos.every((m) => !("identifier" in m)));
assert.equal(p.completion.rows.find((r) => r.key === "trophies").done, 14);
assert.equal(p.completion.rows.find((r) => r.key === "ships").done, 1);
assert.ok(p.completion.score > 0);
console.log(
  "Completion protobuf checks pass: packed/unpacked trophies, current research caps, anonymous ship aggregates, mission deduplication, home-only stars, and excluding fueled/aborted missions.",
);

// Missing targets can occur on modern missions too. Do not combine them
// with pre-targeting flights that otherwise have the same group key.
const historicalFlights = [
  [Date.UTC(2022, 4, 1), null],
  [Date.UTC(2026, 4, 1), null],
  [Date.UTC(2022, 4, 1), 10000],
  [null, null],
].flatMap(([date, target]) =>
  f(5, [
    ...v(1, 9),
    ...v(2, 25),
    ...v(3, 2),
    ...v(12, 7),
    ...(date === null ? [] : double(8, date / 1000)),
    ...(target === null ? [] : v(13, target)),
  ]),
);
const history = decodeBackup(
  new Uint8Array(
    f(1, [
      ...double(3, 1800000000),
      ...f(7, game),
      ...f(15, historicalFlights),
    ]),
  ),
);
assert.deepEqual(
  history.artifactsDb.lootGroups.map((g) => [!!g.legacy, !!g.pre, g.count]),
  [
    [true, false, 1],
    [false, false, 2],
    [false, true, 1],
  ],
);
