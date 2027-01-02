import assert from "node:assert/strict";
import { test, mock } from "node:test";
import { readFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { transform } from "esbuild";
import worker from "../build/worker.js";
import {
  createRateLimiter,
  createBackupCache,
} from "../src/server/profile-access.js";
import { readLimited } from "../src/server/http.js";
import { gameMessage, fetchProfileBackup } from "../src/server/upstream.js";
import {
  wire,
  integerId,
  decodeBackup,
  field,
} from "../src/server/protocol.js";
import {
  setTracking,
  trackingSettings,
  removeUnverifiedTracking,
} from "../src/server/tracking.js";
import { demoProfile, optimize, droneStats } from "../src/domain/index.js";
import { pageWithScript, escapeInlineScript } from "../scripts/build.mjs";
import { testDatabase } from "./helpers/sqlite-db.mjs";

test("rate windows, independent keys and a bounded limiter", () => {
  let now = 0;
  const limit = createRateLimiter({ now: () => now, maxKeys: 2 });
  assert.equal(limit("a", 2), 0);
  assert.equal(limit("a", 2), 0);
  assert.equal(limit("a", 2), 60);
  assert.equal(limit("b", 1), 0);
  assert.equal(limit("c", 1), 60);
  now = 60_000;
  assert.equal(limit("c", 1), 0);
  assert.equal(limit("a", 2), 0);
});

test("backup cache coalesces, isolates mutations, expires and never caches failures", async () => {
  let now = 0,
    calls = 0;
  const cache = createBackupCache({
    now: () => now,
    maxEntries: 1,
    maxBytes: 100,
  });
  const load = async () => ({ count: ++calls });
  const [a, b] = await Promise.all([cache("a", load), cache("a", load)]);
  assert.equal(calls, 1);
  a.count = 99;
  assert.equal(b.count, 1);
  assert.equal((await cache("a", load)).count, 1);
  now = 30_001;
  assert.equal((await cache("a", load)).count, 2);
  await cache("b", load);
  assert.equal((await cache("a", load)).count, 4);
  await assert.rejects(
    cache("failed", async () => {
      throw Error("outage");
    }),
  );
  assert.equal((await cache("failed", load)).count, 5);
  await cache("large", async () => ({ text: "x".repeat(100) }));
  assert.equal((await cache("a", load)).count, 6);
  // An abandoned in-flight request (e.g. Worker terminated mid-load) must expire
  // rather than poisoning the key or overwriting a newer retry if it later settles.
  let resolveStuck;
  const stuck = cache(
    "stuck",
    () =>
      new Promise((resolve) => {
        resolveStuck = resolve;
      }),
  );
  now += 30_001;
  assert.equal((await cache("stuck", load)).count, 7);
  resolveStuck({ count: 999 });
  assert.equal((await stuck).count, 999);
  assert.equal((await cache("stuck", load)).count, 7);
  // Expired pending entries are pruned so new keys can still coalesce.
  const stuck2 = cache("stuck2", () => new Promise(() => {}));
  void stuck2;
  now += 30_001;
  const [c1, c2] = await Promise.all([
    cache("fresh", load),
    cache("fresh", load),
  ]);
  assert.equal(c1.count, 8);
  assert.equal(c2.count, 8);
});

test("bounded readers cancel declared and streamed oversized bodies", async () => {
  let canceled = false;
  const stream = () =>
    new ReadableStream({
      pull(controller) {
        controller.enqueue(new Uint8Array(8));
      },
      cancel() {
        canceled = true;
      },
    });
  await assert.rejects(readLimited(stream(), 4, "8"), {
    code: "BODY_TOO_LARGE",
  });
  assert.equal(canceled, true);
  canceled = false;
  await assert.rejects(readLimited(stream(), 10), { code: "BODY_TOO_LARGE" });
  assert.equal(canceled, true);
  assert.deepEqual(
    [...(await readLimited(new Blob(["ok"]).stream(), 2))],
    [111, 107],
  );
});

test("upstream encoded and inflated sizes are both capped", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () =>
      new Response("x", { headers: { "content-length": "16000001" } });
    await assert.rejects(
      fetchProfileBackup("EI1234567890123456", false, { cacheTtlMs: 0 }),
      { code: "BODY_TOO_LARGE" },
    );
    const compressed = deflateSync(Buffer.alloc(16_000_001));
    const message = Buffer.from([...field(1, compressed), 32, 1]).toString(
      "base64",
    );
    globalThis.fetch = async () => new Response(message);
    await assert.rejects(gameMessage("fixture", new Uint8Array()), {
      code: "BODY_TOO_LARGE",
    });
  } finally {
    globalThis.fetch = original;
  }
});

const bigintVarint = (value) => {
  let n = BigInt(value);
  const bytes = [];
  do {
    let b = Number(n & 127n);
    n >>= 7n;
    if (n) b |= 128;
    bytes.push(b);
  } while (n);
  return bytes;
};
test("uint64 inventory IDs remain exact and malformed wire types fail deliberately", () => {
  const id = "18446744073709551615";
  assert.equal(
    integerId(wire(Uint8Array.from([8, ...bigintVarint(id)])), 1),
    id,
  );
  for (const value of [
    0,
    127,
    128,
    0x0fffffff,
    0x10000000,
    Number.MAX_SAFE_INTEGER,
  ]) {
    const decoded = wire(Uint8Array.from([8, ...bigintVarint(value)]))[1][0];
    assert.equal(decoded, value);
    assert.equal(typeof decoded, "number");
  }
  const beyondSafe = BigInt(Number.MAX_SAFE_INTEGER) + 1n;
  assert.equal(
    wire(Uint8Array.from([8, ...bigintVarint(beyondSafe)]))[1][0],
    beyondSafe,
  );
  // Float64 decoding must respect non-zero Uint8Array byteOffset.
  const padded = new Uint8Array(12);
  padded[3] = 9; // field 1, wire type 1 (64-bit)
  new DataView(padded.buffer).setFloat64(4, 12345.625, true);
  assert.equal(wire(padded.subarray(3))[1][0], 12345.625);
  const inventory = [8, ...bigintVarint(id), 24, 1];
  const backup = decodeBackup(
    Uint8Array.from(field(1, field(15, field(1, inventory)))),
  );
  assert.equal(backup.artifactsDb.inventoryItems[0].itemId, id);
  assert.doesNotThrow(() => JSON.stringify(backup));
  assert.throws(() => decodeBackup(Uint8Array.of(8, 1)), /field type/);
  assert.throws(() => wire(Uint8Array.of(8, 128)), /integer/);
  assert.throws(
    () => wire(Uint8Array.of(8, ...Array(10).fill(255))),
    /integer/,
  );
});

test("asset prototype keys and hostile inline strings", async () => {
  for (const name of ["constructor", "__proto__", "toString"]) {
    assert.equal(
      (await worker.fetch(new Request("https://example.test/assets/" + name)))
        .status,
      404,
    );
  }
  const hostile = "</script><script>throw 1</script><!--\u2028\u2029";
  const { code } = await transform("const name = " + JSON.stringify(hostile), {
    charset: "ascii",
    supported: { "inline-script": true },
  });
  assert.doesNotThrow(() =>
    pageWithScript("<script>__APP__</script>", escapeInlineScript(code)),
  );
  assert.equal(
    new Function(escapeInlineScript(code) + ";return name;")(),
    hostile,
  );
  assert.throws(() => pageWithScript("__APP__", "</script>"), /Unsafe/);
});

test("opt-out survives a fresh-browser profile load and missing-account cleanup", async () => {
  const { db, sql } = testDatabase();
  const eid = "EI1234567890123457";
  const original = globalThis.fetch;
  try {
    await setTracking(db, eid, false);
    assert.equal(await removeUnverifiedTracking(db, eid), false);
    const data = Buffer.from(
      field(1, [...field(18, eid), ...field(15, [])]),
    ).toString("base64");
    globalThis.fetch = async () => new Response(data);
    const response = await worker.fetch(
      new Request("https://example.test/api/profile", {
        method: "POST",
        body: JSON.stringify({ eid }),
      }),
      { DB: db, PROFILE_CACHE_TTL_SECONDS: "0" },
    );
    assert.equal(response.status, 200);
    assert.equal((await response.json()).tracking.enabled, false);
    assert.equal((await trackingSettings(db, eid)).enabled, false);
    assert.equal(
      sql.prepare("SELECT COUNT(*) AS n FROM progress_snapshots").get().n,
      0,
    );
    await setTracking(db, eid, true);
    assert.equal((await trackingSettings(db, eid)).enabled, true);
  } finally {
    globalThis.fetch = original;
    sql.close();
  }
});

test("worker enforces the per-ID request limit", async () => {
  const eid = "EI1234567890123458";
  const original = globalThis.fetch;
  let calls = 0;
  const log = mock.method(console, "error", () => {});
  try {
    globalThis.fetch = async () => {
      calls++;
      return new Response("offline", { status: 503 });
    };
    let response;
    for (let i = 0; i < 31; i++)
      response = await worker.fetch(
        new Request("https://example.test/api/profile", {
          method: "POST",
          body: JSON.stringify({ eid }),
        }),
      );
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("retry-after"), "60");
    assert.equal(calls, 30);
  } finally {
    globalThis.fetch = original;
    log.mock.restore();
  }
});

test("home drone recommendations retain their pre-refactor snapshot", () => {
  const p = { ...demoProfile(), resocket: true, droneEnlightenment: false };
  const plan = optimize(p.items, "drones", p);
  assert.deepEqual(
    {
      uids: plan.items.map((a) => a.uid),
      score: plan.score,
      stats: droneStats(plan.items, p),
    },
    JSON.parse(readFileSync("test/fixtures/home-drone-plan.json", "utf8")),
  );
});
