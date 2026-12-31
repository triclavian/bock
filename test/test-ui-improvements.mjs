import assert from "node:assert/strict";
import { test } from "node:test";
import { bootPage } from "./helpers/page.mjs";
import { PAGE } from "../build/page.js";
import { TOOLS_PAGE } from "../build/tools.js";
import { GUIDES_PAGE } from "../build/guides.js";

test("Theme changes persist on /, /guides, and /tools", async (t) => {
  for (const path of ["/", "/guides", "/tools/consumption"]) {
    const win = await bootPage(path);
    t.after(() => win.close());
    const doc = win.document;
    if (path === "/guides")
      assert.match(
        doc.getElementById("farm-dialog").textContent,
        /ID is encrypted and saved for daily progress and stat lookups/,
      );
    const select = doc.querySelector("#settings-dialog #theme-select");
    assert.equal(doc.querySelectorAll("#theme-select").length, 1);
    const body = doc.querySelector("#settings-dialog .settings-dialog-body");
    doc.getElementById("settings-btn").click();
    body.scrollTop = 280;
    doc.getElementById("close-settings").click();
    doc.getElementById("settings-btn").click();
    assert.equal(body.scrollTop, 0);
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

test("Built pages avoid CSP-blocked SVG data URLs", () => {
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

test("Dashboard tracking tooltip interactions", async (t) => {
  const window = await bootPage("/");
  t.after(() => window.happyDOM.close());
  const doc = window.document;
  doc.getElementById("settings-btn").click();

  const trigger = doc.querySelector(
    'button.tracking-help[aria-describedby="tracking-tooltip"]',
  );
  assert.equal(trigger.closest("label"), null);
  assert.equal(
    doc.querySelector('label[for="track-progress"]').textContent,
    "Track progress",
  );
  const tip = doc.getElementById("tracking-tooltip");
  const checkbox = doc.getElementById("track-progress");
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
  assert.match(
    tip.textContent,
    /encrypted and saved for daily progress and stat lookups/,
  );
  assert.match(
    doc.getElementById("settings-dialog").textContent,
    /Encrypted ID saved for progress & stat lookups/,
  );

  // Tap opens tooltip without unchecking #track-progress
  trigger.click();
  assert.equal(open, true);
  assert.equal(tip.popover, "manual");
  assert.equal(trigger.hasAttribute("data-open"), true);
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  assert.equal(checkbox.checked, true);

  // Second tap closes tooltip
  trigger.click();
  assert.equal(open, false);
  assert.equal(trigger.hasAttribute("data-open"), false);
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.equal(checkbox.checked, true);

  // Re-open on tap, then dismiss by tapping outside
  trigger.click();
  assert.equal(open, true);
  doc
    .querySelector(".settings-row-copy")
    .dispatchEvent(new window.Event("pointerdown", { bubbles: true }));
  assert.equal(open, false);
  assert.equal(trigger.hasAttribute("data-open"), false);
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
});
