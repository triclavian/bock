import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
import { setupDom } from "./helpers/dom.mjs";
import { displayNumber, relativeAge, fmt } from "../src/ui/display.js";
const windows = [];
const html = await readFile("src/page.html", "utf8");
const dashboard = await readFile("build/browser.js", "utf8");
const session = (
  await build({
    entryPoints: ["test/helpers/session.mjs"],
    bundle: true,
    write: false,
  })
).outputFiles[0].text;
const fixture = (name) => ({
  userName: name,
  approxTime: Math.floor(Date.now() / 1000) - 120,
  game: { permitLevel: 1, soulEggsD: 1e10, epicResearch: [] },
  farms: [
    {
      eggType: 18,
      farmType: 2,
      numChickens: 1000,
      habs: [7],
      vehicles: [0],
      lastStepTime: Math.floor(Date.now() / 1000) - 120,
    },
  ],
  artifactsDb: { inventoryItems: [], activeArtifactSets: [{ slots: [] }] },
});
function boot(
  storage,
  handler,
  address = "https://example.test/",
  code = session,
) {
  const { window } = setupDom(html, storage, address, false);
  windows.push(window);
  const calls = [];
  window.fetch = async (url, options) => {
    calls.push({ url, ...options });
    return handler(url, options);
  };
  window.eval(code);
  return {
    window,
    el: (id) => window.document.getElementById(id),
    calls,
  };
}

// Keep full-bundle coverage for rendering, refresh, settings and error recovery.
const bootDashboard = (storage, handler) =>
  boot(storage, handler, undefined, dashboard);

const key = "egg-forge-eid",
  id = "EI0000000000000000",
  bookmarkId = "EI0000000000000001",
  response = (name) => ({ ok: true, json: async () => fixture(name) });

// Startup restore, manual save, failure recovery, and URL bookmark precedence
const automatic = bootDashboard(new Map([[key, id]]), async () =>
  response("Remembered farm"),
);
await new Promise(setImmediate);
assert.equal(automatic.calls.length, 1);
assert.equal(JSON.parse(automatic.calls[0].body).eid, id);
assert.equal(JSON.parse(automatic.calls[0].body).trackProgress, undefined);
assert.equal(automatic.el("profile-name").textContent, "Remembered farm");

const manual = boot(new Map(), async () => response("Manual farm"));
assert.equal(manual.calls.length, 0);
assert.equal(manual.el("track-progress").checked, true);
manual.el("eid").value = id.toLowerCase();
await manual.el("connect-form").onsubmit({ preventDefault() {} });
assert.equal(JSON.parse(manual.calls[0].body).trackProgress, true);

const failedStorage = new Map([[key, id]]),
  failed = boot(failedStorage, async () => {
    throw Error("Network unavailable");
  });
await new Promise(setImmediate);
assert.equal(failedStorage.get(key), id);
assert.equal(failed.el("load-btn").disabled, false);
assert.match(failed.el("message").textContent, /Network unavailable/);

const bookmarkedStorage = new Map([
  [key, id],
  ["egg-forge-tracking:" + bookmarkId, "false"],
]);
const bookmarked = boot(
  bookmarkedStorage,
  async () => response("Bookmarked farm"),
  "https://example.test/?eid=" + id + "#eid=" + bookmarkId,
);
await new Promise(setImmediate);
assert.equal(JSON.parse(bookmarked.calls[0].body).eid, bookmarkId);
assert.equal(JSON.parse(bookmarked.calls[0].body).trackProgress, undefined);
assert.equal(bookmarkedStorage.get(key), bookmarkId);

// Display number and relative age formatting
for (const [n, want] of [
  [1.2345, "1.23"],
  [123.456, "123.5"],
  [0.000123456, "0.000123"],
  [123456, "123,456"],
  [999999, "999,999"],
  [-12345, "-12,345"],
  [1.234567e24, "1.23 S"],
]) {
  assert.equal(displayNumber(n), want);
}
for (const [n, want] of [
  [1.2345, "1.23"],
  [99.99, "100"],
  [999.95, "1,000"],
]) {
  assert.equal(fmt(n), want);
}
for (const [age, want] of [
  [20, "just now"],
  [120, "2m ago"],
  [7200, "2h ago"],
  [172800, "2d ago"],
]) {
  assert.equal(relativeAge(100000 - age, 100000), want);
}

// Account-scoped farm and option restoration across startup, refresh, and account switch
const savedViewKey = "egg-forge-view-v1:" + id;
const persistent = new Map([
  [key, id],
  [
    savedViewKey,
    JSON.stringify({
      farm: "pov-progress",
      goal: "wealth",
      away: true,
      resocket: true,
      options: {
        "slot-filter": "all",
        "inventory-sort": "slots-asc",
        "rarity-filter": "2",
        search: "necklace",
      },
    }),
  ],
]);
const restored = bootDashboard(persistent, async () =>
  response("Remembered farm"),
);
await new Promise(setImmediate);
assert.equal(restored.el("farm-select").value, "-1");
assert.equal(
  restored.el("goals").querySelector("[aria-pressed=true]").dataset.goal,
  "wealth",
);
assert.equal(restored.el("resocket").checked, true);
assert.equal(restored.el("search").value, "necklace");
await restored.el("refresh-btn").onclick();
await new Promise(setImmediate);
assert.equal(restored.el("farm-select").value, "-1");

restored.el("eid").value = bookmarkId;
await restored.el("connect-form").onsubmit({ preventDefault() {} });
assert.equal(restored.el("rarity-filter").value, "all");
assert.equal(restored.el("search").value, "");
assert.equal(persistent.get(key), bookmarkId);

// Tracking opt-out requires confirmation, Cancel leaves history untouched, Delete sends /api/tracking
const optOutStorage = new Map([["egg-forge-tracking:" + id, "true"]]);
const optedOut = boot(optOutStorage, async (url, options) =>
  url === "/api/tracking"
    ? {
        ok: true,
        json: async () => ({
          enabled: JSON.parse(options.body).enabled,
          known: false,
          available: true,
        }),
      }
    : response("Untracked farm"),
);
optedOut.el("eid").value = id;
optedOut.el("track-progress").checked = false;
let deletion = optedOut.el("track-progress").onchange();
assert.equal(optedOut.el("delete-history-dialog").open, true);
assert.equal(optedOut.el("track-progress").checked, true);
assert.equal(optedOut.calls.length, 0);
optedOut.el("delete-history-dialog").close("cancel");
await deletion;
assert.equal(optedOut.calls.length, 0);
assert.equal(optedOut.el("track-progress").checked, true);

optedOut.el("track-progress").checked = false;
deletion = optedOut.el("track-progress").onchange();
optedOut.el("delete-history-dialog").close("delete");
await deletion;
assert.equal(optedOut.calls.length, 1);
assert.equal(optedOut.calls[0].url, "/api/tracking");
assert.equal(JSON.parse(optedOut.calls[0].body).enabled, false);
assert.equal(optedOut.el("track-progress").checked, false);
assert.equal(optOutStorage.get("egg-forge-tracking:" + id), "false");

// Failed deletion restores checkbox state
const failedDeletion = boot(
  new Map([["egg-forge-tracking:" + id, "true"]]),
  async (_url, options) =>
    options?.method === "POST" && !JSON.parse(options.body).readOnly
      ? { ok: false, json: async () => ({ error: "Deletion failed" }) }
      : {
          ok: true,
          json: async () => ({ enabled: true, known: true, available: true }),
        },
);
failedDeletion.el("eid").value = id;
failedDeletion.el("track-progress").checked = false;
deletion = failedDeletion.el("track-progress").onchange();
failedDeletion.el("delete-history-dialog").close("delete");
await deletion;
assert.equal(failedDeletion.el("track-progress").checked, true);
assert.match(failedDeletion.el("message").textContent, /Deletion failed/);

await Promise.all(windows.map((w) => w.happyDOM.close()));
console.log(
  "Session checks pass: startup restore, bookmarks, formatting, view persistence and tracking deletion confirmation.",
);
