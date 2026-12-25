import assert from "node:assert/strict";
import { test } from "node:test";
import { Window } from "happy-dom";
import worker from "../build/worker.js";

async function bootPage(path, { fetchImpl } = {}) {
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
  win.eval(script);
  return win;
}

test("uniform header, Tools dropdown, mobile drawer, Settings, and Donate work across Dashboard, Guides, and Tools", async (t) => {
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
      7,
      `${path}: tools dropdown lists all 6 tools plus Community stats`,
    );
    assert.ok($("community-dialog"), `${path}: community dialog exists`);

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
