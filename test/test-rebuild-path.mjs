import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import shop from "../src/data/pov-shop-facts.json" with { type: "json" };
import { catalogMap } from "../src/domain/catalog.js";
import { demoProfile } from "../src/domain/engine.js";
import {
  BUYING_SPEEDS,
  MAIN_EGGS,
  effectiveRebuildEB,
  optimizeRebuildPath,
  rebuildFarmValue,
} from "../src/domain/rebuild-path.js";
import { prestigeRebuildSeconds } from "../src/domain/prestige.js";
import { mountRebuildPath, rebuildPathHtml } from "../src/ui/rebuild-path.js";
import { setupDom } from "./helpers/dom.mjs";

const MAX_EPIC = [
  { id: "accounting_tricks", level: 20 },
  { id: "epic_egg_laying", level: 20 },
  { id: "epic_multiplier", level: 100 },
  { id: "epic_internal_incubators", level: 20 },
  { id: "int_hatch_sharing", level: 10 },
  { id: "silo_capacity", level: 20 },
  { id: "transportation_lobbyist", level: 30 },
  { id: "cheaper_research", level: 10 },
  { id: "cheaper_contractors", level: 10 },
  { id: "hold_to_research", level: 20 },
];

const gear = (key, ...stones) => ({
  ...catalogMap.get(key),
  uid: key,
  quantity: 1,
  stones: stones.map((k) => catalogMap.get(k)),
});

test("rebuildFarmValue matches Egg, Inc. Wiki reference example and blind-jump thresholds", () => {
  const maxedLevels = Object.fromEntries(
    shop.research.map((r) => [r.id, r.prices.length]),
  );
  // Wiki Farm Value example: Universe, maxed research, 4 Chicken Universes,
  // 17 Hyperloops (10 cars each), 10 silos, T4L Lens (3x), 8B chickens,
  // EB = 139.2750o (1.39275e29 multiplier) -> ~1.744 sV (1.744e81).
  const universe = MAIN_EGGS[17];
  const fv = rebuildFarmValue({
    egg: universe,
    ebMult: 1.39275e29,
    epic: MAX_EPIC,
    lens: 3,
    levels: maxedLevels,
    habId: 18,
    habCount: 4,
    population: 8e9,
    silos: 10,
    vehicleBase: 50e6 * 10 * 2.25 * 2.25, // 10 cars with hover + hyperloop research
    vehicleCount: 17,
  });
  assert.ok(
    Math.abs(fv / 1.744e81 - 1) < 0.005,
    `expected ~1.744e81, got ${fv.toExponential(4)}`,
  );

  // Blind jump thresholds from Edible (0 research, 1 Coop, 0 chickens, maxed ER):
  const edible = MAIN_EGGS[0];
  const checkBlind = (ebPct, expectedEggName) => {
    const emptyFV = rebuildFarmValue({
      egg: edible,
      ebMult: 1 + ebPct / 100,
      epic: MAX_EPIC,
    });
    let best = edible;
    for (const egg of MAIN_EGGS) {
      if (emptyFV >= egg.upgrade) best = egg;
    }
    assert.equal(best.name, expectedEggName);
  };
  checkBlind(5e19, "Immortality");
  checkBlind(5e26, "Graviton");
  checkBlind(3e30, "Dilithium");
  checkBlind(1e34, "Prodigy");
});

test("optimizeRebuildPath builds contiguous paths and improves with EB, gear, and speed", () => {
  const base = {
    ...demoProfile(),
    epic: MAX_EPIC,
    pe: 200,
    te: 0,
  };

  assert.equal(optimizeRebuildPath({ ...base, se: 0 }, []), null);

  const low = optimizeRebuildPath({ ...base, se: 1e3, pe: 0 }, []);
  assert.equal(low.reachable, false);
  assert.equal(low.totalSeconds, null);

  const zetta = optimizeRebuildPath({ ...base, se: 1e16 }, []);
  const yotta = optimizeRebuildPath({ ...base, se: 1e19 }, []);
  const wecca = optimizeRebuildPath({ ...base, se: 1e24 }, []);

  for (const plan of [zetta, yotta, wecca]) {
    assert.equal(plan.reachable, true);
    assert.ok(plan.steps.length >= 2);
    assert.equal(plan.steps[0].fromEgg.id, 1);
    assert.equal(plan.steps.at(-1).type, "universe");
    assert.equal(plan.steps.at(-1).toEgg.id, 18);
    // Every jump before Universe setup must be contiguous.
    for (let i = 0; i < plan.steps.length - 1; i++) {
      assert.equal(plan.steps[i].toEgg.id, plan.steps[i + 1].fromEgg.id);
    }
  }

  assert.ok(
    wecca.totalSeconds < yotta.totalSeconds &&
      yotta.totalSeconds < zetta.totalSeconds,
    `expected faster rebuild with higher EB: ${zetta.totalSeconds}s -> ${yotta.totalSeconds}s -> ${wecca.totalSeconds}s`,
  );

  // Buying pace ordering: fast < medium < casual
  const fast = optimizeRebuildPath({ ...base, se: 1e18 }, [], {
    speed: "fast",
  });
  const med = optimizeRebuildPath({ ...base, se: 1e18 }, [], {
    speed: "medium",
  });
  const casual = optimizeRebuildPath({ ...base, se: 1e18 }, [], {
    speed: "casual",
  });
  assert.ok(
    fast.totalSeconds < med.totalSeconds &&
      med.totalSeconds < casual.totalSeconds,
    `expected fast (${fast.totalSeconds}) < medium (${med.totalSeconds}) < casual (${casual.totalSeconds})`,
  );

  // Prestige gear with Book of Basan + Prophecy stones raises effective EB.
  const book = gear("10:3:3", "39:2:0", "39:2:0", "39:2:0");
  const bareEB = effectiveRebuildEB(base, []);
  const gearedEB = effectiveRebuildEB(base, [book]);
  assert.ok(gearedEB > bareEB * 10);
});

test("review regressions: unsocketed Lens, research jump transition, unaffordable levels, and hab preview", () => {
  const base = {
    ...demoProfile(),
    epic: MAX_EPIC,
    pe: 200,
    te: 0,
  };

  // 1. Unsocketed T4L Mercury's Lens (delta = 2 -> 3x FV) applies full bonus on main eggs.
  // At ~280S% EB, Edible blind-jumps to Tachyon without a Lens, but reaches Graviton (474S%) with a T4L Lens.
  const lensProfile = { ...base, se: 1e16 };
  const withoutLens = optimizeRebuildPath(lensProfile, []);
  const withLens = optimizeRebuildPath(lensProfile, [gear("30:3:3")]);
  assert.equal(withoutLens.blindEgg.name, "Tachyon");
  assert.equal(withLens.blindEgg.name, "Graviton");

  // 2. Research jump edges charge the egg transition time just like blind jumps.
  for (const [speed, cfg] of Object.entries(BUYING_SPEEDS)) {
    const plan = optimizeRebuildPath({ ...base, se: 1e18 }, [], { speed });
    const jumpSteps = plan.steps.filter((s) => s.type !== "universe");
    const stepSum = jumpSteps.reduce((sum, s) => sum + s.seconds, 0);
    assert.ok(
      Math.abs(stepSum - plan.toUniverseSeconds) <= jumpSteps.length,
      `step sum (${stepSum}s) should match toUniverseSeconds (${plan.toUniverseSeconds}s)`,
    );
    for (const s of jumpSteps) {
      if (s.type === "blind") {
        assert.equal(s.seconds, cfg.blindJump);
      } else {
        const minExpected =
          cfg.stopOpen + cfg.blindJump + (s.habName ? cfg.habBuy : 0);
        assert.ok(
          s.seconds >= minExpected,
          `${speed} research step (${s.seconds}s) must include open + transition${s.habName ? " + hab" : ""} (>= ${minExpected}s)`,
        );
      }
    }
  }

  // 3. Skipping an unaffordable level in Tier 10 (Enlightened Chickens max 1.48e52)
  // must not abort the stop when Tier 11 (Multiversal Layering at 1.42e42) is unlocked and affordable.
  const tier10Skip = optimizeRebuildPath({ ...base, se: 1e15 }, []);
  const researchStops = tier10Skip.steps.filter((s) => s.type === "research");
  assert.equal(
    researchStops.length,
    1,
    "should reach Universe in 1 stop via Tier 11 instead of aborting at Tier 10",
  );
  assert.ok(
    researchStops[0].tier >= 11,
    `expected Tier 11+ on single stop, got Tier ${researchStops[0].tier}`,
  );

  // 4. Mid-tier preview hab purchases cannot leak into later tiers without charging habBuy time.
  const habCheck = optimizeRebuildPath({ ...base, se: 1e19 }, []);
  for (const s of habCheck.steps) {
    if (s.type === "research" && s.habName) {
      assert.ok(
        s.seconds >=
          BUYING_SPEEDS.medium.stopOpen +
            BUYING_SPEEDS.medium.blindJump +
            BUYING_SPEEDS.medium.habBuy,
      );
    }
  }

  // 5. Default prestigeRebuildSeconds lookup table stays calibrated to Medium optimizeRebuildPath.
  const bareBase = {
    ...demoProfile(),
    epic: MAX_EPIC,
    pe: 0,
    te: 0,
    soulBase: 1,
    prophecyBase: 0.1,
  };
  for (const exp of [17, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36]) {
    const eb = 10 ** exp;
    const plan = optimizeRebuildPath({ ...bareBase, se: eb / 100 }, [], {
      speed: "medium",
    });
    const lookup = prestigeRebuildSeconds(eb);
    assert.ok(
      Math.abs(lookup - plan.totalSeconds) <= 5,
      `1e${exp}%: lookup ${lookup}s vs optimizer ${plan.totalSeconds}s`,
    );
  }
});

test("rebuild path UI renders steps, updates on pace change, and applies rebuild time", async () => {
  const html = readFileSync(
    new URL("../src/page.html", import.meta.url),
    "utf8",
  );
  const { window: win } = setupDom(html);
  const { document } = win;
  const dialog = document.getElementById("rebuild-path-dialog");
  assert.ok(dialog, "rebuild-path-dialog exists in page.html");

  let appliedSeconds = null;
  let closed = false;
  let opened = false;
  dialog.showModal = () => {
    opened = true;
  };
  dialog.close = () => {
    closed = true;
  };

  const openRebuildPath = mountRebuildPath(dialog, (sec) => {
    appliedSeconds = sec;
  });

  const profile = { ...demoProfile(), epic: MAX_EPIC, se: 1e19, pe: 200 };
  openRebuildPath(profile, []);
  assert.equal(opened, true);

  const body = document.getElementById("rebuild-path-body");
  assert.match(body.innerHTML, /Universe/);
  assert.match(body.innerHTML, /Blind jump/);

  const applyBtn = document.getElementById("rebuild-path-apply");
  assert.equal(applyBtn.hidden, false);
  const medLabel = applyBtn.textContent;

  const speedSelect = document.getElementById("rebuild-path-speed");
  speedSelect.value = "fast";
  speedSelect.dispatchEvent(new win.Event("change"));
  assert.notEqual(applyBtn.textContent, medLabel);

  applyBtn.click();
  assert.equal(closed, true);
  assert.ok(Number.isInteger(appliedSeconds) && appliedSeconds > 0);

  // Pure HTML renderer edge cases
  assert.match(rebuildPathHtml(null), /Load a profile/);
  assert.match(
    rebuildPathHtml({ reachable: false, ebPercent: 100 }),
    /too low/i,
  );
});
