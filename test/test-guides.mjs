import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { assetName } from "../src/asset-name.js";
import { bootPage } from "./helpers/page.mjs";
import {
  diamondEstimate,
  diamondDefaults,
  formatDiamondEB,
} from "../src/guides/diamond.js";
import worker from "../build/worker.js";
import {
  CATEGORIES,
  GUIDES,
  GUIDE_SLUGS,
  GUIDE_ALIASES,
  epicChecklist,
  BOOST_COMBOS,
} from "../src/guides/content/index.js";

const ASSETS = JSON.parse(
  readFileSync(new URL("../src/data/assets.json", import.meta.url), "utf8"),
);

function collectIcons() {
  const icons = new Set();
  for (const c of CATEGORIES) icons.add(c.icon);
  for (const t of epicChecklist()) {
    for (const i of t.items) icons.add(i.icon);
  }
  for (const group of Object.values(BOOST_COMBOS)) {
    for (const permit of Object.values(group)) {
      for (const row of permit) {
        for (const item of row.items) icons.add(item.icon);
      }
    }
  }
  for (const g of GUIDES) {
    icons.add(g.icon);
    for (const s of g.sections) {
      if (s.icon) icons.add(s.icon);
      for (const b of s.blocks) {
        if (b.items) {
          for (const it of b.items) {
            if (it.icon) icons.add(it.icon);
            for (const node of it.nodes || []) icons.add(node.icon);
          }
        }
        if (b.stages) {
          for (const st of b.stages) if (st.icon) icons.add(st.icon);
        }
        if (b.eggs) {
          for (const e of b.eggs) if (e.icon) icons.add(e.icon);
        }
        if (b.shortShips) {
          for (const sh of b.shortShips) if (sh.icon) icons.add(sh.icon);
        }
        if (b.finalShip?.icon) icons.add(b.finalShip.icon);
        if (b.nodes) {
          for (const n of b.nodes) if (n.icon) icons.add(n.icon);
        }
        if (b.rows) {
          for (const r of b.rows) {
            if (r.items) {
              for (const it of r.items) if (it.icon) icons.add(it.icon);
            }
          }
        }
      }
    }
  }
  return icons;
}

test("all icons referenced by guides exist in bundled assets.json", () => {
  const icons = collectIcons();
  assert.ok(icons.size >= 30, "guides should use rich bundled game icons");
  for (const file of icons) {
    assert.ok(
      Object.hasOwn(ASSETS, assetName(file)),
      `Missing bundled asset in src/data/assets.json: ${file}`,
    );
  }
});

test("worker serves /guides routes with strict CSP and ETag, and 404s unknown slugs", async () => {
  for (const path of [
    "/guides",
    "/guides/",
    ...GUIDE_SLUGS.map((s) => `/guides/${s}`),
  ]) {
    const res = await worker.fetch(new Request("https://example.test" + path));
    assert.equal(res.status, 200, `${path} should return 200`);
    assert.match(res.headers.get("content-type"), /text\/html/);
    assert.match(
      res.headers.get("content-security-policy"),
      /script-src 'sha256-[^']+'/,
    );
    assert.match(
      res.headers.get("content-security-policy"),
      /worker-src 'self'/,
    );
    assert.match(res.headers.get("content-security-policy"), /img-src 'self'/);
    const etag = res.headers.get("etag");
    assert.ok(etag, "guides response should include an ETag");
    const cached = await worker.fetch(
      new Request("https://example.test" + path, {
        headers: { "if-none-match": etag },
      }),
    );
    assert.equal(cached.status, 304);
  }

  for (const bad of ["/guides/not-a-real-guide", "/guides/home-farm/extra"]) {
    const res = await worker.fetch(new Request("https://example.test" + bad));
    assert.equal(res.status, 404, `${bad} should return 404`);
  }
});

test("guides site renders overview, filters categories, searches, and runs core interactive widgets", async () => {
  const win = await bootPage("/guides");
  try {
    const doc = win.document;
    assert.equal(doc.querySelectorAll(".g-cat-card").length, CATEGORIES.length);
    assert.equal(doc.querySelectorAll(".g-nav-link").length, GUIDES.length);
    assert.ok(doc.querySelector('img[src^="/assets/egg_truth.webp?v="]'));

    // Filter overview by category chip
    doc.querySelector('button[data-cat-filter="prestige"]').click();
    assert.equal(doc.querySelectorAll(".g-cat-card").length, 1);
    doc.querySelector('button[data-cat-filter="all"]').click();
    assert.equal(doc.querySelectorAll(".g-cat-card").length, CATEGORIES.length);

    // Search indexes guides and navigates
    const search = doc.getElementById("guide-search");
    search.value = "cikcikrh";
    search.dispatchEvent(new win.Event("input", { bubbles: true }));
    const results = doc.querySelectorAll(".g-result-item");
    assert.ok(results.length >= 1);
    results[0].click();
    assert.equal(win.location.pathname, "/guides/pov-routes");

    // PoV route picker toggles mutually exclusive route disclosures
    const paths = [...doc.querySelectorAll("#milestones .g-path")];
    assert.equal(paths.length, 4);
    doc.querySelector('.g-path-picker a[data-pov-path="route-fast"]').click();
    assert.equal(paths[0].open, false);
    assert.equal(paths[1].open, true);

    // Fuel Tank widget
    doc.querySelector('a[data-guide-slug="fuel-tank"]').click();
    assert.equal(doc.getElementById("fuel-launches-val").textContent, "7");
    doc.querySelector('button[data-fuel-cap="500"]').click();
    assert.equal(doc.getElementById("fuel-launches-val").textContent, "35");
    doc.getElementById("fuel-park-dm").click();
    assert.equal(doc.getElementById("fuel-launches-val").textContent, "25");

    // Diamond EnD Gusset picker
    doc.querySelector('a[data-guide-slug="enlightenment-diamond"]').click();
    assert.equal(doc.getElementById("end-wd-val").textContent, "5 levels");
    doc.querySelector('button[data-end-gusset="t4l"]').click();
    assert.equal(doc.getElementById("end-wd-val").textContent, "None needed");

    // Epic Research checklist persistence
    doc.querySelector('a[data-guide-slug="epic-research"]').click();
    assert.equal(doc.querySelectorAll("[data-epic-id]").length, 22);
    const firstCheck = doc.querySelector('input[data-epic-id="hold_to_hatch"]');
    firstCheck.checked = true;
    firstCheck.dispatchEvent(new win.Event("change", { bubbles: true }));
    assert.match(doc.getElementById("epic-progress-text").textContent, /^1 \//);
    assert.match(
      win.localStorage.getItem("bock.guides.epicDone"),
      /hold_to_hatch/,
    );

    // PoV Shift Cost Explorer
    doc.querySelector('a[data-guide-slug="pov-shifts"]').click();
    const slider = doc.getElementById("shift-slider");
    slider.value = "100";
    slider.dispatchEvent(new win.Event("input", { bubbles: true }));
    assert.equal(doc.getElementById("shift-count-val").textContent, "100");
    assert.equal(doc.getElementById("shift-remain-pct").textContent, "83.7%");
  } finally {
    await win.happyDOM.close();
  }
});

test("retired guide links resolve to existing sections without adding sidebar pages", () => {
  for (const [old, target] of GUIDE_ALIASES) {
    const [slug, id] = target.split("#");
    assert.ok(GUIDE_SLUGS.includes(old));
    assert.ok(
      GUIDES.find((g) => g.slug === slug)?.sections.some((s) => s.id === id),
      target,
    );
  }
  assert.ok(GUIDES.every((g) => g.lead?.trim()));
});

test("Soul Egg comparison supports dashboard links and visitor percentile estimates", async () => {
  const data = JSON.parse(
    readFileSync(new URL("../src/data/soul-comparison.json", import.meta.url)),
  );
  assert.equal(
    data.binCounts.reduce((sum, n) => sum + n, 0),
    data.count,
  );
  assert.equal(
    data.truth.binCounts.reduce((sum, n) => sum + n, 0),
    data.truth.count,
  );
  const {
    summaryAt,
    estimatedRank,
    estimateTePercentile,
    formatOrdinal,
    nearbyPlayers,
  } = await import("../src/guides/comparison.js");

  const win = await bootPage("/guides/soul-eggs#pe=150&se=1e20&te=15");
  try {
    const doc = win.document,
      get = (q) => doc.querySelector("#soul-comparison " + q);
    assert.equal(win.location.hash, "");
    assert.equal(get("input").value, "150");
    assert.equal(get(".sc-val").value, "100 Q");
    assert.equal(get(".sc-val").inputMode, "text");
    assert.equal(get(".sc-val").getAttribute("autocapitalize"), "off");
    assert.equal(get(".sc-val").getAttribute("autocomplete"), "off");
    assert.equal(get(".sc-val").getAttribute("spellcheck"), "false");
    assert.equal(
      get(".sc-rank").textContent,
      `Estimated ${estimatedRank(1e20, 150)} percentile at 150 PE`,
    );
    assert.ok(get(".farm-source .is-farm"));
    assert.match(get(".sc-note").textContent, /^Your farm · /);
    const near150 = nearbyPlayers(150, false);
    assert.ok(near150.count > 0 && near150.lo === 145 && near150.hi === 155);
    assert.ok(
      get(".sc-note").textContent.includes(
        `~${near150.count.toLocaleString("en-US")} players in 145–155 PE`,
      ),
    );
    assert.ok(
      get(".sc-source").textContent.includes(
        data.count.toLocaleString("en-US"),
      ),
    );
    assert.ok(get(".sc-source").textContent.includes(data.collectedAt));
    assert.equal(get("svg").querySelectorAll("polyline").length, 3);
    const markerAt150 = get("svg g path[transform]").getAttribute("transform");

    // Moving the PE slider moves the diamond marker and switches the button label to Reset.
    const range = get("[type=range]");
    range.value = "235";
    range.dispatchEvent(new win.Event("input"));
    assert.equal(
      get(".sc-rank").textContent,
      `Estimated ${estimatedRank(1e20, 235)} percentile at 235 PE`,
    );
    assert.match(get(".sc-note").textContent, /players in 230–235 PE/);
    assert.notEqual(
      get("svg g path[transform]").getAttribute("transform"),
      markerAt150,
    );
    assert.match(get(".farm-source").textContent, /Not using farm data/);
    get("[data-farm-reset=comparison]").click();
    assert.equal(range.value, "150");
    assert.equal(
      get("svg g path[transform]").getAttribute("transform"),
      markerAt150,
    );
    assert.ok(get(".farm-source .is-farm"));
    assert.match(get(".sc-note").textContent, /^Your farm · /);

    get(".sc-tabs button:last-child").click();
    const values = () =>
      Array.from(
        get(".sc-values").querySelectorAll("strong"),
        (x) => x.textContent,
      );
    assert.equal(get(".sc-val").value, "15");
    assert.equal(get(".sc-val").inputMode, "numeric");
    assert.deepEqual(
      values(),
      summaryAt(150, true).map((n) => n + " TE"),
    );
    assert.equal(
      get(".sc-rank").textContent,
      `Estimated ${formatOrdinal(estimateTePercentile(15, 150).pct)} percentile at 150 PE`,
    );
    assert.equal(get("svg").querySelectorAll("polyline").length, 3);
    assert.ok(
      get(".sc-source").textContent.includes(
        data.truth.count.toLocaleString("en-US"),
      ),
    );
    assert.match(get(".sc-note").textContent, /15 TE/);
    assert.match(get(".sc-key").textContent, /^√ scale · /);
    range.value = "0";
    range.dispatchEvent(new win.Event("input"));
    assert.deepEqual(
      values(),
      summaryAt(0, true).map((n) => n + " TE"),
    );
    assert.match(
      get(".sc-note").textContent,
      /% have 0 TE near 0 PE · ~[\d,]+ players in 0–5 PE/,
    );
    assert.match(get(".farm-source").textContent, /Not using farm data/);
    get("[data-farm-reset=comparison]").click();
    assert.equal(range.value, "150");
    get(".sc-tabs button:first-child").click();
    assert.match(get(".sc-key").textContent, /^Log scale · /);
    assert.equal(
      get(".sc-rank").textContent,
      `Estimated ${estimatedRank(1e20, 150)} percentile at 150 PE`,
    );
    assert.ok(
      get(".sc-source").textContent.includes(
        data.count.toLocaleString("en-US"),
      ),
    );
  } finally {
    await win.happyDOM.close();
  }

  // Visitor without dashboard hash can type PE, SE, and TE directly.
  const visitor = await bootPage("/guides/soul-eggs");
  try {
    const doc = visitor.document,
      get = (q) => doc.querySelector("#soul-comparison " + q);
    assert.equal(get(".sc-rank").textContent, "");
    assert.match(
      get(".sc-note").textContent,
      /^Soul Eggs \(log scale\) · ~[\d,]+ players in 115–125 PE$/,
    );
    const peInput = get("input"),
      valInput = get(".sc-val");
    assert.equal(valInput.inputMode, "text");
    assert.equal(valInput.getAttribute("autocapitalize"), "off");
    assert.equal(valInput.getAttribute("spellcheck"), "false");
    peInput.value = "120";
    peInput.dispatchEvent(new visitor.Event("input"));
    valInput.value = "100Q";
    valInput.dispatchEvent(new visitor.Event("input"));
    assert.equal(
      get(".sc-rank").textContent,
      `Estimated ${estimatedRank(1e20, 120)} percentile at 120 PE`,
    );
    assert.ok(get("svg g path[transform]"));

    get(".sc-tabs button:last-child").click();
    assert.equal(valInput.inputMode, "numeric");
    valInput.value = "0";
    valInput.dispatchEvent(new visitor.Event("input"));
    assert.match(get(".sc-rank").textContent, /with 0 TE at 120 PE/);
    assert.ok(get("svg g path[transform]"));

    valInput.value = "40";
    valInput.dispatchEvent(new visitor.Event("input"));
    assert.equal(
      get(".sc-rank").textContent,
      `Estimated ${formatOrdinal(estimateTePercentile(40, 120).pct)} percentile at 120 PE`,
    );
    assert.ok(get("svg g path[transform]"));
  } finally {
    await visitor.happyDOM.close();
  }
});

test("Soul comparison observation selection is order-independent and uses member save time", async () => {
  const {
    createObservationStore,
    recordObservation,
    memberObservationTime,
    storeToTuples,
  } = await import("../scripts/update-soul-comparison.mjs");

  const observations = [
    { pe: 50, se: 1e15, te: 0, time: 100 },
    { pe: 100, se: 1e18, te: 25, time: 200 },
    { pe: 150, se: 1e20, te: null, time: 300 },
  ];
  const permutations = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ];
  for (const order of permutations) {
    const store = createObservationStore();
    for (const idx of order) {
      recordObservation(store, "player-a", observations[idx]);
    }
    const { seTuples, teTuples } = storeToTuples(store);
    assert.deepEqual(seTuples, [[150, 20]]);
    assert.deepEqual(teTuples, [[100, 25]]);
  }

  // Prefer valid lastFarmSaveAt over contract acceptance time, falling back when missing/invalid.
  const now = 1_766_000_000;
  const monAccepted = now - 5 * 86400;
  const wedAccepted = now - 3 * 86400;
  const thuSave = now - 2 * 86400;
  const friSave = now - 1 * 86400;
  assert.equal(
    memberObservationTime({ lastFarmSaveAt: friSave }, monAccepted, now),
    friSave,
  );
  assert.equal(
    memberObservationTime({ lastFarmSaveAt: thuSave }, wedAccepted, now),
    thuSave,
  );
  assert.equal(
    memberObservationTime({ lastFarmSaveAt: null }, wedAccepted, now),
    wedAccepted,
  );
  assert.equal(
    memberObservationTime(
      { lastFarmSaveAt: now + 7 * 86400 },
      wedAccepted,
      now,
    ),
    wedAccepted,
  );

  const store = createObservationStore();
  // Thursday save from Wednesday's co-op arrives after Friday save from Monday's co-op.
  recordObservation(store, "player-b", {
    pe: 120,
    se: 1e19,
    te: 18,
    time: memberObservationTime({ lastFarmSaveAt: friSave }, monAccepted, now),
  });
  recordObservation(store, "player-b", {
    pe: 115,
    se: 5e18,
    te: 12,
    time: memberObservationTime({ lastFarmSaveAt: thuSave }, wedAccepted, now),
  });
  assert.deepEqual(storeToTuples(store), {
    seTuples: [[120, 19]],
    teTuples: [[120, 18]],
  });
});

test("Soul comparison dataset satisfies 5-PE spline, monotonicity, and privacy invariants", () => {
  const data = JSON.parse(
    readFileSync(new URL("../src/data/soul-comparison.json", import.meta.url)),
  );
  assert.deepEqual(Object.keys(data).sort(), [
    "binCounts",
    "collectedAt",
    "count",
    "density",
    "logSE",
    "maxPE",
    "percentiles",
    "step",
    "truth",
  ]);
  assert.deepEqual(Object.keys(data.truth).sort(), [
    "binCounts",
    "count",
    "percentiles",
    "points",
    "pos",
    "zero",
  ]);
  assert.equal(data.step, 5);
  assert.equal(data.maxPE, 235);
  assert.equal(data.maxPE % data.step, 0);
  const expectedKnots = data.maxPE / data.step + 1;
  assert.ok(data.count >= 10000);
  assert.ok(data.truth.count >= 9000);
  assert.equal(data.logSE.length, expectedKnots);
  assert.equal(data.binCounts.length, expectedKnots);
  assert.equal(data.truth.binCounts.length, expectedKnots);
  assert.ok(data.binCounts.every((n) => Number.isInteger(n) && n >= 0));
  assert.ok(data.truth.binCounts.every((n) => Number.isInteger(n) && n >= 0));
  assert.equal(data.truth.zero.length, expectedKnots);
  assert.equal(data.truth.pos.length, expectedKnots);

  for (let i = 0; i < expectedKnots; i++) {
    const seRow = data.logSE[i];
    assert.equal(seRow.length, data.percentiles.length);
    for (let j = 1; j < seRow.length; j++) {
      assert.ok(seRow[j] > seRow[j - 1], `logSE crossing at knot ${i}`);
      if (i > 0) {
        assert.ok(
          seRow[j] >= data.logSE[i - 1][j],
          `logSE non-monotone across PE at knot ${i}, q=${j}`,
        );
      }
    }
    if (i > 0) {
      assert.ok(
        seRow[0] >= data.logSE[i - 1][0],
        `logSE non-monotone across PE at knot ${i}, q=0`,
      );
      assert.ok(
        data.truth.zero[i] <= data.truth.zero[i - 1],
        `truth.zero increasing at knot ${i}`,
      );
    }
    assert.ok(data.truth.zero[i] >= 0 && data.truth.zero[i] <= 1);
    const posRow = data.truth.pos[i];
    assert.equal(posRow.length, data.truth.percentiles.length);
    for (let j = 1; j < posRow.length; j++) {
      assert.ok(posRow[j] >= posRow[j - 1], `truth.pos crossing at knot ${i}`);
      if (i > 0) {
        assert.ok(
          posRow[j] >= data.truth.pos[i - 1][j],
          `truth.pos non-monotone across PE at knot ${i}, q=${j}`,
        );
      }
    }
    if (i > 0) {
      assert.ok(posRow[0] >= data.truth.pos[i - 1][0]);
    }
  }
  for (const pts of [data.density, data.truth.points]) {
    assert.ok(
      pts.every(
        (entry) =>
          entry.length === 3 &&
          entry.every(Number.isSafeInteger) &&
          entry[2] >= 5,
      ),
    );
  }
});

test("parseEggNumber, SE ranks, and TE percentile estimates match stored quantiles", async () => {
  const {
    parseEggNumber,
    estimatedRank,
    estimateSePercentile,
    estimateTePercentile,
    formatOrdinal,
    truthZeroAt,
  } = await import("../src/guides/comparison.js");
  const data = JSON.parse(
    readFileSync(new URL("../src/data/soul-comparison.json", import.meta.url)),
  );

  // Exact-case colliding suffixes, unambiguous aliases, scientific notation, invalid inputs.
  assert.equal(parseEggNumber("100Q"), 1e20);
  assert.equal(parseEggNumber("100q"), 1e17);
  assert.equal(parseEggNumber("2.5s"), 2.5e21);
  assert.equal(parseEggNumber("2.5S"), 2.5e24);
  assert.equal(parseEggNumber("12K"), 12000);
  assert.equal(parseEggNumber("3m"), 3e6);
  assert.equal(parseEggNumber("4b"), 4e9);
  assert.equal(parseEggNumber("5t"), 5e12);
  assert.equal(parseEggNumber("2O"), 2e27);
  assert.equal(parseEggNumber("1.5n"), 1.5e30);
  assert.equal(parseEggNumber("50,000"), 50000);
  assert.equal(parseEggNumber("1.5 Q"), 1.5e18);
  assert.equal(parseEggNumber("1e20"), 1e20);
  assert.equal(parseEggNumber("2.5E18"), 2.5e18);
  for (const bad of ["", "abc", "-5", "0", "100X", "1e20Q", null]) {
    assert.equal(parseEggNumber(bad), null, `expected null for ${bad}`);
  }

  // SE matches every stored percentile at every 5-PE knot.
  const expectedLabels = data.percentiles.map((p) => formatOrdinal(p));
  for (let i = 0; i < data.logSE.length; i++) {
    const pe = i * data.step;
    assert.deepEqual(
      data.logSE[i].map((x) => estimatedRank(10 ** x, pe)),
      expectedLabels,
    );
  }
  for (const pe of [123, 152]) {
    let prev = 0;
    for (let logV = 8; logV <= 22; logV += 0.5) {
      const pct = estimateSePercentile(10 ** logV, pe);
      assert.ok(pct > prev, `non-increasing SE pct at pe=${pe}, log=${logV}`);
      prev = pct;
    }
  }
  assert.equal(estimatedRank(1, 150), "below 1st");
  assert.equal(estimatedRank(1e30, 150), "above 99th");

  // TE hurdle model: zero share and monotone positive inversion.
  for (const pe of [0, 75, 150, 235]) {
    const zero = estimateTePercentile(0, pe);
    assert.equal(zero.pct, null);
    assert.ok(Math.abs(zero.zeroShare - truthZeroAt(pe)) < 1e-12);
    let prev = 0;
    for (const te of [1, 2, 5, 10, 20, 40, 80, 150, 300]) {
      const res = estimateTePercentile(te, pe);
      assert.ok(res.pct >= prev, `non-monotone TE pct at pe=${pe}, te=${te}`);
      prev = res.pct;
    }
  }
  const knotIdx = 180 / data.step;
  const z180 = data.truth.zero[knotIdx];
  const pos180 = data.truth.pos[knotIdx];
  for (let j = 0; j < pos180.length; j++) {
    const v = pos180[j];
    const unique = pos180.filter((x) => Math.abs(x - v) <= 1e-9).length === 1;
    if (!unique) continue;
    const expected =
      (z180 + (1 - z180) * (data.truth.percentiles[j] / 100)) * 100;
    assert.ok(Math.abs(estimateTePercentile(v, 180).pct - expected) < 1e-6);
  }
});

test("Diamond EB and housing targets compute expected WD levels and suffix boundaries", () => {
  for (const [gusset, clarity, levels] of [
    ["t4e", "T3", [5, 4, 4, 3, 2]],
    ["t4l", "T3", [0, 0, 0, 0, 0]],
    ["t2e", "T3", [10, 9, 8, 8, 7]],
    ["t2e", "T4", [4, 3, 3, 2, 1]],
    ["none", null, [17, 16, 15, 15, 13]],
  ]) {
    for (const [pegg, expectedWd] of levels.entries()) {
      const result = diamondEstimate({
        ...diamondDefaults,
        endGusset: gusset,
        clarity,
        pegg,
      });
      assert.equal(result.wd, expectedWd);
      assert.ok(Number.isFinite(result.eb) && result.eb > 0);
    }
  }
  for (const [away, mult] of [
    ["wood", 2],
    ["chocolate", 3],
    ["both", 6],
  ]) {
    assert.ok(
      Math.abs(
        diamondEstimate({ ...diamondDefaults, away }).eb * mult -
          diamondEstimate(diamondDefaults).eb,
      ) < 1e-6,
    );
  }
  assert.equal(formatDiamondEB(3890), "3.9S%");
  assert.equal(formatDiamondEB(650), "650s%");
  assert.equal(formatDiamondEB(1), "1s%");
  assert.equal(formatDiamondEB(999.99), "1S%");
  assert.equal(formatDiamondEB(0.924), "920Q%");
  assert.equal(formatDiamondEB(1347500), "1.3o%");
});

test("an Egg ID fills shared guide controls, keeps edits local and requires confirmation before deleting history", async () => {
  const win = await bootPage("/guides/enlightenment-diamond");
  try {
    const doc = win.document,
      get = (q) => doc.querySelector(q);
    const eid = "EI" + "0".repeat(16);
    const calls = [];
    const guide = {
      pe: 120,
      se: 1.5e17,
      te: 15,
      eb: 6e21,
      gear: {
        light: { code: "T3", clarity: 1, added: 0 },
        endGusset: {
          code: "T4L",
          stones: ["T4", "T3", "T3"],
          clarity: 2,
          added: 0,
          moved: 2,
        },
        necklace: {
          code: "T4E",
          clarity: 0.5,
          stones: ["T3"],
          added: 0,
          life: ["T4"],
          lifeMoved: 1,
        },
      },
      buffs: { 2: 1, 3: 1, 6: 1 },
      epicHatch: 20,
      calm: 20,
      lifePct: 0,
      lab: 10,
      layingLevel: 20,
      permit: "standard",
      tank: 200e12,
      epicDone: ["int_hatch_calm"],
      loot: { ship: 9, stars: { 9: 4, 8: 2 }, research: 6 },
    };
    win.fetch = async (url, options) => {
      if (url.includes("ship-loot"))
        return {
          ok: true,
          json: () =>
            JSON.parse(readFileSync("src/data/guide-loot.json", "utf8")),
        };
      const body = JSON.parse(options.body);
      assert.ok(!url.includes(eid));
      if (url === "/api/tracking")
        return { ok: true, json: () => ({ enabled: true, available: true }) };
      calls.push(body);
      return {
        ok: true,
        json: () => ({
          guide,
          tracking: { available: true, enabled: body.trackProgress ?? true },
        }),
      };
    };
    const tick = () => new Promise(setImmediate);
    const open = async () => {
      get("#guide-connect").click();
      const input = get("#guide-eid");
      input.value = eid;
      input.dispatchEvent(new win.Event("input", { bubbles: true }));
      await tick();
    };
    const usingFarm = () => Boolean(get(".farm-source .is-farm"));
    assert.equal(usingFarm(), false);
    await open();
    get("#guide-load").click();
    await tick();
    assert.equal(win.localStorage.getItem("egg-forge-eid"), eid);
    assert.deepEqual(calls[0], { eid, guidesOnly: true });
    assert.ok(!win.location.href.includes(eid));
    assert.ok(usingFarm());
    assert.ok(get('[data-end-gusset="t4l"][aria-pressed=true]'));

    // Local edits disconnect farm badge and Reset restores it
    get("[data-necklace=T4R]").click();
    assert.equal(usingFarm(), false);
    get("[data-farm-reset=planner]").click();
    assert.ok(usingFarm());

    // Shared farm state flows into other guides without re-fetching
    const nav = (slug) =>
      get('a.g-nav-link[data-guide-slug="' + slug + '"]').click();
    nav("soul-eggs");
    assert.equal(get('[aria-label="Prophecy Eggs"]').value, "120");
    nav("fuel-tank");
    assert.equal(
      get('[data-fuel-cap][aria-pressed="true"]').dataset.fuelCap,
      "200",
    );
    assert.equal(calls.length, 1);

    // Deleting history requires explicit confirmation checkbox
    await open();
    get("#guide-track").click();
    assert.equal(get("#guide-confirm").hidden, false);
    get("#guide-load").click();
    await tick();
    assert.equal(calls.length, 1);
    get("#guide-delete").click();
    get("#guide-load").click();
    await tick();
    assert.equal(calls[1].trackProgress, false);
    assert.equal(calls[1].confirmDeletion, true);
  } finally {
    win.close();
  }
});
