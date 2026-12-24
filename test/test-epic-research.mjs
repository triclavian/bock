import assert from "node:assert/strict";
import test from "node:test";
import { Window } from "happy-dom";
import { researchCost } from "../src/domain/epic-research.js";
import { COMPLETION_FACTS } from "../src/domain/completion.js";
import { mountResearch } from "../src/tools/epic-research.js";

const fresh = COMPLETION_FACTS.epic.map((r) => ({ ...r, level: 0 }));
const ftl = fresh.find((r) => r.id === "afx_mission_time");
test("all 22 epic upgrades, with each GE discount rounded separately", () => {
  const total = (sale) =>
    fresh.reduce((sum, r) => sum + researchCost(r, r.max, sale), 0);
  assert.equal(total(false), 16672479);
  assert.equal(total(true), 10837387);
  assert.equal(researchCost({ ...ftl, level: 59 }, 60, false), 200000);
  assert.equal(researchCost({ ...ftl, level: 60 }, 60, false), 0);
  assert.equal(researchCost({ ...ftl, level: 1 }, 3, false), 8305 + 11610);
  assert.equal(researchCost({ ...ftl, level: 1 }, 3, true), 5399 + 7547);
});

test("saved levels, partial targets, sale and GE shortfall stay in sync", (t) => {
  const win = new Window();
  t.after(() => win.close());
  const root = win.document.body;
  const get = (s) => root.querySelector(s);
  const value = (id) => get("#research-" + id).textContent;
  const amount = (n) => n.toLocaleString() + " GE";
  const rows = [
    { ...fresh[0], level: 14 },
    { ...ftl, level: 1 },
    { ...fresh[1], level: 20 },
  ];
  mountResearch(root, rows, 400);
  assert.equal(root.querySelectorAll("input").length, 2);
  assert.match(get("details").textContent, /Epic Hatchery/);
  assert.equal(value("total"), amount(6145471));
  assert.equal(value("selected"), amount(0));
  const target = get('[aria-label="FTL Drive Upgrades target level"]');
  assert.equal(target.options[0].value, "2");
  target.value = "3";
  target.dispatchEvent(new win.Event("change"));
  assert.equal(value("selected"), amount(19915));
  get("input").click();
  assert.equal(value("save"), amount(20015));
  get("#research-sale").click();
  assert.equal(value("selected"), amount(13271));
  assert.equal(value("save"), amount(12871));
  get('[aria-label="FTL Drive Upgrades"]').click();
  assert.equal(value("save"), amount(0));
  get("#research-clear").click();
  assert.equal(value("selected"), amount(0));
  assert.equal(target.value, "60");
  get("#research-all").click();
  assert.equal(value("selected"), value("total"));
  assert.equal(rows[1].level, 1);
  mountResearch(root, rows, null);
  get("input").click();
  assert.equal(value("selected"), amount(500));
  assert.equal(value("save"), "—");
  mountResearch(root, [{ ...ftl, level: 60 }], 0);
  assert.equal(get("input"), null);
  assert.match(root.textContent, /1 \/ 1 maxed/);
});

test("refresh reprices pending targets and drops purchases already made", (t) => {
  const win = new Window();
  t.after(() => win.close());
  const root = win.document.body;
  const get = (s) => root.querySelector(s);
  const plan = mountResearch(root, [{ ...ftl, level: 1 }], 1000);
  get("select").value = "3";
  get("select").dispatchEvent(new win.Event("change"));
  get("#research-sale").click();
  const refreshed = mountResearch(root, [{ ...ftl, level: 2 }], 2000, plan);
  assert.equal(get("select").value, "3");
  assert.equal(
    get("#research-save").textContent,
    (5547).toLocaleString() + " GE",
  );
  assert.equal(
    get("input").getAttribute("aria-describedby"),
    get(".research-choice b").id,
  );
  mountResearch(root, [{ ...ftl, level: 3 }], 0, refreshed);
  assert.equal(get("input").checked, false);
  assert.equal(get("#research-selected").textContent, "0 GE");
  mountResearch(root, [ftl], 0);
  assert.equal(get("#research-sale").getAttribute("aria-pressed"), "false");
});
