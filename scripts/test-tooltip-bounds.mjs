import assert from "node:assert/strict";
import { test } from "node:test";
import { PAGE } from "../build/page.js";
import { setupDom } from "./helpers/dom.mjs";
import {
  clampTooltip,
  mountTooltipBounds,
} from "../src/browser/tooltip-bounds.js";

test("tooltips clamp to mobile and desktop viewport edges without accumulating shifts", async () => {
  const { window } = setupDom(
    '<span id="tip"></span>',
    new Map(),
    "https://example.test/",
    false,
  );
  try {
    const tip = window.document.getElementById("tip");
    let left = 340;
    tip.getBoundingClientRect = () => ({
      left: left + (parseFloat(tip.style.getPropertyValue("--tip-shift")) || 0),
      width: 260,
    });
    assert.equal(clampTooltip(tip, 375), -237);
    assert.equal(clampTooltip(tip, 375), -237);
    left = -30;
    assert.equal(clampTooltip(tip, 375), 42);
    left = 100;
    assert.equal(clampTooltip(tip, 375), 0);
    left = 1410;
    assert.equal(clampTooltip(tip, 1440), -242);
  } finally {
    await window.happyDOM.close();
  }
});

test("delegated focus positions tooltips added after initial rendering", async () => {
  const { window } = setupDom(
    '<div id="root"></div>',
    new Map(),
    "https://example.test/",
    false,
  );
  try {
    mountTooltipBounds(window.document);
    Object.defineProperty(window, "innerWidth", {
      value: 375,
      configurable: true,
    });
    window.document.getElementById("root").innerHTML =
      '<span class="artifact-craft" tabindex="0">Craft<span role="tooltip">Details</span></span>';
    const tip = window.document.querySelector('[role="tooltip"]');
    tip.getBoundingClientRect = () => ({ left: 330, width: 224 });
    tip.parentElement.focus();
    assert.equal(tip.style.getPropertyValue("--tip-shift"), "-191px");
    Object.defineProperty(window, "innerWidth", {
      value: 1440,
      configurable: true,
    });
    window.dispatchEvent(new window.Event("resize"));
    assert.equal(tip.style.getPropertyValue("--tip-shift"), "0px");
  } finally {
    await window.happyDOM.close();
  }
});

test("ship tooltips flip, stay within the viewport, and scroll when space is limited", async () => {
  const { window } = setupDom(
    '<span class="ship-flight-details" tabindex="0">Craft<span class="ship-flight-tip" role="tooltip">Details</span></span>',
    new Map(),
    "https://example.test/",
    false,
  );
  try {
    const { document } = window;
    Object.defineProperties(window, {
      innerWidth: { value: 320 },
      innerHeight: { value: 480 },
    });
    const trigger = document.querySelector(".ship-flight-details");
    const tip = trigger.querySelector('[role="tooltip"]');
    let top = 30;
    trigger.getBoundingClientRect = () => ({ top, bottom: top + 20 });
    tip.getBoundingClientRect = () => ({ left: 290, width: 208 });
    Object.defineProperty(tip, "scrollHeight", { value: 350 });
    mountTooltipBounds(document);

    trigger.focus();
    assert.equal(tip.dataset.placement, "below");
    assert.equal(tip.style.getPropertyValue("--tip-shift"), "-190px");
    assert.equal(tip.style.getPropertyValue("--anchored-tip-height"), "410px");
    assert.equal(tip.hasAttribute("tabindex"), false);

    top = 230;
    document.dispatchEvent(new window.Event("scroll"));
    assert.equal(tip.dataset.placement, "above");
    assert.equal(tip.style.getPropertyValue("--anchored-tip-height"), "210px");
    assert.equal(tip.tabIndex, 0);

    top = 430;
    window.dispatchEvent(new window.Event("resize"));
    assert.equal(tip.dataset.placement, "above");
    assert.equal(tip.style.getPropertyValue("--anchored-tip-height"), "410px");
    assert.equal(tip.hasAttribute("tabindex"), false);
  } finally {
    await window.happyDOM.close();
  }
});

test("a craft bubble stays in the top layer until both hover and focus leave", async () => {
  const { window } = setupDom(
    '<article class="stone-family"><span class="artifact-craft" tabindex="0">Craft<span class="artifact-craft-tip" role="tooltip">Recipe</span></span></article>',
    new Map(),
    "https://example.test/",
    false,
  );
  try {
    const doc = window.document;
    const trigger = doc.querySelector(".artifact-craft");
    const tip = doc.querySelector('[role="tooltip"]');
    let open = false;
    const matches = tip.matches.bind(tip);
    tip.matches = (selector) =>
      selector === ":popover-open" ? open : matches(selector);
    tip.showPopover = () => {
      open = true;
    };
    tip.hidePopover = () => {
      open = false;
    };
    trigger.getBoundingClientRect = () => ({ left: 42, top: 180, bottom: 200 });
    Object.defineProperty(tip, "offsetHeight", { value: 60 });
    mountTooltipBounds(doc);
    trigger.focus();
    assert.equal(open, true);
    assert.equal(tip.popover, "manual");
    assert.equal(tip.style.left, "42px");
    assert.equal(tip.style.top, "112px");
    trigger.dispatchEvent(
      new window.MouseEvent("mouseover", { bubbles: true }),
    );
    trigger.blur();
    assert.equal(open, true);
    trigger.dispatchEvent(new window.MouseEvent("mouseout", { bubbles: true }));
    assert.equal(open, false);
  } finally {
    await window.happyDOM.close();
  }
});

test("hidden bubbles have no layout box and keyboard focus reveals their contents", async () => {
  const styles = PAGE.match(/<style>([\s\S]*?)<\/style>/)[1];
  const { window } = setupDom(
    `<style>${styles}</style><span class="socket-fee" tabindex="0">Socket<span class="socket-fee-tip" role="tooltip">Fees</span></span><div id="progress-view"><div class="tip">Chart details</div></div>`,
    new Map(),
    "https://example.test/",
    false,
  );
  try {
    const tip = window.document.querySelector(".socket-fee-tip");
    assert.equal(window.getComputedStyle(tip).display, "none");
    tip.parentElement.focus();
    assert.equal(tip.parentElement.matches(":focus"), true);
    // Happy DOM does not invalidate its computed-style cache on focus alone.
    tip.parentElement.classList.add("refresh-focus-style");
    assert.equal(window.getComputedStyle(tip).display, "block");
    const chartTip = window.document.querySelector(".tip");
    assert.equal(window.getComputedStyle(chartTip).display, "none");
    chartTip.classList.add("show");
    assert.equal(window.getComputedStyle(chartTip).display, "block");
  } finally {
    await window.happyDOM.close();
  }
});
