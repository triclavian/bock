import assert from "node:assert/strict";
import { test } from "node:test";
import { prestigePresets } from "../src/domain/prestige.js";
import { prestigeRecipe } from "../src/ui/preload.js";

test("prestige shows one icon per slot and one total per boost type", () => {
  for (const multi of [false, true]) {
    const free = prestigePresets(2, multi);
    const pro = prestigePresets(5, multi);
    for (const [key, combo] of Object.entries(pro)) {
      const html = prestigeRecipe(combo);
      assert.equal(html.match(/<img /g).length, key in free ? 2 : 5);
    }
    assert.equal(
      prestigeRecipe(pro.double).match(/alt="Boost Beacon"/g).length,
      2,
    );
    assert.equal(
      prestigeRecipe(pro.extraFeed).match(/alt="Boost Beacon"/g).length,
      1,
    );
    assert.match(prestigeRecipe(pro.double), />100×<\/span>/);
    assert.match(prestigeRecipe(pro.budget), />20×<\/span>/);
    assert.match(prestigeRecipe(pro.singleBudget), />10×<\/span>/);
    assert.equal(
      prestigeRecipe(pro.singleBudget).match(/boost_beacon_purple/g).length,
      1,
    );
    for (const pair of Object.values(free)) {
      assert.equal(prestigeRecipe(pair).match(/<img /g).length, 2);
    }
  }
  const preload = prestigePresets(5, false);
  assert.equal(
    prestigeRecipe(preload.triple).match(/boost_beacon_orange/g).length,
    3,
  );
  assert.match(prestigeRecipe(preload.triple), />150×<\/span>/);
  assert.equal(
    prestigeRecipe(preload.tripleBudget).match(/boost_beacon_purple/g).length,
    3,
  );
  assert.match(prestigeRecipe(preload.tripleBudget), />30×<\/span>/);
  assert.equal(
    prestigeRecipe(preload.miniBeacon).match(/boost_beacon_blue/g).length,
    3,
  );
  assert.match(prestigeRecipe(preload.miniBeacon), />6×<\/span>/);
  assert.match(prestigeRecipe(preload.smallSoul), /soul_beacon_purple/);
  assert.match(prestigeRecipe(preload.starterPreload), /jimbos_purple/);
  assert.match(prestigeRecipe(preload.starterPreload), /soul_beacon_purple/);
  const multi = prestigePresets(5, true);
  assert.match(prestigeRecipe(multi.starterMulti), /tachyon_prism_purple/);
  assert.match(prestigeRecipe(multi.starterMulti), /soul_beacon_purple/);
});
