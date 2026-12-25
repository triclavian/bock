import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { progressCsv } from "../src/browser/progress-export.js";
import { setupDom } from "./helpers/dom.mjs";

test("CSV uses raw numbers, UTC times, blank unknowns and useful extra fields", () => {
  const csv = progressCsv([
    {
      t: 100,
      eb: 1.23456789e30,
      se: 123456789,
      pe: 0,
      teTotal: 5,
      povShifts: 42,
      te: [1, 2, null, 0, 2],
      completion: 12.34,
      geSpent: Infinity,
    },
    { t: null },
  ]);
  assert.ok(csv.startsWith("\ufeff"));
  const lines = csv.slice(1).trimEnd().split("\r\n");
  assert.equal(lines.length, 2);
  const headers = lines[0].split(",").map((s) => JSON.parse(s));
  const values = lines[1].split(",").map((s) => JSON.parse(s));
  const row = Object.fromEntries(headers.map((h, i) => [h, values[i]]));
  assert.equal(row.saved_at_utc, "1970-01-01T00:01:40.000Z");
  assert.equal(row.earnings_bonus_percent, "1.23456789e+30");
  assert.equal(row.soul_eggs, "123456789");
  assert.equal(row.prophecy_eggs, "0");
  assert.equal(row.pov_shifts, "42");
  assert.equal(row.truth_eggs_integrity, "2");
  assert.equal(row.truth_eggs_humility, "");
  assert.equal(row.golden_eggs, "");
  assert.equal(row.lifetime_golden_eggs_spent, "");
  assert.doesNotMatch(csv, /Infinity|NaN|undefined/);
  assert.equal(progressCsv([]).split("\r\n").length, 2);
});

test("shipped export downloads the selected range beyond pagination with no requests", async () => {
  const { window } = setupDom(
    readFileSync("src/page.html", "utf8"),
    new Map(),
    "https://example.test/",
    false,
  );
  let blob,
    filename,
    requests = 0,
    revoked;
  const timers = [];
  window.fetch = async () => {
    requests++;
    throw Error("Export must stay local");
  };
  window.URL.createObjectURL = (value) => {
    blob = value;
    return "blob:csv-test";
  };
  window.URL.revokeObjectURL = (url) => {
    revoked = url;
  };
  window.HTMLAnchorElement.prototype.click = function () {
    filename = this.download;
  };
  window.setTimeout = (fn) => {
    timers.push(fn);
    return 0;
  };
  try {
    window.eval(readFileSync("build/browser.js", "utf8"));
    const $ = (id) => window.document.getElementById(id);
    $("tab-progress").click();
    assert.equal($("progress-table").querySelectorAll("tbody tr").length, 25);
    const advice = $("progress-advice");
    assert.equal(advice.hidden, false);
    advice.open = true;
    advice.dispatchEvent(new window.Event("toggle"));
    const prompt = $("progress-advice-text").value;
    assert.match(
      prompt,
      /Sample profile[\s\S]*Soul Eggs \(SE\):[\s\S]*Home artifacts/,
    );
    assert.doesNotMatch(prompt, /\bEI\d{16}\b/);
    assert.match(
      prompt,
      /Pro Permit[\s\S]*Fuel tank upgrade level: 3[\s\S]*100 T eggs/,
    );
    assert.match(
      prompt,
      /Ships[\s\S]*Henerprise: \d+ stars[\s\S]*Epic Research/,
    );
    assert.match(prompt, /Truth Eggs \(TE\): [1-9]\d*/);
    assert.match(prompt, /Path of Virtue[\s\S]*Locked TE by virtue:/);
    assert.doesNotMatch(prompt, /Game completion|Over \d+ days/);
    let copied;
    Object.defineProperty(window.navigator, "clipboard", {
      value: {
        writeText: async (value) => {
          copied = value;
        },
      },
    });
    $("progress-advice-copy").click();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(copied, prompt);
    assert.equal($("progress-advice-status").textContent, "Copied");
    $("progress-export").click();
    const all = await blob.text();
    assert.ok(
      all.split("\r\n").length > 27,
      "export includes observations beyond the first 25 rows",
    );
    assert.equal(filename, "bock-progress-demo-6M.csv");
    timers.forEach((fn) => fn());
    assert.equal(revoked, "blob:csv-test");
    assert.equal(window.document.querySelectorAll("a[download]").length, 0);
    $("progress-range").querySelector('[data-range="1M"]').click();
    $("progress-export").click();
    const month = await blob.text();
    assert.ok(month.length < all.length);
    assert.equal(filename, "bock-progress-demo-1M.csv");
    for (const row of month.slice(1).trimEnd().split("\r\n").slice(1)) {
      const date = JSON.parse(row.split(",")[0]);
      assert.ok(Date.parse(date) >= Date.now() - 31 * 86400 * 1000 - 1000);
    }
    const hero = $("progress-hero-chart").firstElementChild;
    const cards = [...$("progress-rail").children];
    assert.deepEqual(
      [...$("progress-table-filter").children].map((b) => b.textContent),
      ["All", "Daily", "Prestiges", "Milestones"],
    );
    $("progress-table-filter").querySelector('[data-filter="daily"]').click();
    const dates = [...$("progress-table").querySelectorAll("tbody tr")].map(
      (r) => r.querySelector(".when b").textContent,
    );
    assert.equal(new Set(dates).size, dates.length, "one row per calendar day");
    assert.equal($("progress-hero-chart").firstElementChild, hero);
    assert.deepEqual([...$("progress-rail").children], cards);
    assert.ok($("progress-table").textContent.includes("PoV shifts"));
    $("progress-export").click();
    assert.equal(
      await blob.text(),
      month,
      "Daily is a display filter; CSV keeps all range observations",
    );
    $("progress-table-filter")
      .querySelector('[data-filter="prestige"]')
      .click();
    $("progress-export").click();
    assert.equal(
      await blob.text(),
      month,
      "row filters don't omit saved observations from a range export",
    );
    assert.equal(requests, 0);
  } finally {
    await window.happyDOM.close();
  }
});

test("connected exports omit Egg IDs and a failed refresh clears the previous chart controls", async (t) => {
  const { progressDemo } = await import("../src/domain/progress-demo.js");
  const eid = "EI" + "0".repeat(16);
  const { window } = setupDom(
    readFileSync("src/page.html", "utf8"),
    new Map([["egg-forge-eid", eid]]),
    "https://example.test/?tab=progress",
    false,
  );
  t.after(() => window.happyDOM.close());
  const $ = (id) => window.document.getElementById(id);
  let filename,
    fail = false;
  window.fetch = async (url) => {
    if (url === "/api/progress") {
      if (fail) throw Error("History unavailable");
      return {
        ok: true,
        json: async () => ({ snapshots: progressDemo().slice(-5) }),
      };
    }
    return {
      ok: true,
      json: async () => ({
        userName: "Example",
        game: { epicResearch: [] },
        farms: [],
        artifactsDb: { inventoryItems: [] },
        tracking: { enabled: true, available: true },
      }),
    };
  };
  window.URL.createObjectURL = () => "blob:local";
  window.HTMLAnchorElement.prototype.click = function () {
    filename = this.download;
  };
  window.eval(readFileSync("build/browser.js", "utf8"));
  await new Promise(setImmediate);
  $("progress-export").click();
  assert.equal(filename, "bock-progress-6M.csv");
  assert.ok($("progress-coverage").textContent);
  fail = true;
  $("refresh-btn").click();
  await new Promise(setImmediate);
  assert.equal($("progress-empty").textContent, "History unavailable");
  assert.equal($("progress-coverage").textContent, "");
  assert.equal($("progress-range").children.length, 0);
  assert.equal($("progress-export").disabled, true);
});
