import assert from "node:assert/strict";
import { test } from "node:test";
import { bootPage } from "./helpers/page.mjs";
import { PAGE } from "../build/page.js";
import { TOOLS_PAGE } from "../build/tools.js";
import { GUIDES_PAGE } from "../build/guides.js";

test("Built pages avoid CSP-blocked SVG data URLs", () => {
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

test("uniform header, Tools dropdown, mobile drawer, Settings, theme, and Donate work across Dashboard, Guides, and Tools", async (t) => {
  for (const path of ["/", "/guides", "/tools/consumption"]) {
    const win = await bootPage(path);
    t.after(() => win.close());
    const $ = (id) => win.document.getElementById(id);

    assert.ok($("site-menu-btn"), `${path}: menu button exists`);
    assert.ok($("tools-menu-btn"), `${path}: tools dropdown button exists`);
    assert.ok($("settings-btn"), `${path}: settings button exists`);
    assert.ok($("donate-dialog"), `${path}: donate dialog exists`);
    assert.ok($("community-dialog"), `${path}: community dialog exists`);

    // Tools dropdown opens and closes on Escape
    assert.equal($("tools-menu").hidden, true);
    $("tools-menu-btn").click();
    assert.equal($("tools-menu").hidden, false);
    win.document.dispatchEvent(
      new win.KeyboardEvent("keydown", { key: "Escape" }),
    );
    assert.equal($("tools-menu").hidden, true);

    // Mobile drawer launches Settings, and theme selection persists
    $("site-menu-btn").click();
    assert.equal($("site-drawer").hidden, false);
    $("drawer-settings-btn").click();
    assert.equal($("site-drawer").hidden, true);
    assert.equal($("settings-dialog").open, true);
    const select = win.document.querySelector("#settings-dialog #theme-select");
    select.value = "dark";
    select.dispatchEvent(new win.Event("change", { bubbles: true }));
    assert.equal(win.localStorage.getItem("bock-theme"), "dark");
    assert.equal(win.document.documentElement.dataset.theme, "dark");
    $("close-settings").click();
    assert.equal($("settings-dialog").open, false);
  }
});

test("Dashboard drawer switches tabs, URL ?tab= selects view, and profile pill opens Settings", async (t) => {
  const win = await bootPage("/?tab=progress");
  t.after(() => win.close());
  const $ = (id) => win.document.getElementById(id);

  assert.equal($("progress-view").hidden, false);
  assert.equal($("dashboard-view").hidden, true);
  assert.equal($("tab-progress").getAttribute("aria-selected"), "true");

  // Switch back to Dashboard via mobile drawer
  $("site-menu-btn").click();
  win.document.querySelector('[data-drawer-tab="dashboard"]').click();
  assert.equal($("site-drawer").hidden, true);
  assert.equal($("dashboard-view").hidden, false);
  assert.equal($("progress-view").hidden, true);
  assert.equal($("tab-dashboard").getAttribute("aria-selected"), "true");

  // Clicking profile pill opens Settings and focuses #eid
  $("connect-toggle").click();
  assert.equal($("settings-dialog").open, true);
  assert.equal(win.document.activeElement, $("eid"));
  $("close-settings").click();
});
