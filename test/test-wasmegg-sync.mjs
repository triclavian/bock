import assert from "node:assert/strict";
import { test } from "node:test";
import { scheduled } from "../src/server/worker.js";
import { testDatabase } from "./helpers/sqlite-db.mjs";

function fixture(t) {
  const { sql, db } = testDatabase();
  t.after(() => sql.close());
  const env = { DB: db, GH_DISPATCH_TOKEN: "test" };
  const files = ["contracts", "customeggs", "contractseasons", "events"].map(
    (name, i) => ({
      name: name + ".json",
      type: "file",
      sha: String(i).repeat(40),
    }),
  );
  const api = {
    files,
    polls: 0,
    runs: 0,
    conclusion: "success",
    status: 200,
    env,
    state: () => sql.prepare("SELECT * FROM wasmegg_sync").get(),
  };
  const actions = "https://api.github.com/repos/triclavian/bock/actions/";
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.redirect, "manual");
    if (
      url ===
      "https://api.github.com/repos/wasmegg-carpet/egg/contents/periodicals/data?ref=main"
    ) {
      api.polls++;
      if (api.limited && !options.headers.Authorization)
        return new Response(null, { status: 403 });
      assert.equal(
        options.headers.Authorization,
        api.limited ? "Bearer test" : undefined,
      );
      if (api.archiveStatus)
        return new Response("private details", { status: api.archiveStatus });
      return Response.json(files);
    }
    assert.equal(options.headers.Authorization, "Bearer test");
    if (options.method === "POST") {
      assert.equal(url, actions + "workflows/wasmegg.yml/dispatches");
      assert.deepEqual(JSON.parse(options.body), {
        ref: "main",
        inputs: {
          expected_blobs: files
            .slice(0, 3)
            .map((f) => f.sha)
            .join(","),
        },
      });
      return Response.json(
        { workflow_run_id: ++api.runs },
        { status: api.status },
      );
    }
    assert.equal(url, actions + "runs/" + api.runs);
    return Response.json({
      status: api.conclusion ? "completed" : "in_progress",
      conclusion: api.conclusion,
    });
  });
  api.tick = (time) =>
    scheduled({ scheduledTime: Date.parse(time + "Z") }, env);
  return api;
}

test("poll only on schedule, ignore events and deduplicate concurrent ticks", async (t) => {
  const api = fixture(t);
  for (const time of ["15:01", "16:12", "17:17", "18:03", "19:01"])
    await api.tick("2026-12-01T" + time);
  assert.equal(api.polls, 0);
  const first = () => api.tick("2026-12-02T12:02");
  await Promise.all([first(), first()]);
  api.files[3].sha = "a".repeat(40);
  await api.tick("2026-12-02T12:32");
  assert.equal(api.polls, 2);
  assert.equal(api.runs, 1);
  for (const [i, time] of ["16:00", "16:10", "16:11"].entries()) {
    api.files[i].sha = "b".repeat(40);
    await api.tick("2026-12-02T" + time);
    assert.equal(api.runs, i + 2);
  }
  await api.tick("2026-12-02T16:16");
  assert.equal(api.runs, 4);
});

for (const [day, hour] of [
  ["2026-07-10", "16"],
  ["2026-12-10", "17"],
]) {
  test("recheck early data at 11:02 Chicago on " + day, async (t) => {
    const api = fixture(t);
    const tick = (m) => api.tick(day + "T" + hour + ":0" + m);
    await tick(0);
    await tick(1);
    assert.equal(api.runs, 1);
    await tick(2);
    assert.equal(api.runs, 2);
    await tick(3);
    assert.equal(api.runs, 2);
  });
}

test("finish the previous run before catching up a missed release", async (t) => {
  const api = fixture(t);
  await api.tick("2026-12-01T16:56");
  api.conclusion = null;
  await api.tick("2026-12-01T17:02");
  assert.equal(api.runs, 1);
  api.conclusion = "success";
  await api.tick("2026-12-01T17:03");
  assert.equal(api.runs, 2);
  api.files[1].sha = "f".repeat(40);
  await api.tick("2026-12-01T17:04");
  assert.equal(api.runs, 3);
});

test("retry failed dispatches and cancelled jobs, cap attempts per target", async (t) => {
  const api = fixture(t);
  api.status = 503;
  await assert.rejects(api.tick("2026-12-01T17:02"), /HTTP 503/);
  api.status = 200;
  api.conclusion = "cancelled";
  await api.tick("2026-12-01T17:03");
  await api.tick("2026-12-01T17:04");
  await api.tick("2026-12-01T17:05");
  assert.equal(api.runs, 3);
  api.files[2].sha = "f".repeat(40);
  await api.tick("2026-12-01T17:06");
  assert.equal(api.runs, 4);
  api.conclusion = null;
  await api.tick("2026-12-01T17:36");
  assert.equal(api.runs, 5);
});

test("GitHub failures cannot interrupt the nightly collector", async (t) => {
  const api = fixture(t);
  let calls = 0;
  api.env.COLLECTOR = {
    async fetch() {
      calls++;
      return new Response(null);
    },
  };
  api.files.splice(0, 1);
  await assert.rejects(api.tick("2026-12-01T03:02"), /Missing wasmegg file/);
  assert.equal(calls, 30);
  delete api.env.GH_DISPATCH_TOKEN;
  await assert.rejects(
    api.tick("2026-12-01T03:32"),
    /Missing GH_DISPATCH_TOKEN/,
  );
  assert.equal(calls, 60);
  assert.equal(api.runs, 0);
});

test("an overlapping tick reports both failures", async (t) => {
  const api = fixture(t);
  api.env.COLLECTOR = {
    fetch: async () => new Response(null, { status: 503 }),
  };
  api.status = 403;
  await assert.rejects(api.tick("2026-12-01T03:02"), (error) => {
    assert.ok(error instanceof AggregateError);
    assert.deepEqual(
      error.errors.map((cause) => cause.message),
      ["Daily collection deferred", "Wasmegg GitHub HTTP 403"],
    );
    return true;
  });
});

test("off-peak recovery stops after success and records only safe error details", async (t) => {
  const api = fixture(t);
  api.archiveStatus = 502;
  await assert.rejects(api.tick("2026-12-01T12:02"), /HTTP 502/);
  assert.equal(api.state().last_error, "archive: Wasmegg GitHub HTTP 502");
  assert.equal(api.state().attempts, 0);
  api.archiveStatus = null;
  api.limited = true;
  await api.tick("2026-12-01T12:07");
  assert.equal(api.polls, 3);
  assert.equal(api.runs, 1);
  assert.equal(api.state().last_error, null);
  await api.tick("2026-12-01T12:12");
  assert.equal(api.state().succeeded, 1);
  const polls = api.polls;
  await api.tick("2026-12-01T12:17");
  assert.equal(api.polls, polls);
  api.files[0].sha = "d".repeat(40);
  api.status = 401;
  await assert.rejects(api.tick("2026-12-01T12:32"), /HTTP 401/);
  assert.equal(api.state().last_error, "dispatch: Wasmegg GitHub HTTP 401");
});

test("a redirect cannot forward the dispatch token or mark a sync successful", async (t) => {
  const api = fixture(t);
  api.status = 307;
  await assert.rejects(api.tick("2026-12-01T17:02"), /HTTP 307/);
  assert.equal(api.state().run_id, null);
  assert.equal(api.state().succeeded, 0);
});
