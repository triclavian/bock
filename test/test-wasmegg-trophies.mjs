import prices from "../src/data/enlightenment-prices.json" with { type: "json" };
import { rememberAcre } from "../src/tools/wasmegg.js";
import assert from "node:assert/strict";
import test from "node:test";
import { Window } from "happy-dom";
import { accountReport } from "../src/domain/account-report.js";
import { CATALOG } from "../src/domain/catalog.js";
import { COMPLETION_FACTS } from "../src/domain/completion.js";
import {
  wasmeggProgress,
  nahTarget,
  fedTarget,
  legacyNAH,
} from "../src/domain/wasmegg.js";
import { decodeBackup, field } from "../src/server/protocol.js";
import { profileView } from "../src/tools/profile.js";

const backup = (present = true) =>
  decodeBackup(
    Uint8Array.from(field(1, present ? field(15, []) : [])),
    "profile",
  );
const report = (b) => accountReport(b, [], {}, [], { trophies: null });
function mount(t) {
  const win = new Window();
  globalThis.document = win.document;
  t.after(() => {
    delete globalThis.document;
    win.close();
  });
  document.body.innerHTML = '<div id="report"></div>';
  return (selector) => document.querySelector(selector);
}

test("NAH and FED use max capacity, require all 19 records, and ignore extra slots", () => {
  assert.equal(legacyNAH, 19845000000);
  assert.equal(nahTarget, 20837250000);
  assert.equal(fedTarget, 14883750000);
  const b = backup();
  const check = () => wasmeggProgress(report(b));
  assert.equal(check().enlightenment.peak, null);
  assert.equal(check().full, 0);
  b.stats.peaks = Array(18).fill(fedTarget);
  assert.equal(check().full, 18);
  b.stats.peaks.push(legacyNAH - 1, 1e11, 1e11);
  assert.equal(check().legacy, false);
  b.stats.peaks[18] = legacyNAH;
  assert.equal(check().legacy, true);
  b.stats.peaks[18] = nahTarget - 1;
  assert.equal(check().legacy, true);
  assert.equal(check().full, 18);
  b.stats.peaks[18]++;
  assert.equal(check().full, 19);
  assert.equal(check().legacy, false);
  b.stats.peaks[5]--;
  assert.equal(check().full, 18);
});

test("Zero Legendary variants follow completed extended Henerprises and the last launched ship", () => {
  const b = backup();
  const check = () => wasmeggProgress(report(b));
  assert.equal(wasmeggProgress(report(backup(false))).zero, false);
  b.artifactsDb.lootGroups = [
    { ship: 9, durationType: 2, count: 99 },
    { ship: 9, durationType: 1, count: 6 },
    { ship: 10, durationType: 2, count: 30 },
  ];
  b.artifactsDb.allMissionProgress = [{ ship: 9, level: 7 }];
  assert.equal(check().zero, true);
  assert.equal(check().variant, "");
  b.artifactsDb.lootGroups[0].count++;
  assert.equal(check().variant, "100");
  b.artifactsDb.allMissionProgress[0].level = 8;
  assert.equal(check().variant, "7★");
  b.artifactsDb.allMissionProgress.push({ ship: 10, points: 1 });
  assert.equal(check().variant, "100");
});

test("Crafting and the official Diamond are independent of unofficial population badges", () => {
  const b = backup();
  b.game.eggMedalLevel = Array(19).fill(5);
  b.stats.peaks = Array(19).fill(1e10);
  b.artifacts = { craftingXp: 5070942999 };
  const progress = wasmeggProgress(report(b));
  assert.equal(progress.level, 29);
  assert.equal(progress.xpLeft, 1);
  assert.equal(progress.diamond, true);
  assert.equal(progress.enlightenment.met, false);
  b.artifacts.craftingXp++;
  assert.equal(wasmeggProgress(report(b)).level, 30);
  assert.equal(wasmeggProgress(report(b)).xpLeft, 0);
});

test("Only unique Home legendary tiers count, including both Ankhs", () => {
  const data = report(backup());
  const home = CATALOG.filter((a) => a.rarity === 3).map((a) => ({
    key: a.key,
    farm: "Home",
    quantity: 3,
  }));
  data.inventory = [...home, ...home];
  assert.equal(wasmeggProgress(data).distinct, 22);
  assert.deepEqual(wasmeggProgress(data).missing, []);
  data.inventory = data.inventory.map((a) =>
    a.key === "12:2:3" ? { ...a, farm: "Virtue" } : a,
  );
  assert.deepEqual(wasmeggProgress(data).missing, ["12:2:3"]);
  assert.equal(wasmeggProgress(data).zero, false);
});

test("Profile separates the community timeline from farm progress and rerenders on farm change", (t) => {
  const $ = mount(t);
  const b = backup();
  b.stats.peaks = [...Array(18).fill(fedTarget), legacyNAH];
  b.artifactsDb.allMissionProgress = COMPLETION_FACTS.ships.map((s) => ({
    ship: s.id,
    level: s.requirements.length,
  }));
  b.artifacts = { craftingXp: 1e12 };
  profileView(report(b));
  for (const code of ["NAH", "ACRE", "FED", "ASC", "ALC", "CL", "ZLC"]) {
    const art = $(`[data-badge="${code}"] .badge-art`);
    assert.equal(art.alt, code);
    assert.ok(art.src.includes(`/assets/trophy_${code}.webp?v=`));
  }
  assert.ok($('[data-badge="ASC"].held'));
  const order = () =>
    Array.from(
      document.querySelectorAll("[data-badge]"),
      (el) => el.dataset.badge,
    );
  assert.deepEqual(order(), ["NAH", "ASC", "CL", "ZLC", "ACRE", "FED", "ALC"]);
  assert.ok($('[data-badge="CL"].held'));
  assert.ok($('[data-badge="NAH"].legacy'));
  assert.equal($('[data-badge="FED"].held'), null);
  assert.ok($('[data-badge="FED"] .badge-art.locked'));
  assert.equal($('[data-badge="NAH"] .badge-art.locked'), null);
  $('[data-badge="ASC"]').click();
  assert.ok($("dialog[open] .badge-art:not(.locked)"));
  $("dialog[open] button").click();
  $("#badge-history").click();
  assert.match($("dialog").textContent, /Unofficial trophy history/);
  assert.match($("dialog").textContent, /Jul 2026/);
  assert.match($("dialog").textContent, /Legacy NAH/);
  $("dialog button").click();
  $('[data-badge="FED"]').click();
  assert.ok($("dialog[open] .badge-art.locked"));
  assert.match($("dialog[open] .badge-row").textContent, /Enlightenment/);
  assert.equal(document.querySelectorAll("dialog[open] .badge-row").length, 19);
  $("dialog[open] button").click();
  profileView(report(backup(false)));
  assert.equal($("#wasmegg .held"), null);
  assert.deepEqual(order(), ["NAH", "ACRE", "FED", "ASC", "ALC", "CL", "ZLC"]);
  assert.doesNotMatch($("#wasmegg").textContent, /NaN|undefined/);
});

test("ACRE requires every common level on the Enlightenment home farm and survives prestige locally", async (t) => {
  const $ = mount(t);
  const b = backup();
  const farm = {
    farmType: 3,
    eggType: 19,
    commonResearch: Object.entries(prices.research).map(([id, curve]) => ({
      id,
      level: curve.length,
    })),
  };
  b.farms = [farm];
  assert.equal(report(b).progress.acre.purchased, null);
  farm.farmType = 2;
  farm.eggType = 18;
  assert.equal(report(b).progress.acre.purchased, null);
  farm.eggType = 19;
  farm.commonResearch[0].level--;
  farm.commonResearch.push(
    { ...farm.commonResearch[1] },
    { id: "extra", level: 100 },
  );
  assert.deepEqual(report(b).progress.acre, { purchased: 2329, total: 2330 });
  profileView(report(b));
  assert.ok($('[data-badge="ACRE"] .locked'));
  farm.commonResearch[0].level++;
  const data = report(b);
  profileView(data);
  assert.ok($('[data-badge="ACRE"].held'));
  const old = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: document.defaultView.localStorage,
  });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, "localStorage", old);
    else delete globalThis.localStorage;
  });
  await rememberAcre(data.progress.acre, "first");
  b.farms = [];
  const after = report(b);
  after.progress.acre = await rememberAcre(after.progress.acre, "first");
  profileView(after);
  assert.ok($('[data-badge="ACRE"].held'));
  profileView({
    ...after,
    progress: {
      ...after.progress,
      acre: await rememberAcre(report(b).progress.acre, "second"),
    },
  });
  assert.ok($('[data-badge="ACRE"] .locked'));
});
