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

test("details[data-joke-details] appends one rotating joke on open across single-p, multi-p, and bare disclosures", async () => {
  const { window } = setupDom(
    `<details id="multi" data-joke-details="legendaryLuck"><summary>How the odds work</summary><p>First.</p><p>Second.</p></details>
     <details id="bare" data-joke-details="enlightenment"><summary>How this is estimated</summary>Plain text notes.</details>`,
    new Map(),
    "https://example.test/",
    false,
  );
  try {
    mountTooltipHumor(window.document);
    for (const [id, key] of [
      ["multi", "legendaryLuck"],
      ["bare", "enlightenment"],
    ]) {
      const details = window.document.getElementById(id);
      const toggle = (open) => {
        details.open = open;
        details.dispatchEvent(new window.Event("toggle"));
      };
      toggle(true);
      const first = details.querySelector(".tooltip-joke");
      assert.ok(first);
      assert.equal(details.lastElementChild, first);
      assert.ok(TOOLTIP_JOKES[key].includes(first.textContent));
      const firstText = first.textContent;
      toggle(false);
      toggle(true);
      assert.equal(details.querySelectorAll(".tooltip-joke").length, 1);
      assert.notEqual(
        details.querySelector(".tooltip-joke").textContent,
        firstText,
      );
    }
  } finally {
    await window.happyDOM.close();
  }
});

test("all PNG export dialogs share the same deduplicated FUN_NAMES roster", async () => {
  const { FUN_NAMES } = await import("../src/ui/export-name.js");
  const { FUN_NAMES: luckNames } = await import("../src/guides/luck.js");
  assert.deepEqual(luckNames, FUN_NAMES);
  assert.equal(new Set(FUN_NAMES).size, FUN_NAMES.length);
  const { window } = setupDom(
    readFileSync("src/page.html", "utf8"),
    new Map(),
    "https://example.test/",
    false,
  );
  try {
    const htmlNames = [
      ...window.document.querySelectorAll(".completion-export-presets button"),
    ].map((b) => b.textContent);
    assert.deepEqual(htmlNames, FUN_NAMES);
  } finally {
    await window.happyDOM.close();
  }
});

test("clicking .tracking-help[data-joke] refreshes humor on open even when mountTooltipBounds mounts first", async () => {
  const { mountTooltipBounds } =
    await import("../src/browser/tooltip-bounds.js");
  const { window } = setupDom(
    '<button type="button" class="tracking-help" data-joke="eggId" aria-expanded="false">ⓘ<span class="tracking-tooltip" role="tooltip">Help text.</span></button>',
    new Map(),
    "https://example.test/",
    false,
  );
  try {
    mountTooltipBounds(window.document);
    mountTooltipHumor(window.document);
    const trigger = window.document.querySelector(".tracking-help");
    const tip = trigger.querySelector('[role="tooltip"]');
    trigger.click();
    assert.equal(trigger.hasAttribute("data-open"), true);
    const first = tip.querySelector(".tooltip-joke")?.textContent;
    assert.ok(TOOLTIP_JOKES.eggId.includes(first));
    trigger.click();
    assert.equal(trigger.hasAttribute("data-open"), false);
    assert.equal(
      tip.querySelector(".tooltip-joke")?.textContent,
      first,
      "closing click does not reroll the joke",
    );
    trigger.click();
    assert.equal(trigger.hasAttribute("data-open"), true);
    assert.notEqual(tip.querySelector(".tooltip-joke")?.textContent, first);
  } finally {
    await window.happyDOM.close();
  }
});
