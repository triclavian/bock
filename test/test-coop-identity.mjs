import assert from "node:assert/strict";
import {
  decodeBackup,
  decodeCoop,
  field,
  varint,
} from "../src/server/protocol.js";
import { enrichBackup } from "../src/server/upstream.js";
import { farmContext } from "../src/domain/farm.js";
import { normalize } from "../src/domain/profile.js";

const double = (key, value) => {
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setFloat64(0, value, true);
  return [...varint(key * 8 + 1), ...bytes];
};
const member = (id, bonus) =>
  field(4, [
    ...field(1, id),
    ...field(13, [...double(1, 1 + bonus), ...double(3, 1)]),
  ]);
const contractId = "identity-regression",
  coopId = "identity-coop",
  eid = "EI0000000000000000";
const coop = [
  ...field(1, contractId),
  ...field(3, coopId),
  ...member("own-coop-alias", 0.08),
  ...member("other-coop-alias", 0.7),
];
const bytes = new Uint8Array(
  field(1, [
    ...field(18, eid),
    ...field(1, "legacy-id"),
    ...field(13, [
      ...field(1, [
        ...field(1, field(1, contractId)),
        ...field(2, coopId),
        ...field(13, "own-coop-alias"),
      ]),
      ...field(4, coop),
    ]),
  ]),
);
const backup = decodeBackup(bytes);
assert.equal(backup.contracts.contracts[0].coopUserId, "own-coop-alias");
const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} ≈ ${expected}`);
const saved = backup.contracts.currentCoopStatuses[0];
near(saved.teamLayingMultiplier, 1.7);
assert.deepEqual(
  saved.contributors.map((m) => m.userId),
  ["own-coop-alias"],
);
assert.ok(!JSON.stringify(saved).includes("other-coop-alias"));
assert.equal(saved.ownBonusExcluded, true);

// Public responses can replace both account identifiers with opaque values.
// The saved equipped Deflector supplies the outgoing bonus in that case.
const anonymous = decodeCoop(new Uint8Array(coop), [eid]);
assert.equal(anonymous.ownBonusExcluded, false);
near(anonymous.teamLayingMultiplier, 1.78);
const anonymousBackup = {
  ...backup,
  farms: [{ farmType: 3, eggType: 18, contractId }],
  artifactsDb: {
    inventoryItems: [
      {
        itemId: "deflector",
        quantity: 1,
        artifact: { spec: { name: 26, level: 1, rarity: 0 } },
      },
    ],
    activeArtifactSets: [{ slots: [{ occupied: true, itemId: "deflector" }] }],
  },
  contracts: { ...backup.contracts, currentCoopStatuses: [anonymous] },
};
near(normalize(anonymousBackup).farms[0].teamLay, 1.7);
anonymousBackup.contracts.currentCoopStatuses = [saved];
near(normalize(anonymousBackup).farms[0].teamLay, 1.7);
anonymousBackup.contracts.currentCoopStatuses = [anonymous];
anonymousBackup.artifactsDb.activeArtifactSets = [{ slots: [] }];
near(normalize(anonymousBackup).farms[0].teamLay, 1.78);

const uuidMember = [
  ...field(1, "opaque-member-id"),
  ...field(21, "own-coop-alias"),
  ...field(13, double(1, 1.08)),
];
const uuidStatus = decodeCoop(
  new Uint8Array([...field(4, uuidMember), ...member("other", 0.7)]),
  ["own-coop-alias"],
);
assert.equal(uuidStatus.ownBonusExcluded, true);
near(uuidStatus.teamLayingMultiplier, 1.7);

// Raw camel/snake-case imports must also exclude the local contract identity.
for (const alias of [
  { coopUserId: "own-coop-alias" },
  { coop_user_id: "own-coop-alias" },
]) {
  const context = farmContext({
    eiUserId: eid,
    farms: [{ farmType: 3, eggType: 18, contractId }],
    contracts: {
      contracts: [{ contractIdentifier: contractId, ...alias }],
      currentCoopStatuses: [
        {
          contractIdentifier: contractId,
          contributors: [
            {
              userId: "own-coop-alias",
              buffHistory: [{ eggLayingRate: 1.08 }],
            },
            {
              userId: "other-coop-alias",
              buffHistory: [{ eggLayingRate: 1.7 }],
            },
          ],
        },
      ],
    },
  });
  near(context.farms[0].teamLay, 1.7);
}

// Cached wire data is shared, but each caller has a different outgoing bonus.
const originalFetch = globalThis.fetch;
let calls = 0;
globalThis.fetch = async () => {
  calls++;
  return new Response(Buffer.from(field(1, coop)).toString("base64"));
};
try {
  const load = async (coopUserId) => {
    const b = structuredClone(backup);
    b.farms = [{ farmType: 3, contractId }];
    Object.assign(b.contracts.contracts[0], {
      coopUserId,
      contract: {
        identifier: contractId,
        name: "Identity",
        goals: [{ targetAmount: 1 }],
      },
    });
    await enrichBackup(b, eid);
    return b.contracts.currentCoopStatuses[0];
  };
  const own = await load("own-coop-alias");
  const other = await load("other-coop-alias");
  assert.equal(calls, 1);
  near(own.teamLayingMultiplier, 1.7);
  near(other.teamLayingMultiplier, 1.08);
  assert.deepEqual(
    own.contributors.map((m) => m.userId),
    ["own-coop-alias"],
  );
  assert.deepEqual(
    other.contributors.map((m) => m.userId),
    ["other-coop-alias"],
  );
} finally {
  globalThis.fetch = originalFetch;
}
console.log(
  "Co-op aliases survive backup decoding and exclude outgoing Deflector bonuses in snapshots, imports and per-caller cached lookups.",
);
