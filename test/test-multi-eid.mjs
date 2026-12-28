import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as tick } from "node:timers/promises";
import { bootPage } from "./helpers/page.mjs";
import {
  ACTIVE_EID_KEY,
  SAVED_ACCOUNTS_KEY,
  TOOLS_EID_KEY,
  activateSavedAccount,
  maskPlayerId,
  readSavedAccounts,
  reconcileToolsSession,
  rememberSavedAccount,
  removeSavedAccount,
  resolveToolsStartupEid,
  updateSavedAccountName,
} from "../src/ui/saved-accounts.js";
import { PAGE } from "../build/page.js";
import { TOOLS_PAGE } from "../build/tools.js";
import { GUIDES_PAGE } from "../build/guides.js";

const EID_1 = "EI0000000000000001";
const EID_2 = "EI0000000000000002";
const EID_3 = "EI0000000000000003";

const dashboardBackup = (name, eggs = 1000) => ({
  userName: name,
  approxTime: Math.floor(Date.now() / 1000) - 60,
  game: { permitLevel: 1, soulEggsD: 1e10, epicResearch: [] },
  farms: [
    {
      eggType: 18,
      farmType: 2,
      numChickens: eggs,
      habs: [7],
      vehicles: [0],
      lastStepTime: Math.floor(Date.now() / 1000) - 60,
    },
  ],
  artifactsDb: { inventoryItems: [], activeArtifactSets: [{ slots: [] }] },
  tracking: { available: true, enabled: false },
});

const guidePayload = (name, te = 5) => ({
  name,
  guide: {
    name,
    permit: "pro",
    epicDone: [],
    gear: {},
    buffs: { 1: 1, 2: 1, 3: 1, 4: 1, 6: 1, 9: 1 },
    eb: 1e20,
    te,
    epicHatch: 20,
    calm: 20,
    lifePct: 0,
    lab: 10,
    layingLevel: 20,
    luck: { rows: [], missions: 0, level: 1 },
  },
  tracking: { available: true, enabled: false },
});

function withFakeLocalStorage(fn) {
  const store = new Map();
  const prev = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  try {
    return fn(store);
  } finally {
    globalThis.localStorage = prev;
  }
}

test("saved-accounts storage migrates legacy EID, deduplicates, preserves order, masks IDs, and handles removals", () => {
  assert.equal(maskPlayerId(EID_1), "EI…0001");
  assert.equal(maskPlayerId("invalid"), "");

  withFakeLocalStorage((store) => {
    store.set(ACTIVE_EID_KEY, EID_1);
    assert.deepEqual(readSavedAccounts(), [{ eid: EID_1, name: "" }]);

    // Auto/refresh name update populates migrated legacy entry
    updateSavedAccountName(EID_1, "Main Farm");
    assert.deepEqual(readSavedAccounts(), [{ eid: EID_1, name: "Main Farm" }]);

    // Generic fallback names never overwrite a real player nickname
    updateSavedAccountName(EID_1, "Your farm");
    assert.deepEqual(readSavedAccounts(), [{ eid: EID_1, name: "Main Farm" }]);

    // Case-insensitive additions preserve insertion order and deduplicate
    rememberSavedAccount(EID_2.toLowerCase(), "Alt Farm");
    rememberSavedAccount(EID_1, "Main Farm Renamed");
    assert.deepEqual(readSavedAccounts(), [
      { eid: EID_1, name: "Main Farm Renamed" },
      { eid: EID_2, name: "Alt Farm" },
    ]);

    // Removing a non-active account keeps ACTIVE_EID_KEY intact
    removeSavedAccount(EID_2);
    assert.equal(store.get(ACTIVE_EID_KEY), EID_1);
    assert.deepEqual(readSavedAccounts(), [
      { eid: EID_1, name: "Main Farm Renamed" },
    ]);

    // Removing the active account promotes the next saved account
    rememberSavedAccount(EID_2, "Alt Farm");
    removeSavedAccount(EID_1);
    assert.equal(store.get(ACTIVE_EID_KEY), EID_2);
    assert.deepEqual(readSavedAccounts(), [{ eid: EID_2, name: "Alt Farm" }]);

    // Removing the last account clears ACTIVE_EID_KEY
    removeSavedAccount(EID_2);
    assert.equal(store.has(ACTIVE_EID_KEY), false);
    assert.deepEqual(readSavedAccounts(), []);

    // Corrupted JSON and invalid entries are ignored safely
    store.set(SAVED_ACCOUNTS_KEY, "{not-json");
    assert.deepEqual(readSavedAccounts(), []);
    store.set(
      SAVED_ACCOUNTS_KEY,
      JSON.stringify([
        { eid: "bad", name: "Nope" },
        { eid: EID_3.toLowerCase(), name: "Mini" },
        { eid: EID_3, name: "Duplicate" },
      ]),
    );
    assert.deepEqual(readSavedAccounts(), [{ eid: EID_3, name: "Mini" }]);

    // Unsaved IDs are not resurrected by updateSavedAccountName
    updateSavedAccountName(EID_1, "Ghost");
    assert.deepEqual(readSavedAccounts(), [{ eid: EID_3, name: "Mini" }]);
  });
});

test("Dashboard saves multiple EIDs, switches via header dropdown and Settings without mutating tracking, and supports removal", async (t) => {
  const names = new Map([
    [EID_1, "Main Farm"],
    [EID_2, "<Alt & Farm>"],
  ]);
  const profileRequests = [];
  const trackingRequests = [];

  const win = await bootPage("/", {
    fetchImpl: async (url, init) => {
      const body = JSON.parse(init.body);
      if (url === "/api/tracking") {
        trackingRequests.push(body);
        return Response.json({ available: true, known: false, enabled: false });
      }
      profileRequests.push(body);
      return Response.json(dashboardBackup(names.get(body.eid) || "Unknown"));
    },
  });
  t.after(() => win.close());
  const $ = (id) => win.document.getElementById(id);

  // With 0 accounts, clicking profile pill opens Settings directly
  $("connect-toggle").click();
  assert.equal($("settings-dialog").open, true);
  assert.equal($("saved-accounts").hidden, true);

  // Load first account manually
  $("eid").value = EID_1;
  $("connect-form").dispatchEvent(
    new win.Event("submit", { bubbles: true, cancelable: true }),
  );
  await tick();
  assert.equal($("profile-name").textContent, "Main Farm");
  assert.equal($("settings-dialog").open, false);
  assert.equal($("connect-toggle").classList.contains("has-switcher"), false);

  // With 1 active account, clicking profile pill still opens Settings directly
  $("connect-toggle").click();
  assert.equal($("settings-dialog").open, true);
  assert.equal($("saved-accounts").hidden, false);

  // Load second account manually (with HTML characters in name to verify XSS safety)
  $("eid").value = EID_2;
  $("connect-form").dispatchEvent(
    new win.Event("submit", { bubbles: true, cancelable: true }),
  );
  await tick();
  assert.equal($("profile-name").textContent, "<Alt & Farm>");
  assert.equal($("settings-dialog").open, false);
  assert.equal($("connect-toggle").classList.contains("has-switcher"), true);
  assert.equal($("connect-toggle").getAttribute("aria-haspopup"), "menu");

  const storedAccounts = JSON.parse(
    win.localStorage.getItem(SAVED_ACCOUNTS_KEY),
  );
  assert.deepEqual(storedAccounts, [
    { eid: EID_1, name: "Main Farm" },
    { eid: EID_2, name: "<Alt & Farm>" },
  ]);

  // Clicking profile pill now opens the dropdown instead of Settings
  $("connect-toggle").click();
  assert.equal($("settings-dialog").open, false);
  assert.equal($("profile-menu").hidden, false);
  assert.equal($("connect-toggle").getAttribute("aria-expanded"), "true");

  // Dropdown masks full EIDs and safely renders special characters
  assert.ok(!$("profile-menu").innerHTML.includes("<Alt"));
  assert.ok(!$("profile-menu").textContent.includes(EID_1));
  assert.match($("profile-menu").textContent, /EI…0001/);
  assert.match($("profile-menu").textContent, /EI…0002/);
  assert.equal(
    $("profile-menu")
      .querySelector(`[data-saved-eid="${EID_2}"]`)
      .getAttribute("aria-current"),
    "true",
  );

  // Mutual exclusion: opening Tools menu closes profile dropdown
  $("tools-menu-btn").click();
  assert.equal($("tools-menu").hidden, false);
  assert.equal($("profile-menu").hidden, true);
  $("connect-toggle").click();
  assert.equal($("profile-menu").hidden, false);
  assert.equal($("tools-menu").hidden, true);

  // Escape closes profile dropdown
  win.document.dispatchEvent(
    new win.KeyboardEvent("keydown", { key: "Escape" }),
  );
  assert.equal($("profile-menu").hidden, true);

  // ArrowDown opens profile dropdown and focuses first menu item
  $("connect-toggle").dispatchEvent(
    new win.KeyboardEvent("keydown", { key: "ArrowDown" }),
  );
  assert.equal($("profile-menu").hidden, false);
  assert.equal(
    win.document.activeElement,
    $("profile-menu").querySelector(`[data-saved-eid="${EID_1}"]`),
  );

  // Switch back to Account 1 via dropdown without mutating tracking
  $("profile-menu").querySelector(`[data-saved-eid="${EID_1}"]`).click();
  await tick();
  assert.equal($("profile-menu").hidden, true);
  assert.equal($("profile-name").textContent, "Main Farm");
  assert.equal(win.localStorage.getItem(ACTIVE_EID_KEY), EID_1);
  assert.equal(win.sessionStorage.getItem(TOOLS_EID_KEY), EID_1);
  assert.equal(profileRequests.at(-1).eid, EID_1);
  assert.equal(profileRequests.at(-1).trackProgress, undefined);

  // "+ Add Egg ID" opens Settings with empty focused input
  $("connect-toggle").click();
  $("profile-menu").querySelector("[data-account-add]").click();
  assert.equal($("profile-menu").hidden, true);
  assert.equal($("settings-dialog").open, true);
  assert.equal($("eid").value, "");
  assert.equal(win.document.activeElement, $("eid"));

  // Switch to Account 2 from inside Settings saved accounts list
  $("saved-accounts").querySelector(`[data-saved-eid="${EID_2}"]`).click();
  await tick();
  assert.equal($("settings-dialog").open, false);
  assert.equal($("profile-name").textContent, "<Alt & Farm>");
  assert.equal(profileRequests.at(-1).trackProgress, undefined);

  // Remove Account 1 from Settings without touching /api/tracking
  const trackingBeforeRemove = trackingRequests.length;
  $("settings-btn").click();
  $("saved-accounts").querySelector(`[data-remove-eid="${EID_1}"]`).click();
  assert.equal(trackingRequests.length, trackingBeforeRemove);
  assert.deepEqual(JSON.parse(win.localStorage.getItem(SAVED_ACCOUNTS_KEY)), [
    { eid: EID_2, name: "<Alt & Farm>" },
  ]);
  assert.equal($("connect-toggle").classList.contains("has-switcher"), false);
  $("close-settings").click();

  // Cross-tab storage update refreshes switcher
  win.localStorage.setItem(
    SAVED_ACCOUNTS_KEY,
    JSON.stringify([
      { eid: EID_2, name: "<Alt & Farm>" },
      { eid: EID_3, name: "Third Farm" },
    ]),
  );
  win.dispatchEvent(
    new win.StorageEvent("storage", { key: SAVED_ACCOUNTS_KEY }),
  );
  assert.equal($("connect-toggle").classList.contains("has-switcher"), true);
});

test("Tools supports multiple saved EIDs in header dropdown, Settings, and inline Switch farm form", async (t) => {
  const names = new Map([
    [EID_1, "Alpha Farm"],
    [EID_2, "Beta Farm"],
  ]);
  const win = await bootPage("/tools/eggs-laid", {
    storage: {
      [ACTIVE_EID_KEY]: EID_1,
      [SAVED_ACCOUNTS_KEY]: JSON.stringify([
        { eid: EID_1, name: "Alpha Farm" },
        { eid: EID_2, name: "Beta Farm" },
      ]),
    },
    fetchImpl: async (_url, init) => {
      const { eid } = JSON.parse(init.body);
      return Response.json({
        name: names.get(eid) || "Farm",
        eggs: [{ egg: 1, total: eid === EID_1 ? 100 : 200 }],
      });
    },
  });
  t.after(() => win.close());
  const $ = (id) => win.document.getElementById(id);
  await tick();

  assert.equal($("name").textContent, "Alpha Farm");
  assert.equal($("connect-toggle").classList.contains("has-switcher"), true);

  // Switch via header dropdown
  $("connect-toggle").click();
  assert.equal($("profile-menu").hidden, false);
  $("profile-menu").querySelector(`[data-saved-eid="${EID_2}"]`).click();
  await tick();
  assert.equal($("name").textContent, "Beta Farm");
  assert.equal(win.localStorage.getItem(ACTIVE_EID_KEY), EID_2);
  assert.equal(win.sessionStorage.getItem(TOOLS_EID_KEY), EID_2);

  // Switch farm clears report and reveals inline saved accounts picker
  $("change").click();
  assert.equal($("load").hidden, false);
  assert.equal($("load-saved-accounts").hidden, false);
  assert.equal(
    $("load-saved-accounts").querySelectorAll("[data-saved-eid]").length,
    2,
  );

  // Click saved account chip on #load form to load Alpha Farm directly
  $("load-saved-accounts").querySelector(`[data-saved-eid="${EID_1}"]`).click();
  await tick();
  assert.equal($("load").hidden, true);
  assert.equal($("name").textContent, "Alpha Farm");

  // Static tools disable the account switcher even with multiple saved IDs
  const staticWin = await bootPage("/tools/consumption", {
    storage: {
      [SAVED_ACCOUNTS_KEY]: JSON.stringify([
        { eid: EID_1, name: "Alpha Farm" },
        { eid: EID_2, name: "Beta Farm" },
      ]),
    },
  });
  t.after(() => staticWin.close());
  assert.equal(
    staticWin.document
      .getElementById("connect-toggle")
      .classList.contains("has-switcher"),
    false,
  );
  assert.equal(
    staticWin.document.getElementById("saved-accounts").hidden,
    true,
  );
});

test("Guides supports multiple saved EIDs in header dropdown, farm dialog, and Settings without mutating tracking", async (t) => {
  const requests = [];
  const win = await bootPage("/guides/enlightenment-diamond", {
    storage: {
      [ACTIVE_EID_KEY]: EID_1,
      [SAVED_ACCOUNTS_KEY]: JSON.stringify([
        { eid: EID_1, name: "Guide One" },
        { eid: EID_2, name: "Guide Two" },
      ]),
    },
    fetchImpl: async (url, init) => {
      const body = JSON.parse(init.body);
      if (url === "/api/tracking")
        return Response.json({ available: true, known: false, enabled: false });
      requests.push(body);
      return Response.json(
        guidePayload(
          body.eid === EID_1 ? "Guide One" : "Guide Two",
          body.eid === EID_1 ? 10 : 25,
        ),
      );
    },
  });
  t.after(() => win.close());
  const $ = (id) => win.document.getElementById(id);
  await tick();

  assert.equal($("guide-profile-name").textContent, "Guide One");
  assert.equal($("guide-connect").classList.contains("has-switcher"), true);

  // Switch via header dropdown
  $("guide-connect").click();
  assert.equal($("profile-menu").hidden, false);
  $("profile-menu").querySelector(`[data-saved-eid="${EID_2}"]`).click();
  await tick();
  assert.equal($("guide-profile-name").textContent, "Guide Two");
  assert.equal(win.localStorage.getItem(ACTIVE_EID_KEY), EID_2);
  assert.equal(requests.at(-1).eid, EID_2);
  assert.equal(requests.at(-1).trackProgress, undefined);

  // "+ Add Egg ID" opens #farm-dialog with cleared #guide-eid and visible saved list
  $("guide-connect").click();
  $("profile-menu").querySelector("[data-account-add]").click();
  assert.equal($("farm-dialog").open, true);
  assert.equal($("guide-eid").value, "");
  assert.equal($("guide-saved-accounts").hidden, false);
  assert.equal(
    $("guide-saved-accounts").querySelectorAll("[data-saved-eid]").length,
    2,
  );

  // Remove Guide One from inside #farm-dialog
  $("guide-saved-accounts")
    .querySelector(`[data-remove-eid="${EID_1}"]`)
    .click();
  assert.deepEqual(JSON.parse(win.localStorage.getItem(SAVED_ACCOUNTS_KEY)), [
    { eid: EID_2, name: "Guide Two" },
  ]);
  assert.equal($("guide-connect").classList.contains("has-switcher"), false);
  $("guide-cancel").click();

  // Settings "Switch ID" button opens #farm-dialog directly
  $("settings-btn").click();
  assert.equal($("guide-settings-saved-accounts").hidden, false);
  $("guide-settings-connect").click();
  assert.equal($("farm-dialog").open, true);
});

test("activating a second EID from a legacy egg-forge-eid preserves the previously remembered ID", async (t) => {
  // Helper-level check: directly from legacy A to B without updateSavedAccountName(A)
  withFakeLocalStorage((store) => {
    const sessionStore = new Map();
    const prevSession = globalThis.sessionStorage;
    globalThis.sessionStorage = {
      getItem: (k) => (sessionStore.has(k) ? sessionStore.get(k) : null),
      setItem: (k, v) => sessionStore.set(k, String(v)),
      removeItem: (k) => sessionStore.delete(k),
    };
    try {
      store.set(ACTIVE_EID_KEY, EID_1);
      activateSavedAccount(EID_2, "Bookmarked Alt");
      assert.deepEqual(readSavedAccounts(), [
        { eid: EID_1, name: "" },
        { eid: EID_2, name: "Bookmarked Alt" },
      ]);
      assert.equal(store.get(ACTIVE_EID_KEY), EID_2);
      assert.equal(sessionStore.get(TOOLS_EID_KEY), EID_2);
    } finally {
      globalThis.sessionStorage = prevSession;
    }
  });

  // End-to-end Dashboard bookmark check: legacy A in localStorage, open /?eid=B
  const win = await bootPage("/?eid=" + EID_2, {
    storage: { [ACTIVE_EID_KEY]: EID_1 },
    fetchImpl: async () => Response.json(dashboardBackup("Bookmarked Alt")),
  });
  t.after(() => win.close());
  await tick();

  assert.equal(win.localStorage.getItem(ACTIVE_EID_KEY), EID_2);
  assert.deepEqual(JSON.parse(win.localStorage.getItem(SAVED_ACCOUNTS_KEY)), [
    { eid: EID_1, name: "" },
    { eid: EID_2, name: "Bookmarked Alt" },
  ]);
  assert.equal(
    win.document
      .getElementById("connect-toggle")
      .classList.contains("has-switcher"),
    true,
  );
});

test("Tools reconciles a removed account in a second tab on storage event and reload while preserving Switch farm empty state", async (t) => {
  // Helper-level reconciliation check
  withFakeLocalStorage((store) => {
    const sessionStore = new Map();
    const prevSession = globalThis.sessionStorage;
    globalThis.sessionStorage = {
      getItem: (k) => (sessionStore.has(k) ? sessionStore.get(k) : null),
      setItem: (k, v) => sessionStore.set(k, String(v)),
      removeItem: (k) => sessionStore.delete(k),
    };
    try {
      store.set(
        SAVED_ACCOUNTS_KEY,
        JSON.stringify([{ eid: EID_2, name: "Beta Farm" }]),
      );
      store.set(ACTIVE_EID_KEY, EID_2);
      sessionStore.set(TOOLS_EID_KEY, EID_1);
      assert.equal(reconcileToolsSession(), null);
      assert.equal(sessionStore.has(TOOLS_EID_KEY), false);
      assert.equal(resolveToolsStartupEid(), EID_2);

      // Intentional Switch farm empty string is preserved
      sessionStore.set(TOOLS_EID_KEY, "");
      assert.equal(reconcileToolsSession(), "");
      assert.equal(resolveToolsStartupEid(), "");
    } finally {
      globalThis.sessionStorage = prevSession;
    }
  });

  // Live storage event in Tab 2 clears stale session ID when Tab 1 removes A
  const liveTab2 = await bootPage("/tools/eggs-laid", {
    storage: {
      [ACTIVE_EID_KEY]: EID_1,
      [SAVED_ACCOUNTS_KEY]: JSON.stringify([
        { eid: EID_1, name: "Alpha Farm" },
        { eid: EID_2, name: "Beta Farm" },
      ]),
    },
    fetchImpl: async () =>
      Response.json({ name: "Alpha Farm", eggs: [{ egg: 1, total: 100 }] }),
  });
  t.after(() => liveTab2.close());
  await tick();
  assert.equal(liveTab2.sessionStorage.getItem(TOOLS_EID_KEY), EID_1);

  // Simulate Tab 1 removing A from shared localStorage
  liveTab2.localStorage.setItem(
    SAVED_ACCOUNTS_KEY,
    JSON.stringify([{ eid: EID_2, name: "Beta Farm" }]),
  );
  liveTab2.localStorage.setItem(ACTIVE_EID_KEY, EID_2);
  liveTab2.dispatchEvent(
    new liveTab2.StorageEvent("storage", { key: SAVED_ACCOUNTS_KEY }),
  );
  assert.equal(liveTab2.sessionStorage.getItem(TOOLS_EID_KEY), null);

  // Reload in Tab 2 with stale sessionStorage[A] (even without prior storage event)
  const requested = [];
  const reloadedTab2 = await bootPage("/tools/eggs-laid", {
    storage: {
      [ACTIVE_EID_KEY]: EID_2,
      [SAVED_ACCOUNTS_KEY]: JSON.stringify([{ eid: EID_2, name: "Beta Farm" }]),
    },
    session: { [TOOLS_EID_KEY]: EID_1 },
    fetchImpl: async (_url, init) => {
      const { eid } = JSON.parse(init.body);
      requested.push(eid);
      return Response.json({
        name: "Beta Farm",
        eggs: [{ egg: 1, total: 200 }],
      });
    },
  });
  t.after(() => reloadedTab2.close());
  await tick();
  assert.deepEqual(requested, [EID_2]);
  assert.equal(
    reloadedTab2.document.getElementById("name").textContent,
    "Beta Farm",
  );
  assert.equal(reloadedTab2.sessionStorage.getItem(TOOLS_EID_KEY), EID_2);

  // Reload in Tab 2 when Tab 1 removed the last remaining account
  const requestedEmpty = [];
  const emptyReload = await bootPage("/tools/eggs-laid", {
    storage: { [SAVED_ACCOUNTS_KEY]: "[]" },
    session: { [TOOLS_EID_KEY]: EID_1 },
    fetchImpl: async (_url, init) => {
      requestedEmpty.push(JSON.parse(init.body).eid);
      return Response.json({ name: "Should not load", eggs: [] });
    },
  });
  t.after(() => emptyReload.close());
  await tick();
  assert.deepEqual(requestedEmpty, []);
  assert.equal(emptyReload.sessionStorage.getItem(TOOLS_EID_KEY), null);
  assert.equal(emptyReload.document.getElementById("load").hidden, false);

  // Reload in Tab 2 after intentional Switch farm preserves empty string and does not auto-load
  const requestedSwitched = [];
  const switchedReload = await bootPage("/tools/eggs-laid", {
    storage: {
      [ACTIVE_EID_KEY]: EID_2,
      [SAVED_ACCOUNTS_KEY]: JSON.stringify([{ eid: EID_2, name: "Beta Farm" }]),
    },
    session: { [TOOLS_EID_KEY]: "" },
    fetchImpl: async (_url, init) => {
      requestedSwitched.push(JSON.parse(init.body).eid);
      return Response.json({ name: "Should not load", eggs: [] });
    },
  });
  t.after(() => switchedReload.close());
  await tick();
  assert.deepEqual(requestedSwitched, []);
  assert.equal(switchedReload.sessionStorage.getItem(TOOLS_EID_KEY), "");
  assert.equal(switchedReload.document.getElementById("load").hidden, false);
});

test("profile dropdown caps height to viewport and scrolls on long account lists across all pages", () => {
  for (const [label, html] of [
    ["PAGE", PAGE],
    ["TOOLS_PAGE", TOOLS_PAGE],
    ["GUIDES_PAGE", GUIDES_PAGE],
  ]) {
    assert.match(
      html,
      /\.profile-dropdown\s*\{[^}]*max-height:\s*calc\(100dvh\s*-\s*80px\)[^}]*overflow-y:\s*auto/s,
      `${label}: .profile-dropdown caps height and scrolls`,
    );
    assert.match(
      html,
      /\.profile-menu-item,\s*\.profile-menu-action\s*\{[^}]*flex-shrink:\s*0/s,
      `${label}: profile menu items do not shrink inside scrollable menu`,
    );
  }
});

test("Settings clearly exposes '+ Add another Egg ID' and 'Add farm' across Dashboard, Tools, and Guides", async (t) => {
  // Dashboard Settings with 1 saved account
  const dash = await bootPage("/", {
    storage: { [ACTIVE_EID_KEY]: EID_1 },
    fetchImpl: async () => Response.json(dashboardBackup("Main Farm")),
  });
  t.after(() => dash.close());
  const d$ = (id) => dash.document.getElementById(id);
  await tick();

  assert.equal(d$("settings-account-heading").textContent, "Accounts");
  d$("settings-btn").click();
  assert.equal(d$("load-btn").textContent, "Load farm");
  const dashAdd = d$("saved-accounts").querySelector("[data-account-add]");
  assert.ok(dashAdd);
  assert.equal(dashAdd.textContent, "+ Add another Egg ID");

  dashAdd.click();
  assert.equal(d$("settings-dialog").open, true);
  assert.equal(d$("eid").value, "");
  assert.equal(dash.document.activeElement, d$("eid"));
  assert.equal(d$("load-btn").textContent, "Add farm");

  // Typing an unsaved ID keeps "Add farm"; clicking active saved row switches back to "Load farm"
  d$("eid").value = EID_2;
  d$("eid").oninput();
  assert.equal(d$("load-btn").textContent, "Add farm");
  d$("saved-accounts").querySelector(`[data-saved-eid="${EID_1}"]`).click();
  assert.equal(d$("eid").value, EID_1);
  assert.equal(d$("load-btn").textContent, "Load farm");

  // Tools Settings with 1 saved account
  const tools = await bootPage("/tools/eggs-laid", {
    storage: { [ACTIVE_EID_KEY]: EID_1 },
    fetchImpl: async () =>
      Response.json({ name: "Main Farm", eggs: [{ egg: 1, total: 10 }] }),
  });
  t.after(() => tools.close());
  const t$ = (id) => tools.document.getElementById(id);
  await tick();

  assert.equal(t$("tools-account-heading").textContent, "Accounts");
  assert.equal(t$("change").textContent, "+ Add Egg ID");
  t$("change").click();
  assert.equal(t$("change").textContent, "Connect ID");
  assert.equal(
    t$("load").querySelector("button.primary").textContent,
    "Add farm",
  );

  // Guides Settings & farm dialog with 1 saved account
  const guides = await bootPage("/guides/enlightenment-diamond", {
    storage: { [ACTIVE_EID_KEY]: EID_1 },
    fetchImpl: async (url) =>
      url === "/api/tracking"
        ? Response.json({ available: true, known: false, enabled: false })
        : Response.json(guidePayload("Main Farm")),
  });
  t.after(() => guides.close());
  const g$ = (id) => guides.document.getElementById(id);
  await tick();

  assert.equal(g$("guide-account-heading").textContent, "Accounts");
  assert.equal(g$("guide-settings-connect").textContent, "+ Add Egg ID");
  g$("guide-connect").click();
  assert.equal(g$("farm-dialog").open, true);
  assert.equal(g$("guide-eid").value, EID_1);
  assert.equal(g$("guide-load").textContent, "Load farm");

  const guideAdd = g$("guide-saved-accounts").querySelector(
    "[data-account-add]",
  );
  assert.ok(guideAdd);
  assert.equal(guideAdd.textContent, "+ Add another Egg ID");
  guideAdd.click();
  assert.equal(g$("farm-dialog").open, true);
  assert.equal(g$("guide-eid").value, "");
  assert.equal(g$("guide-load").textContent, "Add farm");

  g$("guide-cancel").click();
  g$("settings-btn").click();
  g$("guide-settings-connect").click();
  assert.equal(g$("farm-dialog").open, true);
  assert.equal(g$("guide-eid").value, "");
  assert.equal(g$("guide-load").textContent, "Add farm");
});
