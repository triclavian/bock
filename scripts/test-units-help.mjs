import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { setupDom } from "./helpers/dom.mjs";
import { mountUnitsHelp } from "../src/ui/units-help.js";
import { EGG_SUFFIXES } from "../src/ui/display.js";

test("units guide shares formatter order and works with hover, keyboard and touch", async () => {
  const { window } = setupDom(readFileSync("src/page.html", "utf8"));
  try {
    const root = window.document.getElementById("units-help");
    mountUnitsHelp(root);
    const trigger = root.querySelector("button");
    const panel = root.querySelector('[role="tooltip"]');
    assert.equal(root.closest("#dashboard-view, #progress-view"), null);
    assert.equal(panel.hidden, true);
    const entries = [...panel.querySelectorAll("li")];
    assert.deepEqual(
      entries.map((li) => li.querySelector("b").textContent),
      EGG_SUFFIXES.slice(1, -1),
    );
    entries.forEach((li, i) =>
      assert.equal(li.querySelector("sup").textContent, String((i + 1) * 3)),
    );
    assert.match(entries[9].textContent, /N.*Nonillion/);
    assert.match(entries[10].textContent, /d.*Decillion/);
    assert.equal(entries.length, 30);
    assert.equal(entries.at(-1).querySelector("b").textContent, "NV");
    assert.equal(panel.querySelector(".units-example"), null);
    assert.doesNotMatch(panel.textContent, /1 d =|tT|Trigintillion/);
    root.dispatchEvent(new window.MouseEvent("mouseenter"));
    assert.equal(panel.hidden, false);
    const firstJoke = panel.querySelector(".tooltip-joke").textContent;
    root.dispatchEvent(new window.MouseEvent("mouseenter"));
    assert.equal(panel.querySelector(".tooltip-joke").textContent, firstJoke);
    root.dispatchEvent(new window.MouseEvent("mouseleave"));
    assert.equal(panel.hidden, true);
    trigger.focus();
    assert.equal(panel.hidden, false);
    assert.notEqual(
      panel.querySelector(".tooltip-joke").textContent,
      firstJoke,
    );
    window.document.dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "Escape" }),
    );
    assert.equal(panel.hidden, true);
    assert.equal(trigger.getAttribute("aria-expanded"), "false");
    trigger.click();
    root.dispatchEvent(new window.MouseEvent("mouseleave"));
    assert.equal(panel.hidden, false);
    trigger.click();
    assert.equal(panel.hidden, true);
    trigger.click();
    window.document.body.dispatchEvent(
      new window.PointerEvent("pointerdown", { bubbles: true }),
    );
    assert.equal(panel.hidden, true);
  } finally {
    await window.happyDOM.close();
  }
});
