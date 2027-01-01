import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
import { bootPage } from "./helpers/page.mjs";
import { setupDom } from "./helpers/dom.mjs";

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

test("startup with a remembered Egg ID does not flash demo data on Dashboard or Progress", async (t) => {
  const html = readFileSync("src/page.html", "utf8");
  const dashboard = readFileSync("build/browser.js", "utf8");
  const eid = "EI0000000000000000";
  const fixture = {
    userName: "Real farmer",
    approxTime: Math.floor(Date.now() / 1000) - 60,
    game: { permitLevel: 1, soulEggsD: 1e10, epicResearch: [] },
    farms: [
      {
        eggType: 18,
        farmType: 2,
        numChickens: 1000,
        habs: [7],
        vehicles: [0],
        lastStepTime: Math.floor(Date.now() / 1000) - 60,
      },
    ],
    artifactsDb: { inventoryItems: [], activeArtifactSets: [{ slots: [] }] },
  };

  // Hold /api/profile open to inspect the mid-load state
  let resolveProfile;
  const { window } = setupDom(
    html,
    new Map([
      ["egg-forge-eid", eid],
      ["egg-forge-accounts", JSON.stringify([{ eid, name: "Real farmer" }])],
    ]),
    "https://example.test/",
    false,
  );
  t.after(() => window.close());
  window.fetch = (url) => {
    if (url === "/api/profile")
      return new Promise((resolve) => {
        resolveProfile = resolve;
      });
    return Promise.resolve({ ok: true, json: async () => ({ snapshots: [] }) });
  };
  window.eval(dashboard);

  const $ = (id) => window.document.getElementById(id);
  // While loading: dashboard is hidden via .is-pending-profile, no demo stats rendered
  assert.equal(
    $("dashboard-view").classList.contains("is-pending-profile"),
    true,
  );
  assert.equal($("overall-stats").innerHTML, "");
  assert.equal($("profile-name").textContent, "Real farmer");
  assert.match($("message").textContent, /Loading your remembered farm/);

  // Switching to Progress while still loading shows loading state, never demo charts
  $("tab-progress").click();
  assert.equal($("progress-view").hidden, false);
  assert.equal($("progress-content").hidden, true);
  assert.equal($("progress-empty").hidden, false);
  assert.equal($("progress-empty").textContent, "Loading progress…");
  assert.equal($("progress-demo").getAttribute("aria-pressed"), "false");

  // Once the real profile resolves, dashboard unhides and renders real data
  resolveProfile({ ok: true, json: async () => fixture });
  await new Promise(setImmediate);
  assert.equal(
    $("dashboard-view").classList.contains("is-pending-profile"),
    false,
  );
  assert.notEqual($("overall-stats").innerHTML, "");
  assert.equal($("profile-name").textContent, "Real farmer");
});

test("failed startup load keeps demo hidden, shows error on Progress, and lets Refresh retry", async (t) => {
  const html = readFileSync("src/page.html", "utf8");
  const dashboard = readFileSync("build/browser.js", "utf8");
  const eid = "EI0000000000000000";
  let attempts = 0;

  const { window } = setupDom(
    html,
    new Map([
      ["egg-forge-eid", eid],
      ["bock-section", "progress"],
    ]),
    "https://example.test/",
    false,
  );
  t.after(() => window.close());
  window.fetch = async (url) => {
    if (url === "/api/profile") {
      attempts++;
      if (attempts === 1) throw Error("Network unavailable");
      return {
        ok: true,
        json: async () => ({
          userName: "Recovered farm",
          approxTime: Math.floor(Date.now() / 1000) - 60,
          game: { permitLevel: 1, soulEggsD: 1e10, epicResearch: [] },
          farms: [
            {
              eggType: 18,
              farmType: 2,
              numChickens: 1000,
              habs: [7],
              vehicles: [0],
              lastStepTime: Math.floor(Date.now() / 1000) - 60,
            },
          ],
          artifactsDb: {
            inventoryItems: [],
            activeArtifactSets: [{ slots: [] }],
          },
        }),
      };
    }
    return { ok: true, json: async () => ({ snapshots: [] }) };
  };
  window.eval(dashboard);
  await new Promise(setImmediate);

  const $ = (id) => window.document.getElementById(id);
  assert.equal(attempts, 1);
  assert.equal(
    $("dashboard-view").classList.contains("is-pending-profile"),
    true,
  );
  assert.equal($("overall-stats").innerHTML, "");
  assert.equal($("progress-empty").textContent, "Network unavailable");
  assert.equal($("refresh-btn").classList.contains("hidden"), false);
  assert.equal($("refresh-btn").disabled, false);

  // Clicking Refresh clears the old Progress error while retrying, updates on a second failure,
  // and reveals the dashboard when a subsequent retry succeeds
  let rejectSecond;
  const prevFetch = window.fetch;
  window.fetch = (url, options) => {
    if (url === "/api/profile" && attempts === 1) {
      attempts++;
      return new Promise((_, reject) => {
        rejectSecond = reject;
      });
    }
    return prevFetch(url, options);
  };
  $("refresh-btn").click();
  assert.equal($("progress-empty").textContent, "Loading progress…");
  rejectSecond(Error("Egg, Inc. timed out"));
  await new Promise(setImmediate);
  assert.equal(attempts, 2);
  assert.equal($("progress-empty").textContent, "Egg, Inc. timed out");
  assert.equal(
    $("dashboard-view").classList.contains("is-pending-profile"),
    true,
  );

  $("refresh-btn").click();
  await new Promise(setImmediate);
  assert.equal(attempts, 3);
  assert.equal(
    $("dashboard-view").classList.contains("is-pending-profile"),
    false,
  );
  assert.equal($("profile-name").textContent, "Recovered farm");
});

test("account switch superseding a pending startup load surfaces its failure on Progress", async (t) => {
  const html = readFileSync("src/page.html", "utf8");
  const dashboard = readFileSync("build/browser.js", "utf8");
  const eidA = "EI0000000000000000";
  const eidB = "EI0000000000000001";

  const { window } = setupDom(
    html,
    new Map([
      ["egg-forge-eid", eidA],
      [
        "egg-forge-accounts",
        JSON.stringify([
          { eid: eidA, name: "Farm A" },
          { eid: eidB, name: "Farm B" },
        ]),
      ],
      ["bock-section", "progress"],
    ]),
    "https://example.test/",
    false,
  );
  t.after(() => window.close());
  window.fetch = (url, options) => {
    if (url === "/api/profile") {
      const body = JSON.parse(options.body);
      if (body.eid === eidA) return new Promise(() => {});
      return Promise.reject(Error("Switch failed"));
    }
    return Promise.resolve({ ok: true, json: async () => ({ snapshots: [] }) });
  };
  window.eval(dashboard);

  const $ = (id) => window.document.getElementById(id);
  assert.equal($("progress-empty").textContent, "Loading progress…");

  // Open profile menu and switch to Farm B while Farm A's startup fetch is still in flight
  $("connect-toggle").click();
  const switchBtn = [...$("profile-menu").querySelectorAll("button")].find(
    (b) => b.textContent.includes("Farm B"),
  );
  assert.ok(switchBtn, "saved Farm B switch button should exist");
  switchBtn.click();
  await new Promise(setImmediate);
  assert.equal($("progress-empty").textContent, "Switch failed");
  assert.equal(
    $("dashboard-view").classList.contains("is-pending-profile"),
    true,
  );
});

test("first-time visitors without a remembered Egg ID still see demo data immediately", async (t) => {
  const win = await bootPage("/");
  t.after(() => win.close());
  const $ = (id) => win.document.getElementById(id);
  assert.equal(
    $("dashboard-view").classList.contains("is-pending-profile"),
    false,
  );
  assert.notEqual($("overall-stats").innerHTML, "");
  assert.equal($("profile-name").textContent, "Connect ID");
});

test("Settings home-screen install row stays hidden by default, prompts on beforeinstallprompt, and shows iOS Safari hint", async () => {
  const { mountInstallApp } = await import("../src/ui/install-app.js");
  const html = `
    <div id="row" hidden>
      <span id="sub"></span>
      <button id="btn" hidden>Install</button>
    </div>`;

  // 1. Chromium beforeinstallprompt: dismissal hides row and consumes event; fresh event recovers
  const { window: chromeWin } = setupDom(html);
  const row = chromeWin.document.getElementById("row");
  const btn = chromeWin.document.getElementById("btn");
  const sub = chromeWin.document.getElementById("sub");
  mountInstallApp(row, btn, sub, chromeWin);
  assert.equal(row.hidden, true);

  let firstPrompts = 0;
  const dismissedEvent = new chromeWin.Event("beforeinstallprompt", {
    cancelable: true,
  });
  dismissedEvent.prompt = async () => {
    firstPrompts++;
    if (firstPrompts > 1) throw Error("prompt() called twice on one event");
  };
  dismissedEvent.userChoice = Promise.resolve({ outcome: "dismissed" });
  chromeWin.dispatchEvent(dismissedEvent);
  assert.equal(dismissedEvent.defaultPrevented, true);
  assert.equal(row.hidden, false);
  assert.equal(btn.hidden, false);

  btn.click();
  await new Promise(setImmediate);
  assert.equal(firstPrompts, 1);
  assert.equal(row.hidden, true);
  assert.equal(btn.hidden, true);

  // Extra click must not call prompt() again on the consumed event
  btn.click();
  await new Promise(setImmediate);
  assert.equal(firstPrompts, 1);

  // A fresh beforeinstallprompt re-enables the row and accepts cleanly
  let secondPrompts = 0;
  const acceptedEvent = new chromeWin.Event("beforeinstallprompt", {
    cancelable: true,
  });
  acceptedEvent.prompt = async () => {
    secondPrompts++;
  };
  acceptedEvent.userChoice = Promise.resolve({ outcome: "accepted" });
  chromeWin.dispatchEvent(acceptedEvent);
  assert.equal(row.hidden, false);
  assert.equal(btn.hidden, false);

  btn.click();
  await new Promise(setImmediate);
  assert.equal(secondPrompts, 1);
  assert.equal(row.hidden, true);

  // 2. iOS Safari shows Share -> Add to Home Screen hint without a fake button
  const { window: iosWin } = setupDom(html);
  Object.defineProperty(iosWin.navigator, "userAgent", {
    value:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    configurable: true,
  });
  const iosRow = iosWin.document.getElementById("row");
  const iosBtn = iosWin.document.getElementById("btn");
  const iosSub = iosWin.document.getElementById("sub");
  mountInstallApp(iosRow, iosBtn, iosSub, iosWin);
  assert.equal(iosRow.hidden, false);
  assert.equal(iosBtn.hidden, true);
  assert.match(iosSub.textContent, /Add to Home Screen/);

  // 3. Standalone mode keeps the row hidden even on iOS
  const { window: standaloneWin } = setupDom(html);
  Object.defineProperty(standaloneWin.navigator, "standalone", {
    value: true,
    configurable: true,
  });
  const sRow = standaloneWin.document.getElementById("row");
  mountInstallApp(
    sRow,
    standaloneWin.document.getElementById("btn"),
    standaloneWin.document.getElementById("sub"),
    standaloneWin,
  );
  assert.equal(sRow.hidden, true);
});
