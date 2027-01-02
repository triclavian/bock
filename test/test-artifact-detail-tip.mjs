import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { setupDom } from "./helpers/dom.mjs";
import { catalogMap } from "../src/domain/catalog.js";
import { demoProfile } from "../src/domain/engine.js";
import { mountArtifactDetailTip } from "../src/ui/artifact-detail-tip.js";

const html = await readFile("src/page.html", "utf8");

test("mobile artifact detail popover shows all details for optimizer, custom, and inventory cards", async () => {
  const { window } = setupDom(html);
  try {
    let mobile = false;
    window.matchMedia = (q) => ({
      matches: mobile && q === "(max-width: 700px)",
    });

    const { setProfile, selectGoal } = await import("../src/browser/app.js");
    const { renderInventory } = await import("../src/ui/inventory.js");
    const doc = window.document;
    const $ = (id) => doc.getElementById(id);
    mountArtifactDetailTip(doc);

    const base = demoProfile();
    const quantum = catalogMap.get("36:2:0");
    const gusset = {
      ...catalogMap.get("8:3:3"),
      uid: "art-gusset",
      quantity: 1,
      stones: [quantum],
      domain: "normal",
    };
    const compass = {
      ...catalogMap.get("27:3:0"),
      uid: "art-compass",
      quantity: 3,
      stones: [],
      domain: "normal",
    };
    const necklace = {
      ...catalogMap.get("6:3:2"),
      uid: "art-necklace",
      quantity: 1,
      stones: [],
      domain: "normal",
    };
    const equippedCube = {
      ...catalogMap.get("23:2:0"),
      uid: "art-cube",
      quantity: 1,
      stones: [],
      domain: "normal",
    };

    const profile = {
      ...base,
      currentFarm: 0,
      slots: 4,
      items: [gusset, compass, necklace, equippedCube],
      stonePool: [],
      crafts: [
        {
          ...catalogMap.get("27:3:0"),
          domain: "normal",
          count: 2,
          directCount: 2,
          cost: { item: 50000, ingredients: 0, total: 50000 },
          saleCost: { item: 35000, ingredients: 0, total: 35000 },
          ingredients: [{ key: "27:2:0", count: 8 }],
          previousCrafts: 5,
          odds: {
            level: 17,
            outcomes: [
              { rarity: 0, percent: 90 },
              { rarity: 3, percent: 1 },
            ],
          },
          shipDrops: {
            stars: 8,
            rows: [
              { mode: "targeted", percent: 4.5 },
              { mode: "untargeted", percent: 1.2 },
            ],
          },
        },
        {
          ...catalogMap.get("24:3:0"),
          domain: "normal",
          count: 1,
          directCount: 1,
          cost: { item: 80000, ingredients: 0, total: 80000 },
          saleCost: { item: 56000, ingredients: 0, total: 56000 },
          ingredients: [{ key: "24:2:0", count: 10 }],
        },
      ],
      farms: [
        {
          ...base.farms[0],
          equipmentKnown: true,
          equippedIds: [equippedCube.uid],
          equipmentSlots: [equippedCube.uid, null, null, null],
        },
      ],
    };

    setProfile(profile);
    selectGoal("wealth", false);

    const tip = $("artifact-detail-tip");
    const loadoutCard = $("loadout").querySelector(".artifact[data-card-tip]");
    assert.ok(loadoutCard, "loadout cards carry data-card-tip");
    assert.equal(
      $("loadout").querySelector(".empty-artifact[data-card-tip]"),
      null,
      "empty loadout slots do not open detail popovers",
    );

    // Desktop clicks do not open a duplicate tooltip.
    loadoutCard.click();
    assert.equal(tip.hidden, true);

    // Mobile first tap sequence (mouseover -> focusin -> click) opens and pins the tip.
    mobile = true;
    loadoutCard.dispatchEvent(new window.Event("mouseover", { bubbles: true }));
    loadoutCard.dispatchEvent(new window.Event("focusin", { bubbles: true }));
    loadoutCard.click();
    assert.equal(tip.hidden, false);
    assert.equal(
      tip.querySelectorAll("[id]").length,
      0,
      "cloned popover content never duplicates document IDs",
    );
    assert.match(
      tip.textContent,
      /Demeters necklace|Gusset|Interstellar compass/,
    );
    assert.match(tip.textContent, /Swap in/);
    assert.ok(
      tip.querySelector(".artifact-detail-note")?.textContent,
      "loadout change title explanation is shown in the mobile detail popover",
    );
    assert.match(tip.textContent, /Stone setting fees/);

    // Second tap on same card closes the pinned tip.
    loadoutCard.click();
    assert.equal(tip.hidden, true);

    // Tapping a card with stones + empty slots shows stones, empty slot, and stone setting fees.
    const gussetCard = [
      ...$("loadout").querySelectorAll("[data-card-tip]"),
    ].find((c) => /gusset/i.test(c.textContent));
    if (gussetCard) {
      gussetCard.click();
      assert.equal(tip.hidden, false);
      assert.match(tip.textContent, /Quantum stone/);
      assert.match(tip.textContent, /Empty slot/);
      assert.match(tip.textContent, /Stone setting fees/);
    }

    // Scrolling inside the tooltip keeps it open; scrolling outside closes it.
    const openCard = $("loadout").querySelector("[data-card-tip]");
    openCard.click();
    assert.equal(tip.hidden, false);
    tip.dispatchEvent(new window.Event("scroll", { bubbles: false }));
    assert.equal(tip.hidden, false);
    doc.body.dispatchEvent(new window.Event("scroll", { bubbles: false }));
    assert.equal(tip.hidden, true);

    // Keyboard Enter and Escape work on compact cards.
    openCard.dispatchEvent(new window.Event("focusin", { bubbles: true }));
    assert.equal(tip.hidden, false);
    openCard.dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
    );
    assert.equal(tip.hidden, false);
    doc.dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    assert.equal(tip.hidden, true);

    // Custom loadout cards also open detail popovers on tap.
    selectGoal("custom");
    const customCard = $("loadout").querySelector(
      ".custom-slot .artifact[data-card-tip]",
    );
    assert.ok(customCard);
    customCard.click();
    assert.equal(tip.hidden, false);
    assert.match(tip.textContent, /Puzzle cube/i);

    // Switching goals closes any open detail popover.
    selectGoal("current");
    assert.equal(tip.hidden, true);

    // Inventory Cards view: owned card with quantity + craft + ship drops.
    $("inventory-view").value = "cards";
    $("inventory-view").onchange();
    const compassCard = $("inventory-grid").querySelector(
      '[data-entry="art-compass"]',
    );
    assert.ok(compassCard);
    compassCard.click();
    assert.equal(tip.hidden, false);
    assert.match(tip.textContent, /Interstellar compass/);
    assert.match(tip.textContent, /×3/);
    assert.match(tip.textContent, /\+30% shipping rate/);
    assert.match(tip.textContent, /Can craft 2/);
    assert.match(tip.textContent, /Craft · Level 17/);
    assert.match(tip.textContent, /Ext\. Henliner/);
    assert.equal(tip.querySelector(".tier-craft"), null);
    assert.equal(tip.querySelectorAll("[id]").length, 0);

    // Craft preview card (Not owned) shows Not owned + craft recipe/cost.
    const previewCard = $("inventory-grid").querySelector(
      '[data-craft-preview="24:3:0"]',
    );
    assert.ok(previewCard);
    previewCard.click();
    assert.equal(tip.hidden, false);
    assert.match(tip.textContent, /Quantum metronome/);
    assert.match(tip.textContent, /Not owned/);
    assert.match(tip.textContent, /Can craft 1/);
    assert.match(tip.textContent, /80,000 GE/);

    // Overview expanded family cards also open detail popovers on tap.
    $("inventory-view").value = "overview";
    $("inventory-view").onchange();
    assert.equal(tip.hidden, true, "rerendering inventory closes open tip");
    const gussetFamilyBtn = $("inventory-grid").querySelector(
      '[data-family-expand="8"]',
    );
    assert.ok(gussetFamilyBtn);
    gussetFamilyBtn.click();
    const expandedCard = $("inventory-grid").querySelector(
      '.family-cards [data-entry="art-gusset"]',
    );
    assert.ok(expandedCard);
    expandedCard.click();
    assert.equal(tip.hidden, false);
    assert.match(tip.textContent, /Gusset/);
    assert.match(tip.textContent, /Quantum stone/);
    assert.match(tip.textContent, /Stone setting fees/);

    // Re-rendering inventory dismisses the open popover.
    renderInventory();
    assert.equal(tip.hidden, true);
  } finally {
    await window.happyDOM.close();
  }
});
