import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { setupDom } from "./helpers/dom.mjs";

test("metric selection keeps tiles and unaffected charts; date changes redraw only sparklines", async () => {
  const { window } = setupDom(
    readFileSync("src/page.html", "utf8"),
    new Map(),
    "https://example.test/",
    false,
  );
  window.fetch = async () => {
    throw Error("Demo should stay local");
  };
  try {
    window.eval(readFileSync("build/browser.js", "utf8"));
    const $ = (id) => window.document.getElementById(id);
    $("tab-progress").click();
    const tiles = [...$("progress-rail").children];
    const sparks = tiles.map((tile) => tile.querySelector("svg"));
    const secondary = ["rar", "te", "ge"].map(
      (key) => $("progress-" + key + "-chart").firstElementChild,
    );
    const history = $("progress-table").firstElementChild;
    tiles[1].focus();
    tiles[1].click();
    assert.equal(window.document.activeElement, tiles[1]);
    tiles.forEach((tile, i) => {
      assert.equal($("progress-rail").children[i], tile);
      assert.equal(tile.querySelector("svg"), sparks[i]);
      assert.equal(tile.getAttribute("aria-pressed"), String(i === 1));
    });
    secondary.forEach((chart, i) =>
      assert.equal(
        chart,
        $("progress-" + ["rar", "te", "ge"][i] + "-chart").firstElementChild,
      ),
    );
    assert.equal($("progress-table").firstElementChild, history);
    const hero = $("progress-hero-chart").firstElementChild;
    tiles[1].click();
    assert.equal(
      $("progress-hero-chart").firstElementChild,
      hero,
      "reselecting the same metric does nothing",
    );
    $("progress-range").querySelector('[data-range="1M"]').click();
    tiles.forEach((tile, i) => {
      assert.equal(
        $("progress-rail").children[i],
        tile,
        "date changes keep card shells",
      );
      assert.notEqual(
        tile.querySelector("svg"),
        sparks[i],
        "date changes redraw each line",
      );
    });
    const afterRange = tiles.map((tile) => tile.querySelector("svg"));
    tiles[6].click();
    const rarity = $("progress-hero").querySelector('[data-rarity="epic"]');
    assert.ok(rarity);
    rarity.click();
    tiles.forEach((tile, i) => {
      assert.equal($("progress-rail").children[i], tile);
      if (i !== 6) assert.equal(tile.querySelector("svg"), afterRange[i]);
    });
    assert.notEqual(tiles[6].querySelector("svg"), afterRange[6]);
  } finally {
    await window.happyDOM.close();
  }
});
