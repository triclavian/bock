import assert from "node:assert/strict";
import { test } from "node:test";
import { demoProfile } from "../src/domain/engine.js";
import { normalize } from "../src/domain/profile.js";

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
