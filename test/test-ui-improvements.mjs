import assert from "node:assert/strict";
import { test } from "node:test";
import { Window } from "happy-dom";
import worker from "../build/worker.js";
import { PAGE } from "../build/page.js";
import { TOOLS_PAGE } from "../build/tools.js";
import { GUIDES_PAGE } from "../build/guides.js";
import { mountTooltipBounds } from "../src/browser/tooltip-bounds.js";
import { setupDom } from "./helpers/dom.mjs";

async function bootPage(path, { themePref } = {}) {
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
  win.fetch = async () => new win.Response(JSON.stringify({}), { status: 200 });
  if (themePref) win.localStorage.setItem("bock-theme", themePref);
  win.eval(script);
  return win;
}

test("dark mode selector sits at bottom of Settings and persists across /, /guides, and /tools", async (t) => {
  for (const path of ["/", "/guides", "/tools/consumption"]) {
    const win = await bootPage(path);
    t.after(() => win.close());
    const doc = win.document;
    const sections = doc.querySelectorAll(
      "#settings-dialog .settings-dialog-body > .settings-section",
    );
    assert.ok(sections.length >= 2, `${path}: has settings sections`);
    const last = sections[sections.length - 1];
    const select = last.querySelector("#theme-select");
    assert.ok(select, `${path}: #theme-select is in last settings section`);
    assert.equal(select.value, "system");
    assert.equal(doc.documentElement.dataset.themePreference, "system");

    select.value = "dark";
    select.dispatchEvent(new win.Event("change", { bubbles: true }));
    assert.equal(win.localStorage.getItem("bock-theme"), "dark");
    assert.equal(doc.documentElement.dataset.theme, "dark");
    assert.equal(
      doc.querySelector('meta[name="theme-color"]').getAttribute("content"),
      "#151624",
    );

    select.value = "light";
    select.dispatchEvent(new win.Event("change", { bubbles: true }));
    assert.equal(win.localStorage.getItem("bock-theme"), "light");
    assert.equal(doc.documentElement.dataset.theme, "light");
    assert.equal(
      doc.querySelector('meta[name="theme-color"]').getAttribute("content"),
      "#5654d7",
    );
  }
});

test("uniform site footer removes duplicated nav links on all pages", async (t) => {
  for (const path of ["/", "/guides", "/tools/consumption"]) {
    const win = await bootPage(path);
    t.after(() => win.close());
    const footer = win.document.querySelector("footer.site-footer");
    assert.ok(footer, `${path}: uses .site-footer`);
    assert.ok(
      footer.querySelector('a[href="https://github.com/triclavian/bock"]'),
    );
    assert.ok(
      footer.querySelector(
        'a[href="https://github.com/triclavian/bock/blob/main/docs/tracking.md"]',
      ),
    );
    assert.ok(footer.querySelector("#donate-btn"));
    assert.equal(footer.querySelector('a[href="/guides"]'), null);
    assert.equal(footer.querySelector("#community-btn"), null);
    assert.equal(footer.querySelector('a[href="/"]'), null);
  }
});

test("issue #42 settings, labels, PNG button, and CSS guarantees", async (t) => {
  const dash = await bootPage("/");
  t.after(() => dash.close());
  assert.equal(dash.document.getElementById("community-contracts"), null);
  const saleLabel = dash.document
    .getElementById("craft-sale")
    ?.closest("label");
  assert.match(saleLabel.textContent, /Crafting sale/);
  assert.doesNotMatch(saleLabel.textContent, /30% sale/);
  const saveInv = dash.document.getElementById("save-inventory");
  assert.equal(saveInv.getAttribute("aria-label"), "Save PNG");
  assert.ok(saveInv.querySelector("svg"));
  assert.equal(saveInv.textContent.trim(), "");

  const tools = await bootPage("/tools/consumption");
  t.after(() => tools.close());
  assert.equal(
    tools.document.getElementById("tools-community-contracts"),
    null,
  );

  // Tools fuel tank graphics CSS fixes
  assert.match(TOOLS_PAGE, /\.tank-level\s*>\s*div:first-child/);
  assert.doesNotMatch(TOOLS_PAGE, /\.tank-level\s*>\s*div\s*,/);
  assert.match(TOOLS_PAGE, /\.tank-bar\s+\.fuel-tank-segment/);
  assert.match(TOOLS_PAGE, /\.tank-bar\s+\.fuel-tank-space/);

  // Strict CSP-safe dropdown arrows: no data:image/svg+xml anywhere
  for (const [name, html] of [
    ["PAGE", PAGE],
    ["TOOLS_PAGE", TOOLS_PAGE],
    ["GUIDES_PAGE", GUIDES_PAGE],
  ]) {
    assert.doesNotMatch(
      html,
      /data:image\/svg\+xml/,
      `${name}: must not use data:image/svg+xml`,
    );
  }
});

test("tracking tooltip in Settings promotes to popover top layer", async (t) => {
  const { window } = setupDom(
    '<dialog id="settings-dialog"><span class="tracking-help" tabindex="0">ⓘ<span id="tracking-tooltip" class="tracking-tooltip" role="tooltip">Help text</span></span></dialog>',
    new Map(),
    "https://example.test/",
    false,
  );
  t.after(() => window.happyDOM.close());
  const doc = window.document;
  const trigger = doc.querySelector(".tracking-help");
  const tip = doc.getElementById("tracking-tooltip");
  let open = false;
  const matches = tip.matches.bind(tip);
  tip.matches = (sel) => (sel === ":popover-open" ? open : matches(sel));
  tip.showPopover = () => {
    open = true;
  };
  tip.hidePopover = () => {
    open = false;
  };
  trigger.getBoundingClientRect = () => ({ left: 20, top: 80, bottom: 100 });
  Object.defineProperty(tip, "offsetHeight", { value: 64 });
  mountTooltipBounds(doc);
  trigger.focus();
  assert.equal(open, true);
  assert.equal(tip.popover, "manual");
});

test("dark mode styles cover artifact black tiles, section headers, selections, history table, and guide contrast", () => {
  for (const html of [PAGE, TOOLS_PAGE, GUIDES_PAGE]) {
    assert.match(html, /--common-bg:\s*#000000;/);
    assert.match(html, /:root\[data-theme="dark"\]\s+\.glow-icon/);
  }
  assert.match(PAGE, /:root\[data-theme="dark"\]\s+\.loadout-header/);
  assert.match(PAGE, /:root\[data-theme="dark"\]\s+\.loadout\s+\.stone-slots/);
  assert.match(
    PAGE,
    /:root\[data-theme="dark"\]\s+\.inventory-subtabs\s+button\[aria-selected="true"\]/,
  );
  assert.match(PAGE, /:root\[data-theme="dark"\]\s+\.family-expand:hover/);
  assert.match(
    PAGE,
    /:root\[data-theme="dark"\]\s+#progress-view\s+td:first-child/,
  );
  assert.match(
    PAGE,
    /:root\[data-theme="dark"\]\s+#progress-view\s+tr\.row:hover\s+td\.chg\.quiet/,
  );
  assert.match(
    GUIDES_PAGE,
    /:root\[data-theme="dark"\]\s+\.g-callout\s*\{[^}]*color:\s*var\(--ink-soft\)/,
  );
  assert.match(
    GUIDES_PAGE,
    /:root\[data-theme="dark"\]\s+\.g-check-item\.is-done/,
  );
});
