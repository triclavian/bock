import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { TOOLTIP_JOKES, nextJoke } from "../src/ui/tooltip-jokes.js";
import {
  refreshJoke,
  mountTooltipHumor,
  stableJoke,
} from "../src/ui/tooltip-humor.js";
import { setupDom } from "./helpers/dom.mjs";

test("each section uses all twenty jokes before repeating, including cycle boundaries", () => {
  for (const [key, pool] of Object.entries(TOOLTIP_JOKES)) {
    assert.equal(pool.length, 20);
    assert.equal(new Set(pool).size, 20);
    let previous;
    for (let cycle = 0; cycle < 3; cycle++) {
      const batch = Array.from({ length: 20 }, () => nextJoke(key));
      assert.deepEqual(new Set(batch), new Set(pool));
      if (previous) assert.notEqual(batch[0], previous);
      previous = batch.at(-1);
    }
  }
  for (const key of ["unknown", "constructor", "__proto__"])
    assert.equal(nextJoke(key), "");
});

test("farm and empty-state jokes stay fixed through redraws and advance on a new load", () => {
  const owner = {};
  for (const key of [
    "shippingLimited",
    "habitatsFull",
    "layingLimited",
    "contractStandardRules",
    "emptyHistory",
  ]) {
    const first = stableJoke(owner, 1, key);
    assert.ok(TOOLTIP_JOKES[key].includes(first));
    for (let i = 0; i < 5; i++) assert.equal(stableJoke(owner, 1, key), first);
    const nextFarm = stableJoke(owner, 2, key);
    assert.notEqual(nextFarm, first);
    assert.equal(stableJoke(owner, 1, key), first);
    const newLoad = stableJoke({}, 1, key);
    assert.notEqual(newLoad, nextFarm);
    assert.notEqual(newLoad, first);
  }
});

test("hover and focus share one opening; moving inside a tooltip trigger never rerolls", async () => {
  const { window } = setupDom(
    '<span data-joke="trackProgress" tabindex="0"><b>Info</b><span role="tooltip">The real help text.</span></span>',
    new Map(),
    "https://example.test/",
    false,
  );
  try {
    mountTooltipHumor(window.document);
    const trigger = window.document.querySelector("[data-joke]");
    const tip = trigger.querySelector('[role="tooltip"]');
    const help = tip.firstChild;
    const event = (type, target, relatedTarget) =>
      target.dispatchEvent(
        new window.MouseEvent(type, { bubbles: true, relatedTarget }),
      );
    event("mouseover", trigger, window.document.body);
    const first = tip.querySelector(".tooltip-joke").textContent;
    event("mouseover", trigger.querySelector("b"), trigger);
    trigger.focus();
    event("mouseout", trigger, window.document.body);
    assert.equal(
      tip.querySelector(".tooltip-joke").textContent,
      first,
      "focus keeps the same opening alive after the pointer leaves",
    );
    trigger.blur();
    event("mouseover", trigger, window.document.body);
    assert.notEqual(tip.querySelector(".tooltip-joke").textContent, first);
    assert.equal(tip.querySelectorAll(".tooltip-joke").length, 1);
    assert.equal(tip.firstChild, help);
    assert.equal(help.textContent, "The real help text.");
  } finally {
    await window.happyDOM.close();
  }
});

test("dialog jokes preserve the deletion warning and remain below it", async () => {
  const { window } = setupDom(
    readFileSync("src/page.html", "utf8"),
    new Map(),
    "https://example.test/",
    false,
  );
  try {
    const description = window.document.getElementById(
      "delete-history-description",
    );
    const warning = description.querySelector("strong");
    const original = description.innerHTML;
    for (let i = 0; i < 21; i++) {
      refreshJoke(description, "deleteHistory");
      assert.equal(description.querySelector("strong"), warning);
      assert.equal(warning.textContent, "This cannot be undone.");
      const joke = description.querySelector(".tooltip-joke");
      assert.equal(joke.tagName, "EM");
      assert.equal(description.lastChild, joke);
      joke.remove();
      assert.equal(description.innerHTML, original);
    }
  } finally {
    await window.happyDOM.close();
  }
});
