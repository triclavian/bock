import assert from "node:assert/strict";
import { test } from "node:test";
import { createProgressClient } from "../src/browser/progress-client.js";

test("progress refresh caches by ID, requests only new rows and clears after deletion", async () => {
  const requests = [];
  const client = createProgressClient(async (_url, init) => {
    const request = JSON.parse(init.body);
    requests.push(request);
    return Response.json({
      snapshots: [{ t: request.after ? 200 : 100 }],
      nextCursor: null,
    });
  });
  assert.deepEqual(
    (await client.load("a")).map((r) => r.t),
    [100],
  );
  assert.deepEqual(
    (await client.load("a")).map((r) => r.t),
    [100, 200],
  );
  assert.equal(requests.at(-1).after, 100);
  await client.load("b");
  assert.equal(requests.at(-1).after, undefined);
  client.clear("a");
  await client.load("a");
  assert.equal(requests.at(-1).after, undefined);
});

test("progress-client handles non-JSON error responses cleanly", async () => {
  const client = createProgressClient(
    async () =>
      new Response("<html>502</html>", {
        status: 502,
        headers: { "content-type": "text/html" },
      }),
  );
  await assert.rejects(() => client.load("a"), /Could not load progress\./);
});

const page = (t, nextCursor = null) =>
  Response.json({
    snapshots: [{ t }],
    nextCursor,
  });

test("clearing history while a refresh is in flight cannot restore deleted rows", async () => {
  const pending = Promise.withResolvers();
  const requests = [];
  const responses = [page(10), pending.promise, page(30)];
  const client = createProgressClient(async (_, init) => {
    requests.push(JSON.parse(init.body));
    return responses.shift();
  });
  await client.load("a");
  const stale = client.load("a");
  client.clear("a");
  pending.resolve(page(20));
  await stale;
  assert.deepEqual(await client.load("a"), [{ t: 30 }]);
  assert.deepEqual(requests, [
    { eid: "a" },
    { eid: "a", after: 10 },
    { eid: "a" },
  ]);
});

test("a late response cannot roll back a newer refresh for the same farm", async () => {
  const pending = Promise.withResolvers();
  const responses = [page(10), pending.promise, page(30), page(40)];
  const client = createProgressClient(async () => responses.shift());
  await client.load("a");
  const stale = client.load("a");
  await client.load("a");
  pending.resolve(page(20));
  await stale;
  assert.deepEqual(await client.load("a"), [{ t: 10 }, { t: 30 }, { t: 40 }]);
});

test("a repeated page cursor stops the request and leaves the last complete history intact", async () => {
  const requests = [];
  const responses = [page(10), page(40, 40), page(30, 40), page(20)];
  const client = createProgressClient(async (_, init) => {
    requests.push(JSON.parse(init.body));
    return responses.shift();
  });
  await client.load("a");
  await assert.rejects(client.load("a"), /Invalid progress cursor/);
  assert.deepEqual(await client.load("a"), [{ t: 10 }, { t: 20 }]);
  assert.deepEqual(requests.slice(2), [
    { eid: "a", after: 10, before: 40 },
    { eid: "a", after: 10 },
  ]);
});

test("aborting after fetch stops pagination and discards partial rows", async () => {
  const controller = new AbortController();
  const client = createProgressClient(async (_, init) => {
    if (!init.signal) {
      assert.deepEqual(JSON.parse(init.body), { eid: "a" });
      return page(20);
    }
    assert.equal(init.signal, controller.signal);
    assert.equal(init.signal.aborted, false);
    controller.abort();
    return page(30, 30);
  });
  await assert.rejects(client.load("a", controller.signal), {
    name: "AbortError",
  });
  assert.deepEqual(await client.load("a"), [{ t: 20 }]);
});
