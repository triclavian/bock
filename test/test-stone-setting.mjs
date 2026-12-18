import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { CATALOG } from "../src/domain/catalog.js";
import {
  stoneSettingCost,
  stoneSettingPlan,
} from "../src/domain/stone-setting.js";
import { setupDom } from "./helpers/dom.mjs";
const item = (key, uid, stones = []) => ({
  ...CATALOG.find((a) => a.key === key),
  uid,
  domain: "normal",
  stones,
});
const shell = item("32:2:0"),
  tachyon = item("1:1:0");

test("setting uses raw rarity-specific prices, adds before flooring and ignores craft history", () => {
  assert.equal(stoneSettingCost(item("12:2:1"), shell), 22180);
  assert.equal(stoneSettingCost(item("12:2:3"), shell), 27407);
  assert.equal(stoneSettingCost(item("23:1:2"), tachyon), 1825);
  assert.equal(
    stoneSettingCost(
      { ...item("12:2:1"), crafted: 300 },
      { ...shell, crafted: 300 },
    ),
    22180,
  );
  assert.equal(stoneSettingCost({ key: "unknown" }, shell), null);
  for (const artifact of CATALOG.filter((a) => a.type === 0 && a.slots > 0))
    assert.ok(Number.isFinite(stoneSettingCost(artifact, shell)), artifact.key);
});

test("plan charges new insertions per host, preserving duplicates and ignoring socket order", () => {
  const a = item("12:2:3", "a", [shell, shell, tachyon]);
  assert.equal(
    stoneSettingPlan([{ ...a, stones: [tachyon, shell, shell] }], [a]).total,
    0,
  );
  const plan = stoneSettingPlan(
    [{ ...a, stones: [tachyon, tachyon, shell] }],
    [a],
  );
  assert.equal(plan.insertions, 1);
  assert.equal(plan.total, 10899);
  assert.equal(
    stoneSettingPlan([{ ...a, stones: [] }], [a]).total,
    0,
    "removing stones has no setting fee",
  );
  const b = item("23:1:2", "b", []);
  const moved = stoneSettingPlan([{ ...b, stones: [tachyon] }], [a, b]);
  assert.equal(
    moved.total,
    1825,
    "moving an existing stone pays its new host fee",
  );
  assert.equal(a.stones.length, 3, "saved sockets remain unchanged");
});

test("cost follows the recommended physical copy and reports unknown inventory", () => {
  const equipped = item("12:2:1", "equipped", [shell]);
  const duplicate = item("12:2:1", "duplicate", []);
  assert.equal(
    stoneSettingPlan(
      [{ ...duplicate, stones: [shell] }],
      [equipped, duplicate],
      [equipped],
    ).total,
    22180,
    "a fresh duplicate does not inherit the equipped copy's stones",
  );
  assert.equal(
    stoneSettingPlan([equipped], [equipped, duplicate], [equipped]).total,
    0,
  );
  assert.equal(
    stoneSettingPlan([{ ...duplicate, stones: [shell] }], [equipped, duplicate])
      .total,
    22180,
  );
  assert.equal(
    stoneSettingPlan([item("12:2:1", "missing", [shell])], []).total,
    null,
  );
});

test("empty sockets show representative fees; optimized sets show a compact GE total", async () => {
  const { window } = setupDom(readFileSync("src/page.html", "utf8"));
  try {
    const { slotsHtml, compareLoadout } =
      await import("../src/ui/inventory.js");
    const emptyCopy = item("12:2:1", "empty", []);
    const preparedCopy = item("12:2:1", "prepared", [shell]);
    assert.equal(
      compareLoadout(
        [emptyCopy],
        [preparedCopy],
        [emptyCopy, preparedCopy],
        true,
      ).summary,
      "1 swap",
      "a prepared duplicate is a swap, not a stone change to the equipped copy",
    );
    const box = window.document.createElement("div");
    box.innerHTML = slotsHtml(item("23:1:2", "cube", []));
    const empty = box.querySelector(".empty");
    assert.equal(
      empty.hasAttribute("title"),
      false,
      "no delayed native tooltip",
    );
    const tip = box.querySelector('[role="tooltip"]');
    assert.equal(empty.getAttribute("aria-describedby"), tip.id);
    const rows = [...tip.querySelectorAll(".socket-fee-row")];
    assert.equal(rows.length, 3);
    assert.equal(rows[0].querySelector("b").textContent, "1,825 GE");
    assert.equal(rows[1].querySelector("b").textContent, "45,956 GE");
    assert.equal(rows[2].querySelector("b").textContent, "73,187 GE");
    assert.match(rows[1].textContent, /T4 Dilithium stone/);
    const inventoryBox = window.document.createElement("div");
    inventoryBox.innerHTML = slotsHtml(item("23:1:2", "cube", []), "inventory");
    assert.notEqual(inventoryBox.querySelector('[role="tooltip"]').id, tip.id);
    box.innerHTML = slotsHtml(item("12:2:1", "ankh", [shell]));
    assert.equal(
      box.querySelector(".stone-box:not(.empty)").hasAttribute("title"),
      false,
    );
    assert.equal(
      box.querySelectorAll(".socket-fee-tip").length,
      0,
      "filled sockets have no setting fee",
    );
    const { selectGoal } = await import("../src/browser/app.js");
    selectGoal("duration");
    assert.match(
      window.document.getElementById("loadout-impact").textContent,
      /Stone setting: [\d,]+ GE/,
    );
    selectGoal("current");
    assert.doesNotMatch(
      window.document.getElementById("loadout-impact").textContent,
      /Stone setting:/,
    );
  } finally {
    await window.happyDOM.close();
  }
});
