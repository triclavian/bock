import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setupDom } from "./helpers/dom.mjs";
import { state } from "../src/browser/state.js";
const html = await readFile("src/page.html", "utf8");
const { window, storage } = setupDom(html);
const { render, selectGoal, setProfile, applyFarm } =
  await import("../src/browser/app.js");
const { overallStats, renderCompletion } =
  await import("../src/ui/overview.js");
const {
  renderUpgradeOptions,
  contractFinish,
  contractProgressHtml,
  renderContractProgress,
} = await import("../src/ui/farm.js");
const { displayNumber, bonusPercent, durationMinutes, eventTime } =
  await import("../src/ui/display.js");
const { CATALOG } = await import("../src/domain/catalog.js");
const { farmStats, FARM_FACTS } = await import("../src/domain/farm.js");
const { chosenFarm, farmItems } = await import("../src/browser/selectors.js");
const { normalize } = await import("../src/domain/profile.js");
const { isPov } = await import("../src/domain/pov.js");
const { demoProfile } = await import("../src/domain/engine.js");
const { renderInventory, compareLoadout, slotsHtml } =
  await import("../src/ui/inventory.js");
assert.equal(slotsHtml({ rarity: 0, slots: 0, stones: [] }), "");
assert.match(
  slotsHtml({ key: "8:3:1", rarity: 1, slots: 1, stones: [] }),
  /aria-label="Empty slot"/,
);
const { renderPoVProgress } = await import("../src/ui/pov.js");
await import("../src/browser/app.js");
const el = (id) => window.document.getElementById(id);
// Exercise the owned and craftable inventory view without catalog previews.
el("show-all-tiers").click();
const clickGoal = (goal) =>
  el("goals").onclick({ target: { closest: () => ({ dataset: { goal } }) } });
assert.equal(el("slot-filter").value, "all");
el("slot-filter").value = "all";
el("slot-filter").onchange();
assert.equal(state.goal, "current");
assert.equal(el("multiplier").textContent, "4 / 4");
assert.match(el("farm-details").textContent, /Active growth/);
assert.equal(
  el("farm-details").querySelectorAll("[data-open-growth-planner]").length,
  2,
);
assert.doesNotMatch(el("farm-metrics").textContent, /of shipping cap/);
assert.match(el("farm-details").textContent, /Away growth/);
assert.doesNotMatch(el("farm-details").textContent, /Away per hour/);
assert.doesNotMatch(
  el("farm-details").textContent,
  /Teammate Deflectors|Contract rules/,
);
assert.equal(el("contract-finish"), null);
assert.match(el("farm-tank").textContent, /Fuel tank/);
assert.match(el("farm-tank").textContent, /Just under 2 T/);
assert.equal(
  el("farm-more").querySelector("summary").textContent,
  "Farm details",
);
assert.equal(el("farm-more").open, false, "home farm details start collapsed");
assert.match(el("loadout").innerHTML, />T[1-4][CREL]<\/abbr>/);
assert.equal(el("goals").querySelector(".goal-short").textContent, "Bocks");
const initialFarmIndex = state.selectedFarmIndex;
const contractIndex = state.profile.farms.find((f) => f.type === 3).index;
const contractPill = () =>
  el("farm-pills").querySelector(`[data-farm-index="${contractIndex}"]`);
contractPill().click();
assert.equal(window.document.activeElement, contractPill());
assert.equal(
  el("farm-more").querySelector("summary").textContent,
  "Team production",
);
assert.equal(
  el("farm-more").open,
  true,
  "contract team production starts expanded",
);
el("farm-more").open = false;
render();
assert.equal(
  el("farm-more").open,
  false,
  "manual collapse persists during same-contract re-renders",
);
assert.equal(el("farm-tank").innerHTML, "", "home fuel is not team production");
assert.doesNotMatch(el("farm-details").textContent, /Away|Active growth/);
const farmMetrics = () =>
  [...el("farm-metrics").querySelectorAll(".farm-metric .label")].map((m) =>
    m.textContent.replace(/LIMITING$/, "").trim(),
  );
assert.deepEqual(farmMetrics(), ["Laying", "Shipping", "Population"]);
state.selectedFarmIndex = initialFarmIndex;
applyFarm();
assert.equal(
  el("farm-more").open,
  false,
  "returning to home collapses details",
);
assert.doesNotMatch(
  el("farm-details").textContent,
  /Away hatchery|Equipped artifacts/,
);

assert.match(el("loadout").innerHTML, /Phoenix feather/);
assert.doesNotMatch(el("loadout").innerHTML, /owned-count/);
assert.doesNotMatch(
  el("inventory-grid").innerHTML,
  /class="owned-count"[^>]*>×1</,
);
assert.ok(el("inventory-grid").querySelector(".selected-mark"));
assert.equal(el("farm-cash").textContent, "$320 V");
assert.match(
  el("loadout").innerHTML,
  /\+10% egg value|\+.*soul egg bonus|\+.*earnings bonus/,
);
clickGoal("duration");
assert.equal(
  el("resocket").checked,
  true,
  "boost duration starts with owned-stone assignment",
);
assert.match(el("loadout").innerHTML, /T4 Dilithium stone/);
assert.match(el("loadout").innerHTML, /\+8% boost duration/);
assert.match(el("duration-summary").innerHTML, /8 × T4 dilithium/);
assert.equal(el("multiplier").textContent, "+85.1%");
assert.equal(el("metric-unit").textContent, "Boost time vs equipped");
// Explicit current-socket mode should not invent loose stones, and is remembered.
el("resocket").checked = false;
el("resocket").onchange();
assert.match(el("duration-summary").innerHTML, /Enable Optimize stones/);
clickGoal("wealth");
assert.equal(el("resocket").checked, false);
clickGoal("duration");
assert.equal(el("resocket").checked, false);
el("resocket").checked = true;
el("resocket").onchange();
// Slot sort is independent of the optimizer and combines with both filters.
const ids = () =>
  [...el("inventory-grid").innerHTML.matchAll(/data-entry="([^"]+)"/g)].map(
    (m) => m[1],
  );
const inv = state.profile.items;
assert.match(el("rarity-filter").innerHTML, /All rarities \(14\)/);
assert.match(el("tier-filter").innerHTML, /T4 \(11\)/);
assert.match(el("slot-filter").innerHTML, /3 slots \(1\)/);
const byId = new Map(inv.map((a) => [a.uid, a]));
el("inventory-sort").value = "slots-desc";
el("inventory-sort").onchange();
const sorted = ids().map((id) => byId.get(id));
assert.ok(
  sorted.every(
    (a, i) =>
      !i ||
      sorted[i - 1].rarity > a.rarity ||
      (sorted[i - 1].rarity === a.rarity &&
        (sorted[i - 1].tier > a.tier ||
          (sorted[i - 1].tier === a.tier && sorted[i - 1].slots >= a.slots))),
  ),
);
el("slot-filter").value = "3";
el("slot-filter").onchange();
assert.ok(ids().length);
assert.ok(ids().every((id) => byId.get(id).slots >= 3));
assert.match(el("rarity-filter").innerHTML, /Legendary \(1\)/);
assert.equal(el("slot-filter").value, "3");
el("tier-filter").value = "3";
el("tier-filter").onchange();
assert.deepEqual(ids(), ["demo1"], "tier and slot filters intersect");
assert.match(el("tier-filter").innerHTML, /T3 \(1\)/);
assert.match(el("rarity-filter").innerHTML, /Legendary \(1\)/);
el("rarity-filter").value = "0";
el("rarity-filter").onchange();
assert.equal(ids().length, 0);
assert.match(el("inventory-grid").innerHTML, /No matches/);
assert.equal(el("clear-inventory-filters").hidden, false);
const beforeClear = state.result;
const layoutBeforeClear = el("inventory-view").value;
el("clear-inventory-filters").click();
assert.equal(el("clear-inventory-filters").hidden, true);
assert.equal(el("rarity-filter").value, "all");
assert.equal(el("tier-filter").value, "all");
assert.equal(el("slot-filter").value, "all");
assert.equal(el("inventory-view").value, layoutBeforeClear);
assert.equal(
  state.result,
  beforeClear,
  "clearing inventory filters does not recalculate the loadout",
);
assert.ok(ids().length);
el("rarity-filter").value = "all";
el("slot-filter").value = "all";
el("rarity-filter").onchange();
assert.doesNotMatch(el("inventory-grid").innerHTML, /sockets filled/);
assert.match(el("inventory-grid").innerHTML, /\+8%|\+10%|\+.*soul egg bonus/);
// The no-dilithium case has actionable, accurate feedback.
state.profile.stonePool = state.profile.stonePool.filter((s) => s.id !== 31);
render();

assert.match(
  el("duration-summary").innerHTML,
  /No usable dilithium stones in this backup/,
);
assert.doesNotMatch(el("loadout").innerHTML, /T4 Dilithium stone/);
// Farm selector updates rates and bottleneck without changing inventory.
const oldLay = el("lay").value;
el("farm-select").value = "1";
el("farm-select").onchange();
assert.notEqual(el("lay").value, oldLay);
assert.match(el("bottleneck").innerHTML, /Shipping limited/);
assert.equal(el("bottleneck").dataset.level, "red");
assert.match(
  el("bottleneck").textContent,
  /Switch artifacts & stones for more shipping/,
);
assert.doesNotMatch(
  el("bottleneck").textContent,
  /Action needed|Improvement available/,
);
assert.equal(el("farm-metrics").textContent.match(/100%/g)?.length, 1);
assert.ok(
  el("farm-details").querySelector("#contract-rules-tip .tooltip-joke"),
);
assert.match(
  el("farm-details").querySelector("#contract-rules-tip").textContent,
  /Contracts can have special rules/,
);
assert.match(el("bottleneck").innerHTML, /farm-status-light/);
assert.doesNotMatch(
  el("bottleneck").textContent,
  /can't catch a ride|Maxed at current population/,
);
assert.match(el("farm-metrics").innerHTML, /Population/);
assert.equal(state.profile.items.length, inv.length);
assert.match(el("overall-stats").innerHTML, /Soul eggs/);
assert.match(el("overall-stats").innerHTML, /Base earnings bonus/);
el("display-mode").value = "initials";
el("display-mode").onchange();
assert.equal(window.document.body.classList.contains("display-initials"), true);
// Current follows actual farm slots in order, and preserves owned quantities.
state.profile.farms[1].equipmentSlots = [null, "demo8", "demo0", null];
state.profile.items.find((a) => a.uid === "demo0").quantity = 7;

clickGoal("current");
assert.equal(el("multiplier").textContent, "2 / 4");
assert.match(el("loadout").innerHTML, /Empty slot/);
assert.ok(
  el("loadout").innerHTML.indexOf("Interstellar compass") <
    el("loadout").innerHTML.indexOf("Demeters necklace"),
);
assert.doesNotMatch(el("loadout").innerHTML, /×7/);
assert.match(el("inventory-grid").innerHTML, /×7/);
overallStats();

assert.match(el("overall-stats").innerHTML, /Truth eggs/);
assert.doesNotMatch(el("overall-stats").innerHTML, /Artifacts owned/);
for (const [n, expected] of [
  [1e18, "1 Q"],
  [1e21, "1 s"],
  [1e24, "1 S"],
  [1e33, "1 d"],
  [3.2e65, "320 V"],
  [1e66, "1 uV"],
  [999999999, "1 B"],
]) {
  let testValue = n;
  assert.equal(displayNumber(testValue), expected);
}
assert.match(html, /rel="icon" href="\/favicon.svg\?v=indigo3"/);
console.log(
  "UI behavior passes: duration defaults and mode memory, each-stone effects, slot sort + combined filters, no-dilithium state.",
);

// The toolbar can still find a family across tiers without card controls.
state.profile.items.push({
  ...CATALOG.find((x) => x.key === "12:3:0"),
  uid: "extra-ankh",
  quantity: 4,
  stones: [],
});

const beforeFamilySearch = JSON.stringify(state.profile.items);
el("search").value = "ankh";
el("search").oninput();

assert.equal(ids().length, 2);
assert.ok(ids().every((id) => id === "demo1" || id === "extra-ankh"));
assert.doesNotMatch(el("inventory-grid").innerHTML, /data-family-filter/);
assert.equal(el("clear-inventory-filters").hidden, false);
assert.match(el("rarity-filter").innerHTML, /Common \(4\)/);
assert.equal(JSON.stringify(state.profile.items), beforeFamilySearch);
el("clear-inventory-filters").click();

assert.equal(ids().length, inv.length);
el("search").value = "necklace";
el("search").oninput();
assert.equal(ids().length, 1);
el("search").value = "";
el("search").oninput();
assert.doesNotMatch(el("inventory-grid").innerHTML, /0 \/ 0 sockets filled/);
assert.doesNotMatch(el("loadout").innerHTML, /0 \/ 0 sockets filled/);
let buttons = 0;
for (const tag of el("inventory-grid").innerHTML.matchAll(
  /<\/?button\b[^>]*>/g,
)) {
  if (tag[0].startsWith("</")) buttons--;
  else {
    assert.equal(buttons, 0, "buttons are not nested");
    buttons++;
  }
}
assert.equal(buttons, 0);
assert.doesNotMatch(html, /id="save-btn"|id="saved-dialog"|Set details/);
console.log(
  "Family search, clear behavior, zero-socket captions and non-nested controls pass.",
);

// Hide sections with no useful increase; keep only improvements.

const noGains = {
  current: {
    delivery: 100,
    shipping: 100,
    population: 10,
    capacity: 20,
    limiting: "laying",
    full: false,
  },
  artifacts: { delivery: 100 },
  research: { delivery: 100, capacity: 20 },
  remaining: [],
  population: { delivery: 100 },
  vehicles: { delivery: 100, shipping: 100 },
  futureFleet: { delivery: 100 },
  spaceArtifacts: { capacity: 20 },
  largerHabs: { capacity: 20 },
};
renderUpgradeOptions(noGains, {});

assert.equal(el("upgrade-options").innerHTML, "");
renderUpgradeOptions(
  { ...noGains, research: { delivery: 150, capacity: 20 } },
  {},
);

assert.match(el("upgrade-options").innerHTML, /Max research/);
assert.doesNotMatch(
  el("upgrade-options").innerHTML,
  /Owned artifacts|Population|No gain/,
);
assert.doesNotMatch(el("inventory-grid").innerHTML, /sockets filled/);
console.log(
  "Unhelpful upgrade sections stay hidden; socket counts are removed.",
);

state.profile.te = 123;
overallStats();

assert.match(el("overall-stats").innerHTML, /Truth eggs<.*>123</);
state.profile.stonePool = [
  {
    ...CATALOG.find((x) => x.id === 31 && x.tier === 4),
    quantity: 1,
    delta: 0.2,
  },
];
selectGoal("duration", true);

assert.equal(el("multiplier").textContent, "+20%");
assert.equal(el("metric-unit").textContent, "Boost time vs equipped");

clickGoal("drones");
const dronePlanBefore = state.result;
el("drone-summary").onchange({
  target: {
    matches: (selector) => selector === "[data-drone-event]",
    value: "2",
  },
});
assert.equal(
  state.result,
  dronePlanBefore,
  "reward event does not rerun optimization",
);
el("drone-summary").onchange({
  target: {
    matches: (selector) => selector === "[data-drone-event]",
    value: "1",
  },
});

assert.equal(el("multiplier").textContent, "+125%");
assert.equal(el("metric-unit").textContent, "GE yield vs equipped");
assert.match(el("loadout").innerHTML, /Aurelian brooch/);
assert.match(
  el("drone-summary").innerHTML,
  /Drone rewards|Drone frequency|Gold chance/,
);
assert.match(el("drone-summary").innerHTML, /30%/);
assert.ok(
  el("stone-optimization").classList.contains("hidden"),
  "normal-farm drones need no stone changes",
);
// Manual received-team bonus updates rates and preserves the original unknown state.
state.profile.farms[1].teamKnown = false;
state.profile.farms[1].teamLay = 1;
state.profile.farms[1].teamError = "HTTP_403";

el("farm-select").value = "1";
el("farm-select").onchange();
const baseLaying = farmStats(chosenFarm(), state.profile).layingBare;
assert.match(el("team-status").textContent, /HTTP 403/);
assert.ok(!el("team-controls").classList.contains("hidden"));
el("team-bonus").value = "120";
el("team-bonus").onchange();
assert.equal(chosenFarm().teamKnown, true);
assert.equal(state.profile.farms[1].teamKnown, false);
const pillLevel = () =>
  contractPill().querySelector(".farm-pill-dot").dataset.level;
assert.equal(pillLevel(), el("bottleneck").dataset.level);
assert.ok(
  Math.abs(
    farmStats(chosenFarm(), state.profile).layingBare / baseLaying - 2.2,
  ) < 1e-12,
);
assert.match(el("team-status").textContent, /entered/);
el("team-auto").onclick();
assert.equal(pillLevel(), "unknown");
assert.equal(chosenFarm().teamKnown, false);
assert.equal(farmStats(chosenFarm(), state.profile).layingBare, baseLaying);
// Clear the entered bonus rather than persisting a stale value into a new backup.
el("team-bonus").value = "0";
el("team-bonus").onchange();
storage.clear();
setProfile(state.profile);

assert.equal(state.teamOverrides.size, 0);
state.profile.se = 100;
overallStats();

assert.doesNotMatch(el("overall-stats").innerHTML, /Next Soul Egg/);
assert.match(el("overall-stats").innerHTML, /Home EB\/IHR \+/);
assert.match(el("overall-stats").innerHTML, /PoV EB\/IHR \+/);
assert.match(el("overall-stats").innerHTML, /role="tooltip"/);
console.log(
  "Drone summary, received-team override/reset, backup isolation and EB contribution tooltips pass.",
);

storage.clear();
let povRaw = JSON.parse(await readFile("test/fixtures/pov.json", "utf8"));
storage.clear();
setProfile(normalize(povRaw));

el("slot-filter").value = "all";
el("slot-filter").onchange();
assert.ok(!el("pov-panel").classList.contains("hidden"));
assert.equal(el("pov-caption").textContent, "");
assert.match(el("pov-shifts").textContent, /TE\/shift\d.*Total shifts120/);
for (const purpose of [
  "Research",
  "Habitats",
  "Artifacts &amp; ships",
  "Silos",
  "Vehicles",
]) {
  assert.match(el("pov-content").innerHTML, new RegExp(purpose));
}
assert.match(el("pov-content").innerHTML, /Truth Egg forecast/);
assert.deepEqual(farmMetrics(), ["Laying", "Shipping", "Population"]);

assert.match(el("pov-content").innerHTML, /TE ready to claim/);
assert.match(
  el("pov-content").querySelector(".pov-stat small").textContent,
  /PoV EB & IHR .* · Home EB & IHR/,
);
assert.doesNotMatch(el("pov-content").innerHTML, /across all five eggs/);
assert.match(el("pov-content").innerHTML, /Next shift/);
assert.ok(
  el("pov-content").querySelector(
    'button[data-pov-shifts][aria-controls="shift-budget-dialog"]',
  ),
);
assert.equal(el("shift-budget-dialog").hasAttribute("open"), false);
assert.match(el("pov-content").innerHTML, /77.2%/);
assert.match(el("pov-planner").textContent, /Earnings & upgrades/);
assert.equal(el("rcb").closest("label").hidden, true);
const playPanel = el("pov-planner");
const playMode = playPanel.querySelector("[data-play]");
for (const [mode, note] of [
  ["closed", /App closed/],
  ["running", /Run chickens/],
  ["idle", /Open · idle/],
]) {
  playMode.value = mode;
  playPanel.onchange({ target: playMode });
  assert.equal(
    playPanel.querySelector("[data-catch]").disabled,
    mode === "closed",
  );
  assert.match(
    playPanel.querySelector("[data-plan-results]").textContent,
    note,
  );
}
assert.ok(el("pov-content").querySelector(".pov-target-time small"));
const forecastSelect = () =>
  el("pov-content").querySelector("[data-forecast-mode]");
assert.equal(forecastSelect().value, "here");
for (const setting of ["away", "here"]) {
  forecastSelect().value = setting;
  el("pov-content").onchange({ target: forecastSelect() });
  assert.equal(forecastSelect().value, setting);
  assert.match(el("pov-content").textContent, /Truth Egg forecast/);
  assert.doesNotMatch(
    el("pov-content").textContent,
    /Plan purchases|silo refills/,
  );
}

forecastSelect().value = "away";
el("pov-content").onchange({ target: forecastSelect() });
assert.equal(storage.get("pov-te-forecast"), "away");
const forecastReload = await import("../src/ui/pov.js?forecast-reload");
forecastReload.renderPoV(chosenFarm());
assert.equal(forecastSelect().value, "away");
forecastSelect().value = "here";
el("pov-content").onchange({ target: forecastSelect() });
assert.equal(storage.get("pov-te-forecast"), "here");

assert.equal(el("farm-cash-label").textContent, "Gems");
assert.doesNotMatch(el("farm-cash").textContent, /\$/);
assert.match(el("loadout").innerHTML, /Quantum metronome/);
assert.doesNotMatch(el("inventory-grid").innerHTML, /Phoenix feather/);
assert.match(el("inventory-grid").innerHTML, /data-entry="v:1"/);
assert.doesNotMatch(
  el("goals").innerHTML,
  /data-goal="prestige"|data-goal="duration"/,
);
assert.doesNotMatch(el("bottleneck").innerHTML, /unavailable/);
clickGoal("growth");
assert.equal(state.params.virtueMode, true);
el("farm-select").value = "1";
el("farm-select").onchange();
assert.ok(el("pov-panel").classList.contains("hidden"));
assert.match(el("inventory-grid").innerHTML, /Phoenix feather/);
assert.doesNotMatch(el("inventory-grid").innerHTML, /v:1/);
assert.match(el("goals").innerHTML, /data-goal="duration"/);
console.log(
  "PoV dashboard renders progress, five ETAs, shift costs, prestige gains, weaknesses and separate inventories; home switching restores normal behavior.",
);

const minutesPerDay = 24 * 60;
assert.equal(durationMinutes(29 * minutesPerDay + 60), "29d 1h");
assert.equal(durationMinutes(30 * minutesPerDay), "1 month");
assert.equal(durationMinutes(55 * minutesPerDay), "2 months");
assert.equal(durationMinutes(365 * minutesPerDay), "1 year");
assert.equal(durationMinutes(1100 * minutesPerDay), "3 years");
assert.equal(durationMinutes(Infinity), "No progress");

const slowPovRaw = structuredClone(povRaw);
slowPovRaw.virtue.eovEarned[0] = 4;
slowPovRaw.virtue.eggsDelivered[0] = 77e9;
Object.assign(slowPovRaw.farms[0], {
  numChickens: 10,
  habs: [0],
  habPopulation: [10],
  vehicles: [0],
  trainLength: [1],
  commonResearch: [],
});
setProfile(normalize(slowPovRaw));
el("farm-select").value = "0";
el("farm-select").onchange();
const povContent = el("pov-content");
assert.match(povContent.textContent, /None due in the next 7 days/);
assert.equal(povContent.querySelectorAll(".pov-target").length, 2);
assert.equal(povContent.querySelector(".pov-more").open, false);
assert.match(
  povContent.querySelector(".pov-target-time b").textContent,
  /^\d[\d,]* years$/,
);
assert.equal(povContent.querySelector(".pov-target-time small"), null);
assert.doesNotMatch(
  povContent.innerHTML,
  /pov-timeline|Stay for TE|Next Truth Egg/,
);
setProfile(normalize({ ...povRaw, ascensionShifts: 12 }));
el("farm-select").value = "0";
el("farm-select").onchange();
assert.match(el("pov-shifts").textContent, /TE\/shift this ascension0\.5/);
assert.match(el("pov-shifts").textContent, /Shifts this ascension12/);
assert.match(el("pov-shifts").textContent, /Total shifts120/);
const fast = normalize(structuredClone(povRaw));
Object.assign(fast.farms[0], {
  habs: Array(4).fill(18),
  habPopulation: Array(4).fill(600e6),
  numChickens: 2.4e9,
  vehicles: Array(17).fill(11),
  trainLength: Array(17).fill(10),
  savedAt: Date.now() / 1000,
});
fast.collectibles[4] = 100;
fast.collectibles[5] = 100;
setProfile(fast);
el("farm-select").value = "0";
el("farm-select").onchange();
assert.ok(povContent.querySelectorAll(".pov-targets > .pov-target").length > 5);
const later = povContent.querySelector(".pov-more");
assert.equal(later.querySelectorAll(".pov-target").length, 2);
assert.equal(later.open, false);
for (const [id, name] of [
  [50, "Curiosity"],
  [51, "Integrity"],
  [52, "Humility"],
  [53, "Resilience"],
  [54, "Kindness"],
]) {
  const save = structuredClone(slowPovRaw);
  save.farms[0].eggType = id;
  if (id === 54)
    Object.assign(save.farms[0], { cashEarned: 1e6, cashSpent: 0 });
  setProfile(normalize(save));
  el("farm-select").value = "0";
  el("farm-select").onchange();
  const panel = el("pov-planner");
  assert.equal(panel.hidden, false);
  assert.ok(panel.textContent.includes("Earnings & upgrades"), name);
  assert.equal(
    panel.textContent.includes("Research purchase order"),
    id === 50,
  );
  assert.ok(panel.querySelector("[data-pov-drone-event]"));
  assert.deepEqual(
    [...panel.querySelectorAll(".pov-times tbody th")].map(
      (th) => th.textContent,
    ),
    ["Away", "Running"],
    name,
  );
  assert.doesNotMatch(panel.textContent, /Saved balance/);
  assert.match(panel.textContent, /Laying at full habs/);
  assert.doesNotMatch(
    panel.textContent,
    /After refill|Check in|Vehicles on Kindness|Habs on Integrity/,
  );
  if (id !== 50)
    assert.doesNotMatch(
      panel.querySelector("[data-shipping-goal]").textContent,
      /Research needed/,
    );
  if (id !== 54)
    assert.doesNotMatch(
      panel.querySelector("[data-shipping-goal]").textContent,
      /Vehicles needed/,
    );
  if (id === 51) {
    const all = panel.querySelector("[data-all]");
    all.checked = true;
    panel.onchange({ target: all });
    assert.match(panel.textContent, /Shack × 1/);
    assert.match(panel.textContent, /Shack × 4/);
  }
  if (id === 54) {
    assert.match(panel.textContent, /Transit Van × 4/);
    assert.match(panel.textContent, /Transit Van × 1/);
    const distant = panel.querySelector("[data-distant]");
    assert.ok(distant && !distant.open);
    assert.match(distant.textContent, />1 yr/);
    assert.doesNotMatch(distant.textContent, /years/);
    const toggle = panel.querySelector("[data-all]");
    toggle.checked = false;
    const quantity = panel.querySelector("[data-quantity]");
    assert.equal(quantity.value, "3–4");
    panel.onchange({ target: toggle });
    assert.equal(quantity.value, "1");
    quantity.value = "2";
    panel.onchange({ target: quantity });
    toggle.checked = true;
    panel.onchange({ target: toggle });
    assert.equal(quantity.value, "3–4");
    toggle.checked = false;
    panel.onchange({ target: toggle });
    assert.equal(quantity.value, "2");
    const select = (attr, v) => {
      const control = panel.querySelector(attr);
      control.value = v;
      panel.onchange({ target: control });
    };
    select("[data-play]", "running");
    select("[data-catch]", "0.75");
    select("[data-gift]", "0.5");
    assert.match(
      panel.querySelector(".pov-selected-mode").textContent,
      /Run chickens/,
    );
    assert.ok(
      !panel.querySelector(".pov-selected-mode").textContent.includes("✓"),
    );
    assert.equal(panel.querySelectorAll(".pov-reward-on").length, 2);
    const rewardCards = panel.querySelectorAll(".pov-reward");
    assert.match(rewardCards[0].getAttribute("style"), /75%/);
    assert.match(rewardCards[1].getAttribute("style"), /50%/);
    const droneEvent = panel.querySelector("[data-pov-drone-event]");
    droneEvent.checked = true;
    panel.onchange({ target: droneEvent });
    const boostedCards = panel.querySelectorAll(".pov-reward");
    assert.notEqual(boostedCards[0].textContent, rewardCards[0].textContent);
    assert.equal(boostedCards[1].textContent, rewardCards[1].textContent);
    assert.match(boostedCards[0].getAttribute("style"), /75%/);
    select("[data-gift]", "0");
    assert.equal(panel.querySelectorAll(".pov-reward-on").length, 1);
    select("[data-play]", "closed");
    assert.equal(panel.querySelectorAll(".pov-reward-on").length, 0);
    assert.ok(droneEvent.disabled);
    assert.ok(panel.querySelector("[data-gift]").disabled);
    assert.match(
      panel.querySelector(".pov-reward").getAttribute("style"),
      /fill:0%/,
    );

    assert.match(panel.textContent, /Transit Van × 2/);
    const videoToggle = panel.querySelector("[data-double]");
    videoToggle.checked = true;
    panel.onchange({ target: videoToggle });
    const sale = panel.querySelector("[data-sale]");
    sale.checked = true;
    panel.onchange({ target: sale });
    const stored = JSON.parse(storage.get("pov-income-play"));
    assert.equal(stored.videoEarnings, true);
    assert.equal(stored.droneRewardsEvent, true);
    assert.equal(stored.sales[54], true);
    const reloaded = await import("../src/ui/pov-planner.js?reload");
    reloaded.renderPovPlanner(chosenFarm(), state.profile);
    assert.ok(panel.querySelector("[data-double]").checked);
    assert.ok(panel.querySelector("[data-pov-drone-event]").checked);
    assert.ok(panel.querySelector("[data-sale]").checked);
    const otherEgg = { ...chosenFarm(), eggId: 51 };
    reloaded.renderPovPlanner(otherEgg, state.profile);
    assert.ok(panel.querySelector("[data-double]").checked);
    assert.equal(panel.querySelector("[data-sale]").checked, false);
  }
}
setProfile(normalize(povRaw));
el("farm-select").value = "1";
el("farm-select").onchange();

state.profile.pe = 2;
state.profile.te = 10;
state.profile.prophecyBase = 0.1;
overallStats();

assert.match(el("overall-stats").innerHTML, /id="stat-tip-prophecy">\+21%</);
assert.match(el("overall-stats").innerHTML, /Home EB\/IHR \+10.5%/);
assert.match(el("overall-stats").innerHTML, /PoV EB\/IHR \+159.4%/);
assert.doesNotMatch(el("overall-stats").innerHTML, /Next Prophecy|Next Truth/);
console.log(
  "PE/TE tooltips show percentages only, including PoV; SE and earnings-summary tooltips are removed.",
);

// Inventory taps are read-only; the family filter remains the only card action.
assert.match(el("inventory-grid").innerHTML, /<div class="inventory-main">/);
assert.doesNotMatch(
  el("inventory-grid").innerHTML,
  /inventory-toggle|data-artifact|>Exclude<|>Include</,
);
const beforeStone = JSON.stringify(state.profile.items);
el("inventory-grid").onclick({ target: { closest: () => null } });
assert.equal(JSON.stringify(state.profile.items), beforeStone);
console.log(
  "Inventory is read-only apart from family filtering; Exclude/Include controls are removed.",
);

assert.doesNotMatch(
  el("overall-stats").innerHTML,
  /stat-tip-soul|stat-tip-earnings/,
);

// Static PoV is selectable from home, uses saved progress, and never borrows home production.
storage.clear();
const outside = normalize(povRaw);
outside.farms = outside.farms.filter((f) => !isPov(f));
outside.currentFarm = 1;
setProfile(outside);

assert.match(
  el("farm-select").innerHTML,
  /<option value="-1">Path of Virtue · Progress/,
);
assert.equal(el("farm-select").value, "1");
el("farm-select").value = "-1";
el("farm-select").onchange();
assert.equal(el("pov-caption").textContent, "");
assert.match(el("pov-shifts").textContent, /TE\/shift\d.*Total shifts120/);
assert.match(el("pov-content").innerHTML, /pov-purpose/);
assert.ok(!el("pov-panel").classList.contains("hidden"));
assert.match(el("pov-content").innerHTML, /58/);
assert.match(el("pov-content").innerHTML, /TE ready to claim<\/span><b>\+6/);
assert.match(el("pov-content").innerHTML, /pov-egg-target/);
assert.doesNotMatch(
  el("pov-content").innerHTML,
  /Time from now|away growth|Save .* hr/,
);
assert.ok(!el("loadout-section").classList.contains("hidden"));
assert.ok(el("bottleneck").classList.contains("hidden"));
assert.equal(farmStats(chosenFarm(), state.profile), null);
assert.match(el("inventory-grid").innerHTML, /v:1/);
assert.doesNotMatch(el("inventory-grid").innerHTML, /Phoenix feather/);
assert.match(el("loadout").innerHTML, /Quantum metronome/);
assert.equal(el("multiplier").textContent, "4 / 4");
assert.doesNotMatch(el("goals").innerHTML, /data-goal="delivery"/);
for (const g of ["wealth", "research", "growth"]) {
  clickGoal(g);
  assert.equal(state.params.virtueMode, true);
  assert.ok(
    state.result.items.length > 0 &&
      state.result.items.every((a) => a.domain === "virtue"),
  );
  assert.doesNotMatch(el("loadout-impact").textContent, /eggs\/hr/);
}
el("farm-select").value = "1";
el("farm-select").onchange();
assert.ok(!el("loadout-section").classList.contains("hidden"));
assert.ok(!el("bottleneck").classList.contains("hidden"));
storage.clear();
setProfile(demoProfile());

el("farm-select").value = "-1";
el("farm-select").onchange();
assert.equal(el("pov-caption").textContent, "No saved progress");
assert.match(el("pov-content").innerHTML, /Sync after playing Path of Virtue/);
assert.doesNotMatch(el("pov-content").innerHTML, /confirmed TEs/);
storage.clear();
setProfile(normalize(povRaw));

el("slot-filter").value = "all";
el("slot-filter").onchange();
assert.doesNotMatch(el("farm-select").innerHTML, /value="-1"/);
console.log(
  "Static PoV view passes: always selectable, saved counts and bonuses, unknown data placeholders, no fabricated rates, and home/active-PoV switching.",
);
assert.equal(bonusPercent(1), "+0%");
assert.equal(bonusPercent(1.1), "+10%");
assert.equal(bonusPercent(2), "+100%");
assert.doesNotMatch(el("pov-content").innerHTML, /[0-9]×/);
storage.clear();
setProfile(demoProfile());

assert.doesNotMatch(el("upgrade-options").innerHTML, /increase available/);
console.log("Concise upgrade labels and PoV percentage bonuses pass.");
const stoneSave = {
  farms: [{ farmType: 2, eggType: 18, numChickens: 0 }],
  artifactsDb: {
    inventoryItems: [
      { quantity: 120, artifact: { spec: { name: 18, level: 0 } } },
      { quantity: 4, artifact: { spec: { name: "TAU_CETI_GEODE", level: 1 } } },
      { quantity: 2, artifact: { spec: { name: 17, level: 0 } } },
      {
        quantity: 62,
        artifact: { spec: { name: "SHELL_STONE_FRAGMENT", level: 0 } },
      },
      { quantity: 8, artifact: { spec: { name: 32, level: 0 } } },
      {
        quantity: 3,
        itemId: 900,
        artifact: {
          spec: { name: 6, level: 2, rarity: 2 },
          stones: [{ name: 32, level: 0 }],
        },
      },
      { quantity: 3, artifact: { spec: { name: 32, level: 1 } } },
      {
        quantity: 2,
        itemId: 901,
        artifact: {
          spec: { name: 12, level: 2, rarity: 3 },
          stones: [{ name: 32, level: 1 }],
        },
      },
      { quantity: 20, artifact: { spec: { name: 32, level: 2 } } },
    ],
    virtueAfxDb: {
      inventoryItems: [
        { quantity: 3, artifact: { spec: { name: 43, level: 2 } } },
        { quantity: 7, artifact: { spec: { name: 32, level: 0 } } },
      ],
    },
  },
  game: { permitLevel: 1 },
};
storage.clear();
setProfile(normalize(stoneSave));

assert.match(el("stone-inventory-grid").innerHTML, /Fragment <span>× 62/);
assert.match(el("stone-inventory-grid").innerHTML, /Regular <span>× 11/);
assert.match(
  el("stone-inventory-grid").innerHTML,
  /Regular <span>× 11 \(8 free\)/,
);
assert.match(el("stone-inventory-grid").innerHTML, /Eggsquisite <span>× 5/);
assert.match(
  el("stone-inventory-grid").innerHTML,
  /Eggsquisite <span>× 5 \(3 free\)/,
);
assert.match(el("stone-inventory-grid").innerHTML, /Can craft 3/);
assert.doesNotMatch(
  el("stone-inventory-grid").innerHTML,
  /Can craft 2/,
  "socketed stones cannot be consumed by crafting",
);
assert.match(
  el("stone-inventory-grid").innerHTML,
  /Tau Ceti geode.*?Tier 2 <span>× 4/,
);
assert.match(
  el("stone-inventory-grid").innerHTML,
  /Gold meteorite.*?Tier 1 <span>× 2/,
);
assert.equal(el("stone-inventory-count").textContent, "(224)");
const geodeTip = el("craft-normal-18-2-0-stone");
assert.match(geodeTip.parentElement.textContent, /Can craft 1/);
assert.match(geodeTip.textContent, /T2 Tau Ceti geode/);
assert.match(geodeTip.textContent, /With ingredients.*?GE/);
assert.match(
  el("stone-inventory-grid").innerHTML,
  /afx_tau_ceti_geode_3\.webp/,
);
el("farm-select").value = "-1";
el("farm-select").onchange();
assert.match(
  el("stone-inventory-grid").innerHTML,
  /Solar titanium.*?Tier 3 <span>× 3/,
);
assert.doesNotMatch(
  el("stone-inventory-grid").innerHTML,
  /Tau Ceti geode|Gold meteorite/,
);
assert.equal(el("stone-inventory-count").textContent, "(PoV · 10)");
assert.doesNotMatch(el("stone-inventory-grid").textContent, /Can craft|62/);
console.log(
  "Stone inventory passes: fragments, totals, stack-weighted sockets, free-only recipe counts, effects, and PoV separation.",
);
storage.clear();
setProfile(demoProfile());
state.droneBase = 24;
state.droneEvent = 1;

clickGoal("drones");
assert.match(el("drone-summary").innerHTML, /GE\/hr<\/span><b>3,078 GE/);
state.droneEvent = 4;
render();

assert.match(el("drone-summary").innerHTML, /GE\/hr<\/span><b>12,312 GE/);
console.log(
  "Drone hourly gold estimate weights regular and elite arrivals, gold probability, artifact rewards and event multiplier.",
);
assert.equal(bonusPercent(5.2), "+420%");
assert.equal(bonusPercent(0.5), "-50%");
storage.clear();
setProfile(demoProfile());

for (const goal of [
  "wealth",
  "research",
  "prestige",
  "growth",
  "delivery",
  "duration",
  "drones",
]) {
  clickGoal(goal);
  assert.match(el("multiplier").textContent, /^\+[\d,.]+(?: [a-zA-Z]+)?%$/);
  assert.doesNotMatch(el("multiplier").textContent, /×/);
}
clickGoal("current");
assert.equal(el("multiplier").textContent, "4 / 4");
console.log(
  "Loadout bonus percentages are uniform across all goals; slot counts remain unchanged.",
);
// Forecast counts banked offline eggs without pretending to know future check-ins.
const forecastFarm = {
  contractForecast: {
    target: 100,
    totalAmount: 20,
    production: [
      { rate: 2, offlineSeconds: 10 },
      { rate: 1, offlineSeconds: 0 },
    ],
  },
};
let projection = contractFinish(forecastFarm);
assert.equal(projection.unreported, 20);
assert.equal(projection.ready, 20);
assert.equal(projection.reported, 80 / 3);
const progressBar = window.document.createElement("div");
progressBar.innerHTML = contractProgressHtml(projection);
assert.equal(
  parseFloat(
    progressBar.querySelector(".contract-progress-shipped").style.width,
  ),
  20,
);
assert.equal(
  parseFloat(
    progressBar.querySelector(".contract-progress-pending").style.width,
  ),
  20,
);
assert.equal(
  progressBar
    .querySelector('[role="progressbar"]')
    .getAttribute("aria-valuenow"),
  "20.0000",
);
assert.match(progressBar.textContent, /20 awaiting check-in/);

forecastFarm.contractForecast.production[0].offlineSeconds = 10000000;

projection = contractFinish(forecastFarm);
assert.equal(projection.ready, 0);
assert.equal(projection.unreported, 80);
progressBar.innerHTML = contractProgressHtml(projection);
assert.equal(
  parseFloat(
    progressBar.querySelector(".contract-progress-pending").style.width,
  ),
  80,
);

forecastFarm.contractForecast.totalAmount = 100;

assert.equal(contractFinish(forecastFarm).ready, 0);
progressBar.innerHTML = contractProgressHtml(contractFinish(forecastFarm));
assert.equal(
  parseFloat(
    progressBar.querySelector(".contract-progress-shipped").style.width,
  ),
  100,
);
assert.equal(
  parseFloat(
    progressBar.querySelector(".contract-progress-pending").style.width,
  ),
  0,
);
assert.equal(progressBar.querySelector(".contract-progress-note"), null);

assert.equal(contractFinish({}), null);
// A late check-in affects the score without moving the production ETA.
{
  const own = {
    isOwn: true,
    shipped: 20,
    rate: 1 / 3600,
    offlineSeconds: 3600,
  };
  const c = {
    observedAt: Date.now() / 1000,
    grade: 5,
    maxCoopSize: 10,
    lengthSeconds: 6 * 86400,
    secondsRemaining: 4 * 86400,
    target: 450,
    totalAmount: 209,
    production: [own, { rate: 9 / 3600 }],
    player: own,
    savedBuffs: { lay: 1, earnings: 1 },
  };
  const live = { type: 3, contractId: "scoring", contractForecast: c };
  const score = () => el("contract-progress").querySelector(".contract-score");
  const delay = el("contract-delay");
  assert.equal(delay.value, "120");
  renderContractProgress(live);
  const eta = el("contract-progress").querySelector(
    ".contract-progress-finish",
  ).textContent;
  assert.match(score().textContent, /25,343 CXP/);
  assert.doesNotMatch(score().textContent, /Without runs|24,137 CXP/);
  assert.match(score().textContent, /[+]5% runs/);
  assert.match(score().textContent, /Includes 2h for check-in/);
  score().open = true;
  renderContractProgress(live);
  const slider = () => score().querySelector("input");
  const selectFinish = (minutes) => {
    slider().value = String(minutes);
    slider().dispatchEvent(new window.Event("input"));
  };
  const finish = (hour) => eventTime(c.observedAt + hour * 3600);
  const label = () => score().querySelector(".score-preview b").textContent;
  // At current rates the eggs are ready in 24h. Score the displayed time
  // directly, with both ETA and default (+2h) visual guides on the chart.
  assert.equal(label(), `Finish ${finish(26)} · +2h check-in`);
  assert.equal(score().querySelector(".score-eta").textContent, "ETA");
  assert.equal(score().querySelector(".score-default").textContent, "+2h");
  assert.ok(score().querySelector(".score-delay-band"));
  assert.ok(score().querySelector(".score-default-level"));
  assert.ok(score().querySelector(".score-default-dot"));
  assert.ok(score().querySelector(".score-curve-faster"));
  assert.match(score().textContent, /25,343 CXP/);
  selectFinish(-60);
  assert.equal(label(), `Finish ${finish(25)} · +1h check-in`);
  assert.match(score().textContent, /25,690 CXP/);
  assert.match(score().textContent, /[+]347 CXP vs. default/);
  assert.match(score().textContent, /Includes 1h for check-in/);
  selectFinish(-120);
  assert.equal(label(), `Finish ${finish(24)} · At ETA`);
  assert.match(score().textContent, /26,047 CXP/);
  assert.match(score().textContent, /At production ETA/);
  selectFinish(-180);
  assert.equal(label(), `Finish ${finish(23)} · 1h faster`);
  assert.match(score().textContent, /26,347 CXP/);
  assert.match(score().textContent, /1h before production ETA/);
  selectFinish(60);
  assert.equal(label(), `Finish ${finish(27)} · +3h check-in`);
  assert.match(score().textContent, /25,006 CXP/);
  assert.equal(delay.value, "120");
  score().querySelector(".score-preview button").click();
  assert.equal(label(), `Finish ${finish(26)} · +2h check-in`);
  assert.match(score().textContent, /25,343 CXP/);
  renderContractProgress({
    ...live,
    contractForecast: { ...c, secondsRemaining: 25 * 3600 },
  });
  assert.match(score().textContent, /Check-in at deadline/);
  assert.equal(label(), `Finish ${finish(25)} · At deadline`);
  assert.equal(score().querySelector(".score-default").textContent, "Deadline");
  assert.equal(slider().max, "0");
  selectFinish(-60);
  assert.equal(label(), `Finish ${finish(24)} · At ETA`);
  assert.match(score().textContent, /At production ETA/);
  delay.value = "720";
  renderContractProgress(live);
  assert.equal(label(), `Finish ${finish(36)} · +12h check-in`);
  assert.equal(score().querySelector(".score-default").textContent, "+12h");
  assert.equal(slider().min, "-1200");
  selectFinish(-720);
  assert.match(score().textContent, /26,047 CXP/);
  delay.value = "0";
  renderContractProgress(live);
  assert.equal(
    el("contract-progress").querySelector(".contract-progress-finish")
      .textContent,
    eta,
  );
  assert.match(score().textContent, /At production ETA/);
  assert.match(
    score().querySelector("summary").textContent,
    /26,047 CXP with 1 chicken run/,
  );
  assert.equal(score().querySelector(".score-default"), null);
  assert.equal(
    score().querySelector("a").getAttribute("href"),
    "/guide-data/contract-score.pdf",
  );
  assert.ok(score().open);
  assert.equal(slider().value, "0");
  assert.equal(slider().min, "-480");
  assert.equal(slider().max, "480");
  const etaGuide = () => score().querySelector(".score-eta").style.left;
  selectFinish(240);
  assert.match(score().textContent, /CXP vs. default/);
  assert.match(score().textContent, /24,679 CXP/);
  assert.equal(score().querySelector("i").style.left, "75%");
  assert.equal(etaGuide(), "50%");
  assert.equal(delay.value, "0");
  renderContractProgress(live);
  assert.equal(slider().value, "240");
  score().querySelector(".score-preview button").click();
  assert.match(score().textContent, /26,047 CXP/);
  renderContractProgress({
    ...live,
    contractForecast: { ...c, secondsRemaining: 25 * 3600 },
  });
  assert.equal(slider().max, "60");
  renderContractProgress({
    ...live,
    contractForecast: { ...c, totalAmount: 439 },
  });
  assert.equal(slider().min, "-60");
  renderContractProgress(live);
  assert.match(score().textContent, /[+]5% AA\/AAA/);
  for (const grade of [1, 2, 3]) {
    renderContractProgress({ ...live, contractForecast: { ...c, grade } });
    assert.match(score().textContent, /6 chicken runs/);
    assert.match(score().textContent, /Token bonus excluded/);
    assert.match(score().textContent, /[+]6% runs/);
    assert.doesNotMatch(score().textContent, /AA\/AAA/);
  }
  renderContractProgress({
    ...live,
    contractForecast: { ...c, totalAmount: 425, production: [own] },
  });
  assert.match(score().textContent, /24,807 CXP/);
  // A solo producer can still check in late.
  assert.equal(slider().max, "480");
  selectFinish(240);
  assert.match(score().textContent, /23,504 CXP/);
  assert.doesNotMatch(score().textContent, /chicken run|Without runs|% runs/);
  // Completed contract shows estimated score until an official score arrives.
  renderContractProgress({
    ...live,
    contractForecast: {
      ...c,
      allGoalsAchieved: true,
      secondsRemaining: 3 * 86400 - 3600,
      secondsSinceAllGoalsAchieved: 3600,
      totalAmount: 450,
      player: { ...own, shipped: 45 },
    },
  });
  assert.match(score().textContent, /Est\. score 26,047 CXP/);
  assert.match(score().textContent, /Awaiting official score/);
  assert.equal(score().querySelector("input"), null);
  // Official score replaces the estimate once awarded.
  renderContractProgress({
    ...live,
    contractForecast: {
      ...c,
      allGoalsAchieved: true,
      secondsRemaining: 3 * 86400 - 3600,
      secondsSinceAllGoalsAchieved: 3600,
      totalAmount: 450,
      officialScore: 26100,
      player: { ...own, shipped: 45 },
    },
  });
  assert.equal(score().textContent, "Score 26,100 CXP");
  for (const changes of [
    { player: null },
    { secondsRemaining: 60 },
    { allGoalsAchieved: true },
  ]) {
    renderContractProgress({ ...live, contractForecast: { ...c, ...changes } });
    assert.equal(score(), null);
  }
  delay.value = "120";
  renderContractProgress({ type: 2 });
  assert.equal(el("contract-progress").hidden, true);
}
const chartNow = 1800000000;
const shadedForecast = contractFinish({
  contractForecast: {
    target: 100,
    totalAmount: 20,
    observedAt: chartNow,
    secondsRemaining: 20,
    production: [{ rate: 2, offlineSeconds: 10 }],
  },
});
progressBar.innerHTML = contractProgressHtml(shadedForecast, chartNow);
assert.equal(
  parseFloat(
    progressBar.querySelector(".contract-progress-projected").style.width,
  ),
  40,
);
assert.match(
  progressBar.querySelector(".contract-progress-label").textContent,
  /80 projected/,
);
assert.match(
  progressBar.querySelector(".contract-progress-finish").textContent,
  /Not on track · 10s late/,
);
assert.doesNotMatch(progressBar.textContent, /Invalid Date/);
assert.ok(progressBar.querySelector(".contract-progress-finish.is-late"));
progressBar.innerHTML = contractProgressHtml(
  { ...shadedForecast, c: { ...shadedForecast.c, secondsRemaining: 1000 } },
  chartNow,
);
assert.equal(
  parseFloat(
    progressBar.querySelector(".contract-progress-projected").style.width,
  ),
  60,
);
progressBar.innerHTML = contractProgressHtml(shadedForecast, chartNow + 1000);
assert.match(
  progressBar.querySelector(".contract-progress-finish").textContent,
  /Not on track/,
);
assert.doesNotMatch(
  progressBar.textContent,
  /Ready · check in/,
  "a late theoretical finish never claims the contract is ready after expiry",
);
// Screenshot-scale shortfall: a weekday months away must not resemble a
// successful finish this week.
const shortfallRate = (11.5e15 - 35.9e12 - 33.2e12) / (6 * 86400);
const shortfall = contractFinish({
  contractForecast: {
    target: 220e15,
    totalAmount: 35.9e12,
    observedAt: chartNow,
    secondsRemaining: 6 * 86400,
    production: [
      { rate: shortfallRate, offlineSeconds: 33.2e12 / shortfallRate },
    ],
  },
});
progressBar.innerHTML = contractProgressHtml(shortfall, chartNow);
assert.match(
  progressBar.querySelector(".contract-progress-label b.is-late").textContent,
  /11\.5 q projected/,
);
assert.match(
  progressBar.querySelector(".contract-progress-finish.is-late").textContent,
  /Not on track · 4 months late/,
);
assert.match(
  progressBar.querySelector(".contract-progress-finish").title,
  /Not projected to finish before the deadline\. Estimated finish with prompt check-ins: in 4 months\. Deadline:/,
);
progressBar.innerHTML = contractProgressHtml(
  { ...shortfall, c: { ...shortfall.c, secondsRemaining: null } },
  chartNow,
);
assert.equal(
  progressBar.querySelector(".contract-progress-finish").textContent,
  "Est. finish in 4 months",
);
progressBar.innerHTML = contractProgressHtml(
  { ...shadedForecast, c: { ...shadedForecast.c, secondsRemaining: 30 } },
  chartNow,
);
assert.equal(
  progressBar.querySelector(".contract-progress-finish.is-late"),
  null,
  "finishing exactly at the deadline is on time",
);
assert.match(
  progressBar.querySelector(".contract-progress-finish").textContent,
  /Est. finish/,
);
progressBar.innerHTML = contractProgressHtml(
  { ...shadedForecast, c: { ...shadedForecast.c, totalAmount: 100 } },
  chartNow,
);
assert.match(
  progressBar.querySelector(".contract-progress-finish").textContent,
  /^Complete$/,
);
assert.equal(
  progressBar.querySelector(".contract-progress-finish.is-late"),
  null,
);

// Reproduce the comparison screenshot: reported-only ~20h15, offline-adjusted 16h39.
const comparison = {
  contractForecast: {
    target: 6.1e18,
    totalAmount: 3.058e18,
    production: [
      {
        rate: 150.197e15 / 3600,
        offlineSeconds: ((6.1e18 - 3.058e18) / 150.197e15 - 16.65) * 3600,
      },
    ],
  },
};
projection = contractFinish(comparison);
assert.ok(Math.abs(projection.ready / 3600 - 16.65) < 1e-9);
assert.ok(Math.abs(projection.reported / 3600 - 20.2534) < 0.0001);
console.log(
  "Contract finish passes offline banked eggs, zero remaining, unavailable data, and screenshot comparison.",
);

storage.clear();
setProfile(demoProfile());

const { prestigeSummary } = await import("../src/ui/preload.js");
function multiCards(gains) {
  const rows = gains.map((gain, i) => ({
    legs: Array(i + 1),
    gain,
    percent: gain / 100,
  }));
  return prestigeSummary(rows, true);
}
const peakCards = multiCards([10, 20, 30, 40, 55, 50, 45]);
assert.deepEqual(peakCards.match(/\d+ prestiges/g), [
  "4 prestiges",
  "5 prestiges",
  "6 prestiges",
]);
assert.match(peakCards, /prestige-best"><span>5 prestiges/);
assert.match(peakCards, /55 SE<\/b><small>\+0\.55%<\/small>/);
assert.doesNotMatch(multiCards([4, 3, 2, 1]), /4 prestiges/);
assert.doesNotMatch(multiCards([1, 2, 3, 4]), /1 prestige/);
assert.equal(multiCards([1, 2]).match(/<small>/g).length, 2);

clickGoal("prestige");
assert.ok(!el("prestige-estimate").classList.contains("hidden"));
assert.match(el("prestige-estimate").innerHTML, /Preload estimate|Same boosts/);
clickGoal("current");
assert.ok(el("prestige-estimate").classList.contains("hidden"));
assert.match(el("overall-stats").innerHTML, /id="completion-open"/);
assert.match(el("overall-stats").innerHTML, /Game completion/);
assert.match(el("completion-breakdown").innerHTML, /Artifact collection/);
assert.match(el("completion-breakdown").innerHTML, /20% of score/);
const savedCompletion = state.profile.completion;
state.profile.completion = normalize({
  artifactsDb: { inventoryItems: [] },
  contracts: {
    archive: [{ maxFarmSizeReached: 1e9 }],
    colleggtibleMaxFarmSizeReached: [
      { eggId: "gatoregg", maxFarmSizeReached: 1e9 },
    ],
  },
}).completion;
renderCompletion();
const tierRow = [
  ...el("completion-breakdown").querySelectorAll(".completion-row"),
].find((row) => row.querySelector("h3").textContent === "Colleggtibles");
const possibleTiers = FARM_FACTS.customEggs.length * 4;
assert.equal(
  tierRow.querySelector(".completion-row-score b").textContent,
  "≥" + displayNumber((3 / possibleTiers) * 100) + "%",
);
assert.equal(
  tierRow.querySelector(".completion-row-score small").textContent,
  "Score weight · 5%",
);
const displayedTiers = new Map(
  Array.from(tierRow.querySelectorAll(".completion-tiers tbody tr"), (row) => [
    row.querySelector("th").textContent,
    row.querySelector("td").textContent,
  ]),
);
for (const { id, name } of FARM_FACTS.customEggs) {
  assert.equal(
    displayedTiers.get(name),
    id === "gatoregg" ? "3 / 4" : "Unconfirmed",
    name,
  );
}
state.profile.completion = savedCompletion;
renderCompletion();
let completionOpened = false,
  completionClosed = false;
el("completion-dialog").showModal = () => {
  completionOpened = true;
};
el("completion-dialog").close = () => {
  completionClosed = true;
};
el("overall-stats").onclick({
  target: { closest: (s) => (s === "#completion-open" ? {} : null) },
});
assert.equal(completionOpened, true);
el("close-completion").onclick();
assert.equal(completionClosed, true);
console.log(
  "Profile completion tile opens its weighted milestone breakdown and closes accessibly.",
);
// Crafting lives in the existing inventory and never inflates ownership counts.

const craftItem = (name, level, quantity, rarity = 0) => ({
  itemId: name + "-" + level + "-" + rarity,
  quantity,
  artifact: { spec: { name, level, rarity } },
});
const craftFixture = {
  userName: "Craft preview",
  game: { permitLevel: 1 },
  farms: [
    { eggType: 18, farmType: 2, numChickens: 1000, habs: [7], vehicles: [0] },
  ],
  artifacts: { craftingXp: 1e8 },
  artifactsDb: {
    inventoryItems: [
      craftItem(6, 2, 12),
      craftItem(17, 2, 2),
      craftItem(8, 0, 10),
      craftItem(6, 3, 1, 1),
    ],
    artifactStatus: [
      { spec: { name: 6, level: 3 }, recipeDiscovered: true, count: 53 },
      { spec: { name: 8, level: 1 }, recipeDiscovered: true, count: 0 },
    ],
  },
};
setProfile(normalize(craftFixture));
state.selectedFarmIndex = 0;
applyFarm();

el("rarity-filter").value = "all";
el("slot-filter").value = "all";
el("search").value = "";
el("inventory-view").value = "cards";
el("inventory-view").onchange();
assert.equal(el("inventory-count").textContent, "(23)");
assert.equal(
  (el("inventory-grid").innerHTML.match(/data-craft-preview=/g) || []).length,
  1,
  "one additional card for unowned T2 gusset",
);
assert.equal(
  (el("inventory-grid").innerHTML.match(/class="artifact-craft"/g) || [])
    .length,
  2,
  "one badge per tier",
);
assert.doesNotMatch(el("inventory-grid").textContent, /Base tier/);
assert.match(el("inventory-grid").innerHTML, /Not owned/);
assert.match(el("inventory-grid").innerHTML, /Can craft 2/);
assert.match(el("inventory-grid").innerHTML, /Craft · Level 17/);
assert.match(el("inventory-grid").innerHTML, /role="tooltip"/);
assert.match(
  el("inventory-grid").innerHTML,
  /craft-tip-title">T4 Demeters necklace/,
);
assert.match(el("inventory-grid").innerHTML, /craft-tip-title">T2 Gusset/);
assert.match(el("inventory-grid").innerHTML, /Normal/);
assert.match(el("inventory-grid").innerHTML, /Legendary/);
assert.match(el("inventory-grid").innerHTML, /Item craft/);
const necklaceTip = () => el("craft-normal-6-3-0-card").textContent;
const necklacePrice = () =>
  Number(
    necklaceTip()
      .match(/Item craft([\d,]+) GE/)[1]
      .replaceAll(",", ""),
  );
const regularPrice = necklacePrice();
el("craft-sale").click();
assert.equal(necklacePrice(), Math.floor((regularPrice * 70) / 100));
assert.match(necklaceTip(), /Cost · 30% off/);
assert.equal(el("inventory-count").textContent, "(23)");
el("craft-sale").click();
assert.equal(necklacePrice(), regularPrice);
assert.match(el("inventory-grid").innerHTML, /Cost · no sale/);
assert.match(el("inventory-grid").innerHTML, /GE<\/b>/);
el("tier-filter").value = "2";
el("tier-filter").onchange();
assert.match(el("inventory-grid").innerHTML, /data-craft-preview="8:1:0"/);
assert.doesNotMatch(el("inventory-grid").innerHTML, /data-entry=|T4 Demeters/);
assert.match(el("tier-filter").innerHTML, /T2 \(0\)/);
el("tier-filter").value = "all";
el("tier-filter").onchange();
el("slot-filter").value = "2";
el("slot-filter").onchange();
assert.equal(
  (el("inventory-grid").innerHTML.match(/data-craft-preview=/g) || []).length,
  0,
  "slot filters show owned artifacts only",
);
el("rarity-filter").value = "1";
el("rarity-filter").onchange();
assert.doesNotMatch(
  el("inventory-grid").innerHTML,
  /data-craft-preview=/,
  "T2 gusset has no Rare outcome",
);
for (const layout of ["cards", "overview"]) {
  for (const [rarity, slots] of [
    ["2", "all"],
    ["all", "2"],
    ["0", "0"],
    ["1", "1"],
  ]) {
    el("inventory-view").value = layout;
    el("rarity-filter").value = rarity;
    el("slot-filter").value = slots;
    renderInventory();
    assert.doesNotMatch(
      el("inventory-grid").innerHTML,
      /data-craft-preview=|Can craft|Not owned/,
      "filtered inventory contains owned gear only in " + layout,
    );
  }
}
el("rarity-filter").value = "all";
el("slot-filter").value = "all";
el("inventory-view").value = "overview";
el("inventory-view").onchange();
assert.match(
  el("inventory-grid").innerHTML,
  /family-variant[^>]*>[\s\S]*?T4R[\s\S]*?Can craft 2/,
);
assert.doesNotMatch(
  el("inventory-grid").innerHTML,
  /data-craft-preview=/,
  "closed groups retain lazy rendering",
);
state.expandedFamilies.add(8);
renderInventory();

assert.equal(
  (el("inventory-grid").innerHTML.match(/data-craft-preview=/g) || []).length,
  1,
);
assert.equal(state.profile.items.length, 3);
assert.equal(
  state.profile.items.reduce((n, a) => n + a.quantity, 0),
  23,
  "craft previews never enter optimizer inventory",
);
assert.doesNotMatch(
  el("stone-inventory-grid").innerHTML,
  /craft-odds|Craft outcome/,
  "stone tooltips remain removed",
);
console.log(
  "Crafting UI passes owned badges, unowned tier previews, rarity/socket filters, lazy groups and unchanged ownership/optimizer inventory.",
);

const compassFixture = {
  artifacts: { craftingXp: 1e8 },
  artifactsDb: {
    inventoryItems: [
      craftItem(27, 0, 152),
      craftItem(27, 1, 68),
      craftItem(27, 2, 11),
      craftItem(27, 2, 1, 1),
      craftItem(43, 1, 44),
      craftItem(18, 1, 56),
    ],
    artifactStatus: [
      [27, 1],
      [27, 2],
      [27, 3],
      [18, 1],
      [18, 2],
    ].map(([name, level]) => ({
      spec: { name, level },
      recipeDiscovered: true,
      count: name === 27 && level === 3 ? 1234 : 0,
    })),
  },
};
setProfile(normalize(compassFixture));
state.selectedFarmIndex = 0;
applyFarm();

el("inventory-view").value = "cards";
el("inventory-view").onchange();
const compassCards = el("inventory-grid").innerHTML.match(
  /<article[\s\S]*?<\/article>/g,
);
assert.doesNotMatch(
  compassCards.find((s) => s.includes('data-entry="27-2-1"')),
  /Can craft/,
);
assert.match(
  compassCards.find((s) => s.includes('data-entry="27-2-0"')),
  /Can craft 11/,
);
assert.match(el("inventory-grid").innerHTML, /data-craft-preview="27:3:0"/);
assert.match(el("inventory-grid").innerHTML, /\+30% shipping rate/);
assert.match(el("inventory-grid").innerHTML, /8 direct · 3 via ingredients/);
el("inventory-view").value = "overview";
el("inventory-view").onchange();
const variants = [...el("inventory-grid").querySelectorAll(".family-variant")];
assert.doesNotMatch(
  variants.find((s) => s.querySelector(".art-grade.rarity-1")).textContent,
  /Can craft/,
);
assert.match(
  variants.find((s) => s.querySelector(".art-grade")?.textContent === "T3C")
    .textContent,
  /Can craft 11/,
);
console.log(
  "Compass UI passes T4 craft preview, recursive counts and badges on Common rather than Rare variants.",
);

assert.doesNotMatch(el("inventory-grid").innerHTML, /Henliner/);
const henlinerFixture = structuredClone(compassFixture);
henlinerFixture.game = { epicResearch: [] };
henlinerFixture.artifactsDb.missionProgress = [
  { ship: 10, points: 20, level: 1 },
];
setProfile(normalize(henlinerFixture));
state.selectedFarmIndex = 0;
applyFarm();
const shipTips = [
  ...el("inventory-grid").querySelectorAll(".artifact-craft-tip"),
].filter((tip) => tip.textContent.includes("Henliner"));
assert.ok(shipTips.length > 0);
assert.ok(
  shipTips.some((tip) =>
    /Already crafted1,234Ingredients for one craft[\s\S]*T3 Tau Ceti geode×4/.test(
      tip.textContent,
    ),
  ),
  "artifact recipes name the ingredient tier and quantity",
);
for (const tip of shipTips) {
  assert.match(tip.textContent, /1★ Ext\. Henliner · any rarity/);
  assert.doesNotMatch(
    tip.textContent,
    /Reference|ships| drops|Estimated chance/,
  );
  const rows = [...tip.querySelectorAll(".craft-tip-row")].filter((row) =>
    /^(Untargeted|Targeted)/.test(row.textContent),
  );
  assert.ok(rows.length > 0);
  for (const row of rows)
    assert.match(row.querySelector("b").textContent, /^[\d,.]+%$/);
}

setProfile(
  normalize({
    artifactsDb: {
      artifactStatus: [{ spec: { name: 37, level: 1 }, count: 17 }],
      inventoryItems: [
        craftItem(50, 0, 58),
        craftItem(37, 0, 13),
        craftItem(37, 1, 7),
        craftItem(44, 0, 61),
        craftItem(31, 0, 3),
        {
          ...craftItem(6, 2, 6, 1),
          artifact: {
            spec: { name: 6, level: 2, rarity: 1 },
            stones: [{ name: 31, level: 0 }],
          },
        },
        {
          ...craftItem(27, 2, 1, 1),
          artifact: {
            spec: { name: 27, level: 2, rarity: 1 },
            stones: [{ name: 31, level: 1 }],
          },
        },
      ],
    },
  }),
);
state.selectedFarmIndex = 0;
applyFarm();

const stoneChains = el("stone-inventory-grid").innerHTML.match(
  /<article class="stone-family">[\s\S]*?<\/article>/g,
);
assert.doesNotMatch(
  stoneChains.find((s) => s.includes("Terra stone")),
  /Eggceptional/,
  "unowned tiers that cannot be crafted add no empty rows",
);
assert.match(
  stoneChains.find((s) => s.includes("Terra stone")),
  /Rich[\s\S]*?\+50 running bonus · <span class="stone-craft"><span class="artifact-craft"[^>]*>Can craft 1/,
);
assert.match(
  stoneChains.find((s) => s.includes("Dilithium stone")),
  /9 \(3 free\)/,
);
assert.doesNotMatch(
  stoneChains.find((s) => s.includes("Dilithium stone")),
  /Can craft 1/,
);
const terraCraft = el("stone-inventory-grid").querySelector(
  '[aria-describedby="craft-normal-37-1-0-stone"]',
);
assert.equal(terraCraft.tabIndex, 0);
const terraTip = el(terraCraft.getAttribute("aria-describedby"));
assert.equal(terraTip.getAttribute("role"), "tooltip");
assert.match(terraTip.textContent, /T3 Terra stone/);
assert.match(terraTip.textContent, /Cost · no sale/);
assert.match(terraTip.textContent, /Item craft[\d,]+ GE/);
assert.match(terraTip.textContent, /With ingredients[\d,]+ GE/);
assert.match(
  terraTip.textContent,
  /Already crafted17Ingredients for one craftT2 Terra stone×/,
);
assert.doesNotMatch(
  terraTip.textContent,
  /Normal|Rare|Epic|Legendary|Henliner/,
);
assert.equal(
  el("stone-inventory-grid").querySelector('[id^="craft-normal-50-0-0"]'),
  null,
  "Fragments have no crafting tooltip without Henliner progress",
);

// With Henliner progress, drop-only items (T1 Gold Meteorite, T1 fragments) and
// uncraftable owned tiers show Henliner odds independently of crafting recipes on normal farms.
setProfile(
  normalize({
    userName: "HenlinerMaterials",
    game: {
      soulEggsD: 1e12,
      eggsOfProphecy: 10,
      epicResearch: [{ id: "afx_mission_capacity", level: 10 }],
    },
    farms: [
      { farmType: 2, eggType: 19, chickens: 1e6 },
      { farmType: 2, eggType: 52, chickens: 1e6 },
    ],
    artifactsDb: {
      missionProgress: [{ ship: 10, points: 2000, level: 8 }],
      inventoryItems: [
        craftItem(17, 0, 3),
        craftItem(18, 1, 2),
        craftItem(48, 0, 4),
      ],
      virtueAfxDb: {
        inventoryItems: [craftItem(17, 0, 3)],
      },
    },
  }),
);
el("show-all-tiers").checked = false;
state.selectedFarmIndex = 0;
applyFarm();
const goldDropBadge = el("stone-inventory-grid").querySelector(
  '[aria-describedby="craft-normal-17-0-0-stone"]',
);
assert.ok(goldDropBadge, "T1 Gold Meteorite shows drop badge without a recipe");
assert.equal(goldDropBadge.getAttribute("aria-label"), "Ship drop odds");
assert.doesNotMatch(goldDropBadge.textContent, /^Drops/);
const goldDropTip = el("craft-normal-17-0-0-stone");
assert.match(goldDropTip.textContent, /8★ Ext\. Henliner/);
assert.match(goldDropTip.textContent, /Targeted/);
assert.doesNotMatch(goldDropTip.textContent, /Craft|Cost/);
assert.ok(
  el("craft-normal-18-1-0-stone")?.textContent.includes("8★ Ext. Henliner"),
  "Uncraftable owned T2 Tau Ceti Geode still shows Henliner drop odds",
);
assert.ok(
  el("craft-normal-48-0-0-stone")?.textContent.includes("8★ Ext. Henliner"),
  "Owned Prophecy fragment shows Henliner drop odds",
);
state.selectedFarmIndex = 1;
applyFarm();
assert.equal(
  el("stone-inventory-grid").querySelector('[id^="craft-virtue-17-0-0"]'),
  null,
  "PoV farm hides Henliner drop odds",
);
console.log(
  "Stone UI includes intermediate crafts, focusable GE tooltips, and independent Henliner drop odds.",
);
storage.clear();

const supportItem = (key, uid, stones = []) => ({
  ...CATALOG.find((a) => a.key === key),
  uid,
  quantity: 1,
  stones,
});
const supportQuantum = CATALOG.find((a) => a.key === "36:2:0");
const supportTachyon = CATALOG.find((a) => a.key === "1:2:0");
const supportCompass = supportItem("27:3:0", "support-compass");
const supportDeflector = supportItem("26:3:0", "support-deflector");
const supportCarrier = supportItem("6:3:3", "support-carrier", [
  supportQuantum,
  supportQuantum,
  supportQuantum,
]);
const supportBase = demoProfile();
const supportFarm = {
  ...supportBase.farms[1],
  vehicles: [0],
  equippedIds: [supportCompass.uid, supportDeflector.uid],
};
const supportFixture = {
  ...supportBase,
  slots: 2,
  currentFarm: 1,
  farms: [supportFarm],
  items: [supportCompass, supportDeflector, supportCarrier],
  stonePool: [{ ...supportQuantum, quantity: 3 }],
};
setProfile(supportFixture);

assert.equal(
  el("require-deflector").checked,
  true,
  "equipped Deflector defaults on",
);
assert.ok(!el("deflector-option").classList.contains("hidden"));
assert.equal(
  state.lastAdvice.artifacts.delivery === state.lastAdvice.current.delivery,
  true,
);
assert.doesNotMatch(el("upgrade-options").innerHTML, /Owned artifacts/);
clickGoal("delivery");
assert.equal(state.params.required, true);
assert.match(el("loadout").innerHTML, /Tachyon deflector/);
assert.doesNotMatch(el("loadout").innerHTML, /✓ Equipped/);
assert.match(el("loadout-impact").textContent, /Already equipped/);
clickGoal("growth");
assert.equal(state.params.required, true);
assert.ok(!el("deflector-option").classList.contains("hidden"));
assert.match(el("loadout").innerHTML, /Tachyon deflector/);
clickGoal("duration");
assert.equal(state.params.required, false);
assert.ok(el("deflector-option").classList.contains("hidden"));
clickGoal("delivery");
el("require-deflector").checked = false;
el("require-deflector").onchange();
assert.equal(state.params.required, false);
assert.equal(
  state.lastAdvice.artifacts.delivery > state.lastAdvice.current.delivery,
  true,
);
assert.match(el("bottleneck").textContent, /Delivery set/);
assert.doesNotMatch(el("upgrade-options").innerHTML, /Owned artifacts/);
assert.match(el("loadout").innerHTML, /↔ Swap in/);
assert.match(el("multiplier").textContent, /^\+[\d.]+%$/);
assert.equal(el("metric-unit").textContent, "Delivery vs equipped");
assert.match(el("loadout-impact").textContent, /1 swap/);
setProfile(supportFixture);

assert.equal(
  el("require-deflector").checked,
  false,
  "explicit opt-out survives profile refresh",
);
el("require-deflector").checked = true;
el("require-deflector").onchange();
assert.doesNotMatch(
  el("upgrade-options").innerHTML,
  /Owned artifacts/,
  "rechecking invalidates the unrestricted estimate",
);

state.profile.farms.push({
  ...supportFarm,
  index: 2,
  contractId: "another-contract",
  equippedIds: [supportCompass.uid, supportCarrier.uid],
});

el("farm-select").value = "2";
el("farm-select").onchange();
assert.equal(
  el("require-deflector").checked,
  false,
  "other contract uses its own equipment default",
);
el("farm-select").value = "1";
el("farm-select").onchange();
assert.equal(el("require-deflector").checked, true);

setProfile({ ...supportFixture, items: [supportCompass, supportCarrier] });

assert.ok(el("deflector-option").classList.contains("hidden"));
assert.equal(
  state.result.items.length,
  2,
  "missing owned Deflector leaves an ordinary loadout",
);
assert.equal(
  compareLoadout(
    [supportCarrier],
    [{ ...supportCarrier, uid: "equivalent-copy" }],
    [supportCarrier],
    false,
  ).summary,
  "Already equipped",
);
assert.equal(
  compareLoadout(
    [supportCarrier],
    [
      {
        ...supportCarrier,
        stones: [supportQuantum, supportTachyon, supportQuantum],
      },
    ],
    [supportCarrier],
    true,
  ).summary,
  "1 stone change",
);
assert.equal(
  compareLoadout(
    [
      {
        ...supportCarrier,
        stones: [supportQuantum, supportTachyon, supportQuantum],
      },
    ],
    [
      {
        ...supportCarrier,
        stones: [supportTachyon, supportQuantum, supportQuantum],
      },
    ],
    [supportCarrier],
    true,
  ).summary,
  "Already equipped",
  "stone order doesn't create changes",
);
assert.equal(
  compareLoadout(
    [supportCarrier],
    [{ ...supportCarrier, uid: "other-copy", stones: [supportTachyon] }],
    [supportCarrier],
    false,
  ).summary,
  "1 swap",
  "pre-socketed copies can be swapped without changing stones",
);
setProfile({
  ...supportFixture,
  farms: [{ ...supportFarm, equipmentKnown: false }],
});

assert.doesNotMatch(
  el("loadout").innerHTML,
  /loadout-change/,
  "unknown equipment gets no invented comparison",
);
console.log(
  "Contract UI passes automatic Deflector defaults, per-contract persistence, constrained improvement caching, missing gear and compact loadout comparisons.",
);
storage.clear();

const relativeOld = supportItem("6:2:2", "relative-old");
const relativeNew = supportItem("6:3:0", "relative-new");
const relativeFixture = {
  ...supportBase,
  currentFarm: 0,
  items: [relativeOld, relativeNew],
  stonePool: [],
  farms: [{ ...supportBase.farms[0], equippedIds: [relativeOld.uid] }],
};
setProfile(relativeFixture);
selectGoal("wealth", false);

assert.equal(
  el("multiplier").textContent,
  "+14.3%",
  "2.0 / 1.75 compares multipliers, rather than subtracting bonus percentages",
);
assert.equal(el("metric-unit").textContent, "Earnings vs equipped");
assert.match(
  el("loadout-impact").textContent,
  /\+100% vs no artifacts/,
  "bare-artifact gain stays visible as secondary context",
);

const relativeShell8 = CATALOG.find((a) => a.key === "32:1:0");
const relativeShell10 = CATALOG.find((a) => a.key === "32:2:0");
const relativeEpic = supportItem("6:2:2", "relative-epic", [
  relativeShell8,
  relativeShell8,
]);
setProfile({
  ...relativeFixture,
  items: [relativeEpic, relativeNew],
  stonePool: [
    { ...relativeShell8, quantity: 2 },
    { ...relativeShell10, quantity: 2 },
  ],
  farms: [{ ...relativeFixture.farms[0], equippedIds: [relativeEpic.uid] }],
});
selectGoal("wealth", true);

assert.equal(
  el("multiplier").textContent,
  "+3.74%",
  "optimized stones compare with the actual equipped stones",
);
assert.equal(el("metric-unit").textContent, "Earnings vs equipped");

const relativeFeatherOld = supportItem("11:2:1", "relative-feather-old");
const relativeFeatherNew = supportItem("11:3:0", "relative-feather-new");
setProfile({
  ...relativeFixture,
  items: [relativeFeatherOld, relativeFeatherNew],
  farms: [
    {
      ...relativeFixture.farms[0],
      equippedIds: [relativeFeatherOld.uid],
    },
  ],
});
selectGoal("prestige", false);

assert.equal(
  el("multiplier").textContent,
  "+11.3%",
  "prestige uses the diminishing-return Soul Egg gain, not the raw feather multiplier",
);
assert.equal(el("metric-unit").textContent, "SE gain vs equipped");
clickGoal("current");
assert.equal(el("metric-unit").textContent, "Equipped");
assert.doesNotMatch(el("loadout-impact").textContent, /vs equipped/);

setProfile({
  ...relativeFixture,
  farms: [{ ...relativeFixture.farms[0], equippedIds: ["missing-artifact"] }],
});
selectGoal("wealth", false);

assert.equal(
  el("multiplier").textContent,
  "+100%",
  "unresolved equipped items fall back to the bare-artifact gain",
);
assert.equal(el("metric-unit").textContent, "Earnings vs no artifacts");
assert.doesNotMatch(
  el("loadout-impact").textContent,
  /vs equipped/,
  "unresolved equipped items cannot produce an invented baseline",
);
console.log(
  "Loadout gain footnote passes actual equipped multipliers, current stones, prestige diminishing returns and unavailable equipment.",
);
storage.clear();

const capGusset = supportItem("8:2:1", "cap-gusset", [supportTachyon]);
const capWeakGusset = supportItem("8:1:2", "cap-weak-gusset", [
  supportQuantum,
  supportQuantum,
]);
const capMetronome = supportItem("24:2:1", "cap-metronome", [supportTachyon]);
const capCompass = supportItem("27:2:1", "cap-compass", [supportQuantum]);
const capCube = supportItem("23:1:2", "cap-cube", [
  supportQuantum,
  supportQuantum,
]);
const capFarm = {
  ...supportFarm,
  equippedIds: [
    capGusset.uid,
    supportDeflector.uid,
    capMetronome.uid,
    capCompass.uid,
  ],
};
const capFixture = {
  ...supportBase,
  currentFarm: 1,
  farms: [capFarm],
  items: [
    capGusset,
    capWeakGusset,
    capMetronome,
    capCompass,
    capCube,
    supportDeflector,
  ],
  stonePool: [
    { ...supportQuantum, quantity: 5 },
    { ...supportTachyon, quantity: 2 },
  ],
};
capFarm.numChickens = farmStats(capFarm, capFixture).capacity;
setProfile(capFixture);
selectGoal("delivery", true);

assert.equal(state.result.items.find((a) => a.id === 8).uid, "cap-gusset");
assert.equal(
  state.lastAdvice.artifacts.items.find((a) => a.id === 8).uid,
  "cap-gusset",
);
assert.equal(
  farmStats(chosenFarm(), state.profile, state.result.items).capacity >=
    chosenFarm().numChickens,
  true,
);
assert.equal(
  state.lastAdvice.artifacts.capacity >= chosenFarm().numChickens,
  true,
);
assert.match(el("loadout").innerHTML, /Required for current population/);
el("require-deflector").checked = false;
el("require-deflector").onchange();
assert.equal(
  state.result.items.find((a) => a.id === 8).uid,
  "cap-gusset",
  "habitat safety remains required when team support is optional",
);
state.profile.farms[0].numChickens = 100;
state.adviceCache.clear();
applyFarm();

assert.equal(
  state.params.requiredGussets,
  null,
  "lower population frees the slot when the Gusset is removable",
);
console.log(
  "Farm UI and improvement estimates reserve a sufficient Gusset at full population and release the requirement below bare capacity.",
);

// Saved progress shows per-egg percentages without recommending an egg.
storage.clear();
setProfile(normalize(povRaw));
state.profile.virtue = {
  eovEarned: [0, 0, 0, 0, 0],
  eggsDelivered: [25000000, 0, 0, 0, 0],
};
renderPoVProgress();

assert.doesNotMatch(el("pov-content").innerHTML, /Closest Truth Egg/);
assert.doesNotMatch(el("pov-content").innerHTML, /Home EB &amp; IHR <strong>/);
assert.match(el("pov-content").innerHTML, /TE 1 · 50%/);
assert.doesNotMatch(
  el("pov-content").innerHTML,
  /No Truth Eggs waiting to claim|Prestiging now adds nothing|Pick a virtue egg/,
);
assert.doesNotMatch(
  el("pov-content").innerHTML,
  /If you prestige|pov-decisions|pov-ready/,
);
assert.equal(
  (el("pov-content").innerHTML.match(/class="pov-egg"/g) || []).length,
  5,
);
assert.match(el("pov-content").innerHTML, /aria-valuenow="50"/);
console.log(
  "PoV tiles use zero-based progress and show per-egg percentages. With no claimable eggs, bonus comparisons are hidden.",
);

// Hatchery recommendations do not fill PoV slots with unrelated inventory.
storage.clear();

const hatcheryFixture = normalize(povRaw);
hatcheryFixture.farms = hatcheryFixture.farms.filter((f) => !isPov(f));
hatcheryFixture.items = hatcheryFixture.items.filter(
  (a) => a.domain !== "virtue",
);
hatcheryFixture.items.push(
  ...["6:2:1", "12:2:1", "24:2:1", "27:2:1"].map((key, i) => ({
    ...CATALOG.find((a) => a.key === key),
    uid: "pov-filler-" + i,
    quantity: 1,
    domain: "virtue",
    stones: [],
  })),
);
hatcheryFixture.stonePool = hatcheryFixture.stonePool.filter(
  (s) => s.domain !== "virtue",
);
setProfile(hatcheryFixture);

el("farm-select").value = "-1";
el("farm-select").onchange();
clickGoal("growth");
for (const resocket of [false, true]) {
  el("resocket").checked = resocket;
  el("resocket").onchange();
  assert.equal(state.result.items.length, 0);
  assert.equal((el("loadout").innerHTML.match(/Empty slot/g) || []).length, 4);
  assert.equal(el("multiplier").textContent, "+0%");
}

state.profile.items.push({
  ...CATALOG.find((a) => a.key === "9:2:0"),
  uid: "pov-chalice",
  domain: "virtue",
  quantity: 1,
  stones: [],
});
render();

assert.equal(state.result.items.length, 1);
assert.match(el("loadout").innerHTML, /The chalice/);
assert.equal((el("loadout").innerHTML.match(/Empty slot/g) || []).length, 3);
assert.doesNotMatch(
  el("loadout").innerHTML,
  /Demeters necklace|Tungsten ankh|Quantum metronome|Interstellar compass/,
);
assert.equal(
  compareLoadout(farmItems().slice(0, 4), [], farmItems(), true).summary,
  "4 removals",
);
assert.equal(
  compareLoadout(
    farmItems().slice(0, 4),
    farmItems().slice(0, 1),
    farmItems(),
    true,
  ).summary,
  "3 removals",
);
console.log(
  "PoV hatchery UI shows four empty slots with no useful gear and one chalice plus three empty slots when available.",
);

// PoV drone plans use only virtue gear and compare with the saved virtue set.

const povDroneItems = ["21:3:3", "3:3:3", "4:3:3", "8:2:1"].map((key, i) => ({
  ...CATALOG.find((a) => a.key === key),
  uid: "v:drone-" + i,
  domain: "virtue",
  quantity: 1,
  stones: [],
}));
const povDroneProfile = normalize(povRaw);
const povDroneFarm = {
  ...povDroneProfile.farms.find((f) => isPov(f) && !f.snapshotOnly),
  equipmentKnown: true,
  equipmentSlots: povDroneItems.map((a) => a.uid),
  equippedIds: povDroneItems.map((a) => a.uid),
};
povDroneProfile.items = [
  ...povDroneProfile.items.filter((a) => a.domain !== "virtue"),
  ...povDroneItems,
];
povDroneFarm.numChickens = farmStats(povDroneFarm, povDroneProfile).capacity;
povDroneProfile.farms = [povDroneFarm];
povDroneProfile.currentFarm = povDroneFarm.index;
setProfile(povDroneProfile);
selectGoal("drones", false);

assert.match(el("goals").innerHTML, /data-goal="drones"/);
assert.equal(
  state.result.items.every((a) => a.uid.startsWith("v:")),
  true,
);
assert.equal(
  state.result.items.some((a) => a.id === 8),
  true,
);
assert.equal(
  farmStats(chosenFarm(), state.profile, state.result.items).capacity >=
    chosenFarm().numChickens,
  true,
);
assert.equal(el("multiplier").textContent, "+0%");
assert.equal(el("metric-unit").textContent, "Drone yield vs equipped");
assert.match(el("loadout-impact").textContent, /\nAlready equipped$/);
assert.equal(state.params.droneEnlightenment, false);
assert.ok(el("stone-optimization").classList.contains("hidden"));
assert.ok(el("drone-summary").classList.contains("hidden"));
assert.equal(el("drone-summary").innerHTML, "");
assert.ok(!el("drone-assumption").classList.contains("hidden"));
assert.match(html, /PoV drone drop sizes are unknown; values are relative\./);
// A custom contract egg is not a PoV farm.
setProfile({
  ...povDroneProfile,
  farms: [{ ...povDroneFarm, eggId: 200, type: 3 }],
});
selectGoal("drones", false);

assert.ok(!el("drone-summary").classList.contains("hidden"));
assert.doesNotMatch(
  el("loadout-impact").textContent,
  /uses a home or contract farm/,
);
console.log(
  "PoV drones pass inventory isolation, saved equipment comparison, full-habitat Gusset reservation, relative-only display and custom-egg regression.",
);

// Today's Dessert Time save can omit the custom egg ID; released metadata must
// carry it through enrichment, normalization and the actual farm header.
const { enrichBackup } = await import("../src/server/upstream.js");
const dessertBackup = {
  game: { permitLevel: 1 },
  farms: [{ farmType: 3, eggType: 200, contractId: "dessert-time-2022" }],
  contracts: {
    contracts: [
      {
        contractIdentifier: "dessert-time-2022",
        timeAccepted: 1793811700,
        grade: 5,
        contract: { identifier: "dessert-time-2022" },
      },
    ],
    archive: [],
    currentCoopStatuses: [],
  },
  artifactsDb: { inventoryItems: [] },
};
await enrichBackup(dessertBackup, "EI0000000000000000");
setProfile(normalize(dessertBackup));
applyFarm();
assert.equal(chosenFarm().eggName, "Chocolate");
assert.equal(chosenFarm().customEggId, "chocolate");
assert.match(el("farm-egg").getAttribute("src"), /egg_chocolate\.webp\?v=/);
assert.equal(el("farm-egg").classList.contains("hidden"), false);
assert.equal(el("farm-egg").parentElement.classList.contains("has-egg"), true);
console.log(
  "Dessert Time's current release displays its Chocolate egg icon from incomplete saved metadata.",
);

// The farm-level action opens the delivery plan without changing the farm.
setProfile(demoProfile());
el("farm-select").value = "1";
el("farm-select").onchange();
clickGoal("wealth");
const farmBeforeStatusAction = state.selectedFarmIndex;
const statusAction = el("bottleneck").querySelector(
  '[data-upgrade="artifacts"]',
);
assert.ok(statusAction);
assert.equal(
  el("upgrade-options").querySelector('[data-upgrade="artifacts"]'),
  null,
);
const deliveryGain = bonusPercent(
  state.lastAdvice.artifacts.delivery / state.lastAdvice.current.delivery,
);
assert.equal(
  el("farm-panel").textContent.split(deliveryGain).length - 1,
  1,
  "the recommended delivery gain appears once on the farm panel",
);
let scrollTarget;
el("loadout-section").scrollIntoView = (options) => {
  scrollTarget = options;
};
statusAction.click();
assert.deepEqual(scrollTarget, { block: "start" });
assert.equal(window.document.activeElement.dataset.goal, "delivery");
assert.equal(state.goal, "delivery");
assert.equal(el("resocket").checked, true);
assert.equal(state.selectedFarmIndex, farmBeforeStatusAction);
assert.equal(el("bottleneck").dataset.level, "red");
assert.equal(
  el("set-status"),
  null,
  "the misplaced artifact status is removed",
);

// Upcoming labels follow calendar days, including midnight and week rollover.
{
  const local = (day, hour, minute = 0) =>
    new Date(2026, 11, day, hour, minute).getTime() / 1000;
  const timeOnly = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  const clock = timeOnly.format(local(7, 20, 50) * 1000);
  assert.equal(eventTime(local(7, 20, 50), local(7, 18)), clock);
  assert.match(eventTime(local(8, 20, 50), local(7, 23)), /^Tuesday /);
  assert.equal(eventTime(local(8, 20, 50), local(8, 0)), clock);
  assert.match(eventTime(local(13, 20, 50), local(7, 18)), /^Sunday /);
  assert.match(eventTime(local(14, 20, 50), local(7, 18)), /Dec 14/);
}
const { updateShipCountdowns } = await import("../src/ui/ship-flights.js");
const returnsAt = Date.now() / 1000 + 2700;
setProfile({
  ...demoProfile(),
  shipFlights: [
    {
      name: "Atreggies Henliner",
      voyage: "Extended",
      returnsAt,
      launchStars: 2,
      durationSeconds: 10800,
      artifacts: 100,
      zeroG: 10,
      normalCapacity: 159,
      milestones: {
        stars: 3,
        max: 8,
        next: { level: 4, flights: 10, flightSeconds: 10 * 86400 },
        maximum: { level: 8, flights: 400, flightSeconds: 400 * 86400 },
      },
    },
    {
      name: "Voyegger",
      voyage: "Standard",
      virtue: true,
      launchStars: 1,
      returnsAt: null,
    },
    {
      name: "Cornish-Hen Corvette",
      voyage: "Short",
      virtue: true,
      returned: true,
      returnsAt: null,
      target: "Gold meteorite",
    },
  ],
});
const flights = el("ship-flights");
const { renderShipFlights } = await import("../src/ui/ship-flights.js");
renderShipFlights(state.profile.shipFlights, true);
assert.equal(flights.open, true);
assert.deepEqual(
  [...flights.querySelectorAll(".flight-origin")].map((b) => b.textContent),
  ["Virtue", "Home Farm"],
);
assert.equal(el("ship-crafts"), null);
renderShipFlights([], true);
assert.equal(flights.hidden, true);
renderShipFlights(state.profile.shipFlights);
assert.equal(flights.hidden, false);
assert.equal(flights.open, true);
assert.match(
  el("ship-flights-count").textContent,
  /1 in flight · 1 ready · 1 ETA unknown/,
);
flights.open = false;
renderShipFlights(state.profile.shipFlights);
assert.equal(flights.open, false);
flights.open = true;
assert.equal(
  flights.querySelector("time").dateTime,
  new Date(returnsAt * 1000).toISOString(),
);
assert.match(flights.textContent, /Atreggies Henliner[\s\S]*Extended/);
assert.match(flights.textContent, /Return time unavailable/);
const virtueFlights = flights.querySelectorAll(".ship-flight-group")[1];
assert.equal(virtueFlights.querySelectorAll("li").length, 2);
assert.match(
  virtueFlights.querySelector(".ship-flight-meta b").textContent,
  /Gold meteorite/,
);
assert.equal(
  virtueFlights.querySelector(".ship-flight-ready:not([hidden])").textContent,
  "Ready to collect",
);
const shipTipTrigger = flights.querySelector(".ship-flight-details");
assert.equal(shipTipTrigger.tabIndex, 0);
const shipTip = el(shipTipTrigger.getAttribute("aria-describedby"));
assert.match(shipTip.textContent, /Stars at launch2★/);
assert.match(shipTip.textContent, /Loot slots at launch100/);
assert.match(shipTip.textContent, /Current Zero-G \(Epic\)10\/10/);
assert.match(shipTip.textContent, /Regular slots at current Zero-G159/);
assert.match(shipTip.textContent, /Next star \(4★\)10 flights · 10d/);
assert.match(shipTip.textContent, /Max stars \(8★\)400 flights · 1 year/);
const countdown = flights.querySelector("[data-ship-return]");
updateShipCountdowns(returnsAt - 2700);
assert.equal(countdown.textContent, "45m left");
assert.equal(flights.querySelector(".flight-percent").textContent, "25%");
assert.equal(flights.querySelector("progress").value, 2700);
assert.equal(flights.querySelector(".ship-stars").textContent, "★★☆☆☆☆☆☆");
assert.equal(flights.querySelectorAll("progress").length, 1);
assert.equal(
  virtueFlights.querySelector(".ship-stars").getAttribute("aria-label"),
  "1 star at launch",
);
// Voyage lengths share the active accent. Green is reserved for collection.
const flightStyles = window.document.createElement("style");
flightStyles.textContent =
  (await readFile("src/styles/theme.css", "utf8")) +
  "\n" +
  (await readFile("src/styles/ships.css", "utf8"));
window.document.head.append(flightStyles);
const chips = [...flights.querySelectorAll(".flight-voyage")];
assert.deepEqual(
  chips.map((chip) => chip.textContent),
  ["Extended", "Standard", "Short"],
);
const flightColor = (node) => window.getComputedStyle(node).color;
const accent = flightColor(flights.querySelector(".section-glyph"));
assert.ok(accent);
for (const chip of chips) assert.equal(flightColor(chip), accent);
assert.notEqual(
  flightColor(flights.querySelector(".ship-flight-ready:not([hidden])")),
  accent,
);
flightStyles.remove();
assert.equal(
  flights.querySelector("time").textContent,
  eventTime(returnsAt, returnsAt - 2700),
);
updateShipCountdowns(returnsAt);
assert.equal(countdown.closest(".ship-flight-timing").hidden, true);
assert.equal(el("ship-flights-count").textContent, "2 ready · 1 ETA unknown");
const ready = countdown.closest("li").querySelector(".ship-flight-ready");
assert.equal(ready.hidden, false);
assert.equal(ready.textContent, "Ready to collect");
setProfile(demoProfile());
assert.equal(flights.hidden, true);

// UI cleanup: PoV Truth Egg icon, contract/coop pill labels, green Habitats full state,
// and single-column T1-T4 artifact overview headers.
const cleanupProfile = normalize({
  artifactsDb: {
    inventoryItems: [craftItem(8, 0, 2), craftItem(8, 3, 1, 2)],
  },
  farms: [
    {
      farmType: 2,
      eggType: 18,
      habs: [1, 0, 0, 0],
      numChickens: 1000,
      vehicles: [0],
      commonResearch: [],
    },
    {
      farmType: 3,
      eggType: 12,
      contractId: "winter-warmth-2026",
      habs: [18, 0, 0, 0],
      numChickens: 600000750,
      vehicles: Array(17).fill(11),
      trainLength: Array(17).fill(10),
      commonResearch: [],
    },
  ],
  contracts: {
    contracts: [
      {
        contractIdentifier: "winter-warmth-2026",
        coopIdentifier: "egg-gang",
        contract: { identifier: "winter-warmth-2026", name: "Winter Warmth" },
      },
    ],
  },
});
setProfile(cleanupProfile);
const povPill = el("farm-pills").querySelector('[data-farm-index="-1"]');
assert.ok(povPill.querySelector('img[src^="/assets/egg_truth.webp"]'));
const namedCoopPill = el("farm-pills").querySelector('[data-farm-index="1"]');
assert.ok(namedCoopPill.classList.contains("farm-pill-contract"));
assert.equal(
  namedCoopPill.querySelector(".farm-pill-name").textContent,
  "Winter Warmth",
);
assert.equal(
  namedCoopPill.querySelector(".farm-pill-sub").textContent,
  "· egg-gang",
);
assert.ok(
  namedCoopPill
    .querySelector(".farm-pill-sub")
    .classList.contains("farm-pill-coop"),
);
assert.doesNotMatch(namedCoopPill.textContent, /Dilithium/);
el("farm-select").value = "1";
el("farm-select").onchange();
const popMetric = el("farm-metrics").querySelectorAll(".farm-metric")[2];
assert.equal(popMetric.dataset.state, "healthy");
assert.equal(popMetric.querySelector(".limit-badge").dataset.tone, "green");
assert.equal(
  popMetric.querySelector(".limit-badge").textContent,
  "Habitats full",
);
const layMetric = el("farm-metrics").querySelectorAll(".farm-metric")[0];
assert.equal(layMetric.querySelector(".limit-badge").textContent, "Bottleneck");

const layingLimitedProfile = demoProfile();
const bestGusset = layingLimitedProfile.items.find((a) => a.id === 8);
layingLimitedProfile.farms[0] = {
  ...layingLimitedProfile.farms[0],
  equippedIds: [],
};
layingLimitedProfile.farms[1] = {
  ...layingLimitedProfile.farms[1],
  numChickens: 13834800000,
  habs: [18, 18, 18, 18],
  vehicles: Array(17).fill(11),
  trainLength: Array(17).fill(10),
  equippedIds: bestGusset ? [bestGusset.uid] : [],
  equipmentKnown: true,
};
setProfile(layingLimitedProfile);
el("farm-select").value = "1";
el("farm-select").onchange();
assert.equal(
  el("farm-metrics")
    .querySelectorAll(".farm-metric")[2]
    .querySelector(".limit-badge").textContent,
  "Habitats full",
);
assert.equal(
  el("farm-metrics")
    .querySelectorAll(".farm-metric")[0]
    .querySelector(".limit-badge").textContent,
  "Bottleneck",
);
assert.match(el("bottleneck").textContent, /Laying limited/);
assert.doesNotMatch(el("bottleneck").textContent, /Habitats full/);
assert.match(
  el("bottleneck").textContent,
  /Switch artifacts(?: & stones)? for more laying/,
);
setProfile(cleanupProfile);
el("inventory-view").value = "overview";
el("inventory-view").onchange();
assert.ok(el("inventory-grid").querySelector(".inventory-overview-head"));
assert.deepEqual(
  [
    ...el("inventory-grid")
      .querySelector(".family-variants")
      .querySelectorAll(".family-tier-col"),
  ].map((c) => c.dataset.tier),
  ["1", "2", "3", "4"],
);
el("tier-filter").value = "4";
el("tier-filter").onchange();
assert.equal(el("inventory-grid").dataset.activeTier, "4");
console.log(
  "UI cleanup passes: PoV Truth Egg icon, contract/co-op pill labels, green Habitats full indicator and T1-T4 overview columns.",
);

progressBar.innerHTML = contractProgressHtml(
  {
    ...shadedForecast,
    c: {
      ...shadedForecast.c,
      target: 100,
      totalAmount: 20,
      goals: [10, 21, 100].map((targetAmount) => ({
        targetAmount,
        rewardType: targetAmount === 10 ? 12 : 4,
        rewardAmount: targetAmount === 10 ? 120 : 1,
      })),
    },
  },
  chartNow,
);
const prizes = progressBar.querySelectorAll(".contract-prize");
assert.equal(prizes.length, 3);
assert.equal(progressBar.querySelectorAll(".contract-prize.reached").length, 1);
assert.equal(prizes[1].style.left, "21%");
assert.equal(prizes[1].style.bottom, "31px");
assert.match(prizes[2].getAttribute("aria-label"), /Prophecy Egg · 100 eggs/);
assert.equal(
  prizes[0].querySelector(".contract-prize-tip strong").textContent,
  "120 artifacts in case",
);
await window.happyDOM.close();
