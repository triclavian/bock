import test from "node:test";
import assert from "node:assert/strict";
import { bootPage } from "./helpers/page.mjs";

test("/tools/links shows external resources without an Egg ID", async (t) => {
  const win = await bootPage("/tools/links");
  t.after(() => win.close());
  const doc = win.document;

  assert.equal(doc.getElementById("title").textContent, "Links");
  assert.equal(doc.getElementById("load").hidden, true);
  assert.equal(doc.getElementById("change").hidden, true);

  const report = doc.getElementById("report");
  const links = [...report.querySelectorAll("a[href]")];
  assert.ok(links.length > 0);
  for (const a of links) {
    assert.equal(a.protocol, "https:");
    assert.equal(a.getAttribute("target"), "_blank");
    assert.equal(a.getAttribute("rel"), "noopener noreferrer");
  }
});

test("Links is reachable from desktop and mobile navigation on all three sites", async (t) => {
  for (const path of ["/", "/guides", "/tools/links"]) {
    const win = await bootPage(path);
    t.after(() => win.close());
    const doc = win.document;
    for (const menu of ["#tools-menu", "#site-drawer"]) {
      assert.ok(
        doc.querySelector(menu + ' a[href="/tools/links"]'),
        path + " " + menu,
      );
    }
  }
});
