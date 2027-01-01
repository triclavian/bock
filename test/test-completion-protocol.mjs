import { int as v, dbl as double } from "./helpers/wire.mjs";
import assert from "node:assert/strict";
import { normalize } from "../src/domain/index.js";
import { decodeBackup, field } from "../src/server/protocol.js";
const mission = (id, type, status, duration, level) => [
  ...field(7, id),
  ...v(1, 1),
  ...v(14, type),
  ...v(2, status),
  ...v(3, duration),
  ...v(12, level),
];
const game = [
  ...field(19, [5, 4, 3]),
  ...v(19, 2),
  ...field(9, [...field(1, "afx_mission_time"), ...v(2, 60)]),
  ...field(9, [...field(1, "afx_mission_capacity"), ...v(2, 10)]),
];
const db = [
  ...field(5, mission("done", 0, 25, 2, 1)),
  ...field(4, mission("done", 0, 25, 2, 1)),
  ...field(4, [
    ...mission("flight", 0, 10, 1, 1),
    ...double(5, 7200),
    ...double(8, 1799996400),
    ...v(9, 26),
    ...v(13, 0),
  ]),
  ...field(4, mission("flight", 0, 10, 1, 1)),
  ...field(4, [...mission("virtue-flight", 1, 10, 2, 1), ...double(6, 600)]),
  ...field(5, [...mission("virtue", 1, 25, 2, 1), ...v(13, 10000)]),
  ...field(5, mission("aborted", 0, 30, 2, 2)),
  ...field(4, mission("fuel", 0, 0, 2, 2)),
];
const backup = decodeBackup(
  new Uint8Array(
    field(1, [...double(3, 1800000000), ...field(7, game), ...field(15, db)]),
  ),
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
      slots: 1,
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
      slots: 1,
      next: { level: 2, flights: 6, flightSeconds: 36000 },
      maximum: { level: 2, flights: 6, flightSeconds: 36000 },
    },
  },
]);
const proBackup = decodeBackup(
  new Uint8Array(
    field(1, [
      ...double(3, 1800000000),
      ...field(7, [...game, ...v(8, 1)]),
      ...field(15, db),
    ]),
  ),
);
const proFlight = normalize(proBackup).shipFlights[1];
assert.deepEqual(proFlight.milestones, {
  stars: 1,
  max: 2,
  slots: 3,
  next: { level: 2, flights: 6, flightSeconds: 7200 },
  maximum: { level: 2, flights: 6, flightSeconds: 7200 },
});
const returnedBackup = decodeBackup(
  new Uint8Array(
    field(1, [
      ...field(
        15,
        field(4, [...mission("returned", 1, 15, 0, 0), ...v(13, 17)]),
      ),
    ]),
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
  field(5, [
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
    field(1, [
      ...double(3, 1800000000),
      ...field(7, game),
      ...field(15, historicalFlights),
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
