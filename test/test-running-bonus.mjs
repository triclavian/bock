import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { demoProfile } from "../src/domain/engine.js";
import { normalize } from "../src/domain/profile.js";
import { state } from "../src/browser/state.js";
import { setupDom } from "./helpers/dom.mjs";

const epic = [{ id: "epic_multiplier", level: 7 }];
const common = [
  { id: "coordinated_clucking", level: 3 },
  { id: "motivational_clucking", level: 1 },
  { id: "enlightened_chickens", level: 2 },
];
test("profile uses current farm research with snake case saves", () => {
  assert.equal(
    normalize({
      artifacts_db: {},
      game: { epic_research: epic, current_farm: 1 },
      farms: [{ egg_type: 1 }, { egg_type: 19, common_research: common }],
    }).rcb,
    24.1,
  );
  assert.equal(demoProfile().rcb, 540);
});
test("optimizer follows selected research, including fractional levels and blank overrides", async () => {
  const { window } = setupDom(readFileSync("src/page.html", "utf8"));
  try {
    const { setProfile, selectGoal } = await import("../src/browser/app.js");
    const p = demoProfile();
    p.epic = epic;
    p.farms[1].commonResearch = common;
    setProfile(p);
    const input = window.document.getElementById("rcb");
    const select = window.document.getElementById("farm-select");
    select.value = String(p.farms[1].index);
    select.onchange();
    assert.equal(input.value, "24.1");
    assert.equal(state.params.rcb, 24.1);
    selectGoal("prestige");
    assert.equal(state.params.rcb, 354);
    assert.equal(input.value, "354");
    input.value = "10";
    input.onchange();
    assert.equal(state.params.rcb, 10);
    selectGoal("wealth");
    assert.equal(state.params.rcb, 10);
    input.value = "";
    input.onchange();
    assert.equal(state.params.rcb, 24.1);
    select.value = String(p.farms[0].index);
    select.onchange();
    assert.equal(state.params.rcb, 354);
  } finally {
    await window.happyDOM.close();
  }
});
