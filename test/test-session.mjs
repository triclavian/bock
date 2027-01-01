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
  storage = new Map([
    [key, id],
    ["egg-forge-community-eid", id],
  ]),
  response = (name) => ({ ok: true, json: async () => fixture(name) });
const automatic = bootDashboard(storage, async () =>
  response("Remembered farm"),
);
await new Promise(setImmediate);
assert.equal(automatic.calls.length, 1);
assert.equal(JSON.parse(automatic.calls[0].body).eid, id);
assert.equal(automatic.el("eid").value, id);
assert.equal(JSON.parse(automatic.calls[0].body).trackProgress, undefined);
assert.equal(automatic.el("profile-name").textContent, "Remembered farm");
assert.match(automatic.el("farm-snapshot").textContent, /Saved 2m ago/);
assert.match(automatic.el("profile-sync").textContent, /Backup saved 2m ago/);
const manual = bootDashboard(new Map(), async () => response("Manual farm"));
assert.equal(manual.calls.length, 0);
assert.equal(manual.el("track-progress").checked, true);
manual.el("eid").value = id.toLowerCase();
await manual.el("connect-form").onsubmit({ preventDefault() {} });
assert.equal(manual.el("profile-name").textContent, "Manual farm");
assert.equal(JSON.parse(manual.calls[0].body).trackProgress, true);
const declined = boot(new Map(), async () => response("Private farm"));
declined.el("eid").value = id;
declined.el("track-progress").checked = false;
await declined.el("track-progress").onchange();
assert.equal(declined.el("delete-history-dialog").open, false);
assert.equal(declined.calls.length, 0);
await declined.el("connect-form").onsubmit({ preventDefault() {} });
assert.equal(JSON.parse(declined.calls[0].body).trackProgress, undefined);
const failedStorage = new Map([[key, id]]),
  failed = bootDashboard(failedStorage, async () => {
    throw Error("Network unavailable");
  });
await new Promise(setImmediate);
assert.equal(failedStorage.get(key), id);
assert.equal(failed.el("load-btn").disabled, false);
assert.match(failed.el("message").textContent, /Network unavailable/);
const bad = boot(new Map([[key, "invalid"]]), async () =>
  response("Should not load"),
);
assert.equal(bad.calls.length, 0);
const bookmarkId = "EI0000000000000001";
for (const address of [
  "https://example.test/?eid=" + bookmarkId.toLowerCase(),
  "https://example.test/#eid=" + bookmarkId,
  "https://example.test/?eid=" + id + "#eid=" + bookmarkId,
]) {
  const saved = new Map([
    [key, id],
    ["egg-forge-tracking:" + bookmarkId, "false"],
  ]);
  const bookmarked = boot(
    saved,
    async () => response("Bookmarked farm"),
    address,
  );
  await new Promise(setImmediate);
  assert.equal(bookmarked.calls.length, 1);
  const request = JSON.parse(bookmarked.calls[0].body);
  assert.equal(
    request.eid,
    bookmarkId,
    "bookmark takes precedence over last ID",
  );
  assert.equal(
    request.trackProgress,
    undefined,
    "bookmark cannot repeat a deletion",
  );
  assert.equal(bookmarked.el("eid").value, bookmarkId);
  assert.equal(saved.get(key), bookmarkId);
}
const invalidBookmark = boot(
  new Map([[key, id]]),
  async () => response("Remembered farm"),
  "https://example.test/?eid=invalid#eid=also-invalid",
);
await new Promise(setImmediate);
assert.equal(JSON.parse(invalidBookmark.calls[0].body).eid, id);
assert.equal(
  boot(
    new Map(),
    async () => response("Should not load"),
    "https://example.test/?eid=invalid",
  ).calls.length,
  0,
);
for (const [n, want] of [
  [123456, "123,456"],
  [123.456, "123.5"],
  [0.000123456, "0.000123"],
  [999999, "999,999"],
  [1.234567e24, "1.23 S"],
]) {
  assert.equal(displayNumber(n), want);
}
for (const [age, want] of [
  [20, "just now"],
  [120, "2m ago"],
  [7200, "2h ago"],
  [172800, "2d ago"],
]) {
  assert.equal(relativeAge(100000 - age, 100000), want);
}
assert.match(
  automatic.el("overall-stats").innerHTML,
  /<div class="stat-label"><a class="compare-soul" href="\/guides\/soul-eggs#pe=0&amp;se=10000000000&amp;te=0"[^>]*>Soul eggs ↗<\/a><\/div><div class="stat-value"><span class="stat-icon/,
);
console.log(
  "Session checks pass: startup restore, manual save, failure recovery, display precision, relative ages and icon placement.",
);

assert.equal(
  automatic.el("community-contracts"),
  null,
  "community contracts toggle is removed from settings",
);
assert.equal(
  JSON.parse(automatic.calls[0].body).communityContracts,
  undefined,
  "legacy localStorage community opt-in is ignored",
);
console.log(
  "Community contracts setting removed and legacy localStorage key is ignored.",
);

for (const [n, want] of [
  [1.2345, "1.23"],
  [12.345, "12.3"],
  [123.45, "123.5"],
  [1012, "1,012"],
  [-1234.5, "-1,235"],
  [1234.5, "1,235"],
  [12345, "12,345"],
  [123450, "123,450"],
  [999949, "999,949"],
  [999950, "999,950"],
  [-12345, "-12,345"],
  [0.012345, "0.0123"],
]) {
  assert.equal(displayNumber(n), want);
}
for (const [n, want] of [
  [1.2345, "1.23"],
  [12.345, "12.3"],
  [123.45, "123.5"],
  [99.99, "100"],
  [999.95, "1,000"],
  [77.16, "77.2"],
  [6.152, "6.15"],
]) {
  assert.equal(fmt(n), want);
}
console.log(
  "Display precision passes: commas below a million, compact larger suffixes and decimal precision.",
);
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
        "display-mode": "initials",
        "rarity-filter": "2",
        search: "necklace",
        "boost-context": "0",
        team: "no",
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
assert.equal(
  restored.el("play-mode").querySelector("[aria-pressed=true]").dataset.away ===
    "true",
  true,
);
assert.equal(restored.el("resocket").checked, true);
assert.equal(restored.el("slot-filter").value, "all");
assert.equal(restored.el("search").value, "necklace");
const delay = restored.el("contract-delay");
assert.equal(delay.value, "120");
delay.value = "0";
delay.onchange();
assert.equal(
  JSON.parse(persistent.get(savedViewKey)).options["contract-delay"],
  "0",
);
await restored.el("refresh-btn").onclick();
await new Promise(setImmediate);
assert.equal(delay.value, "0");
assert.equal(restored.el("farm-select").value, "-1");
assert.equal(restored.el("slot-filter").value, "all");
assert.equal(
  restored.el("goals").querySelector("[aria-pressed=true]").dataset.goal,
  "wealth",
);
assert.equal(automatic.el("slot-filter").value, "all");
console.log(
  "Account-scoped farm and option restoration passes startup and refresh; new views default to all artifacts.",
);

restored.el("eid").value = bookmarkId;
await restored.el("connect-form").onsubmit({ preventDefault() {} });
assert.equal(restored.el("rarity-filter").value, "all");
assert.equal(restored.el("search").value, "");
assert.equal(restored.el("boost-context").value, "auto");
assert.equal(restored.el("display-mode").value, "images");
assert.equal(delay.value, "120");
assert.equal(
  restored.window.document.body.classList.contains("display-initials"),
  false,
);
assert.equal(
  restored.el("play-mode").querySelector("[aria-pressed=true]").dataset.away,
  "false",
);
assert.equal(
  restored.window.sessionStorage.getItem("bock-tools-eid"),
  bookmarkId,
);
assert.equal(persistent.get(key), bookmarkId);
failed.el("eid").value = bookmarkId;
await failed.el("connect-form").onsubmit({ preventDefault() {} });
assert.equal(
  failedStorage.get(key),
  id,
  "failed switch keeps the last usable farm",
);
const legacyDefaults = bootDashboard(
  new Map([
    [key, id],
    [savedViewKey, JSON.stringify({ options: { "slot-filter": "1" } })],
  ]),
  async () => response("Updated defaults"),
);
await new Promise(setImmediate);
assert.equal(
  legacyDefaults.el("slot-filter").value,
  "all",
  "old implicit 1+ default migrates to all",
);
legacyDefaults.el("slot-filter").value = "1";
legacyDefaults.el("slot-filter").onchange();
await legacyDefaults.el("refresh-btn").onclick();
await new Promise(setImmediate);
assert.equal(
  legacyDefaults.el("slot-filter").value,
  "1",
  "new explicit filter choices remain remembered",
);
console.log(
  "All-artifact default migration preserves subsequent explicit slot filters.",
);

// Tracking defaults on for new manual loads, follows the saved preference and can
// be changed without another game-backup lookup.
const trackedStorage = new Map();
const tracked = boot(trackedStorage, async (url, options) => {
  if (url === "/api/tracking")
    return {
      ok: true,
      json: async () => ({
        enabled: JSON.parse(options.body).enabled,
        available: true,
      }),
    };
  return {
    ok: true,
    json: async () => ({
      ...fixture("Tracked farm"),
      tracking: { enabled: false, available: true },
    }),
  };
});
assert.equal(tracked.el("track-progress").checked, true);
tracked.el("eid").value = id;
await tracked.el("connect-form").onsubmit({ preventDefault() {} });
assert.equal(tracked.el("track-progress").checked, false);
tracked.el("track-progress").checked = true;
await tracked.el("track-progress").onchange();
assert.equal(tracked.calls.filter((c) => c.url === "/api/profile").length, 1);
assert.equal(JSON.parse(tracked.calls.at(-1).body).enabled, true);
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
assert.equal(optedOut.el("delete-history-id").textContent, id);
assert.equal(optedOut.el("track-progress").checked, true);
assert.equal(
  optedOut.calls.length,
  0,
  "opening the warning sends no deletion request",
);
assert.equal(
  optOutStorage.get("egg-forge-tracking:" + id),
  "true",
  "pending confirmation does not persist an opt-out",
);
optedOut.el("delete-history-dialog").close("cancel");
await deletion;
assert.equal(optedOut.calls.length, 0, "Cancel leaves history untouched");
assert.equal(optedOut.el("track-progress").checked, true);
assert.equal(optOutStorage.get("egg-forge-tracking:" + id), "true");
optedOut.el("track-progress").checked = false;
deletion = optedOut.el("track-progress").onchange();
optedOut.el("delete-history-dialog").close("delete");
await deletion;
assert.equal(
  optedOut.calls.length,
  1,
  "pre-load opt-out deletes any existing history",
);
assert.equal(optedOut.calls[0].url, "/api/tracking");
assert.equal(JSON.parse(optedOut.calls[0].body).enabled, false);
assert.equal(optedOut.el("track-progress").checked, false);
assert.equal(optOutStorage.get("egg-forge-tracking:" + id), "false");
await optedOut.el("connect-form").onsubmit({ preventDefault() {} });
assert.equal(JSON.parse(optedOut.calls.at(-1).body).trackProgress, undefined);
const restoredOptOut = boot(optOutStorage, async () =>
  response("Still untracked"),
);
await new Promise(setImmediate);
assert.equal(
  JSON.parse(restoredOptOut.calls[0].body).trackProgress,
  undefined,
  "a remembered opt-out never repeats the deletion on reload",
);
assert.equal(restoredOptOut.el("track-progress").checked, false);
const reconnected = boot(new Map(optOutStorage), async () => ({
  ok: true,
  json: async () => ({
    ...fixture("Enrolled elsewhere"),
    tracking: { available: true, enabled: true },
  }),
}));
await new Promise(setImmediate);
assert.equal(JSON.parse(reconnected.calls[0].body).trackProgress, undefined);
assert.equal(reconnected.el("track-progress").checked, true);
// A prior destructive return value must never turn Escape into confirmation.
optedOut.el("track-progress").checked = true;
await optedOut.el("track-progress").onchange();
const beforeEscape = optedOut.calls.length;
optedOut.el("track-progress").checked = false;
deletion = optedOut.el("track-progress").onchange();
assert.equal(optedOut.el("delete-history-dialog").returnValue, "cancel");
optedOut.el("delete-history-dialog").close();
await deletion;
assert.equal(optedOut.calls.length, beforeEscape);
assert.equal(optedOut.el("track-progress").checked, true);
assert.equal(optOutStorage.get("egg-forge-tracking:" + id), "true");
// Confirmation is tied to the ID shown in the warning.
optedOut.el("track-progress").checked = false;
deletion = optedOut.el("track-progress").onchange();
optedOut.el("eid").value = bookmarkId;
optedOut.el("delete-history-dialog").close("delete");
await deletion;
assert.equal(
  optedOut.calls.length,
  beforeEscape,
  "switching IDs cannot apply a stale confirmation",
);
const failedDeletion = bootDashboard(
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
assert.equal(failedDeletion.el("track-progress").disabled, false);
assert.match(failedDeletion.el("message").textContent, /Deletion failed/);
assert.match(html, /value="cancel" autofocus/);
console.log(
  "Tracking UI passes checked default, local opt-out, preference-only updates, deletion confirmation, Cancel/Escape without writes, ID isolation and failed-deletion recovery.",
);

// A stale on preference from another browser must not re-enable a remote opt-out.
const staleOnStorage = new Map([
  [key, id],
  ["egg-forge-tracking:" + id, "true"],
]);
const staleOn = boot(staleOnStorage, async () => ({
  ok: true,
  json: async () => ({
    ...fixture("Still opted out"),
    tracking: { enabled: false, available: true },
  }),
}));
await new Promise(setImmediate);
assert.equal(JSON.parse(staleOn.calls[0].body).trackProgress, undefined);
assert.equal(staleOn.el("track-progress").checked, false);
assert.equal(staleOnStorage.get("egg-forge-tracking:" + id), "false");

// Checking an unloaded ID is an explicit opt-in, consumed once when sent.
const newChoice = boot(new Map(), async () => ({
  ok: true,
  json: async () => ({
    ...fixture("Explicit opt-in"),
    tracking: { enabled: true, available: true },
  }),
}));
newChoice.el("eid").value = id;
newChoice.el("track-progress").checked = true;
await newChoice.el("track-progress").onchange();
assert.equal(newChoice.calls.length, 0);
await newChoice.el("connect-form").onsubmit({ preventDefault() {} });
assert.equal(JSON.parse(newChoice.calls[0].body).trackProgress, true);
newChoice.el("refresh-btn").onclick();
await new Promise(setImmediate);
assert.equal(JSON.parse(newChoice.calls.at(-1).body).trackProgress, undefined);

const unavailable = bootDashboard(new Map([[key, id]]), async () => ({
  ok: true,
  json: async () => ({
    ...fixture("Usable farm"),
    tracking: { enabled: true, available: false },
  }),
}));
await new Promise(setImmediate);
assert.equal(unavailable.el("profile-name").textContent, "Usable farm");
assert.match(
  unavailable.el("message").textContent,
  /Progress tracking is temporarily unavailable/,
);

// A cross-tab opt-out invalidates a previously confirmed tracking preference.
const crossStorage = new Map(),
  cross = boot(crossStorage, async (url) =>
    url === "/api/tracking"
      ? {
          ok: true,
          json: async () => ({ enabled: true, known: true, available: true }),
        }
      : response("Connected"),
  );
cross.el("eid").value = id;
cross.el("eid").oninput();
await new Promise(setImmediate);
assert.equal(cross.calls[0].url, "/api/tracking");
assert.deepEqual(JSON.parse(cross.calls[0].body), { eid: id, readOnly: true });
const crossKey = "egg-forge-tracking:" + id;
crossStorage.set(crossKey, "false");
cross.window.dispatchEvent(
  new cross.window.StorageEvent("storage", {
    key: crossKey,
    newValue: "false",
  }),
);
assert.equal(cross.el("track-progress").checked, false);
cross.el("track-progress").checked = true;
await cross.el("track-progress").onchange();
assert.equal(
  cross.calls.length,
  1,
  "re-checking an unloaded ID waits for submit",
);
await cross.el("connect-form").onsubmit({ preventDefault() {} });
assert.equal(JSON.parse(cross.calls.at(-1).body).trackProgress, true);

// A paused missing-in-game farm with saved history can be deleted from a fresh browser without a game lookup.
const pausedStorage = new Map(),
  pausedMissingId = "EI0000000000000044",
  paused = bootDashboard(pausedStorage, async (url, options) => {
    if (url === "/api/tracking") {
      const body = JSON.parse(options.body);
      if (body.readOnly)
        return {
          ok: true,
          json: async () => ({
            enabled: false,
            known: true,
            hasHistory: true,
            available: true,
          }),
        };
      return {
        ok: true,
        json: async () => ({
          enabled: false,
          known: false,
          hasHistory: false,
          available: true,
        }),
      };
    }
    return {
      ok: false,
      status: 404,
      json: async () => ({
        error: "No player found for this Egg ID.",
        code: "PLAYER_NOT_FOUND",
      }),
    };
  });
paused.el("eid").value = pausedMissingId;
paused.el("eid").oninput();
await new Promise(setImmediate);
assert.equal(paused.el("track-progress").checked, false);
assert.equal(paused.el("paused-history-row").hidden, false);
let pausedDelete = paused.el("delete-paused-history").onclick();
assert.equal(paused.el("delete-history-dialog").open, true);
assert.equal(paused.el("delete-history-id").textContent, pausedMissingId);
paused.el("delete-history-dialog").close("cancel");
await pausedDelete;
assert.equal(paused.calls.length, 1);
assert.equal(paused.el("paused-history-row").hidden, false);
pausedDelete = paused.el("delete-paused-history").onclick();
paused.el("delete-history-dialog").close("delete");
await pausedDelete;
assert.equal(paused.calls.length, 2);
assert.equal(paused.calls[1].url, "/api/tracking");
assert.deepEqual(JSON.parse(paused.calls[1].body), {
  eid: pausedMissingId,
  enabled: false,
});
assert.equal(paused.el("paused-history-row").hidden, true);
assert.equal(
  pausedStorage.get("egg-forge-tracking:" + pausedMissingId),
  "false",
);

await Promise.all(windows.map((w) => w.happyDOM.close()));
