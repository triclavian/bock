import { restoreSnapshot } from "../src/server/history.js";
import assert from "node:assert/strict";
import worker from "./helpers/worker.mjs";
import { testDatabase } from "./helpers/sqlite-db.mjs";
import { normalize } from "../src/domain/index.js";
import { progressAdvice } from "../src/ui/progress-advice.js";
import { enrichBackup } from "../src/server/upstream.js";
const vi = (n) => {
  let a = [];
  do {
    let b = n & 127;
    n = Math.floor(n / 128);
    if (n) b |= 128;
    a.push(b);
  } while (n);
  return a;
};
const v = (k, n) => [...vi(k * 8), ...vi(n)];
const f = (k, b) => [...vi(k * 8 + 2), ...vi(b.length), ...b];
const s = (k, str) => f(k, [...new TextEncoder().encode(str)]);
const d = (k, n) => {
  const b = new ArrayBuffer(8);
  new DataView(b).setFloat64(0, n, true);
  return [...vi(k * 8 + 1), ...new Uint8Array(b)];
};
const spec = (id, level, rarity) => [
  ...v(1, id),
  ...v(2, level),
  ...v(3, rarity),
];
const complete = [...f(1, spec(6, 3, 2)), ...f(2, spec(34, 2, 0))];
const item = [...v(1, 123), ...f(2, complete), ...d(3, 1)];
const game = [
  ...v(8, 1),
  ...v(23, 85),
  ...d(34, 2.4e17),
  ...f(9, [...s(1, "prophecy_bonus"), ...v(2, 5)]),
  ...f(9, [...s(1, "soul_eggs"), ...v(2, 140)]),
];
const farm = [
  ...v(1, 18),
  ...v(19, 2),
  ...v(6, 100),
  ...f(12, [...vi(0), ...vi(19), ...vi(19), ...vi(19)]),
  ...v(17, 0),
  ...v(21, 1),
  ...f(18, [...s(1, "comfy_nests"), ...v(2, 2)]),
];
const activeSet = f(11, f(1, [...v(1, 1), ...v(2, 123)]));
const coop = [
  ...s(1, "contract-test"),
  ...v(17, 5),
  ...f(4, [
    ...s(1, "EI0000000000000000"),
    ...f(13, [...d(1, 1.5), ...d(3, 2)]),
  ]),
  ...f(4, [...s(1, "teammate"), ...f(13, [...d(1, 2), ...d(3, 2)])]),
];
const backup = [
  ...f(29, [...f(3, [...vi(10), ...vi(20)]), ...v(3, 3)]),
  ...s(18, "EI0000000000000000"),
  ...f(13, f(4, coop)),
  ...s(2, "Protocol test"),
  ...d(3, 1792792800),
  ...f(7, game),
  ...f(15, [...f(1, item), ...activeSet]),
  ...f(12, farm),
  ...s(999, "unknown forward-compatible field"),
];
const response = Buffer.from(f(1, backup)).toString("base64");
const original = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  assert.equal(url, "https://www.auxbrain.com/ei/bot_first_contact");
  assert.equal(init.method, "POST");
  const bytes = Buffer.from(
    new URLSearchParams(init.body).get("data"),
    "base64",
  );
  assert.ok(bytes.includes(Buffer.from("EI0000000000000000")));
  assert.ok(bytes.includes(Buffer.from("egg-forge")));
  return new Response(response);
};
try {
  const { db: DB, sql } = testDatabase();
  const res = await worker.fetch(
    new Request("https://example.test/api/profile", {
      method: "POST",
      body: JSON.stringify({ eid: "EI0000000000000000", trackProgress: true }),
    }),
    { DB },
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "no-store");
  const data = await res.json();
  assert.equal(data.progressHistory.status, "saved");
  const persisted = sql
    .prepare(
      "SELECT p.*,a.eid FROM progress_snapshots p JOIN player_accounts a ON a.id=p.account_id",
    )
    .get();
  assert.equal(persisted.eid, "EI0000000000000000");
  const history = restoreSnapshot(persisted);
  assert.equal(history.se, 2.4e17);
  assert.equal(history.te, 33);
  assert.equal(history.savedAt, 1792792800);
  assert.equal(data.contracts.currentCoopStatuses[0].teamLayingMultiplier, 2);
  assert.equal(data.contracts.currentCoopStatuses[0].contributors.length, 1);
  const p = normalize(data);
  assert.equal(p.name, "Protocol test");
  assert.equal(p.te, 33);
  assert.equal(
    normalize({ ...data, virtue: { eov_earned: [2, 4, 8] } }).te,
    14,
  );
  assert.equal(p.pe, 85);
  assert.equal(p.se, 2.4e17);
  assert.equal(p.slots, 4);
  assert.equal(p.items[0].family, "Demeters necklace");
  assert.equal(p.items[0].stones.length, 1);
  assert.equal(p.prophecyBase, 0.1);
  assert.ok(Math.abs(p.soulBase - 1.5) < 1e-12);
  assert.equal(p.farms[0].eggName, "Universe");
  assert.deepEqual(p.farms[0].habs, [0, 19, 19, 19]);
  assert.equal(p.farms[0].equippedIds[0], "123");
  assert.equal(p.farms[0].commonResearch[0].level, 2);
  const favicon = await worker.fetch(
    new Request("https://example.test/favicon.svg"),
  );
  assert.equal(favicon.status, 200);
  assert.match(favicon.headers.get("content-type"), /image\/svg/);
  assert.match(await favicon.text(), /<svg/);
  const asset = await worker.fetch(
    new Request("https://example.test/assets/afx_demeters_necklace_4.png"),
  );
  assert.equal(asset.status, 200);
  assert.equal(asset.headers.get("content-type"), "image/png");
  assert.equal(
    Buffer.from(await asset.arrayBuffer())
      .subarray(0, 8)
      .toString("hex"),
    "89504e470d0a1a0a",
  );
  console.log(
    "Successful backup protocol fixture, unknown field handling, research, sockets and inventory decode pass.",
  );
} finally {
  globalThis.fetch = original;
}

// Backups can omit both Contract and current_coop_statuses. Recover them
// through the read-only endpoints, including compressed authenticated messages.
const contractId = "fixture-contract-rules";
const local = [
  ...s(24, contractId),
  ...s(2, "FIXTURE-COOP"),
  ...d(3, 1792792800),
  ...v(18, 5),
];
// Use a fresh farm message: protobuf scalar decoding uses the first occurrence.
const fixtureFarm = [
  ...v(1, 9),
  ...v(19, 3),
  ...s(20, contractId),
  ...v(6, 1000),
  ...v(12, 18),
  ...v(17, 0),
];
const omitted = [
  ...s(18, "EI0000000000000000"),
  ...f(13, [
    ...f(1, local),
    ...f(2, d(23, 1e10)),
    ...f(10, [...s(1, "firework"), ...d(2, 1e10)]),
    ...f(5, f(17, [...s(1, "flame-retardant"), ...d(2, 1e9)])),
  ]),
  ...f(12, fixtureFarm),
];
const definition = [
  ...s(1, contractId),
  ...s(9, "Contract rules fixture"),
  ...d(17, 1792700000),
  ...f(20, [
    ...v(1, 5),
    ...f(2, d(2, 1e18)),
    ...f(3, [...v(1, 4), ...d(2, 2)]),
  ]),
];
const liveCoop = [
  ...d(2, 1e16),
  ...d(5, 86400),
  ...s(1, contractId),
  ...s(3, "fixture-coop"),
  ...v(17, 5),
  ...f(4, [
    ...s(1, "EI0000000000000000"),
    ...f(13, [...d(1, 1.5), ...d(3, 2)]),
  ]),
  ...f(4, [
    ...s(1, "private-teammate"),
    ...f(13, [...d(1, 1.1), ...d(3, 1)]),
    ...f(13, [...d(1, 1.25), ...d(3, 2)]),
  ]),
];
const { deflateSync } = await import("node:zlib");
const wrapped = (bytes) =>
  Buffer.from([
    ...f(1, [...deflateSync(Uint8Array.from(bytes))]),
    ...v(4, 1),
  ]).toString("base64");
let coopPayload = liveCoop;
let backupPayload = omitted;
const calls = [];
globalThis.fetch = async (url, init) => {
  calls.push(url);
  if (url.endsWith("/periodicals/data/contracts.json")) {
    // A retired release may use a different egg from its later reissue.
    const contract = (egg, day) => ({
      proto: Buffer.from([
        ...s(1, "archived-egg-fixture"),
        ...v(2, 200),
        ...s(25, egg),
        ...d(17, day),
      ]).toString("base64"),
    });
    return Response.json([
      contract("chocolate", 1792700000),
      contract("firework", 1792800000),
    ]);
  }
  const request = Buffer.from(
    new URLSearchParams(init.body).get("data"),
    "base64",
  );
  if (url.endsWith("bot_first_contact"))
    return new Response(Buffer.from(f(1, backupPayload)).toString("base64"));
  if (url.endsWith("get_periodicals"))
    assert.ok(request.includes(Buffer.from("EI0000000000000000")));
  else {
    assert.ok(!request.includes(Buffer.from("EI0000000000000000")));
    const readers = request.toString("latin1").match(/EI\d{16}/g);
    assert.equal(readers.length, 2);
    assert.equal(new Set(readers).size, 1);
    assert.ok(!request.includes(Buffer.from("FIXTURE-COOP")));
  }
  if (url.endsWith("get_periodicals")) {
    assert.equal(request[0], 98, "rinfo is field 12");
    return new Response(
      wrapped([
        ...f(3, f(1, definition)),
        ...f(7, f(17, [...s(1, "lithium"), ...d(2, 1e8)])),
      ]),
    );
  }
  assert.ok(url.endsWith("coop_status_bot"));
  assert.ok(request.includes(Buffer.from("fixture-coop")));
  return new Response(wrapped(coopPayload));
};
try {
  const historyWrites = [];
  const { db: historyDb } = testDatabase();
  const gameResponse = await worker.fetch(
    new Request("https://example.test/api/profile", {
      method: "POST",
      body: JSON.stringify({ eid: "EI0000000000000000", trackProgress: true }),
    }),
    {
      DB: {
        prepare(query) {
          const statement = historyDb.prepare(query);
          const bind = statement.bind;
          statement.bind = (...args) => {
            historyWrites.push({ query, args });
            return bind(...args);
          };
          return statement;
        },
      },
    },
  );
  assert.equal(gameResponse.status, 200);
  const data = await gameResponse.json(),
    p = normalize(data),
    cf = p.farms[0];
  const completion = p.completion.rows.find(
    (row) => row.key === "colleggtibles",
  );
  assert.equal(completion.known, false);
  assert.equal(completion.done, 1);
  assert.ok(completion.remaining.includes("Flame Retardant: tier 3 / 4"));
  assert.ok(completion.remaining.includes("Lithium: tier 2 / 4"));
  assert.ok(completion.remaining.includes("Wood: tier unknown"));
  const advice = progressAdvice(p, []);
  assert.match(advice, /- Firework: tier 4\/4/);
  assert.match(advice, /- Flame Retardant: tier 3\/4/);
  assert.match(advice, /- Lithium: tier 2\/4/);
  assert.match(advice, /- Wood: unknown/);
  assert.equal(p.collectibles[1], 1.05);
  assert.equal(p.collectibles[8], 0.88);
  assert.equal(p.collectibles[7], 0.96);
  assert.ok(!JSON.stringify(historyWrites).includes("private-teammate"));
  assert.equal(cf.teamKnown, true);
  assert.equal(cf.rulesKnown, true);
  assert.equal(cf.teamLay, 1.25);
  assert.equal(cf.modifiers[0].value, 2);
  assert.equal(data.contracts.contracts[0].coopIdentifier, "FIXTURE-COOP");
  assert.equal(data.contracts.contracts[0].timeAccepted, 1792792800);
  assert.ok(
    !JSON.stringify(data).includes("private-teammate"),
    "only aggregate teammate bonuses leave the server",
  );
  assert.equal(calls.length, 3);
  const archiveOnly = await enrichBackup(
    {
      farms: [],
      artifactsDb: {},
      contracts: { contracts: [], archive: [{ maxFarmSizeReached: 1e10 }] },
    },
    "EI0000000000000000",
  );
  assert.match(
    progressAdvice(normalize(archiveOnly), []),
    /- Lithium: tier 2\/4/,
  );
  const archivedEgg = await enrichBackup(
    {
      farms: [],
      artifactsDb: {},
      contracts: {
        contracts: [],
        archive: [
          {
            contractIdentifier: "archived-egg-fixture",
            timeAccepted: 1792750000,
            maxFarmSizeReached: 1e10,
          },
        ],
      },
    },
    "EI0000000000000000",
  );
  const byEgg = Object.fromEntries(
    normalize(archivedEgg).completion.colleggtibleTiers.map(
      ({ name, tier }) => [name, tier],
    ),
  );
  assert.equal(byEgg.Chocolate, 4);
  assert.equal(byEgg.Firework, 0);
  assert.equal(byEgg.Lithium, 2);
  assert.ok(Object.values(byEgg).every((tier) => tier !== null));
  // A populated name and goals must not prevent recovery of missing grade rules.
  backupPayload = [
    ...s(18, "EI0000000000000000"),
    ...f(
      13,
      f(1, [
        ...local,
        ...f(1, [
          ...s(1, contractId),
          ...s(9, "Contract rules fixture"),
          ...f(3, d(2, 1e18)),
        ]),
      ]),
    ),
    ...f(12, fixtureFarm),
  ];
  calls.length = 0;
  const partialRulesResponse = await worker.fetch(
    new Request("https://example.test/api/profile", {
      method: "POST",
      body: JSON.stringify({ eid: "EI0000000000000000" }),
    }),
  );
  const partialRulesFarm = normalize(await partialRulesResponse.json())
    .farms[0];
  assert.equal(partialRulesFarm.rulesKnown, true);
  assert.equal(partialRulesFarm.modifiers[0].value, 2);
  assert.ok(calls.some((url) => url.endsWith("get_periodicals")));
  backupPayload = omitted;
  console.log(
    "Missing co-op/rules recovery, grade rules, compressed payloads and teammate privacy pass.",
  );
  // Optional echo fields are often absent; the response still belongs to our request.
  const member = f(4, [
    ...s(1, "private-teammate"),
    ...f(13, [...d(1, 1.25), ...d(3, 2)]),
  ]);
  for (const echo of [[], s(3, "FIXTURE-COOP")]) {
    coopPayload = [...echo, ...v(17, 5), ...member];
    const sparse = await worker.fetch(
      new Request("https://example.test/api/profile", {
        method: "POST",
        body: JSON.stringify({
          eid: "EI0000000000000000",
        }),
      }),
    );
    const recovered = normalize(await sparse.json());
    assert.equal(recovered.farms[0].teamKnown, true);
    assert.equal(recovered.farms[0].teamLay, 1.25);
  }
  coopPayload = [
    ...s(1, "another-contract"),
    ...s(3, "fixture-coop"),
    ...member,
  ];
  const mismatch = await worker.fetch(
    new Request("https://example.test/api/profile", {
      method: "POST",
      body: JSON.stringify({ eid: "EI0000000000000000" }),
    }),
  );
  assert.equal(
    normalize(await mismatch.json()).farms[0].teamKnown,
    false,
    "conflicting response IDs remain rejected",
  );
  console.log(
    "Optional co-op echo fields and casing recover correctly; conflicting IDs are rejected.",
  );
  // A failed live lookup must preserve an embedded snapshot, rather than fabricate certainty.
  globalThis.fetch = async (url) => {
    if (url.endsWith("bot_first_contact"))
      return new Response(Buffer.from(f(1, omitted)).toString("base64"));
    throw Error("Fixture offline");
  };
  const fallback = await worker.fetch(
    new Request("https://example.test/api/profile", {
      method: "POST",
      body: JSON.stringify({ eid: "EI0000000000000000" }),
    }),
  );
  assert.equal(fallback.status, 200);
  const fp = normalize(await fallback.json());
  assert.equal(fp.farms[0].teamKnown, false);
  assert.equal(fp.farms[0].rulesKnown, false);
  globalThis.fetch = async (url) => {
    if (url.endsWith("bot_first_contact"))
      return new Response(Buffer.from(f(1, omitted)).toString("base64"));
    if (url.endsWith("/periodicals/data/contracts.json"))
      return Response.json([
        { proto: Buffer.from(definition).toString("base64") },
      ]);
    if (url.endsWith("/periodicals/data/customeggs.json"))
      return Response.json([]);
    return new Response("Forbidden", { status: 403 });
  };
  const denied = await worker.fetch(
    new Request("https://example.test/api/profile", {
      method: "POST",
      body: JSON.stringify({ eid: "EI0000000000000000" }),
    }),
  );
  assert.equal(denied.status, 200);
  const deniedData = await denied.json();
  assert.equal(deniedData.contracts.coopLookupErrors[0].code, "HTTP_403");
  assert.equal(normalize(deniedData).farms[0].teamError, "HTTP_403");
  assert.equal(
    normalize(deniedData).farms[0].rulesKnown,
    true,
    "public archive recovers contract rules when the live game lookup is denied",
  );
  console.log(
    "Optional lookup failures retain a usable backup and honest unknown state.",
  );
} finally {
  globalThis.fetch = original;
}

// Opt-in community routing mirrors the tracker; synthetic ID only, no network.
const relayCalls = [];
globalThis.fetch = async (url, init) => {
  relayCalls.push(url);
  if (url === "https://www.auxbrain.com/ei/bot_first_contact")
    return new Response(Buffer.from(f(1, omitted)).toString("base64"));
  const bytes = Buffer.from(
    new URLSearchParams(init.body).get("data"),
    "base64",
  );
  if (url.includes("get_contracts_info"))
    assert.ok(bytes.includes(Buffer.from("EI0000000000000000")));
  else assert.ok(!bytes.includes(Buffer.from("EI0000000000000000")));
  if (
    url ===
    "https://egg-forwarder.carpet.workers.dev/?url=https://www.auxbrain.com/ei/coop_status_bot"
  )
    return new Response(wrapped(liveCoop));
  assert.equal(
    url,
    "https://egg-auth-worker.carpet.workers.dev/ei_ctx/get_contracts_info",
  );
  assert.ok(bytes.includes(Buffer.from(contractId)));
  return new Response(wrapped(f(1, definition)));
};
try {
  const result = await worker.fetch(
    new Request("https://example.test/api/profile", {
      method: "POST",
      body: JSON.stringify({
        eid: "EI0000000000000000",
        communityContracts: true,
      }),
    }),
  );
  assert.equal(result.status, 200);
  const b = await result.json();
  assert.equal(b.contracts.apiSource, "community");
  assert.equal(b.contracts.coopLookupErrors.length, 0);
  const p = normalize(b);
  assert.equal(p.farms[0].teamKnown, true);
  assert.equal(p.farms[0].rulesKnown, true);
  assert.equal(p.farms[0].teamLay, 1.25);
  assert.equal(relayCalls.length, 3);
  console.log(
    "Community contract routing is opt-in and resolves synthetic co-op bonuses and grade rules.",
  );
} finally {
  globalThis.fetch = original;
}

// Virtue uses a separate inventory and packed/unpacked double arrays.
const virtueProgress = [
  ...v(1, 120),
  ...v(2, 1),
  ...f(3, [2, 1, 0, 0, 0]),
  ...f(4, [...d(1, 7e10).slice(1), ...d(1, 1e9).slice(1)]),
  ...d(4, 5e7),
];
const virtueInventory = [
  ...f(1, item),
  ...f(13, f(1, [...v(1, 1), ...v(2, 123)])),
];
const virtueBackup = [
  ...s(18, "EI0000000000000000"),
  ...f(7, game),
  ...f(29, virtueProgress),
  ...f(12, [...v(1, 50), ...v(19, 2), ...v(6, 100), ...v(12, 0), ...v(17, 0)]),
  ...f(15, [...f(1, item), ...f(15, virtueInventory)]),
];
globalThis.fetch = async (url) => {
  assert.equal(url, "https://www.auxbrain.com/ei/bot_first_contact");
  return new Response(Buffer.from(f(1, virtueBackup)).toString("base64"));
};
try {
  const r = await worker.fetch(
    new Request("https://example.test/api/profile", {
      method: "POST",
      body: JSON.stringify({ eid: "EI0000000000000000" }),
    }),
  );
  const b = await r.json(),
    p = normalize(b);
  assert.equal(b.virtue.shiftCount, 120);
  assert.equal(b.virtue.resets, 1);
  assert.deepEqual(b.virtue.eggsDelivered, [7e10, 1e9, 5e7]);
  assert.deepEqual(
    p.items.map((a) => a.uid),
    ["123", "v:123"],
  );
  assert.deepEqual(p.farms[0].equippedIds, ["v:123"]);
  console.log(
    "Virtue protobuf progress, inventories, active equipment and packed doubles decode correctly.",
  );
} finally {
  globalThis.fetch = original;
}

// Completed missions route into legacy (<Jun 2023 ext Henerprise), pre (<Mar 14, 2025 return),
// and post (>=Mar 14, 2025 return or undated) lootGroups.
const missionMsg = ({
  ship,
  status = 25,
  durationType = 2,
  durationSeconds,
  uid,
  start,
  capacity = 200,
  level = 5,
  target,
}) => [
  ...v(1, ship),
  ...v(2, status),
  ...v(3, durationType),
  ...(durationSeconds != null ? d(5, durationSeconds) : []),
  ...s(7, uid),
  ...(start != null ? d(8, start) : []),
  ...v(9, capacity),
  ...v(12, level),
  ...(target != null ? v(13, target) : []),
];
const crossover = Date.UTC(2025, 2, 14) / 1000;
const regimeMissions = [
  // Pre-June 2023 untargeted extended Henerprise -> legacy only
  missionMsg({
    ship: 9,
    uid: "m-legacy",
    start: Date.UTC(2023, 4, 1) / 1000,
    durationSeconds: 172800,
  }),
  // Returns 1s before crossover -> pre
  missionMsg({
    ship: 10,
    uid: "m-pre",
    start: crossover - 164161,
    durationSeconds: 164160,
    target: 10000,
  }),
  // Launches Mar 12, 2025 (~45.6h return cycle) -> returns on Mar 14 -> post
  missionMsg({
    ship: 10,
    uid: "m-post-boundary",
    start: crossover - 164160,
    durationSeconds: 164160,
    target: 10000,
  }),
  // Undated mission -> post
  missionMsg({ ship: 10, uid: "m-undated", target: 10000 }),
];
const regimeBackup = [
  ...s(18, "EI0000000000000000"),
  ...f(7, game),
  ...f(12, farm),
  ...f(
    15,
    regimeMissions.flatMap((m) => f(5, m)),
  ),
];
globalThis.fetch = async () =>
  new Response(Buffer.from(f(1, regimeBackup)).toString("base64"));
try {
  const r = await worker.fetch(
    new Request("https://example.test/api/profile", {
      method: "POST",
      body: JSON.stringify({ eid: "EI0000000000000000" }),
    }),
  );
  const b = await r.json();
  const groups = b.artifactsDb.lootGroups;
  assert.equal(groups.length, 3);
  const legacyGroup = groups.find((g) => g.legacy);
  const preGroup = groups.find((g) => g.pre);
  const postGroup = groups.find((g) => !g.legacy && !g.pre);
  assert.equal(legacyGroup.ship, 9);
  assert.equal(legacyGroup.pre, undefined);
  assert.equal(legacyGroup.count, 1);
  assert.equal(preGroup.ship, 10);
  assert.equal(preGroup.count, 1);
  assert.equal(postGroup.ship, 10);
  assert.equal(postGroup.count, 2);
  console.log(
    "Mission return-timestamp regime routing (legacy, pre, post, undated) passes.",
  );
} finally {
  globalThis.fetch = original;
}
