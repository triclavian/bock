import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { Window } from "happy-dom";
import worker from "../build/worker.js";
import { PAGE } from "../build/page.js";
import { GUIDES_PAGE } from "../build/guides.js";
import { mountTooltipBounds } from "../src/browser/tooltip-bounds.js";
import { createProgressClient } from "../src/browser/progress-client.js";
import { renderGuide } from "../src/guides/render.js";
import { GUIDE_MAP } from "../src/guides/content/index.js";
import { diamondDefaults, diamondEstimate } from "../src/guides/diamond.js";
import { readComparison, mountComparison } from "../src/guides/comparison.js";
import { shiftBudgetTicks } from "../src/ui/shift-budget.js";
import { rocketReport } from "../src/domain/tools.js";
import { setupDom } from "./helpers/dom.mjs";

const darkCss = await readFile("src/styles/dark.css", "utf8");
const toolsCss = await readFile("src/tools/styles.css", "utf8");
const guidesCss = await readFile("src/guides/styles.css", "utf8");

async function bootPage(path, { fetchImpl, storage = {} } = {}) {
  const res = await worker.fetch(new Request("https://example.test" + path));
  assert.equal(res.status, 200);
  const html = await res.text();
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const win = new Window({
    url: "https://example.test" + path,
    settings: {
      enableJavaScriptEvaluation: true,
      suppressInsecureJavaScriptEnvironmentWarning: true,
      disableJavaScriptFileLoading: true,
      disableCSSFileLoading: true,
      disableComputedStyleRendering: true,
    },
  });
  win.document.write(html.replace(/<script>[\s\S]*?<\/script>/, ""));
  win.setInterval = () => 0;
  win.fetch =
    fetchImpl ||
    (async () => new win.Response(JSON.stringify({}), { status: 200 }));
  for (const [k, v] of Object.entries(storage)) {
    win.localStorage.setItem(k, v);
  }
  win.eval(script);
  return win;
}

const wait = () => new Promise((resolve) => setTimeout(resolve, 10));

test("Dashboard Settings dialog shows inline farm load errors, survives non-JSON 502, and clears on reopen", async (t) => {
  const win = await bootPage("/", {
    fetchImpl: async () =>
      new win.Response("Bad Gateway", {
        status: 502,
        headers: { "content-type": "text/plain" },
      }),
  });
  t.after(() => win.close());
  const $ = (id) => win.document.getElementById(id);

  $("settings-btn").click();
  assert.equal($("settings-dialog").open, true);
  assert.equal($("settings-message").hidden, true);

  $("eid").value = "EI0000000000000000";
  $("connect-form").dispatchEvent(
    new win.Event("submit", { bubbles: true, cancelable: true }),
  );
  await wait();

  assert.equal($("settings-message").hidden, false);
  assert.match($("settings-message").textContent, /Could not load your farm/i);
  assert.doesNotMatch($("settings-message").textContent, /JSON|Unexpected/i);
  assert.equal($("message").textContent, "");
  assert.equal($("message").style.display, "none");

  $("close-settings").click();
  assert.equal($("settings-dialog").open, false);
  assert.equal($("message").textContent, "");
  assert.equal($("message").style.display, "none");

  $("settings-btn").click();
  assert.equal($("settings-message").hidden, true);
  assert.equal($("settings-message").textContent, "");
});

test("progress-client handles non-JSON error responses cleanly", async () => {
  const client = createProgressClient(
    async () =>
      new Response("<html>502</html>", {
        status: 502,
        headers: { "content-type": "text/html" },
      }),
  );
  await assert.rejects(
    () => client.load("EI0000000000000000"),
    /Could not load progress\./,
  );
});

test("/tools/consumption hides Switch farm and preserves the sheet", async (t) => {
  const win = await bootPage("/tools/consumption");
  t.after(() => win.close());
  const $ = (id) => win.document.getElementById(id);

  const before = $("report").innerHTML;
  assert.ok(before.includes("Expected yields"));
  assert.equal($("change").hidden, true);
  assert.match($("settings-farm-name").textContent, /Not needed/i);

  $("change").click();
  assert.equal($("report").innerHTML, before);
});

test("Guides #guide-refresh never mutates tracking and reports non-JSON errors via toast", async (t) => {
  const eid = "EI0000000000000000";
  const bodies = [];
  let failRefresh = false;
  const win = await bootPage("/guides/legendary-luck", {
    storage: { "egg-forge-eid": eid },
    fetchImpl: async (url, init) => {
      if (url === "/api/profile") {
        bodies.push(JSON.parse(init.body));
        if (failRefresh) {
          return new win.Response("upstream down", {
            status: 502,
            headers: { "content-type": "text/plain" },
          });
        }
        return new win.Response(
          JSON.stringify({
            name: "Test Farm",
            guide: {
              name: "Test Farm",
              permit: "pro",
              epicDone: [],
              gear: {},
              buffs: { 1: 1, 2: 1, 3: 1, 4: 1, 6: 1, 9: 1 },
              eb: 1e20,
              te: 0,
              epicHatch: 20,
              calm: 20,
              lifePct: 0,
              lab: 10,
              layingLevel: 20,
              luck: { rows: [], missions: 0, level: 1 },
            },
            tracking: { available: true, enabled: false },
          }),
          { status: 200 },
        );
      }
      return new win.Response(
        JSON.stringify({ available: true, enabled: false }),
        {
          status: 200,
        },
      );
    },
  });
  t.after(() => win.close());
  const $ = (id) => win.document.getElementById(id);

  await wait();
  assert.equal(bodies.length, 1);

  $("guide-refresh").click();
  await wait();
  assert.equal(bodies.length, 2);
  assert.equal(bodies[1].trackProgress, undefined);
  assert.equal($("g-toast").textContent, "Farm refreshed");
  assert.equal($("g-toast").hidden, false);

  failRefresh = true;
  $("guide-refresh").click();
  await wait();
  assert.equal($("guide-error").textContent, "");
  assert.match($("g-toast").textContent, /Could not load your farm/i);
  assert.equal($("guide-refresh").disabled, false);
});

test("Guides superseded #guide-refresh does not re-enable button while manual load is in flight", async (t) => {
  const eid = "EI0000000000000000";
  const pending = [];
  const win = await bootPage("/guides/legendary-luck", {
    storage: { "egg-forge-eid": eid },
    fetchImpl: (url) => {
      if (url === "/api/profile") {
        return new Promise((resolve) => pending.push(resolve));
      }
      return Promise.resolve(
        new win.Response(JSON.stringify({ available: true, enabled: false }), {
          status: 200,
        }),
      );
    },
  });
  t.after(() => win.close());
  const $ = (id) => win.document.getElementById(id);
  const okProfile = () =>
    new win.Response(
      JSON.stringify({
        name: "Test Farm",
        guide: {
          name: "Test Farm",
          permit: "pro",
          epicDone: [],
          gear: {},
          buffs: { 1: 1, 2: 1, 3: 1, 4: 1, 6: 1, 9: 1 },
          eb: 1e20,
          te: 0,
          epicHatch: 20,
          calm: 20,
          lifePct: 0,
          lab: 10,
          layingLevel: 20,
          luck: { rows: [], missions: 0, level: 1 },
        },
        tracking: { available: true, enabled: false },
      }),
      { status: 200 },
    );

  // Resolve initial auto-load
  pending.shift()(okProfile());
  await wait();

  // Start #guide-refresh (request 1)
  $("guide-refresh").click();
  assert.equal($("guide-refresh").disabled, true);
  assert.equal(pending.length, 1);

  // Open dialog and submit manual load while refresh is still in flight (request 2)
  $("guide-connect").click();
  await wait();
  $("guide-farm-form").dispatchEvent(
    new win.Event("submit", { bubbles: true, cancelable: true }),
  );
  await wait();
  assert.equal(pending.length, 2);
  assert.equal($("guide-load").disabled, true);
  assert.equal($("guide-refresh").disabled, true);

  // Superseded refresh completes first: refresh button must stay disabled
  pending.shift()(okProfile());
  await wait();
  assert.equal($("guide-load").disabled, true);
  assert.equal($("guide-refresh").disabled, true);

  // Active manual load completes: controls reset
  pending.shift()(okProfile());
  await wait();
  assert.equal($("guide-load").disabled, false);
  assert.equal($("guide-refresh").disabled, false);
  assert.equal($("farm-dialog").open, false);
});

test("dark mode preserves Progress chart dot strokes and Guides SVGs use theme-safe variables", () => {
  assert.match(
    darkCss,
    /:root\[data-theme="dark"\]\s+#progress-view\s+svg\s+circle\[fill="#fff"\]\s*\{\s*fill:\s*#191b26;\s*\}/,
  );
  assert.match(darkCss, /:root\[data-theme="dark"\]\s+\.g-truck-bed/);
  assert.doesNotMatch(guidesCss, /\.loot-fields select\s*\{[^}]*system-ui/);
  assert.match(toolsCss, /\.heatmap-row\s*\{[^}]*min-width:\s*340px/);
  assert.match(
    toolsCss,
    /\.rocket-research\s*\{[^}]*minmax\(min\(240px,\s*100%\),\s*1fr\)/,
  );
  assert.match(
    toolsCss,
    /\.rocket-tanks-body\s*\{[^}]*minmax\(min\(260px,\s*100%\),\s*1fr\)/,
  );

  const allHtml = [...GUIDE_MAP.values()]
    .map((g) =>
      renderGuide(g, {
        ...diamondDefaults,
        epicDone: new Set(),
        sockets: [true, false, false],
      }),
    )
    .join("\n");
  assert.doesNotMatch(allHtml, /fill="#d9d8fa"/i);
  assert.doesNotMatch(allHtml, /fill="#505469"/i);
  assert.doesNotMatch(allHtml, /fill="#e7f6ed"/i);
  assert.doesNotMatch(allHtml, /fill="#dedfeb"/i);
  assert.doesNotMatch(allHtml, /fill="#d2d1f6"/i);
  assert.match(allHtml, /class="g-truck-bed"/);
  assert.ok(PAGE.includes("settings-message"));
  assert.ok(GUIDES_PAGE.includes(".g-truck-bed"));
});

test("mountTooltipBounds closes previous popover on trigger switch, handles Escape, and guards closed hidePopover", (t) => {
  const { window } = setupDom(
    `<div>
      <span class="tracking-help" id="t1" tabindex="0">1<span class="tracking-tooltip" id="tip1" role="tooltip">One</span></span>
      <span class="tracking-help" id="t2" tabindex="0">2<span class="tracking-tooltip" id="tip2" role="tooltip">Two</span></span>
    </div>`,
    new Map(),
    "https://example.test/",
    false,
  );
  t.after(() => window.happyDOM.close());
  const doc = window.document;
  const openState = new Map();
  let badHide = false;
  for (const id of ["tip1", "tip2"]) {
    const tip = doc.getElementById(id);
    const origMatches = tip.matches.bind(tip);
    tip.matches = (sel) =>
      sel === ":popover-open" ? Boolean(openState.get(id)) : origMatches(sel);
    tip.showPopover = () => openState.set(id, true);
    tip.hidePopover = () => {
      if (!openState.get(id)) badHide = true;
      openState.set(id, false);
    };
  }
  for (const id of ["t1", "t2"]) {
    doc.getElementById(id).getBoundingClientRect = () => ({
      left: 20,
      top: 80,
      bottom: 100,
    });
  }
  mountTooltipBounds(doc);

  const t1 = doc.getElementById("t1");
  const t2 = doc.getElementById("t2");
  t1.dispatchEvent(new window.MouseEvent("mouseover", { bubbles: true }));
  assert.equal(openState.get("tip1"), true);

  t2.dispatchEvent(new window.MouseEvent("mouseover", { bubbles: true }));
  assert.equal(openState.get("tip1"), false);
  assert.equal(openState.get("tip2"), true);

  doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" }));
  assert.equal(openState.get("tip2"), false);

  // Repeating Escape must not call hidePopover on already-closed popovers
  doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" }));
  assert.equal(badHide, false);
});

test("Guides mobile drawers are mutually exclusive", async (t) => {
  const win = await bootPage("/guides");
  t.after(() => win.close());
  const $ = (id) => win.document.getElementById(id);

  $("nav-toggle").click();
  assert.equal($("guides-sidebar").classList.contains("is-open"), true);

  $("site-menu-btn").click();
  assert.equal($("site-drawer").hidden, false);
  assert.equal($("guides-sidebar").classList.contains("is-open"), false);

  $("nav-toggle").click();
  assert.equal($("guides-sidebar").classList.contains("is-open"), true);
  assert.equal($("site-drawer").hidden, true);
});

test("Soul Eggs comparison clamps PE above maxPE and Diamond estimator clamps invalid lab input", (t) => {
  const win = new Window({
    url: "https://example.test/guides/soul-eggs#pe=300&se=1e20&te=10",
  });
  t.after(() => win.close());
  const prevLocation = globalThis.location;
  const prevHistory = globalThis.history;
  globalThis.location = win.location;
  globalThis.history = win.history;
  try {
    const parsed = readComparison();
    assert.ok(parsed);
    assert.equal(parsed.pe, 235);
    assert.equal(parsed.se, 1e20);
    assert.equal(parsed.te, 10);
  } finally {
    globalThis.location = prevLocation;
    globalThis.history = prevHistory;
  }

  const root = win.document.createElement("div");
  win.document.body.append(root);
  const prevRO = globalThis.ResizeObserver;
  const prevDoc = globalThis.document;
  globalThis.document = win.document;
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };
  try {
    const stop = mountComparison(root, { pe: 300, se: 1e20, te: 5 });
    assert.equal(root.querySelector('[type="number"]').value, "235");
    stop();
  } finally {
    globalThis.ResizeObserver = prevRO;
    globalThis.document = prevDoc;
  }

  const estEmpty = diamondEstimate({ ...diamondDefaults, lab: "" });
  const estHuge = diamondEstimate({ ...diamondDefaults, lab: 99 });
  assert.ok(Number.isFinite(estEmpty.eb) && estEmpty.eb > 0);
  assert.ok(Number.isFinite(estHuge.eb) && estHuge.eb > 0);
});

test("shiftBudgetTicks handles huge spans and rocketReport ignores unknown durationType", () => {
  const ticks = shiftBudgetTicks({
    count: 0,
    points: Array.from({ length: 700 }, (_, i) => ({ step: i + 1 })),
  });
  assert.ok(ticks.length > 0);
  assert.ok(ticks.every(Number.isFinite));

  const report = rocketReport({
    approxTime: 1000,
    game: { epicResearch: [] },
    artifactsDb: {
      missions: [],
      allMissionProgress: [],
      lootGroups: [
        { ship: 9, durationType: 99, count: 3, capacity: 10 },
        { ship: 9, durationType: 2, count: 2, capacity: 10 },
      ],
    },
  });
  const henerprise = report.ships.find((s) => s.id === 9);
  assert.equal(henerprise.completed, 5);
  assert.deepEqual(henerprise.counts, [0, 0, 2, 0]);
  assert.ok(henerprise.counts.every(Number.isFinite));
});
