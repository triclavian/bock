import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import {
  FUEL_SHIPS,
  fuelMission,
  planFuelTank,
  voyageSeconds,
} from "../src/domain/fuel-planner.js";
import { TANK_CAPACITIES } from "../src/domain/fuel-tank.js";
import { fuelPlanHtml, mountFuelPlanner } from "../src/ui/fuel-planner.js";
import { fuelTankHtml } from "../src/ui/fuel-tank.js";
import { setupDom } from "./helpers/dom.mjs";

test("verified fuel requirements cover every regular ship and voyage in both domains", () => {
  assert.equal(FUEL_SHIPS.length, 11);
  for (const s of FUEL_SHIPS) {
    assert.deepEqual(
      s.durations.map((d) => d.id),
      ["short", "long", "epic"],
    );
    for (const d of s.durations)
      for (const virtue of [false, true]) {
        const fuels = d[virtue ? "virtue" : "normal"];
        assert.ok(fuels.length > 0);
        assert.equal(new Set(fuels.map((f) => f.egg)).size, fuels.length);
        for (const f of fuels) {
          assert.ok(Number.isSafeInteger(f.amount) && f.amount > 0);
          assert.equal(f.egg >= 50, virtue);
        }
      }
  }
  assert.deepEqual(
    fuelMission(8, "long").normal,
    [
      { egg: 11, amount: 1.5e12 },
      { egg: 14, amount: 1.5e12 },
    ],
    "Standard Voyegger uses the exact 1.5 T costs, not rounded in-game labels",
  );
  assert.deepEqual(
    fuelMission(10, "epic").normal.map((f) => f.amount),
    [2e12, 6e12, 6e12, 6e12],
  );
  assert.deepEqual(
    fuelMission(10, "epic").virtue.map((f) => f.amount),
    [75e12, 50e12, 75e12, 40e12],
  );
});

test("Henliner and Henerprise aim for maximum launches, adding buffers only where they fit", () => {
  const plan = planFuelTank({ capacity: 500e12 });
  assert.equal(plan.count, 25);
  assert.equal(plan.exactMax, 25);
  assert.deepEqual(
    plan.fuels.map((f) => f.limit),
    [50e12, 150e12, 150e12, 150e12],
  );
  assert.equal(plan.total, 500e12);
  assert.equal(plan.free, 0);
  assert.equal(plan.roundingRisk, true);
  const sitting = planFuelTank({ capacity: 500e12, activeEgg: 15 });
  assert.equal(sitting.count, 35);
  assert.equal(sitting.exactMax, 35);
  assert.deepEqual(
    sitting.fuels.map((f) => f.limit),
    [70e12, 215e12, 215e12, 0],
  );
  assert.equal(sitting.fuels.at(-1).fromFarm, true);
  const hen = planFuelTank({ capacity: 500e12, ship: 9 });
  assert.equal(hen.count, 50);
  assert.deepEqual(
    hen.fuels.map((f) => f.limit),
    [50e12, 150e12, 150e12, 150e12],
  );
  assert.equal(hen.total, 500e12);
});

test("the 100 T tank aims for seven missions while warning about its unbuffered fuel", () => {
  const plan = planFuelTank({ capacity: 100e12, activeEgg: 15 });
  assert.equal(plan.count, 7);
  assert.deepEqual(
    plan.fuels.map((f) => f.limit),
    [14e12, 43e12, 43e12, 0],
  );
  assert.equal(plan.roundingRisk, true);
  assert.equal(plan.total, 100e12);
  const html = fuelPlanHtml(plan, 15);
  assert.match(html, /7 missions/);
  assert.match(html, /Rounding may leave you short of the last mission/);
  assert.match(html, /No buffer/);
  assert.doesNotMatch(html, /allow 6|safe slider/);
});

test("nonrepresentable slider splits give fill targets without reducing the mission count", () => {
  const plan = planFuelTank({ capacity: 200e9, ship: 2, duration: "long" });
  assert.equal(plan.count, 3636);
  assert.equal(plan.manualFill, true);
  assert.ok(plan.fuels.reduce((n, f) => n + f.limit, 0) > plan.capacity);
  assert.equal(plan.total, plan.capacity);
  assert.match(fuelPlanHtml(plan), /stop each fill at its target/);
  assert.match(fuelPlanHtml(plan), /Fill target: 181,810,000,000 eggs/);
  const buffered = planFuelTank({ capacity: 500e12, virtue: true });
  assert.equal(buffered.roundingRisk, false);
  assert.equal(buffered.manualFill, false);
  assert.ok(buffered.fuels.every((f) => f.buffer > 0));
  assert.doesNotMatch(fuelPlanHtml(buffered), /fuel-plan-warning/);
});

test("direct fueling, unrelated eggs, small tanks and unknown inputs stay explicit", () => {
  const direct = planFuelTank({
    capacity: null,
    ship: 0,
    duration: "short",
    activeEgg: 4,
  });
  assert.equal(direct.unlimited, true);
  assert.equal(direct.total, 0);
  assert.equal(direct.fuels[0].limit, 0);
  const unrelated = planFuelTank({ capacity: 500e12, activeEgg: 19 });
  assert.equal(unrelated.count, 25);
  assert.ok(unrelated.fuels.every((f) => !f.fromFarm));
  assert.equal(planFuelTank({ capacity: 2e9 }).count, 0);
  for (const capacity of [null, undefined, NaN, Infinity, 0, -1, 0.5])
    assert.equal(planFuelTank({ capacity }), null);
  assert.equal(planFuelTank({ capacity: 500e12, ship: 99 }), null);
  assert.equal(planFuelTank({ capacity: 500e12, duration: "tutorial" }), null);
  const pov = planFuelTank({ capacity: 500e12, virtue: true, activeEgg: 52 });
  assert.equal(pov.count, 3);
  assert.equal(pov.exactMax, 3);
  assert.ok(pov.fuels.every((f) => f.egg >= 50));
});

test("every plan targets the mathematical maximum and keeps actual fill targets within capacity", () => {
  for (const s of FUEL_SHIPS)
    for (const d of s.durations)
      for (const virtue of [false, true])
        for (const capacity of TANK_CAPACITIES)
          for (const activeEgg of [
            null,
            ...d[virtue ? "virtue" : "normal"].map((f) => f.egg),
          ]) {
            const plan = planFuelTank({
              capacity,
              ship: s.id,
              duration: d.id,
              virtue,
              activeEgg,
            });
            if (plan.unlimited) continue;
            assert.ok(plan.total <= capacity && plan.free >= 0);
            for (const f of plan.fuels) {
              assert.equal(Number.isInteger(f.percent), true);
              assert.equal(f.limit, (capacity / 100) * f.percent);
              if (f.fromFarm) assert.equal(f.limit, 0);
              else if (plan.count) {
                assert.ok(f.target >= f.amount * plan.count);
                assert.ok(f.limit >= f.target);
                if (f.buffer > 0)
                  assert.ok(f.target - 0.25 >= f.amount * plan.count);
              }
            }
            const storedPerMission = plan.fuels
              .filter((f) => !f.fromFarm)
              .reduce((n, f) => n + f.amount, 0);
            assert.ok(plan.count * storedPerMission <= capacity);
            assert.ok((plan.count + 1) * storedPerMission > capacity);
            assert.equal(
              plan.roundingRisk,
              plan.count > 0 &&
                plan.fuels.some((f) => !f.fromFarm && f.buffer === 0),
            );
            if (!plan.manualFill)
              assert.ok(
                plan.fuels.reduce((n, f) => n + f.limit, 0) <= capacity,
              );
          }
});

test("voyage choices apply saved FTL research only to FTL ships", () => {
  assert.equal(voyageSeconds(10, "epic", 60), 138240);
  assert.equal(voyageSeconds(10, "short", 0), 172800);
  assert.equal(voyageSeconds(0, "short", 60), 1200);
  assert.equal(voyageSeconds(10, "epic", 100), 138240);
  assert.equal(voyageSeconds(99, "short"), null);
});

test("planner dialog defaults from the saved farm, recalculates controls and isolates PoV", async () => {
  const { window } = setupDom(readFileSync("src/page.html", "utf8"));
  try {
    const doc = window.document,
      el = (id) => doc.getElementById(id);
    const dialog = el("fuel-planner-dialog");
    const open = mountFuelPlanner(dialog);
    const profile = {
      epic: [{ id: "afx_mission_time", level: 60 }],
      fuelTanks: {
        normal: { capacity: 500e12 },
        virtue: {
          capacity: 100e12,
          fuels: [
            { egg: 51, amount: 4.2e12 },
            { egg: 52, amount: 16e12 },
          ],
        },
      },
    };
    open(profile, { eggId: 15 });
    assert.equal(dialog.open, true);
    assert.equal(el("fuel-plan-egg").value, "15");
    assert.equal(el("fuel-plan-capacity").value, String(500e12));
    assert.match(
      el("fuel-plan-duration").selectedOptions[0].textContent,
      /Extended · 1d 14h 24m/,
    );
    assert.match(el("fuel-plan-result").textContent, /35 missions/);
    assert.match(el("fuel-plan-result").textContent, /Fuel from farm/);
    const change = (id, value) => {
      el(id).value = value;
      el(id).dispatchEvent(new window.Event("change", { bubbles: true }));
    };
    change("fuel-plan-egg", "");
    assert.match(el("fuel-plan-result").textContent, /25 missions/);
    assert.match(
      el("fuel-plan-result").textContent,
      /Rounding may leave you short of the last mission/,
    );
    change("fuel-plan-ship", "9");
    assert.match(el("fuel-plan-result").textContent, /50 missions/);
    change("fuel-plan-duration", "long");
    assert.equal(
      el("fuel-plan-result").querySelectorAll(".fuel-plan-row").length,
      3,
    );
    change("fuel-plan-capacity", String(2e9));
    assert.match(el("fuel-plan-result").textContent, /too small/);
    doc.querySelector("[data-close-fuel-planner]").click();
    assert.equal(dialog.open, false);
    open(profile, { eggId: 54 });
    assert.match(el("fuel-plan-context").textContent, /^Virtue fuel/);
    assert.equal(el("fuel-plan-egg").value, "52");
    assert.equal(el("tank-direct-fuel").checked, true);
    assert.match(
      el("tank-direct-label").textContent,
      /Fuel Humility from farm/,
    );
    el("tank-direct-fuel").click();
    const table = el("tank-launches").querySelector("table");
    assert.equal(table.querySelectorAll("tbody tr").length, 11);
    const corvette = Array.from(table.querySelectorAll("tbody tr")).find(
      (row) => row.querySelector("th").textContent.includes("Corvette"),
    );
    assert.deepEqual(
      [...corvette.querySelectorAll("td")].map((c) => c.firstChild.textContent),
      ["800", "400", "228"],
    );
    assert.equal(
      corvette.querySelector(".tank-voyage-tip").textContent,
      "Gold & geodes",
    );
    assert.equal(
      corvette.querySelector("td:nth-child(2)").className,
      "tank-voyage-pick",
    );
    assert.equal(table.querySelector("caption a"), null);
    const henliner = table.querySelectorAll("tbody tr")[10];
    assert.deepEqual(
      [...henliner.querySelectorAll("td")].map((c) => c.textContent),
      ["0", "0", "0"],
    );
    assert.equal(doc.querySelector(".fuel-plan-settings").open, false);
    assert.equal(el("fuel-plan-capacity").value, String(100e12));
    assert.deepEqual(
      [...el("fuel-plan-egg").options].slice(1).map((o) => o.textContent),
      ["Curiosity", "Integrity", "Humility", "Resilience", "Kindness"],
    );
    dialog.close();
    profile.fuelTanks.virtue.fuels = [
      { egg: 50, amount: 1.58e12 },
      { egg: 51, amount: 38.3e12 },
      { egg: 53, amount: 761.5e6 },
      { egg: 54, amount: 4.86e9 },
    ];
    open(profile, { eggId: 54 });
    assert.equal(
      el("tank-direct-fuel").checked,
      false,
      "Remembers tank-only view",
    );
    el("tank-direct-fuel").click();
    const cell = (ship, voyage) =>
      el("tank-launches")
        .querySelectorAll("tbody tr")
        [ship].querySelectorAll("td")[voyage];
    assert.match(cell(0, 0).textContent, /Farm only/);
    assert.match(cell(0, 0).textContent, /5 M \/ launch/);
    assert.equal(cell(5, 0).firstChild.textContent, "7,660");
    assert.equal(
      cell(5, 0).querySelector("small").textContent,
      "20 B / launch",
    );
    assert.equal(cell(6, 0).firstChild.textContent, "7");
    assert.equal(cell(10, 0).textContent, "0");
    assert.equal(
      cell(9, 2).querySelector(".tank-voyage-tip").textContent,
      "Metronomes & geodes",
    );
    assert.ok(cell(9, 2).classList.contains("tank-zero"));
    dialog.close();
    open(profile, { eggId: 52 });
    assert.equal(el("tank-direct-fuel").checked, true);
    el("tank-direct-fuel").click();
    assert.equal(cell(5, 0).firstChild.textContent, "0");
    dialog.close();
    open(profile, { eggId: 1 });
    assert.equal(
      el("fuel-plan-ship").value,
      "9",
      "home choices survive a PoV visit",
    );
    assert.equal(
      el("fuel-plan-capacity").value,
      String(500e12),
      "reopening uses the saved tank size",
    );
    assert.doesNotMatch(el("fuel-plan-result").innerHTML, /NaN|undefined/);
    const tank = doc.createElement("div");
    tank.innerHTML = fuelTankHtml({ capacity: 500e12, total: 0, fuels: [] });
    assert.equal(
      tank
        .querySelector("[data-open-fuel-planner]")
        .getAttribute("aria-controls"),
      dialog.id,
    );
    assert.match(
      fuelPlanHtml(
        planFuelTank({
          capacity: 2e9,
          ship: 0,
          duration: "short",
          activeEgg: 4,
        }),
        4,
      ),
      /No tank needed/,
    );
    dialog.close();
    open(
      { epic: [], fuelTanks: { normal: { capacity: null } } },
      { eggId: 19 },
    );
    assert.equal(el("fuel-plan-capacity").value, "");
    assert.match(el("fuel-plan-result").textContent, /Choose your tank size/);
  } finally {
    await window.happyDOM.close();
  }
});

test("the tank button opens the planner through the dashboard controller", async () => {
  const { window } = setupDom(readFileSync("src/page.html", "utf8"));
  try {
    await import("../src/browser/app.js");
    const doc = window.document;
    const button = doc.querySelector("#farm-tank [data-open-fuel-planner]");
    assert.ok(button);
    button.click();
    const dialog = doc.getElementById("fuel-planner-dialog");
    assert.equal(dialog.open, true);
    assert.equal(
      doc.getElementById("fuel-plan-capacity").value,
      String(100e12),
    );
    assert.match(
      doc.getElementById("fuel-plan-result").textContent,
      /missions/,
    );
    doc.querySelector("[data-close-fuel-planner]").click();
    assert.equal(dialog.open, false);
  } finally {
    await window.happyDOM.close();
  }
});
