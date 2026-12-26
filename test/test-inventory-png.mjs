import assert from "node:assert/strict";
import { test } from "node:test";
import { capturePng } from "./helpers/png.mjs";
import {
  exportStacks,
  openInventoryExport,
  catalog,
} from "../src/ui/inventory-export.js";

test("PNG export keeps 500 different stone arrangements and bounds larger collections by page", async (t) => {
  const files = capturePng(t);
  const doc = document;
  const keys = [...catalog.values()]
    .filter((a) => a.kind === "Stone")
    .map((a) => a.key);
  const items = [];
  arrangements: for (const a of keys)
    for (const b of keys)
      for (const c of keys) {
        if (items.length === 501) break arrangements;
        if (a <= b && b <= c)
          items.push({
            key: "23:3:3",
            farm: "Home",
            stones: [a, b, c],
            equipped: false,
            quantity: 1,
          });
      }
  assert.equal(exportStacks(items.slice(0, 500), 3, true).length, 500);
  assert.equal(exportStacks(items, 3, false)[0].quantity, 501);
  assert.equal(
    exportStacks(
      [items[1], { ...items[1], stones: items[1].stones.toReversed() }],
      3,
      true,
    )[0].quantity,
    2,
  );
  openInventoryExport(items, { name: "Farm name" });
  const name = doc.querySelector("#inventory-name");
  assert.equal(name.value, "Farm name");
  doc.querySelector(".completion-export-presets button:nth-child(2)").click();
  assert.equal(name.value, "Hen Solo");
  doc.querySelector(".completion-export-clear").click();
  assert.equal(name.value, "");
  assert.equal(doc.querySelector("#export-page").options.length, 2);
  doc.querySelector("#export-sockets").click();
  assert.equal(doc.querySelector("#export-page").options.length, 1);
  assert.match(doc.querySelector("small").textContent, /501 items · 1 stack/);

  doc.querySelector("#export-sockets").click();
  name.value = "Farm ei" + "0".repeat(16);
  const form = doc.querySelector("form");
  const save = () => form.onsubmit({ preventDefault() {} });
  await save();
  assert.equal(doc.querySelector("#export-page").selectedIndex, 1);
  assert.equal(doc.querySelector("dialog").open, true);
  await save();
  assert.equal(doc.querySelector("dialog")?.open ?? false, false);
  assert.deepEqual(
    files.map((f) => f.name),
    ["bock-home-inventory-1.png", "bock-home-inventory-2.png"],
  );
  for (const [i, file] of files.entries()) {
    assert.ok(file.width > 0 && file.height > 0);
    assert.ok(file.width <= 4096 && file.height <= 4096);
    assert.ok(file.width * file.height <= 6e6);
    assert.equal(
      file.canvas.width * file.canvas.height,
      0,
      "release the bitmap",
    );
    assert.ok(file.labels.includes("Farm"));
    assert.doesNotMatch(file.labels.join(" "), /EI\d{16}/i);
    assert.equal(
      file.labels.filter((x) => x === "×1").length,
      i === 0 ? 500 : 1,
    );
    assert.ok(file.labels.some((x) => x.includes(`Part ${i + 1} of 2`)));
  }
});
