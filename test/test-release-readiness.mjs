import assert from "node:assert/strict";
import { test, mock } from "node:test";
import worker from "./helpers/worker.mjs";
import { field, varint } from "../src/server/protocol.js";
import { setTracking, trackingSettings } from "../src/server/tracking.js";
import { testDatabase } from "./helpers/sqlite-db.mjs";
import { createBackupCache } from "../src/server/profile-access.js";

const request = (path, body, headers = {}) =>
  new Request("https://example.test" + path, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
const double = (key, value) => {
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setFloat64(0, value, true);
  return [...varint(key * 8 + 1), ...bytes];
};
const backupResponse = (eid) =>
  new Response(
    Buffer.from(
      field(1, [
        ...field(18, eid),
        ...double(3, Date.now() / 1000 - 60),
        ...field(15, []),
      ]),
    ).toString("base64"),
  );

test("all public APIs reject cross-site browsers before database or game access", async () => {
  const upstream = mock.method(globalThis, "fetch", () => {
    throw Error("Unexpected upstream");
  });
  const DB = {
    prepare() {
      throw Error("Unexpected database");
    },
  };
  try {
    for (const path of ["/api/profile", "/api/tracking", "/api/progress"])
      for (const headers of [
        { origin: "https://other.test" },
        { origin: "null" },
        { "sec-fetch-site": "cross-site" },
      ]) {
        const response = await worker.fetch(
          request(path, { eid: "EI0000000000000100", enabled: false }, headers),
          { DB },
        );
        assert.equal(response.status, 403);
      }
    assert.equal(upstream.mock.callCount(), 0);
    assert.equal(
      (
        await worker.fetch(
          request(
            "/api/profile",
            { eid: "bad" },
            {
              origin: "https://example.test",
              "sec-fetch-site": "same-origin",
            },
          ),
        )
      ).status,
      400,
    );
  } finally {
    upstream.mock.restore();
  }
});

test("new profiles enroll only after validation and preserve in-flight opt-outs", async () => {
  const { db, sql } = testDatabase();
  const eid = "EI0000000000000101";
  let deleteDuringFetch = false;
  let expectEnabled = false;
  const upstream = mock.method(globalThis, "fetch", async () => {
    assert.equal(
      (await trackingSettings(db, eid)).enabled,
      expectEnabled,
      "new enrollment stays inactive until validation",
    );
    if (deleteDuringFetch) await setTracking(db, eid, false);
    return backupResponse(eid);
  });
  try {
    const untracked = await worker.fetch(request("/api/profile", { eid }), {
      DB: db,
    });
    assert.equal((await untracked.json()).tracking.enabled, false);
    assert.equal(
      sql.prepare("SELECT COUNT(*) AS n FROM player_accounts").get().n,
      0,
    );
    const result = await worker.fetch(
      request("/api/profile", { eid, trackProgress: true }),
      {
        DB: db,
      },
    );
    assert.equal(result.status, 200);
    assert.equal((await result.json()).tracking.enabled, true);
    assert.equal(
      sql.prepare("SELECT COUNT(*) AS n FROM progress_snapshots").get().n,
      1,
    );
    expectEnabled = true;
    deleteDuringFetch = true;
    const activeRace = await worker.fetch(request("/api/profile", { eid }), {
      DB: db,
    });
    assert.equal((await activeRace.json()).tracking.enabled, false);
    assert.equal(
      sql.prepare("SELECT COUNT(*) AS n FROM player_accounts").get().n,
      0,
    );
    expectEnabled = false;
    deleteDuringFetch = true;
    const raced = await worker.fetch(
      request("/api/profile", { eid, trackProgress: true }),
      { DB: db },
    );
    assert.equal(raced.status, 200);
    assert.equal((await raced.json()).tracking.enabled, false);
    assert.equal((await trackingSettings(db, eid)).enabled, false);
    assert.equal(
      sql.prepare("SELECT COUNT(*) AS n FROM player_accounts").get().n,
      0,
    );
    assert.equal(
      sql.prepare("SELECT COUNT(*) AS n FROM progress_snapshots").get().n,
      0,
    );
  } finally {
    upstream.mock.restore();
    sql.close();
  }
});

test("invalid, unidentified and temporarily unavailable new IDs never enroll", async () => {
  const { db, sql } = testDatabase();
  const eid = "EI0000000000000102";
  const errors = mock.method(console, "error", () => {});
  let reply = () => new Response("Unavailable", { status: 503 });
  const upstream = mock.method(globalThis, "fetch", () => reply());
  try {
    for (const [makeReply, expected] of [
      [reply, 502],
      [
        () =>
          new Response(
            Buffer.from(
              field(5, "user does not exist with user id " + eid),
            ).toString("base64"),
          ),
        404,
      ],
      [() => backupResponse(""), 502],
      [() => backupResponse("EI0000000000000999"), 502],
    ]) {
      reply = makeReply;
      const response = await worker.fetch(
        request("/api/profile", { eid, trackProgress: true }),
        { DB: db },
      );
      assert.equal(response.status, expected);
      assert.equal((await trackingSettings(db, eid)).known, false);
      assert.equal(
        sql.prepare("SELECT COUNT(*) AS n FROM player_accounts").get().n,
        0,
      );
    }
    // Established accounts retain their history and daily retry eligibility in outages.
    await setTracking(db, eid, true);
    reply = () => new Response("Unavailable", { status: 503 });
    await worker.fetch(request("/api/profile", { eid }), { DB: db });
    assert.equal((await trackingSettings(db, eid)).known, true);
  } finally {
    upstream.mock.restore();
    errors.mock.restore();
    sql.close();
  }
});

test("direct opt-in also validates new IDs and cannot undo a concurrent opt-out", async () => {
  const { db, sql } = testDatabase();
  const eid = "EI0000000000000103";
  const upstream = mock.method(globalThis, "fetch", async () => {
    assert.equal((await trackingSettings(db, eid)).known, false);
    await setTracking(db, eid, false);
    return backupResponse(eid);
  });
  try {
    const response = await worker.fetch(
      request("/api/tracking", { eid, enabled: true }),
      { DB: db },
    );
    assert.equal(response.status, 200);
    assert.equal((await response.json()).enabled, false);
    assert.equal(
      sql.prepare("SELECT COUNT(*) AS n FROM player_accounts").get().n,
      0,
    );
  } finally {
    upstream.mock.restore();
    sql.close();
  }
});

test("old dashboard opt-outs cannot delete newer history, confirmed Guides deletions still work", async () => {
  const { db, sql } = testDatabase();
  const eid = "EI0000000000000105";
  const upstream = mock.method(globalThis, "fetch", () => backupResponse(eid));
  const load = async (options) => {
    const result = await worker.fetch(
      request("/api/profile", { eid, ...options }),
      { DB: db },
    );
    assert.equal(result.status, 200);
    return (await result.json()).tracking.enabled;
  };
  const count = () =>
    sql.prepare("SELECT COUNT(*) AS n FROM progress_snapshots").get().n;
  try {
    assert.equal(await load({ trackProgress: true }), true);
    assert.equal(count(), 1);
    assert.equal(await load({ trackProgress: false }), true);
    assert.equal(count(), 1);
    assert.equal(
      await load({
        guidesOnly: true,
        trackProgress: false,
        confirmDeletion: true,
      }),
      false,
    );
    assert.equal(count(), 0);
  } finally {
    upstream.mock.restore();
    sql.close();
  }
});

test("failed explicit tracking writes are errors, ordinary loads can remain usable", async () => {
  const eid = "EI0000000000000104";
  const DB = {
    prepare() {
      throw Error("Private database diagnostic");
    },
  };
  const upstream = mock.method(globalThis, "fetch", () => backupResponse(eid));
  const errors = mock.method(console, "error", () => {});
  try {
    for (const trackProgress of [false, true]) {
      const response = await worker.fetch(
        request("/api/profile", {
          eid,
          trackProgress,
          confirmDeletion: !trackProgress,
        }),
        { DB },
      );
      assert.equal(response.status, 503);
      const body = await response.json();
      assert.equal(body.code, "TRACKING_FAILED");
      assert.doesNotMatch(body.error, /Private database diagnostic/);
    }
    assert.equal(upstream.mock.callCount(), 0);
    const response = await worker.fetch(request("/api/profile", { eid }), {
      DB,
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).tracking.available, false);
  } finally {
    upstream.mock.restore();
    errors.mock.restore();
  }
});

test("cache byte accounting remains correct when concurrent-key coalescing is full", async () => {
  const cache = createBackupCache({ maxEntries: 2, maxBytes: 40 });
  let releaseA, releaseB;
  const a = cache(
    "a",
    () =>
      new Promise((resolve) => {
        releaseA = resolve;
      }),
  );
  const b = cache(
    "b",
    () =>
      new Promise((resolve) => {
        releaseB = resolve;
      }),
  );
  await Promise.all([
    cache("c", async () => ({ n: 1 })),
    cache("c", async () => ({ n: 2 })),
  ]);
  releaseA({ n: 3 });
  releaseB({ n: 4 });
  await Promise.all([a, b]);
  for (const [key, n] of [
    ["a", 3],
    ["b", 4],
  ])
    assert.deepEqual(
      await cache(key, () => {
        throw Error("Incorrect byte accounting evicted " + key);
      }),
      { n },
    );
});

test("snapshot failures report tracking unavailable without breaking the farm", async () => {
  const { db, sql } = testDatabase();
  const eid = "EI0000000000000105";
  await setTracking(db, eid, true);
  sql.exec(
    "CREATE TRIGGER block_snapshot BEFORE INSERT ON progress_snapshots BEGIN SELECT RAISE(ABORT,'fixture'); END",
  );
  const upstream = mock.method(globalThis, "fetch", () => backupResponse(eid));
  const errors = mock.method(console, "error", () => {});
  try {
    const response = await worker.fetch(request("/api/profile", { eid }), {
      DB: db,
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.progressHistory.status, "unavailable");
    assert.equal(body.tracking.available, false);
    assert.equal(
      sql
        .prepare("SELECT last_collected_day FROM player_accounts WHERE eid=?")
        .get(eid).last_collected_day,
      null,
    );
  } finally {
    upstream.mock.restore();
    errors.mock.restore();
    sql.close();
  }
});

test("a guide lookup returns only calculator data and leaves tracking unchanged", async () => {
  const { db, sql } = testDatabase();
  const eid = "EI" + "0".repeat(16);
  const upstream = mock.method(globalThis, "fetch", async () =>
    backupResponse(eid),
  );
  try {
    const pref = await worker.fetch(
      request("/api/tracking", { eid, readOnly: true }),
      { DB: db },
    );
    assert.equal((await pref.json()).enabled, false);
    assert.equal(upstream.mock.callCount(), 0);
    const res = await worker.fetch(
      request("/api/profile", { eid, guidesOnly: true }),
      { DB: db },
    );
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.deepEqual(Object.keys(data).sort(), ["guide", "tracking"]);
    assert.equal(data.guide.te, 0);
    assert.ok(!JSON.stringify(data).includes(eid));
    assert.equal(
      sql.prepare("SELECT COUNT(*) AS n FROM player_accounts").get().n,
      0,
    );
  } finally {
    sql.close();
    upstream.mock.restore();
  }
});
