import assert from "node:assert/strict";
import { test } from "node:test";
import { CATALOG } from "../src/domain/catalog.js";
import {
  stoneSettingCost,
  stoneSettingPlan,
} from "../src/domain/stone-setting.js";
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
