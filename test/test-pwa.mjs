import assert from "node:assert/strict";
import { test } from "node:test";
import vm from "node:vm";
import worker from "../build/worker.js";
import {
  APPLE_TOUCH_ICON_VERSION,
  MANIFEST_ETAG,
  SW_ETAG,
  SW_SCRIPT,
} from "../build/pwa.js";
import { SW_CACHE_NAME, SW_PRECACHE } from "../build/sw-config.js";

const req = (path, options) =>
  worker.fetch(new Request("https://example.test" + path, options));

test("manifest.webmanifest returns valid PWA metadata with versioned icons and ETag support", async () => {
  const res = await req("/manifest.webmanifest");
  assert.equal(res.status, 200);
  assert.equal(
    res.headers.get("content-type"),
    "application/manifest+json; charset=utf-8",
  );
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("etag"), MANIFEST_ETAG);

  const cached = await req("/manifest.webmanifest", {
    headers: { "if-none-match": MANIFEST_ETAG },
  });
  assert.equal(cached.status, 304);

  const manifest = await res.json();
  assert.equal(manifest.id, "/");
  assert.equal(manifest.name, "The Bock Stops Here");
  assert.equal(manifest.short_name, "Bock");
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.background_color, "#f6f6fa");
  assert.equal(manifest.theme_color, "#5654d7");

  const bySize = new Map(
    manifest.icons.map((icon) => [`${icon.sizes}:${icon.purpose}`, icon]),
  );
  for (const key of [
    "192x192:any",
    "512x512:any",
    "512x512:maskable",
    "any:any",
  ]) {
    const icon = bySize.get(key);
    assert.ok(icon, `manifest should include icon ${key}`);
    assert.match(icon.src, /\?v=[a-f0-9]{20}$/);
  }
  assert.deepEqual(
    manifest.shortcuts.map((s) => s.url),
    ["/?tab=dashboard", "/?tab=progress", "/guides"],
  );
});

test("all app pages expose home-screen metadata, manifest link, and worker-src CSP", async () => {
  for (const path of ["/", "/guides", "/tools/consumption"]) {
    const res = await req(path);
    assert.equal(res.status, 200, path);
    const csp = res.headers.get("content-security-policy");
    assert.match(csp, /worker-src 'self'/, path);
    const html = await res.text();
    assert.match(html, /viewport-fit=cover/, path);
    assert.match(
      html,
      /<link rel="manifest" href="\/manifest\.webmanifest"/,
      path,
    );
    assert.ok(
      html.includes(`/apple-touch-icon.png?v=${APPLE_TOUCH_ICON_VERSION}`),
      `${path} should include versioned apple-touch-icon`,
    );
    assert.match(
      html,
      /<meta name="apple-mobile-web-app-capable" content="yes"/,
    );
    assert.match(
      html,
      /<meta name="apple-mobile-web-app-title" content="Bock"/,
    );
  }
});

test("/sw.js is served with no-cache, ETag, and caches /guides offline while bypassing APIs", async () => {
  const res = await req("/sw.js");
  assert.equal(res.status, 200);
  assert.equal(
    res.headers.get("content-type"),
    "text/javascript; charset=utf-8",
  );
  assert.equal(res.headers.get("cache-control"), "no-cache");
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("etag"), SW_ETAG);

  const notModified = await req("/sw.js", {
    headers: { "if-none-match": SW_ETAG },
  });
  assert.equal(notModified.status, 304);

  // Spin up an isolated in-memory ServiceWorkerGlobalScope to exercise build/sw.js.
  const store = new Map();
  const keyOf = (input) =>
    typeof input === "string"
      ? new URL(input, "https://example.test").href
      : new URL(input.url, "https://example.test").href;
  const openCache = (name) => {
    if (!store.has(name)) store.set(name, new Map());
    const map = store.get(name);
    return {
      async addAll(urls) {
        for (const u of urls) {
          const r = await mockFetch(new Request("https://example.test" + u));
          if (!r.ok) throw Error("Precache failed: " + u);
          map.set(keyOf(u), r.clone());
        }
      },
      async put(request, response) {
        map.set(keyOf(request), response.clone());
      },
      async match(request) {
        const hit = map.get(keyOf(request));
        return hit ? hit.clone() : undefined;
      },
    };
  };
  let online = true;
  let fetchCalls = 0;
  async function mockFetch(request) {
    fetchCalls++;
    if (!online) throw new TypeError("Failed to fetch");
    const u = new URL(request.url);
    if (u.pathname.startsWith("/guides"))
      return new Response("<html>guides-v2</html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      });
    return new Response("ok:" + u.pathname, { status: 200 });
  }
  const listeners = new Map();
  let skippedWaiting = false;
  let claimedClients = false;
  const sandbox = {
    URL,
    Request,
    Response,
    Promise,
    Set,
    fetch: mockFetch,
    caches: {
      async open(name) {
        return openCache(name);
      },
      async keys() {
        return [...store.keys()];
      },
      async delete(name) {
        return store.delete(name);
      },
    },
    location: new URL("https://example.test/sw.js"),
    addEventListener(type, fn) {
      listeners.set(type, fn);
    },
    skipWaiting() {
      skippedWaiting = true;
      return Promise.resolve();
    },
    clients: {
      claim() {
        claimedClients = true;
        return Promise.resolve();
      },
    },
  };
  sandbox.self = sandbox;
  vm.runInNewContext(SW_SCRIPT, sandbox);

  // 1. Install precaches /guides and static guide data/icons
  store.set("bock-guides-stale", new Map());
  store.set("unrelated-cache", new Map());
  let waitPromise;
  listeners.get("install")({
    waitUntil(p) {
      waitPromise = p;
    },
  });
  await waitPromise;
  assert.equal(skippedWaiting, true);
  for (const item of SW_PRECACHE) {
    assert.ok(store.get(SW_CACHE_NAME).has(keyOf(item)), `precached ${item}`);
  }

  // 2. Activate removes stale bock-guides-* caches without touching unrelated caches
  listeners.get("activate")({
    waitUntil(p) {
      waitPromise = p;
    },
  });
  await waitPromise;
  assert.equal(claimedClients, true);
  assert.equal(store.has("bock-guides-stale"), false);
  assert.equal(store.has("unrelated-cache"), true);
  assert.equal(store.has(SW_CACHE_NAME), true);

  async function dispatchFetch(url, method = "GET", headers = {}) {
    let responsePromise = null;
    listeners.get("fetch")({
      request: new Request(url, { method, headers }),
      respondWith(p) {
        responsePromise = p;
      },
    });
    return responsePromise ? await responsePromise : null;
  }

  // 3. API, dashboard, tools, sw.js, unknown guide slugs, POST, cross-origin, and Range requests are bypassed
  for (const [url, method, headers] of [
    ["https://example.test/api/profile", "POST"],
    ["https://example.test/api/tracking?eid=EI0000000000000000", "GET"],
    ["https://example.test/", "GET"],
    ["https://example.test/tools/profile", "GET"],
    ["https://example.test/sw.js", "GET"],
    ["https://example.test/guides/nonexistent-slug", "GET"],
    ["https://fonts.googleapis.com/css2?family=Google+Sans+Flex", "GET"],
    [
      "https://example.test/guide-data/pov-route-methods.pdf",
      "GET",
      { range: "bytes=0-1023" },
    ],
  ]) {
    assert.equal(
      await dispatchFetch(url, method, headers),
      null,
      `SW must not intercept ${method} ${url}`,
    );
  }

  // 4. Online guide fetch refreshes /guides cache; offline serves cached /guides for any slug
  const onlineGuide = await dispatchFetch(
    "https://example.test/guides/contracts-basics",
  );
  assert.equal(onlineGuide.status, 200);
  assert.equal(await onlineGuide.text(), "<html>guides-v2</html>");

  online = false;
  for (const path of ["/guides", "/guides/", "/guides/enlightenment-basics"]) {
    const offlineGuide = await dispatchFetch("https://example.test" + path);
    assert.equal(offlineGuide.status, 200, path);
    assert.equal(await offlineGuide.text(), "<html>guides-v2</html>");
  }
  const offlineLoot = await dispatchFetch(
    "https://example.test/guide-data/ship-loot.json",
  );
  assert.equal(offlineLoot.status, 200);
  assert.equal(await offlineLoot.text(), "ok:/guide-data/ship-loot.json");

  // 5. Immutable artwork uses cache-first
  online = true;
  fetchCalls = 0;
  const asset1 = await dispatchFetch(
    "https://example.test/assets/egg_edible.webp?v=1234",
  );
  assert.equal(asset1.status, 200);
  assert.equal(fetchCalls, 1);
  online = false;
  const asset2 = await dispatchFetch(
    "https://example.test/assets/egg_edible.webp?v=1234",
  );
  assert.equal(asset2.status, 200);
  assert.equal(fetchCalls, 1);

  // 6. Cache write failures never turn a successful online response into 503 Offline
  online = true;
  const originalOpen = sandbox.caches.open;
  sandbox.caches.open = async (name) => {
    const cache = await originalOpen(name);
    return {
      ...cache,
      async put() {
        throw new TypeError("QuotaExceededError");
      },
    };
  };
  const pdfRes = await dispatchFetch(
    "https://example.test/guide-data/pov-route-methods.pdf",
  );
  assert.equal(pdfRes.status, 200);
  assert.equal(await pdfRes.text(), "ok:/guide-data/pov-route-methods.pdf");
});
