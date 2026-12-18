import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeCoop, field, varint } from "../src/server/protocol.js";
import { normalize } from "../src/domain/profile.js";
import { farmStats, farmContext } from "../src/domain/farm.js";
const double = (key, value) => {
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setFloat64(0, value, true);
  return [...varint(key * 8 + 1), ...bytes];
};
const member = (id, history) =>
  field(4, [
    ...field(1, id),
    ...history.flatMap(([bonus, timestamp]) =>
      field(13, [...double(1, 1 + bonus), ...double(3, timestamp)]),
    ),
  ]);
const coop = new Uint8Array([
  ...field(1, "buff-regression"),
  ...field(3, "sample"),
  ...member("own", [[0.08, 9000]]),
  ...member("one", [
    [0.13, 13000],
    [0, 8000],
    [0.13, 7900],
  ]),
  ...member("two", [[0.13, 2700]]),
  ...member("three", []),
  ...member("four", [
    [0.12, 12800],
    [0.12, 12700],
    [0.08, 12600],
    [0, 12500],
    [0.08, 12400],
  ]),
  ...member("five", [[0.08, 6700]]),
]);
const near = (a, b) =>
  assert.ok(Math.abs(a - b) <= Math.abs(b) * 1e-12, `${a} ≈ ${b}`);
test("co-op histories use their final entry when timestamps are elapsed ages", () => {
  const identified = decodeCoop(coop, ["own"]);
  near(identified.teamLayingMultiplier, 1.42);
  assert.equal(identified.ownBonusExcluded, true);
  const anonymous = decodeCoop(coop, []);
  near(anonymous.teamLayingMultiplier, 1.5);
  assert.equal(anonymous.ownBonusExcluded, false);
});
test("raw co-op histories preserve order with camel and snake case", () => {
  for (const snake of [false, true]) {
    const history = [
      {
        [snake ? "egg_laying_rate" : "eggLayingRate"]: 1.12,
        [snake ? "server_timestamp" : "serverTimestamp"]: 12800,
      },
      {
        [snake ? "egg_laying_rate" : "eggLayingRate"]: 1.08,
        [snake ? "server_timestamp" : "serverTimestamp"]: 12400,
      },
    ];
    const p = farmContext({
      eiUserId: "own",
      farms: [{ farmType: 3, eggType: 5, contractId: "raw" }],
      contracts: {
        currentCoopStatuses: [
          {
            contractIdentifier: "raw",
            contributors: [
              {
                userId: "other",
                [snake ? "buff_history" : "buffHistory"]: history,
              },
            ],
          },
        ],
      },
    });
    near(p.farms[0].teamLay, 1.08);
  }
});
test("contract screenshot production is 8.966 q/h, with the own Deflector excluded once", () => {
  const item = (id, name, level, rarity = 0, stones = []) => ({
    itemId: id,
    quantity: 1,
    artifact: { spec: { name, level, rarity }, stones },
  });
  const stone = { name: 1, level: 1, rarity: 0 };
  for (const ownIds of [["own"], []]) {
    const p = normalize({
      eiUserId: "own",
      game: { epicResearch: [{ id: "epic_egg_laying", level: 20 }] },
      farms: [
        {
          farmType: 3,
          eggType: 5,
          contractId: "buff-regression",
          numChickens: 13335840000,
          commonResearch: [
            ["comfy_nests", 50],
            ["hen_house_ac", 50],
            ["improved_genetics", 30],
            ["time_compress", 20],
            ["timeline_diversion", 50],
            ["relativity_optimization", 10],
          ].map(([id, level]) => ({ id, level })),
          habs: [18],
          vehicles: [11],
          trainLength: [10],
        },
      ],
      artifactsDb: {
        inventoryItems: [
          item("deflector", 26, 1),
          item("metronome", 24, 2, 1, [stone]),
          item("chalice", 9, 1, 2, [stone, stone]),
        ],
        activeArtifactSets: [
          {
            slots: ["deflector", "metronome", "chalice"].map((itemId) => ({
              itemId,
              occupied: true,
            })),
          },
        ],
      },
      contracts: { currentCoopStatuses: [decodeCoop(coop, ownIds)] },
    });
    p.collectibles[4] = 1.03 * 1.05;
    const farm = p.farms[0];
    near(farm.teamLay, 1.42);
    const rate = farmStats(farm, p).laying * 60;
    near(rate, 8.965935207112462e15);
    assert.equal((rate / 1e15).toFixed(3), "8.966");
    const old = farmStats({ ...farm, teamLay: 1.46 }, p).laying * 60;
    near(old / rate - 1, 0.04 / 1.42);
  }
});
