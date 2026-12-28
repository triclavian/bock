import assert from "node:assert/strict";
import { test } from "node:test";
import { bootPage } from "./helpers/page.mjs";

test("uniform header and footer, Tools dropdown, mobile drawer, Settings, and Donate work across Dashboard, Guides, and Tools", async (t) => {
  for (const path of ["/", "/guides", "/tools/consumption"]) {
    const win = await bootPage(path);
    t.after(() => win.close());
    const $ = (id) => win.document.getElementById(id);

    assert.ok($("site-menu-btn"), `${path}: menu button exists`);
    assert.ok($("tools-menu-btn"), `${path}: tools dropdown button exists`);
    assert.ok($("tools-menu"), `${path}: tools dropdown menu exists`);
    assert.ok($("settings-btn"), `${path}: settings button exists`);
    assert.ok($("settings-dialog"), `${path}: settings dialog exists`);
    assert.ok($("header-donate"), `${path}: donate button exists`);
    assert.ok($("donate-dialog"), `${path}: donate dialog exists`);
    assert.equal(
      $("tools-menu").querySelectorAll('[role="menuitem"]').length,
      8,
      `${path}: tools dropdown lists all 7 tools plus Community stats`,
    );
    assert.ok($("community-dialog"), `${path}: community dialog exists`);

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

    // Tools dropdown opens, closes on Escape
    assert.equal($("tools-menu").hidden, true);
    $("tools-menu-btn").click();
    assert.equal($("tools-menu").hidden, false);
    assert.equal($("tools-menu-btn").getAttribute("aria-expanded"), "true");
    win.document.dispatchEvent(
      new win.KeyboardEvent("keydown", { key: "Escape" }),
    );
    assert.equal($("tools-menu").hidden, true);

    // Community stats opens from Tools dropdown and closes menu
    $("tools-menu-btn").click();
    $("tools-menu").querySelector("[data-community-stats]").click();
    assert.equal($("tools-menu").hidden, true);
    assert.equal($("community-dialog").open, true);
    $("community-dialog").close();

    // Mobile drawer opens and launches Community stats, Settings, and Donate dialogs
    assert.equal($("site-drawer").hidden, true);
    $("site-menu-btn").click();
    assert.equal($("site-drawer").hidden, false);
    assert.equal($("site-menu-btn").getAttribute("aria-expanded"), "true");

    $("site-drawer").querySelector("[data-community-stats]").click();
    assert.equal($("site-drawer").hidden, true);
    assert.equal($("community-dialog").open, true);
    $("community-dialog").close();

    $("site-menu-btn").click();
    $("drawer-settings-btn").click();
    assert.equal($("site-drawer").hidden, true);
    assert.equal($("settings-dialog").open, true);
    $("close-settings").click();
    assert.equal($("settings-dialog").open, false);

    $("site-menu-btn").click();
    $("drawer-donate-btn").click();
    assert.equal($("site-drawer").hidden, true);
    assert.equal($("donate-dialog").open, true);
    $("close-donate").click();
    assert.equal($("donate-dialog").open, false);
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
