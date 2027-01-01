import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import shop from "../src/data/pov-shop-facts.json" with { type: "json" };
import { catalogMap } from "../src/domain/catalog.js";
import { demoProfile } from "../src/domain/engine.js";
import {
  MAIN_EGGS,
  effectiveRebuildEB,
  optimizeRebuildPath,
  rebuildFarmValue,
} from "../src/domain/rebuild-path.js";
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
