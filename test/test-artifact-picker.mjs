import assert from "node:assert/strict";
import { setupDom } from "./helpers/dom.mjs";
import { catalogMap } from "../src/domain/catalog.js";
import {
  customArtifactChoices,
  searchCustomArtifacts,
  mountCustomArtifactPicker,
} from "../src/ui/artifact-picker.js";
import { customLoadoutHtml } from "../src/ui/custom-loadout.js";

const target = {
  ...catalogMap.get("6:3:3"),
  uid: "needle",
  key: "needle",
  family: "Déméter’s necklace",
  name: "Hidden celestial name",
  quantity: 1,
  slots: 2,
  stones: [
    { ...catalogMap.get("38:2:0"), effect: "+4% internal hatchery rate" },
  ],
};
const inventory = Array.from({ length: 800 }, (_, i) => ({
  ...catalogMap.get("27:0:0"),
  uid: "item-" + i,
  key: "arrangement-" + i,
  family: "Compass " + i,
  name: "Compass " + i,
  quantity: 1,
  stones: [],
})).concat(target);
const choices = customArtifactChoices([null, null], inventory, 0);
for (const term of [
  "LEGENDARY life",
  "t4l hatchery",
  "celestial",
  "demeters",
  "+4% hatchery",
  "2 sockets life",
])
  assert.deepEqual(
    searchCustomArtifacts(choices, term).map((c) => c.uid),
    ["needle"],
    term,
  );
assert.equal(searchCustomArtifacts(choices, "shipping").length, 800);
assert.equal(searchCustomArtifacts(choices, "not-an-artifact").length, 0);
assert.equal(searchCustomArtifacts(choices, "   ").length, choices.length);
const occupied = customArtifactChoices([target, null], inventory, 1);
assert.equal(occupied.find((c) => c.uid === "needle").blocked, true);
const copies = Array.from({ length: 10000 }, (_, i) => ({
  ...target,
  uid: "copy-" + i,
}));
const deduped = customArtifactChoices([copies[9999]], copies, 0);
assert.equal(
  deduped.length,
  2,
  "10,000 identical physical copies become one arrangement plus Empty slot",
);
assert.equal(
  deduped[1].uid,
  "copy-9999",
  "the selected physical copy survives deduplication",
);

const { window } = setupDom(
  '<div id="picker-root"></div><button id="outside">Outside</button>',
);
const root = window.document.getElementById("picker-root");
const slots = [null, null];
root.innerHTML = customLoadoutHtml(slots);
const selections = [];
const picker = mountCustomArtifactPicker(root, {
  getContext: () => ({ slots, available: inventory }),
  onSelect: (slot, uid) => {
    selections.push([slot, uid]);
    slots[slot] = inventory.find((a) => a.uid === uid) || null;
  },
});
const $ = (id) => window.document.getElementById(id);
const key = (input, value) =>
  input.dispatchEvent(
    new window.KeyboardEvent("keydown", {
      key: value,
      bubbles: true,
      cancelable: true,
    }),
  );
const search = (term) => {
  $("custom-search-0").value = term;
  $("custom-search-0").dispatchEvent(
    new window.Event("input", { bubbles: true }),
  );
};
$("custom-slot-0").click();
assert.equal(window.document.activeElement.id, "custom-search-0");
assert.equal($("custom-slot-0").getAttribute("aria-expanded"), "true");
assert.equal(
  $("custom-results-0").querySelectorAll('[role="option"]').length,
  40,
);
assert.match($("custom-count-0").textContent, /40 of 802/);
search("T4 legendary life");
assert.equal(
  $("custom-results-0").querySelectorAll('[role="option"]').length,
  1,
);
assert.equal(
  $("custom-search-0").getAttribute("aria-activedescendant"),
  "custom-option-0-0",
);
key($("custom-search-0"), "Enter");
assert.deepEqual(selections, [[0, "needle"]]);
assert.equal($("custom-popup-0").hidden, true);
$("custom-slot-1").click();
const second = $("custom-search-1");
second.value = "life";
second.dispatchEvent(new window.Event("input", { bubbles: true }));
assert.equal(
  $("custom-results-1")
    .querySelector('[role="option"]')
    .getAttribute("aria-disabled"),
  "true",
);
key(second, "Enter");
assert.equal(
  selections.length,
  1,
  "blocked families cannot be selected with Enter",
);
key(second, "Escape");
assert.equal(window.document.activeElement.id, "custom-slot-1");
assert.equal($("custom-popup-1").hidden, true);

// Typing from a focused slot opens search immediately; editing stays local to
// the picker until an explicit selection, including no-match and cancellation.
key($("custom-slot-0"), "z");
assert.equal($("custom-search-0").value, "z");
search("no match anywhere");
assert.match($("custom-results-0").textContent, /No matches/);
assert.equal($("custom-search-0").hasAttribute("aria-activedescendant"), false);
key($("custom-search-0"), "Enter");
assert.equal(selections.length, 1);
search("compass");
const firstActive = $("custom-search-0").getAttribute("aria-activedescendant");
key($("custom-search-0"), "ArrowDown");
assert.notEqual(
  $("custom-search-0").getAttribute("aria-activedescendant"),
  firstActive,
);
key($("custom-search-0"), "ArrowUp");
assert.equal(
  $("custom-search-0").getAttribute("aria-activedescendant"),
  firstActive,
);
$("outside").dispatchEvent(new window.Event("pointerdown", { bubbles: true }));
assert.equal($("custom-popup-0").hidden, true);
assert.equal(slots[0], target);
$("custom-slot-0").click();
key($("custom-search-0"), "Tab");
assert.equal($("custom-popup-0").hidden, true);
$("custom-slot-0").click();
search("empty slot");
key($("custom-search-0"), "Enter");
assert.equal(slots[0], null);
picker.close();
await window.happyDOM.close();
console.log(
  "Artifact search passes full-text and multi-term queries, 800 arrangements, 10,000-copy deduplication, bounded results, disabled families, keyboard selection, focus, cancellation and empty slots.",
);
