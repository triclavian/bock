import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { bootPage } from "./helpers/page.mjs";
import { normalize } from "../src/domain/profile.js";

test("shipped browser bundle supports real DOM navigation and PoV drones", async () => {
  const fixture = JSON.parse(readFileSync("test/fixtures/pov.json", "utf8"));
  const eid = "EI1234567890123456";
  fixture.eiUserId = eid;
  const window = await bootPage("/", {
    fetchImpl: async (url) =>
      Response.json(
        url === "/api/profile"
          ? fixture
          : url === "/api/progress"
            ? { snapshots: [], nextCursor: null }
            : { known: false, enabled: true },
      ),
  });
  try {
    const $ = (id) => window.document.getElementById(id);
    assert.equal($("profile-name").textContent, "Connect ID");
    assert.ok(!$("profile-pill").classList.contains("is-connected"));
    assert.equal($("profile-tag"), null);
    assert.equal($("permit-label"), null);
    const connectLinks = window.document.querySelector(".connect-links");
    assert.equal(connectLinks.querySelector('a[href*="github.com"]'), null);
    for (const id of ["header-donate", "donate-btn"]) {
      $(id).click();
      assert.equal($("donate-dialog").open, true);
      assert.ok(
        $("donate-dialog").querySelector(
          'a[href^="https://give.thetrevorproject.org/"]',
        ),
      );
      $("close-donate").click();
      assert.equal($("donate-dialog").open, false);
    }
    assert.equal($("show-all-tiers").checked, true);
    assert.equal($("craft-sale").checked, false);
    assert.equal(
      $("inventory-grid").querySelectorAll(".inventory-family").length,
      21,
    );
    assert.equal(
      $("inventory-grid").querySelectorAll(".family-variant").length,
      84,
    );
    assert.equal(
      $("stone-inventory-grid").querySelectorAll(".stone-tier").length,
      49,
    );
    assert.deepEqual(
      [...$("inventory-grid").querySelector(".family-variants").children].map(
        (el) => el.textContent.slice(0, 2),
      ),
      ["T1", "T2", "T3", "T4"],
    );
    const cost = (id) =>
      $(id)
        .textContent.match(/Item craft([\d,]+) GE/)[1]
        .replaceAll(",", "");
    const ids = [
      "craft-normal-8-1-0-family",
      "craft-normal-37-1-0-stone",
      "craft-normal-18-2-0-stone",
    ];
    const prices = ids.map(cost);
    const owned = $("inventory-count").textContent;
    $("craft-sale").click();
    ids.forEach((id, i) => {
      assert.match($(id).textContent, /Ingredients for one craft/);
      assert.equal(+cost(id), Math.floor((prices[i] * 70) / 100));
    });
    $("craft-sale").click();
    assert.deepEqual(ids.map(cost), prices);
    $("show-all-tiers").click();
    assert.equal($("inventory-count").textContent, owned);
    assert.equal($("inventory-grid").querySelector(".recipe-only"), null);
    $("goals").querySelector('[data-goal="prestige"]').click();
    $("multistige").click();
    const estimate = $("prestige-estimate");
    const split = (i) => estimate.querySelectorAll(".prestige-split")[i - 1];
    assert.match(estimate.querySelector("summary").textContent, /Compare 1–/);
    assert.doesNotMatch(estimate.textContent, /best/i);
    const autoTime = split(3).textContent;
    assert.equal(estimate.querySelector("[data-prestige-rebuild]").value, "");
    assert.match(estimate.textContent, /Auto · EB/);
    assert.equal(split(3).nextElementSibling.textContent.split("→").length, 3);
    const edit = (selector, value) => {
      const input = estimate.querySelector(selector);
      input.value = value;
      input.dispatchEvent(new window.Event("change", { bubbles: true }));
    };
    assert.equal(estimate.querySelector("details").open, false);
    estimate.querySelector("details").open = true;
    edit("[data-prestige-rebuild]", "60");
    assert.equal(estimate.querySelector("details").open, true);
    assert.match(split(3).textContent, /2:40/);
    const before = split(2).textContent;
    edit("[data-prestige-event]", "3");
    assert.notEqual(split(2).textContent, before);
    edit("[data-prestige-rebuild]", "300");
    assert.equal(split(3), undefined);
    assert.match(estimate.textContent, /No time for 3/);
    edit("[data-prestige-rebuild]", "120");
    edit("[data-prestige-event]", "2");
    assert.match(split(2).textContent, /4:00/);
    assert.match(split(3).textContent, /2:00/);
    estimate.querySelector("[data-prestige-auto]").click();
    assert.equal(split(3).textContent, autoTime);
    edit("[data-prestige-rebuild]", "0");
    assert.match(split(3).textContent, /3:20/);
    edit("[data-prestige-rebuild]", "");
    assert.equal(split(3).textContent, autoTime);
    edit("[data-prestige-running]", "100");
    assert.notEqual(split(3).textContent, autoTime);
    assert.doesNotMatch($("prestige-estimate").textContent, /Preload estimate/);
    $("prestige-mode").querySelector('[data-multistige="false"]').click();
    assert.match($("prestige-estimate").textContent, /Preload estimate/);
    $("play-mode").querySelector('[data-away="true"]').click();
    assert.match($("prestige-estimate").textContent, /Lunar preload estimate/);
    $("play-mode").querySelector('[data-away="false"]').click();
    const earnings = $("goals").querySelector('[data-goal="wealth"]');
    earnings.focus();
    earnings.click();
    assert.equal(window.document.activeElement, earnings);
    assert.equal(earnings.getAttribute("aria-pressed"), "true");
    assert.match($("loadout-impact").textContent, /1 swap/);
    assert.doesNotMatch($("loadout-impact").textContent, /eggs\/hr/);
    $("goals").querySelector('[data-goal="delivery"]').click();
    assert.match($("loadout-impact").textContent, /eggs\/hr/);
    $("goals").querySelector('[data-goal="drones"]').click();
    assert.doesNotMatch($("loadout-impact").textContent, /\b0 GE/);
    $("goals").querySelector('[data-goal="current"]').click();
    assert.equal($("loadout-impact").textContent, "");
    for (const [filter, value] of [
      ["tier-filter", "4"],
      ["rarity-filter", "2"],
    ]) {
      $(filter).value = value;
      $(filter).dispatchEvent(new window.Event("change", { bubbles: true }));
    }
    const grades = [...$("inventory-grid").querySelectorAll(".art-grade")];
    assert.ok(grades.length > 1);
    for (const grade of grades) {
      assert.equal(grade.textContent, "T4E");
      assert.equal(grade.getAttribute("aria-label"), "Tier 4 Epic");
    }
    $("clear-inventory-filters").click();
    assert.equal($("tier-filter").value, "all");
    assert.equal($("rarity-filter").value, "all");
    const inventorySearch = $("search");
    for (const query of [
      "shell stone",
      "  T4 ShELL StOnE  ",
      "flawless shell",
    ]) {
      inventorySearch.value = query;
      inventorySearch.dispatchEvent(
        new window.Event("input", { bubbles: true }),
      );
      const matches = [...$("inventory-grid").querySelectorAll("[data-entry]")];
      assert.deepEqual(
        matches.map((entry) => entry.dataset.entry),
        ["demo0"],
      );
    }
    inventorySearch.value = "quantum stone";
    inventorySearch.dispatchEvent(new window.Event("input", { bubbles: true }));
    assert.match($("inventory-grid").textContent, /No matches/);
    $("clear-inventory-filters").click();
    window.document.querySelector('[data-goal="custom"]').click();
    assert.equal($("custom-comparison").classList.contains("hidden"), false);
    assert.equal($("loadout").querySelectorAll("[data-custom-slot]").length, 4);
    $("custom-clear").click();
    const customSlot = $("custom-slot-0");
    customSlot.click();
    const search = $("custom-search-0");
    search.value = "necklace";
    search.dispatchEvent(new window.Event("input", { bubbles: true }));
    assert.equal(
      $("custom-results-0").querySelectorAll('[role="option"]').length,
      1,
    );
    search.dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
    );
    assert.equal(
      $("loadout").querySelectorAll(".artifact:not(.empty-artifact)").length,
      1,
    );
    assert.ok(
      $("custom-comparison").querySelector('[data-custom-stat="preload"]'),
    );
    const droneButton = window.document.querySelector('[data-goal="drones"]');
    droneButton.click();
    assert.equal(
      window.document
        .querySelector('[data-goal="drones"]')
        .getAttribute("aria-pressed"),
      "true",
    );
    assert.match($("drone-summary").textContent, /GE\/hr/);
    $("completion-open").click();
    assert.equal($("completion-dialog").open, true);
    $("close-completion").click();
    assert.equal($("completion-dialog").open, false);
    window.document
      .querySelector("#farm-tank [data-open-fuel-planner]")
      .click();
    assert.equal($("fuel-planner-dialog").open, true);
    window.document.querySelector("[data-close-fuel-planner]").click();
    assert.equal($("fuel-planner-dialog").open, false);
    window.document
      .querySelector("#farm-metrics [data-open-growth-planner]")
      .click();
    assert.equal($("growth-planner-dialog").open, true);
    $("growth-planner-dialog").close();
    $("eid").value = eid;
    $("load-btn").click();
    for (
      let i = 0;
      i < 20 && !$("profile-pill").classList.contains("is-connected");
      i++
    ) {
      await new Promise((resolve) => setImmediate(resolve));
    }
    assert.ok($("profile-pill").classList.contains("is-connected"));
    assert.equal($("profile-name").textContent, "PoV preview");
    assert.ok($("header-donate").closest("header"));
    assert.equal($("header-donate").closest("#profile-pill"), null);
    const activePov = normalize(fixture).farms.find(
      (f) => f.eggId >= 50 && f.eggId <= 54 && !f.snapshotOnly,
    );
    $("farm-select").value = String(activePov.index);
    $("farm-select").dispatchEvent(
      new window.Event("change", { bubbles: true }),
    );
    window.document.querySelector('[data-goal="drones"]').click();
    assert.ok($("drone-summary").classList.contains("hidden"));
    assert.ok(!$("drone-assumption").classList.contains("hidden"));
    assert.ok($("stone-optimization").classList.contains("hidden"));
    assert.match($("metric-unit").textContent, /vs equipped/);
    $("tab-progress").click();
    const advice = $("progress-advice");
    advice.open = true;
    advice.dispatchEvent(new window.Event("toggle"));
    const prompt = $("progress-advice-text").value;
    assert.match(prompt, /Truth Eggs \(TE\): 58/);
    assert.match(prompt, /Locked TE by virtue: Curiosity 12/);
    assert.match(prompt, /TE to claim on PoV prestige: 6/);
    await new Promise((resolve) => setImmediate(resolve));
  } finally {
    await window.happyDOM.close();
  }
});
