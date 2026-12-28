import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setupDom } from "./helpers/dom.mjs";
import { demoProfile, value } from "../src/domain/engine.js";
import { catalogMap } from "../src/domain/catalog.js";
import { compareCustomSet } from "../src/domain/loadout-comparison.js";
import { customDelta } from "../src/ui/custom-loadout.js";
import { prestigeEstimates } from "../src/domain/prestige.js";
import { state } from "../src/browser/state.js";
import { normalize } from "../src/domain/profile.js";

const artifact = (key, uid) => ({
  ...catalogMap.get(key),
  uid,
  quantity: 1,
  stones: [],
  domain: "normal",
});
const profile = demoProfile();
const params = {
  ...profile,
  slots: 4,
  pe: 0,
  rcb: 100,
  lay: 100,
  ship: 100,
  away: false,
  feedBoost: false,
  soulBoost: false,
  resocket: false,
};
const necklace = artifact("6:0:0", "neck");
const cube = artifact("23:0:0", "cube");
const get = (comparison, key) => comparison.rows.find((row) => row.key === key);
const comparison = compareCustomSet({
  farm: profile.farms[0],
  profile,
  params,
  items: [necklace, cube],
  equipped: [],
  preload: (gear) => prestigeEstimates(params, gear, { event: 2 })[0],
});
assert.equal(get(comparison, "activeEarnings").values[0], 1.1);
assert.equal(get(comparison, "activeResearch").values[0], 1.1 / 0.95);
assert.equal(get(comparison, "researchCost").values[0], 0.95);
assert.deepEqual(get(comparison, "researchCost").values.slice(1), [1, 1]);
assert.ok(
  Math.abs(get(comparison, "prestige").values[0] - 1.1 ** 0.21) < 1e-12,
);
assert.equal(
  get(comparison, "activeEarnings").values[0],
  value([necklace, cube], "wealth", params),
);
assert.equal(
  get(comparison, "laying").values[0],
  get(comparison, "laying").values[2],
);
assert.deepEqual(customDelta(0.95, 1, true), { text: "-5%", kind: "gain" });
assert.deepEqual(customDelta(1, 0.95, true), { text: "+5.26%", kind: "loss" });
assert.deepEqual(customDelta(10, 0), { text: "From 0", kind: "gain" });
assert.equal(customDelta(0, 0).text, "0%");
assert.equal(customDelta(1, null).text, "—");
assert.equal(customDelta(1, Infinity).text, "—");

// Unknown equipment never silently becomes an empty equipped set.
const unknown = compareCustomSet({
  farm: null,
  profile,
  params,
  items: [],
  equipped: null,
});
assert.ok(unknown.rows.every((row) => row.values[1] === null));
assert.deepEqual(get(unknown, "delivery").values, [null, null, null]);

const light = artifact("5:0:0", "light");
const clarityNecklace = {
  ...necklace,
  stones: [catalogMap.get("40:1:0")],
  slots: 1,
};
const enlightened = compareCustomSet({
  farm: { ...profile.farms[0], eggId: 19 },
  profile,
  params: { ...params, enlightenment: true, droneEnlightenment: true },
  items: [light, clarityNecklace],
  equipped: [],
});
assert.ok(
  Math.abs(get(enlightened, "activeEarnings").values[0] - 1.5 * 1.05) < 1e-12,
);
assert.ok(!get(enlightened, "prestige"));
assert.ok(!get(enlightened, "duration"));

const { window, storage } = setupDom(await readFile("src/page.html", "utf8"));
const { setProfile, selectGoal, render } =
  await import("../src/browser/app.js");
const $ = (id) => window.document.getElementById(id);
const row = (key) =>
  $("custom-comparison").querySelector('[data-custom-stat="' + key + '"]');
const cells = (key) =>
  [...row(key).querySelectorAll("td")].map((c) => c.textContent);
const choose = (slot, uid) => {
  const button = $("custom-slot-" + slot);
  if (button.getAttribute("aria-expanded") !== "true") button.click();
  const option = [
    ...$("custom-results-" + slot).querySelectorAll("[data-custom-choice]"),
  ].find((el) => el.dataset.customChoice === uid);
  if (option) option.click();
  else
    $("custom-search-" + slot).dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
};
storage.clear();
setProfile(profile);
const original = JSON.stringify(state.profile.items);
selectGoal("custom");
assert.ok(
  $("goals").querySelector('[data-goal="custom"][aria-pressed="true"]'),
);
assert.equal($("custom-controls").classList.contains("hidden"), false);
assert.equal($("custom-comparison").classList.contains("hidden"), false);
assert.equal($("loadout").querySelectorAll("[data-custom-slot]").length, 4);
assert.ok($("stone-optimization").classList.contains("hidden"));
assert.deepEqual(
  state.result.items.map((a) => a.uid),
  profile.farms[0].equippedIds,
);
assert.equal(cells("activeEarnings")[0], cells("activeEarnings")[1]);
assert.equal(cells("activeEarnings")[3], "0%");
$("custom-slot-0").click();
assert.match(
  $("custom-results-0").querySelector('[data-custom-choice=""]').textContent,
  /Empty slot/,
);
$("custom-search-0").dispatchEvent(
  new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
);

$("custom-clear").click();
assert.equal(state.result.items.length, 0);
for (const key of [
  "activeEarnings",
  "activeResearch",
  "preload",
  "delivery",
  "capacity",
  "droneHourly",
])
  assert.equal(
    cells(key)[0],
    cells(key)[2],
    key + " empty set equals no artifacts",
  );
choose(0, "demo0");
choose(1, "demo6");
assert.deepEqual(
  state.result.items.map((a) => a.uid),
  ["demo0", "demo6"],
);
assert.equal(window.document.activeElement.id, "custom-slot-1");
$("custom-slot-2").click();
assert.equal(
  $("custom-results-2")
    .querySelector('[data-custom-choice="demo0"]')
    .getAttribute("aria-disabled"),
  "true",
);
choose(2, "demo0");
assert.equal(
  state.result.items.length,
  2,
  "even a programmatic change cannot select duplicate families",
);
choose(2, "unowned");
assert.equal(state.result.items.length, 2);
assert.match(cells("activeEarnings")[0], /×$/);
assert.ok(row("researchCost").querySelector("td.gain"));
const customUids = state.result.slotItems.map((a) => a?.uid || null);
selectGoal("wealth");
assert.ok($("custom-comparison").classList.contains("hidden"));
assert.equal($("custom-comparison").innerHTML, "");
selectGoal("custom");
assert.deepEqual(
  state.result.slotItems.map((a) => a?.uid || null),
  customUids,
);

const firstFarm = state.selectedFarmIndex;
$("farm-select").value = "1";
$("farm-select").onchange();
$("custom-clear").click();
choose(0, "demo8");
$("farm-select").value = String(firstFarm);
$("farm-select").onchange();
assert.deepEqual(
  state.result.slotItems.map((a) => a?.uid || null),
  customUids,
);
setProfile(profile);
assert.equal(state.goal, "custom");
assert.deepEqual(
  state.result.slotItems.map((a) => a?.uid || null),
  customUids,
  "saved choices survive profile refresh",
);

const beforePreload = cells("preload")[0];
const event = $("custom-comparison").querySelector(
  "[data-custom-prestige-event]",
);
event.value = "4";
event.dispatchEvent(new window.Event("change", { bubbles: true }));
assert.equal(state.prestigeEvent, 4);
assert.notEqual(cells("preload")[0], beforePreload);
assert.ok($("custom-comparison").querySelector("details").open);
const beforeDrone = cells("droneHourly")[0];
const droneEvent = $("custom-comparison").querySelector(
  "[data-custom-drone-event]",
);
droneEvent.value = "4";
droneEvent.dispatchEvent(new window.Event("change", { bubbles: true }));
assert.equal(state.droneEvent, 4);
assert.notEqual(cells("droneHourly")[0], beforeDrone);
assert.equal(
  JSON.stringify(state.profile.items),
  original,
  "manual changes never edit owned artifacts or stones",
);

$("slots").value = "2";
render();
assert.equal($("loadout").querySelectorAll("[data-custom-slot]").length, 2);
$("custom-equipped").click();
assert.equal(state.result.items.length, 2);
setProfile({ ...profile, sourceEid: "EI1111111111111111" });
assert.equal(
  state.goal,
  "current",
  "a different account doesn't inherit custom choices",
);
selectGoal("custom");
assert.deepEqual(
  state.result.items.map((a) => a.uid),
  profile.farms[0].equippedIds,
);

// PoV uses its own inventory, unknown saved equipment, and no invented absolute rewards.
const pov = normalize(
  JSON.parse(await readFile("test/fixtures/pov.json", "utf8")),
);
setProfile({
  ...pov,
  sourceEid: "EI2222222222222222",
  currentFarm: -1,
  farms: [
    {
      index: -1,
      type: 2,
      eggId: 50,
      snapshotOnly: true,
      equippedIds: [],
      equipmentKnown: false,
    },
  ],
});
selectGoal("custom");
assert.equal($("custom-equipped").disabled, true);
assert.equal(row("prestige"), null);
assert.equal(row("duration"), null);
assert.equal(row("droneHourly"), null);
assert.ok(row("droneYield"));
assert.ok(cells("delivery").every((cell) => cell === "—"));
assert.match(
  $("custom-comparison").textContent,
  /Equipped artifacts unavailable/,
);
$("custom-slot-0").click();
const ownedOptions = [
  ...$("custom-results-0").querySelectorAll("[data-custom-choice]"),
]
  .map((o) => o.dataset.customChoice)
  .filter(Boolean);
assert.ok(ownedOptions.length);
assert.ok(
  ownedOptions.every(
    (uid) => pov.items.find((a) => a.uid === uid)?.domain === "virtue",
  ),
);
choose(0, ownedOptions[0]);
assert.equal(state.result.items[0].domain, "virtue");
assert.ok(
  cells("activeEarnings")
    .slice(3, 4)
    .every((cell) => cell === "—"),
);

setProfile({
  ...profile,
  sourceEid: "EI3333333333333333",
  slots: 2,
  items: [],
});
selectGoal("custom");
assert.equal($("loadout").querySelectorAll("[data-custom-slot]").length, 2);
assert.equal(state.result.items.length, 0);
assert.equal(cells("activeEarnings")[0], "1×");
assert.doesNotMatch($("custom-comparison").textContent, /NaN|Infinity/);
await window.happyDOM.close();
console.log(
  "Custom loadouts pass independent arithmetic, three baselines, physical inventory isolation, duplicate-family rejection, event inputs, saved choices, account/farm boundaries, permit limits, PoV unknowns and empty inventory.",
);
