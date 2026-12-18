import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setupDom } from "./helpers/dom.mjs";
import { state } from "../src/browser/state.js";
const html = await readFile("src/page.html", "utf8");
const { window, storage } = setupDom(html);
const { CATALOG } = await import("../src/domain/catalog.js");
const { combineInventory, inventoryFamily, renderInventory } =
  await import("../src/ui/inventory.js");
const { farmItems } = await import("../src/browser/selectors.js");
const { restoreView } = await import("../src/browser/app.js");
await import("../src/browser/app.js");
const el = (id) => window.document.getElementById(id);
// Exercise the owned and craftable inventory view without catalog previews.
el("show-all-tiers").click();
// Identical empty copies and socket permutations combine, while actual builds stay distinct.

const base = { ...state.profile.items.find((a) => a.slots >= 2), quantity: 1 };
const shell = CATALOG.find((a) => a.id === 32),
  terra = CATALOG.find((a) => a.id === 37);
const sample = [
  { ...base, uid: "empty1", quantity: 2, stones: [] },
  { ...base, uid: "empty2", quantity: 3, stones: [] },
  { ...base, uid: "st1", stones: [shell, terra] },
  { ...base, uid: "st2", quantity: 4, stones: [terra, shell] },
  { ...base, uid: "other", stones: [shell, shell] },
];
const merged = combineInventory(sample);

assert.equal(merged.length, 3);
assert.equal(merged[0].quantity, 5);
assert.equal(merged[1].quantity, 5);
assert.equal(sample[0].quantity, 2, "source inventory unchanged");
assert.match(
  inventoryFamily(merged, new Set()),
  /22 sockets · 10 empty/,
  "socket totals include every owned copy",
);
assert.equal(
  combineInventory([...sample, { ...sample[0], domain: "virtue" }]).length,
  4,
  "separate PoV domain",
);
assert.equal(
  combineInventory([...sample, { ...sample[0], tier: 0 }]).length,
  4,
  "tiers remain distinct",
);
assert.equal(
  combineInventory([...sample, { ...sample[0], rarity: 0 }]).length,
  4,
  "rarity remains distinct",
);
state.profile.items = Array.from({ length: 10000 }, (_, i) => ({
  ...base,
  uid: "copy" + i,
  stones: [],
  quantity: 1,
}));
state.result = { items: [state.profile.items[9999]] };

el("slot-filter").value = "all";
el("inventory-view").value = "auto";
renderInventory();

assert.equal(
  (el("inventory-grid").innerHTML.match(/data-entry=/g) || []).length,
  1,
);
assert.match(el("inventory-grid").innerHTML, /×10,000/);
assert.match(
  el("inventory-grid").innerHTML,
  /selected-mark/,
  "selected member survives grouping",
);
assert.match(el("inventory-count").textContent, /10,000 owned · 1 arrangement/);
assert.match(
  el("rarity-filter").innerHTML,
  /10,000/,
  "filters count owned quantities",
);
// Many distinct tier/rarity arrangements render only compact families until expanded.
state.profile.items = CATALOG.filter((a) => a.type === 0).map((a, i) => ({
  ...a,
  uid: "scale" + i,
  quantity: 1,
  stones: [],
}));
state.result = { items: [] };

assert.ok(state.profile.items.length > 48);
renderInventory();

assert.equal(
  el("inventory-grid").classList.contains("inventory-overview"),
  true,
);
assert.equal(
  (el("inventory-grid").innerHTML.match(/data-entry=/g) || []).length,
  0,
  "closed families do not render hidden cards",
);
assert.match(el("inventory-grid").innerHTML, /data-family-expand=/);
const family = state.profile.items[0].id;
const event = (selector, dataset) => ({
  target: { closest: (s) => (s === selector ? { dataset } : null) },
});
el("inventory-grid").onclick(
  event("[data-family-expand]", { familyExpand: String(family) }),
);
assert.match(el("inventory-grid").innerHTML, /aria-expanded="true"/);
assert.ok(
  (el("inventory-grid").innerHTML.match(/data-entry=/g) || []).length > 0,
);
assert.ok(
  JSON.parse(storage.get("egg-forge-view-v1:local")).expandedFamilies.includes(
    family,
  ),
);
assert.doesNotMatch(el("inventory-grid").innerHTML, /data-family-filter/);
const allArtifacts = state.profile.items;
state.profile.items = allArtifacts.filter((a) => a.slots >= 2).slice(0, 6);

el("slot-filter").value = "2";
el("slot-filter").onchange();
assert.ok(
  combineInventory(farmItems().filter((a) => a.slots >= 2)).length <= 24,
);
assert.equal(
  el("inventory-grid").classList.contains("inventory-overview"),
  false,
  "small 2+ slot result uses cards",
);
state.profile.items = allArtifacts;

el("slot-filter").value = "all";
el("inventory-view").value = "cards";
el("inventory-view").onchange();
assert.equal(
  (el("inventory-grid").innerHTML.match(/data-entry=/g) || []).length,
  48,
  "large card view is bounded",
);
assert.match(el("inventory-grid").innerHTML, /data-inventory-more="cards"/);
el("inventory-grid").onclick(
  event("[data-inventory-more]", { inventoryMore: "cards" }),
);
assert.equal(
  (el("inventory-grid").innerHTML.match(/data-entry=/g) || []).length,
  96,
);
assert.equal(
  JSON.parse(storage.get("egg-forge-view-v1:local")).options["inventory-view"],
  "cards",
);
el("inventory-view").value = "overview";
el("inventory-view").onchange();
assert.equal(
  el("inventory-grid").classList.contains("inventory-overview"),
  true,
  "explicit overview stays overview",
);
el("tier-filter").value = "4";
el("tier-filter").onchange();
state.expandedFamilies.clear();

el("inventory-view").value = "auto";
el("tier-filter").value = "all";
restoreView();

assert.equal(el("inventory-view").value, "overview");
assert.equal(el("tier-filter").value, "4", "the saved tier restores");
el("tier-filter").value = "all";
assert.equal(state.expandedFamilies.size, 1, "expanded families restore");
let buttons = 0;
for (const tag of el("inventory-grid").innerHTML.matchAll(
  /<\/?button\b[^>]*>/g,
)) {
  if (tag[0].startsWith("</")) buttons--;
  else {
    assert.equal(buttons, 0, "no nested buttons");
    buttons++;
  }
}
assert.equal(buttons, 0);
console.log(
  "Inventory grouping passes: 10,000 equivalent copies, stone permutations, distinct builds, lazy family expansion, selection, quantity counts, family/slot filters, layout memory and bounded card rendering.",
);

// Rarity and tier always outrank socket placement, including explicit empty-slot sort.

const orderingBase = state.profile.items.find((a) => a.slots >= 2);
state.profile.items = [
  { ...orderingBase, uid: "rare", rarity: 1, tier: 4, quantity: 1, stones: [] },
  {
    ...orderingBase,
    uid: "epic",
    rarity: 2,
    tier: 3,
    quantity: 1,
    stones: [shell, terra],
  },
  {
    ...orderingBase,
    uid: "legendary",
    rarity: 3,
    tier: 4,
    quantity: 1,
    stones: [],
  },
];
state.expandedFamilies.clear();

el("inventory-view").value = "cards";
el("slot-filter").value = "all";
for (const sort of [
  "best",
  "slots-desc",
  "slots-asc",
  "empty-desc",
  "inventory",
]) {
  el("inventory-sort").value = sort;
  el("inventory-sort").onchange();
  assert.deepEqual(
    [...el("inventory-grid").innerHTML.matchAll(/data-entry="([^"]+)"/g)].map(
      (m) => m[1],
    ),
    ["legendary", "epic", "rare"],
  );
}
el("inventory-view").value = "overview";
el("inventory-view").onchange();
assert.match(el("inventory-grid").innerHTML, /6 sockets · 4 empty/);
assert.ok(
  el("inventory-grid").innerHTML.indexOf("rarity-2") <
    el("inventory-grid").innerHTML.indexOf("rarity-1"),
  "overview chips put Epic before Rare",
);
assert.doesNotMatch(el("stone-inventory-grid").innerHTML, /when set/);
console.log(
  "Inventory polish passes: rarity/tier ordering across every sort, quantity-weighted socket totals and concise stone descriptions.",
);

state.profile.items = [];
state.profile.crafts = [];
renderInventory();
assert.match(
  el("inventory-grid").textContent,
  /No artifacts in this inventory/,
);
assert.equal(el("inventory-count").textContent, "0 owned");
assert.equal(el("inventory-caption").hidden, true);

await window.happyDOM.close();
