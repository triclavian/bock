import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { demoProfile, factors } from "../src/domain/engine.js";
import { catalogMap } from "../src/domain/catalog.js";
import { farmStats } from "../src/domain/farm.js";
import { normalize } from "../src/domain/profile.js";
import {
  growthPlannerContext,
  compareGrowthPlans,
  evaluateGrowthPlan,
  growthBoostMixes,
  projectChickenGrowth,
} from "../src/domain/growth-planner.js";
import {
  mountGrowthPlanner,
  growthResultsHtml,
} from "../src/ui/growth-planner.js";
import { displayNumber } from "../src/ui/display.js";
import { setupDom } from "./helpers/dom.mjs";

function fixture() {
  const p = {
    ...demoProfile(),
    epic: [{ id: "int_hatch_calm", level: 20 }],
    collectibles: {},
    items: [],
    stonePool: [],
    te: 0,
  };
  const farm = {
    ...p.farms[0],
    numChickens: 1000,
    habs: [18, 18, 18, 18],
    habPopulation: [],
    commonResearch: [{ id: "internal_hatchery1", level: 10 }],
    equippedIds: [],
    equipmentKnown: true,
    activeBoosts: [],
  };
  p.farms = [farm];
  return { p, farm };
}
const art = (key, uid, stones = [], domain = "normal") => ({
  ...catalogMap.get(key),
  uid,
  quantity: 1,
  domain,
  stones: stones.map((s) => catalogMap.get(s)),
});
const prism = { boostId: "tachyon_prism_purple", timeRemaining: 1200 };
const beacon = { boostId: "boost_beacon_purple", timeRemaining: 600 };

test("contract hatchery sets retain the required strongest Deflector, including score ties", () => {
  const { p, farm } = fixture();
  farm.type = 3;
  farm.contractId = "required-support";
  p.slots = 2;
  p.required = true;
  p.items = [
    art("26:3:0", "strong"),
    art("26:2:0", "weak"),
    art("9:2:1", "chalice"),
    art("28:3:0", "monocle"),
    art("6:2:2", "duration", ["31:2:0", "31:2:0"]),
  ];
  farm.equippedIds = ["chalice", "monocle"];
  for (const resocket of [false, true]) {
    const c = growthPlannerContext(farm, p, resocket);
    for (const set of [c.hatchery, c.unboosted]) {
      assert.ok(set.some((a) => a.uid === "strong"));
      assert.ok(!set.some((a) => a.uid === "weak"));
      assert.ok(set.length <= 2);
    }
    for (const row of compareGrowthPlans(c)) {
      if (row.existing) continue;
      assert.ok(row.items.some((a) => a.uid === "strong"));
    }
  }
  const free = growthPlannerContext(farm, { ...p, required: false });
  assert.ok(!free.hatchery.some((a) => a.id === 26));
  assert.ok(
    factors(free.hatchery).hatch * factors(free.hatchery).boost >
      factors(growthPlannerContext(farm, p).hatchery).hatch *
        factors(growthPlannerContext(farm, p).hatchery).boost,
  );
  // An activation set can keep the current gear on a duration tie.
  p.items = p.items.filter((a) => a.uid !== "duration");
  assert.ok(
    growthPlannerContext(farm, p).duration.every((a) =>
      farm.equippedIds.includes(a.uid),
    ),
  );
});

test("Copper uses both Dilithium carriers for activation and restores the required Deflector for growth", () => {
  const { p, farm } = fixture();
  farm.type = 3;
  farm.eggId = 200;
  farm.contractId = "copper-new-2026";
  p.slots = 2;
  farm.equippedIds = ["deflector"];
  p.items = [
    art("9:2:1", "chalice"),
    art("28:3:0", "monocle"),
    art("11:3:0", "feather"),
    art("27:3:0", "compass"),
    art("26:3:0", "deflector"),
    art("6:2:2", "duration", ["31:2:0", "31:2:0"]),
    art("12:3:3", "duration2", ["31:2:0", "31:2:0"]),
  ];
  const context = growthPlannerContext(farm, p);
  assert.deepEqual(context.duration.map((item) => item.uid).sort(), [
    "duration",
    "duration2",
  ]);
  const row = evaluateGrowthPlan(context, {
    id: "fresh",
    boosts: [["tachyon_prism_blue_v2", 1]],
  });
  assert.ok(Math.abs(row.minutes - 10 * 1.08 ** 4) < 1e-9);
  assert.ok(row.items.some((item) => item.uid === "deflector"));
});

test("growth integrates prism/beacon expiry and applies calm only while away", () => {
  const { p, farm } = fixture();
  const away = projectChickenGrowth(farm, p, [], [prism, beacon], 20, true);
  // Four 20/min hatcheries × 3 calm: first 10m at 100×10, then 10m at 100×.
  assert.equal(away.gained, 2_640_000);
  assert.equal(away.population, 2_641_000);
  const active = projectChickenGrowth(farm, p, [], [prism, beacon], 20, false);
  assert.equal(active.gained, 880_000);
  const stacked = projectChickenGrowth(
    farm,
    p,
    [],
    [
      prism,
      prism,
      { boostId: "boost_beacon_blue", timeRemaining: 600 },
      { boostId: "boost_beacon_blue_big", timeRemaining: 600 },
    ],
    1,
    true,
  );
  assert.equal(stacked.gained, 240 * 200 * 7);
});

test("habitat fills, sharing and post-boost fill times respect real capacity", () => {
  const { p, farm } = fixture();
  farm.habs = [0, 0, 0, 1];
  farm.habPopulation = [250, 250, 250, 0];
  farm.numChickens = 750;
  p.epic = [{ id: "int_hatch_sharing", level: 10 }];
  const shared = projectChickenGrowth(farm, p, [], [], 1, true);
  assert.equal(shared.gained, 80);
  assert.equal(shared.fullAt, 6.25);
  const full = projectChickenGrowth(farm, p, [], [prism, beacon], 20, true);
  assert.equal(full.population, 1250);
  assert.equal(full.gained, 500);
  assert.equal(full.fullAt, 500 / 80 / 1000);
  p.epic = [];
  assert.equal(projectChickenGrowth(farm, p, [], [], 1, true).gained, 20);
  const emptyResearch = { ...farm, commonResearch: [] };
  assert.equal(projectChickenGrowth(emptyResearch, p, [], [], 30).fullAt, null);
});

test("Dilithium is fixed at activation, survives the hatchery switch and cannot extend existing boosts", () => {
  const { p, farm } = fixture();
  p.items = [
    art("6:2:2", "dili", ["31:2:0", "31:2:0"]),
    art("9:2:0", "chalice"),
  ];
  const c = growthPlannerContext(farm, p);
  const single = { id: "single", boosts: [["tachyon_prism_orange", 1]] };
  const row = evaluateGrowthPlan(c, single);
  assert.ok(Math.abs(row.minutes - 10 * 1.08 ** 2) < 1e-10);
  assert.equal(row.durationSet[0].uid, "dili");
  assert.ok(!row.items.some((a) => a.uid === "dili"));
  assert.equal(row.gained, 240 * 1000 * row.minutes * factors(row.items).hatch);
  const ordinary = evaluateGrowthPlan(c, single, { dilithium: false });
  assert.equal(ordinary.minutes, 10);
  farm.activeBoosts = [{ boostId: prism.boostId, timeRemaining: 300 }];
  const active = growthPlannerContext(farm, p);
  assert.equal(
    compareGrowthPlans(active).find((r) => r.id === "current").minutes,
    5,
  );
  assert.equal(
    compareGrowthPlans(active, { dilithium: false }).find(
      (r) => r.id === "current",
    ).minutes,
    5,
  );
  p.items = [art("10:2:0", "book")];
  farm.equippedIds = ["book"];
  assert.equal(
    growthPlannerContext(farm, p).duration[0].uid,
    "book",
    "keep current artifacts when no duration improvement is possible",
  );
});

test("stone changes are opt-in, domains stay separate and five-boost plans require Pro", () => {
  const { p, farm } = fixture();
  p.items = [
    art("6:2:2", "carrier"),
    art("9:2:1", "chalice"),
    art("6:3:3", "v:carrier", ["31:2:0", "31:2:0", "31:2:0"], "virtue"),
  ];
  p.stonePool = [
    { ...catalogMap.get("31:2:0"), quantity: 3, domain: "normal" },
    { ...catalogMap.get("38:2:0"), quantity: 3, domain: "normal" },
  ];
  const saved = structuredClone(p);
  const unchanged = growthPlannerContext(farm, p, false);
  assert.equal(unchanged.durationFactor, 1);
  const changed = growthPlannerContext(farm, p, true);
  assert.ok(changed.durationFactor > 1);
  for (const a of [...changed.duration, ...changed.hatchery]) {
    assert.notEqual(a.domain, "virtue");
    assert.ok(a.stones.length <= a.slots);
  }
  assert.deepEqual(p, saved, "planning never modifies saved inventory");
  p.slots = 2;
  assert.ok(
    compareGrowthPlans(growthPlannerContext(farm, p)).every(
      (r) => r.slots <= 2,
    ),
  );
  assert.ok(
    growthBoostMixes(2).every(
      (r) => r.boosts.reduce((n, [, count]) => n + count, 0) <= 2,
    ),
  );
  farm.eggId = 50;
  const pov = growthPlannerContext(farm, p);
  assert.equal(pov.canBoost, false);
  assert.equal(compareGrowthPlans(pov).length, 1);
  for (const a of pov.unboosted) assert.equal(a.domain, "virtue");
});

test("the saved Standard Permit caps recommendations at two total boosts even if artifact slots change", () => {
  for (const game of [{ permitLevel: 0 }, { permit_level: 0 }, {}]) {
    const imported = normalize({ game, artifactsDb: { inventoryItems: [] } });
    assert.equal(imported.slots, 2);
    assert.equal(imported.boostSlots, 2);
    const { p, farm } = fixture();
    p.boostSlots = imported.boostSlots;
    p.slots = 4;
    for (const contractId of ["", "growth-test"]) {
      farm.contractId = contractId;
      const c = growthPlannerContext(farm, p);
      assert.equal(c.boostSlots, 2);
      for (const dilithium of [false, true]) {
        const rows = compareGrowthPlans(c, { dilithium });
        assert.ok(
          rows.filter((r) => !r.existing).every((r) => r.boosts.length <= 2),
        );
        assert.ok(
          rows.some(
            (r) => r.id === "tachyon_prism_orange:1+boost_beacon_purple:1",
          ),
          "a Tachyon plus one Boost is a valid two-slot run",
        );
      }
      assert.equal(
        evaluateGrowthPlan(c, {
          id: "too-many",
          boosts: [["tachyon_prism_blue_v2", 3]],
        }),
        null,
      );
      assert.equal(
        evaluateGrowthPlan(c, {
          id: "too-many",
          boosts: [
            ["tachyon_prism_orange", 2],
            ["boost_beacon_purple", 1],
          ],
        }),
        null,
      );
    }
  }
  const pro = normalize({
    game: { permitLevel: 1 },
    artifactsDb: { inventoryItems: [] },
  });
  const { p, farm } = fixture();
  p.boostSlots = pro.boostSlots;
  p.slots = 2;
  assert.equal(pro.boostSlots, 5);
  assert.equal(growthPlannerContext(farm, p).boostSlots, 5);
});

test("recommended sets preserve Gusset capacity and can open space on otherwise full bare habs", () => {
  const { p, farm } = fixture();
  const gusset = art("8:3:3", "gusset");
  p.items = [
    gusset,
    art("9:2:0", "chalice"),
    art("6:2:2", "dili", ["31:2:0", "31:2:0"]),
  ];
  farm.equippedIds = [gusset.uid];
  farm.numChickens = 2.9e9;
  const c = growthPlannerContext(farm, p);
  assert.ok(c.duration.some((a) => a.id === 8));
  assert.ok(c.hatchery.some((a) => a.id === 8));
  assert.ok(farmStats(farm, p, c.hatchery).capacity >= c.stats.capacity);
  farm.equippedIds = [];
  farm.numChickens = 2.4e9;
  const expanded = growthPlannerContext(farm, p);
  assert.ok(expanded.hatchery.some((a) => a.id === 8));
  assert.ok(
    evaluateGrowthPlan(expanded, {
      id: "single",
      boosts: [["tachyon_prism_orange", 1]],
    }).gained > 0,
  );
});

test("growth dialog stays compact, updates shared controls, and keeps sets and advanced options tucked away", async () => {
  const { window } = setupDom(readFileSync("src/page.html", "utf8"));
  try {
    const { p, farm } = fixture();
    const el = (id) => window.document.getElementById(id);
    const dialog = el("growth-planner-dialog");
    const open = mountGrowthPlanner(dialog);
    open(p, farm);
    assert.equal(dialog.open, true);
    assert.equal(el("growth-plan-options").open, false);
    assert.equal(el("growth-plan-stones").checked, false);
    assert.ok(
      dialog.querySelectorAll(".growth-comparison tbody tr").length <= 7,
    );
    assert.deepEqual(
      [...dialog.querySelectorAll(".growth-comparison th")].map(
        (heading) => heading.textContent,
      ),
      ["Tachyon", "Boost", "GE", "Total chickens"],
    );
    assert.ok(el("growth-plan-sets").closest("#growth-plan-options"));
    assert.equal(
      el("growth-plan-results").querySelectorAll("details").length,
      0,
    );
    const current = () => dialog.querySelector('[data-growth-row="current"]');
    assert.match(current().textContent, new RegExp(displayNumber(8200)));
    el("growth-plan-options").open = true;
    el("growth-plan-away").checked = false;
    el("growth-plan-away").dispatchEvent(
      new window.Event("change", { bubbles: true }),
    );
    assert.match(current().textContent, new RegExp(displayNumber(3400)));
    assert.equal(el("growth-plan-options").open, true);
    dialog.querySelector("[data-close-growth-planner]").click();
    assert.equal(dialog.open, false);
    farm.eggId = 50;
    open(p, farm);
    assert.equal(
      dialog.querySelectorAll(".growth-comparison tbody tr").length,
      1,
    );
    assert.equal(el("growth-plan-dilithium").disabled, true);
    assert.doesNotMatch(dialog.innerHTML, /NaN|Infinity|undefined/);
  } finally {
    await window.happyDOM.close();
  }
});

test("only familiar runs are offered and beacons use the requested one-prism pairings", () => {
  for (const slots of [2, 5]) {
    const mixes = growthBoostMixes(slots);
    for (const mix of mixes) {
      const [prismEntry, beaconEntry] = mix.boosts;
      assert.ok(mix.boosts.reduce((n, [, count]) => n + count, 0) <= slots);
      if (beaconEntry?.[0] === "boost_beacon_blue") {
        assert.deepEqual(prismEntry, ["tachyon_prism_orange_big", 1]);
        assert.equal(beaconEntry[1], 1);
      } else if (beaconEntry) {
        assert.deepEqual(prismEntry, ["tachyon_prism_orange", 1]);
        assert.deepEqual(beaconEntry, ["boost_beacon_purple", 1]);
      } else {
        assert.ok(
          [
            "tachyon_prism_blue_v2",
            "tachyon_prism_blue_big",
            "tachyon_prism_purple_v2",
            "tachyon_prism_purple_big",
            "tachyon_prism_orange",
            "tachyon_prism_orange_big",
          ].includes(prismEntry[0]),
        );
        if (prismEntry[0].startsWith("tachyon_prism_orange"))
          assert.equal(prismEntry[1], 1);
      }
    }
  }
});

test("both 10x durations stay visible and stack quantities adapt to habitat room", () => {
  const { p, farm } = fixture();
  const c = growthPlannerContext(farm, p);
  const rows = compareGrowthPlans(c);
  assert.ok(rows.length <= 7);
  for (const [id, minutes] of [
    ["tachyon_prism_blue_v2", 10],
    ["tachyon_prism_blue_big", 240],
  ]) {
    const stacks = rows.filter(
      (r) => !r.existing && r.parts.length === 1 && r.parts[0].id === id,
    );
    assert.equal(stacks.length, 1);
    assert.equal(stacks[0].parts[0].count, 5);
    assert.equal(stacks[0].minutes, minutes);
  }
  farm.habs = [10, 10, 10, 10];
  const smaller = growthPlannerContext(farm, p);
  const stack = compareGrowthPlans(smaller).find(
    (r) => r.parts[0]?.id === "tachyon_prism_blue_big",
  );
  assert.ok(stack);
  assert.ok(stack.parts[0].count < 5);
  assert.ok(stack.potentialPopulation <= stack.capacity * 1.3);
  const five = evaluateGrowthPlan(smaller, {
    id: "five",
    boosts: [["tachyon_prism_blue_big", 5]],
  });
  assert.ok(five.potentialPopulation > five.capacity * 1.3);
});

test("boost cells show effective durations, only Tachyons need quantity, and totals have no duplicate time", () => {
  const { p, farm } = fixture();
  p.items = [art("6:2:2", "dili", ["31:2:0", "31:2:0"])];
  const c = growthPlannerContext(farm, p);
  const row = evaluateGrowthPlan(c, {
    id: "pair",
    boosts: [
      ["tachyon_prism_orange", 1],
      ["boost_beacon_purple", 1],
    ],
  });
  const html = growthResultsHtml([row]);
  assert.equal((html.match(/growth-boost-qty">1 × /g) || []).length, 1);
  assert.equal((html.match(/for 11 min 40 sec/g) || []).length, 2);
  assert.match(html, /growth-prism/);
  assert.match(html, /growth-beacon/);
  assert.match(html, /Total chickens/);
  assert.match(html, /20k/);
  assert.doesNotMatch(html, /After|Full ·|<th scope="col">Beacon/);
  assert.match(html, /class="growth-plan-total"[^>]*><b>[^<]*<\/b><\/td>/);
  assert.match(html, /total chickens, including .* new chickens/);
  assert.ok(row.population > row.gained);
  const fullHtml = growthResultsHtml([{ ...row, population: row.capacity }]);
  assert.match(fullHtml, /growth-plan-full/);
  assert.match(fullHtml, /Habs full/);
  assert.doesNotMatch(html, /growth-plan-full|Habs full/);
  const longHtml = growthResultsHtml([
    { ...row, parts: row.parts.map((part) => ({ ...part, minutes: 127.4 })) },
  ]);
  assert.match(longHtml, /for 2 hr 7 min/);
  assert.doesNotMatch(longHtml, /sec/);
});

test("modern ten-minute prisms stack strength, not duration, and GE sums the whole run at shop prices", () => {
  const { p, farm } = fixture();
  const c = growthPlannerContext(farm, p);
  const run = (boosts) => evaluateGrowthPlan(c, { id: "new", boosts });
  const one = run([["tachyon_prism_blue_v2", 1]]);
  const five = run([["tachyon_prism_blue_v2", 5]]);
  assert.equal(one.minutes, 10);
  assert.equal(five.minutes, 10);
  assert.equal(five.gained, one.gained * 5);
  assert.equal(five.goldenEggs, 250);
  assert.equal(run([["tachyon_prism_blue_big", 5]]).goldenEggs, 2500);
  assert.equal(run([["tachyon_prism_purple_big", 2]]).goldenEggs, 10000);
  assert.equal(run([["tachyon_prism_orange_big", 1]]).goldenEggs, 25000);
  assert.equal(
    run([
      ["tachyon_prism_orange_big", 1],
      ["boost_beacon_blue", 1],
    ]).goldenEggs,
    26000,
  );
  assert.equal(
    run([
      ["tachyon_prism_orange", 1],
      ["boost_beacon_purple", 1],
    ]).goldenEggs,
    20000,
  );
  farm.activeBoosts = [
    { boostId: "tachyon_prism_blue_v2", timeRemaining: 420 },
  ];
  const current = compareGrowthPlans(growthPlannerContext(farm, p))[0];
  assert.equal(current.minutes, 7);
  assert.equal(current.gained, 240 * 10 * 7);
  assert.equal(current.goldenEggs, 0);
  assert.match(growthResultsHtml([current]), /7 min left/);
  farm.activeBoosts = [{ boostId: "tachyon_prism_blue", timeRemaining: 1500 }];
  assert.equal(
    compareGrowthPlans(growthPlannerContext(farm, p))[0].minutes,
    25,
    "legacy saved boosts keep their actual remaining time",
  );
});

test("the Dilithium checkbox updates the displayed Tachyon timer down to seconds", async () => {
  const { window } = setupDom(readFileSync("src/page.html", "utf8"));
  try {
    const { p, farm } = fixture();
    p.items = [art("6:2:2", "dili", ["31:2:0", "31:2:0"])];
    const dialog = window.document.getElementById("growth-planner-dialog");
    mountGrowthPlanner(dialog)(p, farm);
    const timer = () =>
      dialog.querySelector(
        '[data-growth-row="tachyon_prism_blue_v2:5"] .growth-boost-duration',
      ).textContent;
    assert.equal(timer(), "for 11 min 40 sec");
    const toggle = dialog.querySelector("#growth-plan-dilithium");
    toggle.checked = false;
    toggle.dispatchEvent(new window.Event("change", { bubbles: true }));
    assert.equal(timer(), "for 10 min");
  } finally {
    await window.happyDOM.close();
  }
});

test("cheap short runs replace expensive overkill when tiny habs can already fill", () => {
  const { p, farm } = fixture();
  farm.habs = [6, 6, 6, 6];
  const c = growthPlannerContext(farm, p);
  const huge = evaluateGrowthPlan(c, {
    id: "huge",
    boosts: [["tachyon_prism_orange", 1]],
  });
  assert.equal(huge.population, huge.capacity);
  assert.ok(huge.potentialPopulation > huge.capacity * 1.3);
  const rows = compareGrowthPlans(c);
  assert.ok(rows.some((r) => !r.existing));
  for (const row of rows.filter((r) => !r.existing))
    assert.ok(row.potentialPopulation <= row.capacity * 1.3);
  assert.ok(!rows.some((r) => r.parts.some((b) => b.value === 1000)));
});

test("the cheaper ten-minute combo survives overfill filtering and displaces the hour-long prism", () => {
  const { p, farm } = fixture();
  farm.habs = [12, 12, 13, 13];
  p.epic.push({ id: "int_hatch_sharing", level: 10 });
  const c = growthPlannerContext(farm, p);
  const fastId = "tachyon_prism_orange:1+boost_beacon_purple:1";
  const mixes = growthBoostMixes(5);
  const fast = evaluateGrowthPlan(
    c,
    mixes.find((r) => r.id === fastId),
  );
  const slow = evaluateGrowthPlan(
    c,
    mixes.find((r) => r.id === "tachyon_prism_orange_big:1"),
  );
  assert.equal(fast.population, fast.capacity);
  assert.equal(slow.population, slow.capacity);
  assert.ok(
    fast.potentialPopulation > fast.capacity * 1.3,
    "reproduce the old exclusion",
  );
  assert.ok(slow.potentialPopulation <= slow.capacity * 1.3);
  assert.equal(fast.goldenEggs, 20000);
  assert.equal(slow.goldenEggs, 25000);
  assert.equal(fast.minutes, 10);
  assert.equal(slow.minutes, 60);
  const rows = compareGrowthPlans(c);
  assert.ok(rows.some((r) => r.id === fastId));
  assert.ok(!rows.some((r) => r.id === slow.id));
  assert.ok(
    !rows.some(
      (r) => r.id === "tachyon_prism_orange_big:1+boost_beacon_blue:1",
    ),
  );
  assert.ok(rows.length <= 7);
});

test("contract tokens preserve the hour-long alternative and count every boost in a stack", () => {
  const { p, farm } = fixture();
  farm.contractId = "growth-test";
  farm.habs = [12, 12, 13, 13];
  p.epic.push({ id: "int_hatch_sharing", level: 10 });
  const c = growthPlannerContext(farm, p);
  assert.equal(c.usesTokens, true);
  const run = (boosts) => evaluateGrowthPlan(c, { id: "new", boosts });
  assert.equal(run([["tachyon_prism_blue_v2", 5]]).tokens, 0);
  assert.equal(run([["tachyon_prism_blue_big", 5]]).tokens, 0);
  assert.equal(run([["tachyon_prism_purple_v2", 5]]).tokens, 10);
  assert.equal(run([["tachyon_prism_purple_big", 2]]).tokens, 4);
  assert.equal(
    run([
      ["tachyon_prism_orange_big", 1],
      ["boost_beacon_blue", 1],
    ]).tokens,
    5,
  );
  const rows = compareGrowthPlans(c);
  const slow = rows.find((r) => r.id === "tachyon_prism_orange_big:1");
  const fast = rows.find(
    (r) => r.id === "tachyon_prism_orange:1+boost_beacon_purple:1",
  );
  assert.ok(slow && fast);
  assert.equal(slow.tokens, 4);
  assert.equal(fast.tokens, 8);
  assert.equal(slow.population, slow.capacity);
  assert.equal(fast.population, fast.capacity);
  assert.ok(
    rows.indexOf(slow) < rows.indexOf(fast),
    "equal totals show the lower-token option first",
  );
  assert.equal(rows[0].tokens, 0);
  farm.activeBoosts = [
    { boostId: "tachyon_prism_orange_big", timeRemaining: 60 },
  ];
  assert.equal(
    compareGrowthPlans(growthPlannerContext(farm, p))[0].tokens,
    0,
    "existing boosts need no new tokens",
  );
});

test("Tokens appears only on contract farms, including when switching the dialog back home", async () => {
  const { window } = setupDom(readFileSync("src/page.html", "utf8"));
  try {
    const { p, farm } = fixture();
    const dialog = window.document.getElementById("growth-planner-dialog");
    const open = mountGrowthPlanner(dialog);
    farm.contractId = "growth-test";
    open(p, farm);
    const headers = () =>
      [...dialog.querySelectorAll(".growth-comparison th")].map(
        (e) => e.textContent,
      );
    assert.deepEqual(headers(), [
      "Tachyon",
      "Boost",
      "GE",
      "Tokens",
      "Total chickens",
    ]);
    assert.equal(
      dialog.querySelector(
        '[data-growth-row="tachyon_prism_orange_big:1"] .growth-plan-tokens',
      ).textContent,
      "4",
    );
    assert.equal(
      dialog.querySelector(
        '[data-growth-row="tachyon_prism_orange:1+boost_beacon_purple:1"] .growth-plan-tokens',
      ).textContent,
      "8",
    );
    dialog.close();
    farm.contractId = "";
    open(p, farm);
    assert.deepEqual(headers(), ["Tachyon", "Boost", "GE", "Total chickens"]);
    assert.equal(dialog.querySelectorAll(".growth-plan-tokens").length, 0);
    assert.doesNotMatch(dialog.innerHTML, /NaN|undefined/);
  } finally {
    await window.happyDOM.close();
  }
});

test("more stack quantities are evaluated, while compact results retain only useful cost/time trade-offs", () => {
  assert.equal(growthBoostMixes(5).length, 24);
  for (const hab of [0, 6, 10, 13, 18]) {
    for (const [slots, contract] of [
      [2, false],
      [4, false],
      [2, true],
      [4, true],
    ]) {
      const { p, farm } = fixture();
      p.slots = slots;
      farm.contractId = contract ? "growth-test" : "";
      farm.habs = [hab, hab, hab, hab];
      farm.numChickens = 0;
      const c = growthPlannerContext(farm, p);
      const rows = compareGrowthPlans(c).slice(1);
      assert.ok(rows.length <= (contract ? 8 : 6));
      const fastMix = growthBoostMixes(c.boostSlots).find(
        (r) => r.id === "tachyon_prism_orange:1+boost_beacon_purple:1",
      );
      const fast = evaluateGrowthPlan(c, fastMix);
      if (!rows.some((r) => r.id === fast.id)) {
        assert.ok(
          rows.some(
            (r) =>
              r.population >=
                fast.population - Math.max(1, fast.population) * 0.0001 &&
              r.goldenEggs < fast.goldenEggs &&
              r.tokens <= fast.tokens &&
              r.minutes <= fast.minutes,
          ),
          "omit the fast combo only when a cheaper run achieves its result just as quickly",
        );
      }
      for (const b of rows) {
        if (b.parts[0].value === 10) continue; // requested budget reference rows
        for (const mix of growthBoostMixes(c.boostSlots)) {
          const a = evaluateGrowthPlan(c, mix);
          const tolerance = Math.max(1, a.population, b.population) * 0.0001;
          const dominates =
            a.population >= b.population - tolerance &&
            a.goldenEggs <= b.goldenEggs &&
            a.tokens <= b.tokens &&
            a.minutes <= b.minutes &&
            (a.goldenEggs < b.goldenEggs ||
              a.minutes < b.minutes ||
              a.tokens < b.tokens ||
              a.population > b.population + tolerance);
          assert.ok(!dominates, `${a.id} should displace ${b.id}`);
        }
      }
    }
  }
});

test("the farm population control opens the planner through the dashboard", async () => {
  const { window } = setupDom(readFileSync("src/page.html", "utf8"));
  try {
    await import("../src/browser/app.js");
    const button = window.document.querySelector(
      "#farm-metrics [data-open-growth-planner]",
    );
    assert.ok(button);
    button.click();
    assert.equal(
      window.document.getElementById("growth-planner-dialog").open,
      true,
    );
  } finally {
    await window.happyDOM.close();
  }
});
