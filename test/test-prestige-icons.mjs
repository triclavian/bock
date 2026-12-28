import assert from "node:assert/strict";
import { test } from "node:test";
import { prestigePresets } from "../src/domain/prestige.js";
import { prestigeRecipe } from "../src/ui/preload.js";

test("prestige shows one icon per slot and one total per boost type", () => {
  for (const multi of [false, true]) {
    const presets = prestigePresets(5, multi);
    for (const key of ["double", "extraFeed", "budget"]) {
      const html = prestigeRecipe(presets[key]);
      assert.equal(html.match(/<img /g).length, 5);
      assert.equal(
        html.match(/alt="Boost Beacon"/g).length,
        key === "extraFeed" ? 1 : 2,
      );
    }
    assert.match(prestigeRecipe(presets.double), />100×<\/span>/);
    assert.match(prestigeRecipe(presets.budget), />20×<\/span>/);
    for (const pair of Object.values(prestigePresets(2, multi))) {
      assert.equal(prestigeRecipe(pair).match(/<img /g).length, 2);
    }
  }
});
