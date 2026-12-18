import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { shiftBudget, shiftCost } from "../src/domain/pov.js";
import {
  mountShiftBudget,
  shiftBudgetHtml,
  shiftBudgetTicks,
} from "../src/ui/shift-budget.js";
import { setupDom } from "./helpers/dom.mjs";

test("shift budget spends the falling balance and stops before an unaffordable shift", () => {
  for (const [se, count] of [
    [0, 0],
    [1e11, 0],
    [1e15, 120],
    [6.806e16, 6],
    [1e100, 0],
    [1e300, 0],
    [1e16, 600],
  ]) {
    const plan = shiftBudget(se, count);
    let balance = se;
    for (const [i, point] of plan.points.entries()) {
      assert.equal(point.step, i + 1);
      assert.equal(point.totalShifts, count + i + 1);
      assert.equal(point.before, balance);
      assert.equal(point.cost, shiftCost(balance, count + i));
      if (point.affordable) {
        assert.ok(point.cost <= balance);
        assert.equal(point.after, balance - point.cost);
        balance = point.after;
      } else {
        assert.ok(point.cost > balance);
        assert.equal(i, plan.points.length - 1);
        assert.equal(
          point.after,
          balance,
          "do not pay for an unaffordable shift",
        );
      }
    }
    assert.equal(plan.remaining, balance);
    assert.ok(plan.points.length <= 526);
  }
  const plan = shiftBudget(1e15, 120);
  assert.equal(plan.affordable, 130);
  assert.ok(plan.remaining > 0, "unaffordable does not mean zero balance");
  assert.equal(plan.points[1].cost, shiftCost(plan.points[0].after, 121));
  assert.notEqual(plan.points[1].cost, shiftCost(plan.se, 121));
});

test("invalid inputs stay unavailable rather than inventing a shift count", () => {
  for (const args of [
    [Infinity, 0],
    [NaN, 0],
    [-1, 0],
    [1e15, null],
    [1e15, -1],
    [1e15, 1.2],
  ]) {
    assert.equal(shiftBudget(...args), null);
  }
});

test("shift modal opens on demand, inspects shifts and refreshes from the selected profile", async () => {
  const { window } = setupDom(await readFile("src/page.html", "utf8"));
  const dialog = window.document.getElementById("shift-budget-dialog");
  let opened = 0,
    closed = 0;
  dialog.showModal = () => {
    opened++;
    dialog.setAttribute("open", "");
  };
  dialog.close = () => {
    closed++;
    dialog.removeAttribute("open");
  };
  const open = mountShiftBudget(dialog);
  assert.equal(dialog.querySelector("#shift-budget-content").innerHTML, "");
  assert.equal(dialog.hasAttribute("open"), false);
  open({ se: 1e15, virtue: { shiftCount: 120 } });
  assert.equal(opened, 1);
  assert.match(dialog.textContent, /250Maximum shifts/);
  assert.doesNotMatch(dialog.textContent, /Left at the limit|\baffordable\b/);
  assert.match(dialog.textContent, /Total shifts/);
  assert.deepEqual(
    [...dialog.querySelectorAll(".shift-x-tick")].map((t) =>
      Number(t.textContent),
    ),
    [125, 150, 175, 200, 225, 250],
  );
  assert.match(dialog.textContent, /Assumes no SE are added/);
  assert.equal(
    dialog.querySelector("#shift-budget-selected").textContent,
    "121",
  );
  assert.equal(
    dialog.querySelector("#shift-budget-lifetime").textContent,
    "+1 from now",
  );
  const range = dialog.querySelector("input[type=range]");
  assert.equal(range.min, "121");
  assert.equal(range.max, "251");
  const svg = dialog.querySelector("svg");
  const path = svg.querySelector(".shift-line");
  range.value = "251";
  range.dispatchEvent(new window.Event("input"));
  assert.equal(
    dialog.querySelector("#shift-budget-after-label").textContent,
    "Not enough SE",
  );
  assert.equal(
    dialog.querySelector("#shift-budget-percent").textContent,
    "762.4%",
  );
  assert.equal(
    svg.querySelector(".shift-selected-point").getAttribute("cy"),
    "18",
  );
  assert.equal(
    svg.querySelector(".shift-line"),
    path,
    "inspection does not redraw the chart",
  );
  svg.getBoundingClientRect = () => ({ left: 0, width: 720 });
  svg.dispatchEvent(new window.PointerEvent("pointermove", { clientX: 46 }));
  assert.equal(range.value, "121");
  svg.dispatchEvent(new window.PointerEvent("pointerdown", { clientX: 702 }));
  assert.equal(range.value, "251");
  dialog.querySelector("[data-close-shifts]").click();
  assert.equal(closed, 1);
  open({ se: 0, virtue: { shift_count: 10 } });
  assert.equal(opened, 2);
  assert.match(dialog.textContent, /10Maximum shifts/);
  assert.equal(dialog.querySelector("input[type=range]").disabled, true);
  assert.equal(dialog.querySelector("#shift-budget-percent").textContent, "—");
  open({ se: 1e15, virtue: {} });
  assert.equal(opened, 2, "unknown count cannot open a made-up forecast");
});

test("zero and large budgets produce finite chart coordinates and honest milestones", () => {
  for (const se of [0, 1e11, 1e15, 1e100]) {
    const html = shiftBudgetHtml(shiftBudget(se, 0));
    assert.doesNotMatch(html, /NaN|Infinity|undefined/);
    assert.match(html, /100%\+/);
    assert.match(html, /50% SE left/);
  }
});

test("total-shift axis uses clean intervals for short and long forecasts", () => {
  for (const [se, count, interval] of [
    [1e15, 120, 25],
    [6.806e16, 6, 50],
    [1e100, 0, 100],
  ]) {
    const plan = shiftBudget(se, count);
    const ticks = shiftBudgetTicks(plan);
    assert.ok(ticks.length >= 2 && ticks.length <= 7);
    for (const [i, n] of ticks.entries()) {
      assert.equal(n % interval, 0);
      assert.ok(n >= count + 1 && n <= count + plan.points.length);
      if (i) assert.equal(n - ticks[i - 1], interval);
    }
    const html = shiftBudgetHtml(plan);
    assert.match(
      html,
      new RegExp(
        "Shift " +
          plan.points.find((p) => p.affordable && p.after <= se / 2)
            .totalShifts,
      ),
    );
  }
  assert.deepEqual(shiftBudgetTicks(shiftBudget(0, 120)), [121]);
});
