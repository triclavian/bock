import assert from "node:assert/strict";
import test from "node:test";
import { farmContext } from "../src/domain/farm.js";

test("Burrito IHR tiers stack with Easter without duplicate save bonuses", () => {
  const buffs = [1.01, 1.02, 1.03, 1.05].map((value) => ({
    dimension: 3,
    value,
  }));
  const ihr = (population, easter = 0, includeSave = false) =>
    farmContext({
      contracts: {
        colleggtibleMaxFarmSizeReached: [
          { eggId: "burrito", maxFarmSizeReached: population },
          { eggId: "easter", maxFarmSizeReached: easter },
        ],
        customEggInfo: includeSave
          ? [{ identifier: "burrito", name: "BURRITO", buffs }]
          : [],
      },
    }).collectibles[3];

  assert.equal(ihr(1e7 - 1), 1);
  assert.equal(ihr(1e7), 1.01);
  assert.equal(ihr(1e8), 1.02);
  assert.equal(ihr(1e9), 1.03);
  assert.equal(ihr(1e10), 1.05);
  assert.equal(ihr(1e10, 1e10, true), 1.05 * 1.05);
});
