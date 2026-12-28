import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { bootPage } from "./helpers/page.mjs";

test("/tools/links renders Wasmegg (CarpetSage) history, main tools, communities, and wiki/resources without an Egg ID", async (t) => {
  const win = await bootPage("/tools/links");
  t.after(() => win.close());
  const doc = win.document;

  assert.equal(doc.getElementById("title").textContent, "Links");
  assert.equal(doc.getElementById("load").hidden, true);
  assert.equal(doc.getElementById("change").hidden, true);

  const report = doc.getElementById("report");
  const text = report.textContent;
  assert.match(text, /Wasmegg \(CarpetSage\)/);
  assert.match(text, /mk2/);
  assert.match(text, /CarpetSage/);
  assert.match(text, /r\/EggsInc/);
  assert.match(text, /Egg, Inc\. Discord/);
  assert.match(text, /Cluckingham Palace/);
  assert.match(text, /Egg, Inc\. Wiki/);
  assert.match(text, /Laser’s Path of Virtue Guide/);

  const links = [...report.querySelectorAll("a[href]")];
  assert.ok(links.length >= 25);
  const hrefs = new Set(links.map((a) => a.getAttribute("href")));
  for (const required of [
    "https://wasmegg-carpet.netlify.app/",
    "https://eicoop-carpet.netlify.app/",
    "https://wasmegg-carpet.netlify.app/smart-assistant/",
    "https://wasmegg-carpet.netlify.app/rockets-tracker/",
    "https://wasmegg-carpet.netlify.app/artifact-explorer/",
    "https://wasmegg-carpet.netlify.app/artifact-sandbox/",
    "https://wasmegg-carpet.netlify.app/virtue-companion/",
    "https://wasmegg-carpet.netlify.app/ascension-planner/",
    "https://wasmegg-carpet.netlify.app/enlightenment/",
    "https://wasmegg-carpet.netlify.app/enl-planner/",
    "https://www.reddit.com/r/EggsInc/",
    "https://discord.gg/egginc",
    "https://discord.gg/cluckinghampalace",
    "https://egg-inc.fandom.com/wiki/Egg,_Inc.",
    "https://www.reddit.com/r/EggsInc/comments/1wjxcax/knowledge_transfer_lasers_virtue_guide_to_50/",
  ]) {
    assert.ok(hrefs.has(required), `Missing expected link: ${required}`);
  }
  for (const a of links) {
    assert.equal(a.getAttribute("target"), "_blank");
    assert.equal(a.getAttribute("rel"), "noopener noreferrer");
  }
});

test("Links appears as the last tool in navigation across /, /guides, and /tools/links", async (t) => {
  for (const path of ["/", "/guides", "/tools/links"]) {
    const win = await bootPage(path);
    t.after(() => win.close());
    const doc = win.document;
    const menuItems = [
      ...doc.querySelectorAll('#tools-menu [role="menuitem"]'),
    ];
    assert.equal(menuItems.at(-1)?.textContent.trim(), "Links", path);
    assert.equal(menuItems.at(-1)?.getAttribute("href"), "/tools/links", path);
    const drawerLinks = [
      ...doc.querySelectorAll(
        "#site-drawer .site-drawer-group:last-of-type .site-drawer-link",
      ),
    ];
    assert.equal(drawerLinks.at(-1)?.textContent.trim(), "Links", path);
    assert.equal(
      drawerLinks.at(-1)?.getAttribute("href"),
      "/tools/links",
      path,
    );
  }
});

test("mobile teammate artifact cards use container-query width and equal-width sizing", async () => {
  const css = await readFile("src/styles/coop-members.css", "utf8");
  assert.match(
    css,
    /\.coop-members \.member-table-scroll\s*\{[^}]*container-type:\s*inline-size/,
  );
  assert.match(css, /\.coop-members \.member-loadout\s*\{[^}]*width:\s*100cqi/);
  assert.match(
    css,
    /\.coop-members \.member-loadout \.artifact\s*\{[^}]*width:\s*100%;[^}]*min-width:\s*0;[^}]*box-sizing:\s*border-box/,
  );
});
