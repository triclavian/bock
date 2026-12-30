import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { assetName } from "../src/asset-name.js";
import { endResults } from "../src/guides/render.js";
import { bootPage } from "./helpers/page.mjs";
import { POV_FACTS, shiftBudget } from "../src/domain/pov.js";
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

test("main Bock page links to /guides in the uniform site nav", async () => {
  const res = await worker.fetch(new Request("https://example.test/"));
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /id="guides-link"[^>]*href="\/guides"/);
});

test("guides site renders overview, filters categories, navigates, searches, and runs interactive widgets", async () => {
  const win = await bootPage("/guides");
  try {
    const doc = win.document;
    assert.equal(
      CATEGORIES.length,
      7,
      "standalone boosts category should be removed",
    );
    assert.equal(GUIDES.length, 31);
    assert.equal(doc.querySelectorAll(".g-cat-card").length, CATEGORIES.length);
    assert.equal(doc.querySelectorAll(".g-nav-link").length, GUIDES.length);
    assert.ok(
      doc.querySelector('img[src^="/assets/egg_truth.webp?v="]'),
      "images should use versioned /assets/ URLs",
    );

    assert.equal(doc.querySelector(".g-start"), null);
    assert.ok(doc.querySelector(".g-hero"));

    // Filter overview by category chip
    doc.querySelector('button[data-cat-filter="prestige"]').click();
    assert.equal(doc.querySelectorAll(".g-cat-card").length, 1);
    assert.match(doc.body.textContent, /Lunarstige/);
    doc.querySelector('button[data-cat-filter="all"]').click();
    assert.equal(doc.querySelectorAll(".g-cat-card").length, CATEGORIES.length);

    assert.equal(
      doc.querySelectorAll(".g-nav-list[hidden], [data-toggle-cat]").length,
      0,
    );
    for (const guide of GUIDES) {
      doc
        .querySelector(`a.g-nav-link[data-guide-slug="${guide.slug}"]`)
        .click();
      assert.equal(
        doc.querySelectorAll(".g-section").length,
        guide.sections.length,
      );
      assert.equal(
        doc.querySelectorAll("details:not(.g-path, .g-run)").length,
        0,
      );
    }
    doc.querySelector('a.g-nav-link[data-guide-slug="ships"]').click();
    assert.equal(doc.querySelectorAll("#ship-epic-research img").length, 2);
    doc.querySelector('a.g-nav-link[data-guide-slug="artifacts"]').click();
    assert.equal(
      doc.querySelectorAll(
        "#core-loadouts .g-loadout-row:first-child .g-item-card",
      ).length,
      4,
    );

    // Search lives in the sidebar, survives rerenders, and indexes checklist items
    const search = doc.getElementById("guide-search");
    assert.ok(
      doc.getElementById("guides-sidebar").contains(search),
      "search input should be inside #guides-sidebar",
    );
    search.value = "Transportation Lobbyists";
    search.dispatchEvent(new win.Event("input", { bubbles: true }));
    assert.equal(
      doc.getElementById("guide-search"),
      search,
      "search input should not be replaced when rendering results",
    );
    const checklistResults = doc.querySelectorAll(".g-result-item");
    assert.ok(
      checklistResults.length >= 1,
      "search should find Epic Research checklist items",
    );
    assert.equal(
      checklistResults[0].getAttribute("href"),
      "/guides/epic-research#priority-order",
    );

    // Search for a PoV keyword
    search.value = "cikcikrh";
    search.dispatchEvent(new win.Event("input", { bubbles: true }));
    const results = doc.querySelectorAll(".g-result-item");
    assert.ok(results.length >= 1, "search should find CIKCIKRH guide");
    assert.match(results[0].getAttribute("href"), /\/guides\/pov-routes/);

    // Click result to navigate — verify no .g-toc jump pills and presence of .g-lead
    results[0].click();
    assert.equal(win.location.pathname, "/guides/pov-routes");
    assert.match(doc.title, /PoV Sample Routes/);
    assert.equal(doc.querySelectorAll(".g-toc").length, 0);
    assert.ok(doc.querySelector(".g-lead"));
    assert.match(doc.querySelector(".g-lead").textContent, /490 TE/i);
    assert.match(
      doc.querySelector(".g-section h2").textContent,
      /Your first loop/i,
    );
    assert.equal(doc.querySelector("#one-day-rule"), null);
    assert.equal(doc.querySelectorAll(".g-passes li").length, 3);
    const loop = doc.querySelector("#cikcikrh-loop").textContent;
    assert.match(loop, /drones and open gift boxes/i);
    assert.match(
      loop,
      /Curiosity for Friday.*Integrity for 80% off habs.*Kindness for 75% off vehicles/s,
    );
    const passes = [...doc.querySelectorAll(".g-pass-path")];
    assert.deepEqual(
      passes.map((pass) => pass.textContent),
      ["CRIK", "CIK", "RH"],
    );
    assert.equal(doc.querySelector(".g-tldr"), null);
    const milestones = doc.querySelector("#milestones");
    const children = [...milestones.children];
    const firstPathIdx = children.findIndex((el) =>
      el.classList.contains("g-path"),
    );
    const picker = milestones.querySelector(".g-path-picker");
    assert.ok(picker, "should render 4-row path picker above accordions");
    assert.ok(children.indexOf(picker) < firstPathIdx);
    assert.deepEqual(
      [...picker.querySelectorAll("th")].map((th) => th.textContent),
      ["Path", "Shifts", "Approx. Time", "Best for"],
    );
    assert.deepEqual(
      [...picker.querySelectorAll("tbody tr")].map((tr) =>
        [...tr.querySelectorAll("td")].map((td) => td.textContent),
      ),
      [
        ["General", "133", "~3.9 years", "Best for most players"],
        [
          "Fast",
          "155",
          "~3.2 years",
          "Heavy active play & high crafting level",
        ],
        ["Low-shift", "88", "~4.6 years", "Keeping most Soul Eggs (~90%)"],
        ["My path", "—", "—", "Your connected save"],
      ],
    );
    const introParagraphs = children
      .slice(0, firstPathIdx)
      .filter((el) => el.tagName === "P")
      .map((p) => p.textContent)
      .join(" ");
    assert.match(introParagraphs, /about a week.*~20 TE.*80 TE.*~2 months/i);
    assert.match(introParagraphs, /simulated runs from 0 to 490 TE/i);
    assert.doesNotMatch(introParagraphs, /From Tier 10 onward/i);
    const footerParagraphs = children
      .slice(firstPathIdx)
      .filter((el) => el.tagName === "P")
      .map((p) => p.textContent)
      .join(" ");
    assert.match(footerParagraphs, /From Tier 10 onward/i);
    assert.match(footerParagraphs, /GE for crafting/i);

    const paths = [...doc.querySelectorAll("#milestones .g-path")];
    assert.deepEqual(
      paths.map((p) => p.querySelector("strong").textContent),
      ["General route", "Fast route", "Low-shift route", "My path"],
    );
    // Clicking a path in the picker opens that route and closes the others.
    picker.querySelector('a[data-pov-path="route-my-path"]').click();
    assert.equal(paths[0].open, false);
    assert.equal(paths[1].open, false);
    assert.equal(paths[2].open, false);
    assert.equal(paths[3].open, true);
    assert.ok(paths[3].querySelector("[data-farm-connect]"));
    picker.querySelector('a[data-pov-path="route-fast"]').click();
    assert.equal(paths[0].open, false);
    assert.equal(paths[1].open, true);
    assert.equal(paths[2].open, false);
    assert.equal(paths[3].open, false);
    picker.querySelector('a[data-pov-path="route-general"]').click();
    assert.equal(paths[0].open, true);
    assert.equal(paths[1].open, false);

    for (const [index, path] of paths.slice(0, 3).entries()) {
      assert.equal(path.open, index === 0);
      if (index === 0) path.querySelector("summary").click();
      assert.equal(path.open, false);
      path.querySelector("summary").click();
      assert.ok(path.open);
      const rows = [...path.querySelectorAll(".g-run")];
      assert.equal(rows.length, [10, 11, 7][index]);
      const expectedTime = ["~3.9 years", "~3.2 years", "~4.6 years"][index];
      assert.ok(
        path.querySelector("summary").textContent.includes(expectedTime),
      );
      assert.match(
        path.querySelector(".g-path-intro").textContent,
        /crafting level (23|30).*4-star Corvette.*8-star Henerprise/i,
      );
      let shifts = 0;
      for (const row of rows) {
        assert.equal(row.open, false);
        row.querySelector("summary").click();
        assert.ok(row.open);
        assert.match(
          row.querySelector(".g-run-time").textContent,
          /^~\d+ (days?|weeks?|months?)$/,
        );
        assert.equal(
          row.querySelector(".g-stop-heading strong").textContent,
          "Shift",
        );
        const [from, to] = row
          .querySelector("summary strong")
          .textContent.split(" → ")
          .map((s) => parseInt(s));
        const count = parseInt(row.querySelector(".g-run-shifts").textContent);
        shifts += count;
        const setup = [...row.querySelectorAll(".g-stops li")];
        assert.equal(setup[0].querySelector(".g-stop-num").textContent, "0");
        assert.equal(setup[0].querySelector("b").textContent, "C");
        assert.equal(setup.at(-1).querySelector("b").textContent, "H");
        assert.equal(
          row.querySelector(".g-run-body").firstElementChild.className,
          "g-stops",
        );
        const refill = row.querySelector(".g-refill");
        const repeats = refill
          ? Number(refill.textContent.match(/×(\d+)/)[1])
          : 0;
        assert.equal(
          count,
          setup.length - 1 + 4 * repeats + (from >= 50 ? 4 : 0),
        );
        if (refill) {
          assert.match(
            refill.textContent,
            /C175T.*K175T.*R140T.*H7 extended Henerprises/,
          );
          assert.ok(
            row
              .querySelector("summary")
              .textContent.includes((repeats + 1) * 7 + " ExHens"),
          );
        }
        if (from >= 80) {
          assert.match(
            row.querySelector(".g-run-focus").textContent,
            /\d+-car trains/,
          );
        }
        if (from >= 50) {
          assert.equal(
            [...row.querySelectorAll(".g-deliver b")]
              .map((e) => e.textContent)
              .join(""),
            "HKCIR",
          );
          if (to === 490)
            assert.ok(
              row
                .querySelector(".g-deliver")
                .textContent.includes(POV_FACTS.thresholds.at(-1) / 1e18 + "Q"),
            );
        } else {
          const badges = [...row.querySelectorAll(".g-stop-target")];
          assert.deepEqual(
            badges.map((e) => e.textContent),
            Array(5).fill(to <= 25 ? "70B" : "150T"),
          );
        }
        const sets = [...row.querySelectorAll(".g-run-gear")];
        assert.equal(
          sets.length,
          Number(from >= 50) +
            Number(to < 490) +
            Number(index === 2 && from === 0),
        );
        for (const set of sets)
          assert.equal(set.querySelectorAll(".g-run-item").length, 4);
        for (const image of row.querySelectorAll("img")) {
          assert.ok(ASSETS[new URL(image.src).pathname.split("/").pop()]);
        }
        if (to < 490)
          assert.ok(
            sets.at(-1).textContent.includes("Next run · " + to + " TE"),
          );
        else assert.equal(sets[0].querySelectorAll("artifact-glow").length, 4);
        row.querySelector("summary").click();
        assert.equal(row.open, false);
      }
      assert.ok(
        path.querySelector("summary").textContent.includes(shifts + " shifts"),
      );
      const remaining = shiftBudget(1e21, 0).points[shifts - 1].after;
      assert.ok(
        path
          .querySelector(".g-path-intro")
          .textContent.includes(((100 * remaining) / 1e21).toFixed(1) + "%"),
      );
    }
    assert.match(loop, /Only Humility/);
    assert.match(paths[0].textContent, /24 short Chicken Heavies/);
    assert.match(paths[0].textContent, /Bank 225B.*45 short Corvettes/s);
    assert.match(
      paths[0].textContent,
      /Bank 90T.*Bank 90T.*30 extended Defihents/s,
    );
    assert.match(
      paths[0].textContent,
      /80 → 101 TE.*6-car trains · 21 ExHens.*Bank 175T.*Bank 175T.*7 extended Henerprises.*Use 140T R from the previous run.*Tank 1 · Tau Ceti Geodes/s,
    );
    assert.match(
      paths[0].textContent,
      /330 → 490 TE.*Deliver with 10-car trains.*Equip delivery set/s,
    );
    assert.doesNotMatch(
      milestones.textContent,
      /\d+[MBT] per |open your TE range|\bgear\b|wait \d|\/7 at 2×|autoclicker|day \d+/i,
    );
    const fuel = doc.querySelector("#henerprise-fuel").textContent;
    assert.match(fuel, /500T.*175T Curiosity.*175T Kindness.*140T Resilience/s);
    assert.match(fuel, /2× Capacity/);
    assert.match(fuel, /CKRH.*Four shifts per refill/);
    assert.match(paths[0].textContent, /4 Chicken Universes/);
    assert.match(
      paths[1].textContent,
      /crafting level 30.*4-star Corvette.*8-star Henerprise.*heavy active play \(up to 20 hours\/day\)/i,
    );
    assert.match(
      paths[1].querySelector(".g-path-intro a").href,
      /ascension-planner\/$/,
    );
    assert.match(
      doc.querySelector("#milestones > p:last-of-type a").href,
      /ascension-planner\/$/,
    );
    assert.doesNotMatch(milestones.textContent, /\bR\s*·\s*Bank/);
    assert.match(
      paths[0].textContent,
      /Bank 140T R before prestige.*220 → 260 TE.*Use 140T R from the previous run/s,
    );
    assert.match(
      paths[1].textContent,
      /305 → 490 TE.*Deliver with 10-car trains.*1× T4 Quantum.*10× T4 Tachyon/s,
    );
    assert.match(
      paths[2].textContent,
      /0 → 53 TE.*24 short Chicken Heavies.*Equip T3C Totem, T2C Necklace, T2C Ankh, T2E Cube.*45 short Corvettes.*250 → 330 TE.*Send 7 extended Henerprises/s,
    );

    // Search for 400 TE roadmap finds PoV Quick Routes
    search.value = "400 te";
    search.dispatchEvent(new win.Event("input", { bubbles: true }));
    const roadmapResults = doc.querySelectorAll(".g-result-item");
    assert.ok(roadmapResults.length >= 1, "search should find 400 TE roadmap");
    assert.match(
      roadmapResults[0].getAttribute("href"),
      /\/guides\/pov-routes/,
    );

    // Navigate to PoV Basics and verify 1-per-egg board
    doc.querySelector('a[data-guide-slug="pov-basics"]').click();
    assert.equal(doc.querySelectorAll(".g-pov-card").length, 5);

    // Navigate to Fuel Tank and test interactive tank size & Dark Matter toggle
    doc.querySelector('a[data-guide-slug="fuel-tank"]').click();
    assert.equal(doc.getElementById("fuel-launches-val").textContent, "7");
    doc.querySelector('button[data-fuel-cap="500"]').click();
    assert.equal(doc.getElementById("fuel-launches-val").textContent, "35");

    doc.getElementById("fuel-park-dm").click();
    assert.equal(doc.getElementById("fuel-launches-val").textContent, "25");
    doc.querySelector('button[data-fuel-cap="10"]').click();
    assert.equal(doc.getElementById("fuel-launches-val").textContent, "0");
    assert.match(
      doc.getElementById("fuel-tank-widget").textContent,
      /Too small/,
    );

    // Navigate to Diamond EnD and test interactive Gusset picker
    doc.querySelector('a[data-guide-slug="enlightenment-diamond"]').click();
    assert.equal(doc.getElementById("end-wd-val").textContent, "5 levels");
    doc.querySelector('button[data-end-gusset="t4l"]').click();
    assert.equal(doc.getElementById("end-wd-val").textContent, "None needed");

    doc.querySelector('button[data-end-gusset="t2e"]').click();
    assert.equal(doc.getElementById("end-wd-val").textContent, "10 levels");
    doc.querySelector('button[data-clarity="T4"]').click();
    assert.equal(doc.getElementById("end-wd-val").textContent, "4 levels");
    doc.querySelector('button[data-end-gusset="none"]').click();
    assert.equal(doc.getElementById("end-wd-val").textContent, "17 levels");
    assert.equal(doc.querySelector("[data-clarity]"), null);

    // Navigate to Epic Research and verify checklist persistence
    doc.querySelector('a[data-guide-slug="epic-research"]').click();
    assert.equal(win.location.pathname, "/guides/epic-research");
    assert.equal(doc.querySelectorAll("[data-epic-id]").length, 22);
    const firstCheck = doc.querySelector('input[data-epic-id="hold_to_hatch"]');
    assert.ok(firstCheck);
    firstCheck.checked = true;
    firstCheck.dispatchEvent(new win.Event("change", { bubbles: true }));
    assert.match(doc.getElementById("epic-progress-text").textContent, /^1 \//);
    assert.match(
      win.localStorage.getItem("bock.guides.epicDone"),
      /hold_to_hatch/,
    );

    // Navigate to Contracts and switch permit toggle
    doc.querySelector('a[data-guide-slug="contracts-basics"]').click();
    assert.match(doc.body.textContent, /5× 10x Prism/);
    doc.querySelector('button[data-permit-choice="standard"]').click();
    assert.match(doc.body.textContent, /2× 10x Prism/);
    for (const slug of ["prestige-multistige", "prestige-lunarstige"]) {
      doc.querySelector(`a.g-nav-link[data-guide-slug="${slug}"]`).click();
      if (slug === "prestige-multistige")
        assert.match(
          doc.getElementById("how-multistige-works").textContent,
          /Enlightenment to pause your boosts.*resume automatically.*when you prestige/s,
        );
      const boosts = doc.querySelector('[data-boost-group="timed"]');
      assert.equal(boosts.querySelectorAll(".g-item-card").length, 2);
    }

    assert.equal(doc.querySelector('a[data-guide-slug="pov-artifacts"]'), null);
    doc.querySelector('a[data-guide-slug="pov-routes"]').click();
    const gear = doc.getElementById("best-pov-gear");
    assert.equal(gear.querySelectorAll(".g-loadout-row").length, 2);
    assert.equal(gear.querySelectorAll(".g-item-card img").length, 8);
    assert.match(gear.textContent, /Only Humility/);
    assert.match(
      gear.textContent,
      /Brooch \/ Chalice.*Stone holder.*three-slot legendary/is,
    );
    assert.match(gear.textContent, /delivery artifacts on extended Defihents/);
    assert.match(gear.textContent, /Puzzle Cube.*Metronome.*Compass/s);

    doc.querySelector('a[data-guide-slug="contract-delivery"]').click();
    assert.equal(doc.querySelectorAll(".g-truck").length, 2);
    for (const truck of doc.querySelectorAll(".g-truck")) {
      assert.equal(truck.querySelectorAll(".g-cargo").length, 5);
    }
    assert.match(doc.body.textContent, /3 empty spaces/);
    assert.match(doc.body.textContent, /3 left behind/);

    // Navigate to PoV Shifts and test live Shift Cost Explorer math & consistent verdicts
    doc.querySelector('a[data-guide-slug="pov-shifts"]').click();
    assert.match(doc.body.textContent, /10²¹.*0 shifts/);
    assert.match(
      doc.querySelector('a[href="/guides/pov-routes#milestones"]').textContent,
      /Low-shift 88.*General 133.*Fast 155/,
    );
    const slider = doc.getElementById("shift-slider");
    assert.ok(slider);

    slider.value = "99";
    slider.dispatchEvent(new win.Event("input", { bubbles: true }));
    assert.equal(doc.getElementById("shift-count-val").textContent, "99");
    assert.equal(doc.getElementById("shift-remain-pct").textContent, "84.3%");
    assert.doesNotMatch(
      doc.getElementById("shift-verdict").textContent,
      /over 90%/i,
    );
    assert.match(
      doc.getElementById("shift-verdict").textContent,
      /99 shifts.*15\.7%/,
    );

    const point = doc.getElementById("shift-point");
    const previous = point.getAttribute("transform");
    slider.value = "100";
    slider.dispatchEvent(new win.Event("input", { bubbles: true }));
    assert.equal(doc.getElementById("shift-count-val").textContent, "100");
    assert.equal(doc.getElementById("shift-remain-pct").textContent, "83.7%");

    assert.notEqual(point.getAttribute("transform"), previous);
    slider.value = "220";
    slider.dispatchEvent(new win.Event("input", { bubbles: true }));
    assert.equal(doc.getElementById("shift-count-val").textContent, "220");
    assert.equal(doc.getElementById("shift-remain-pct").textContent, "1.5%");
    assert.doesNotMatch(
      doc.getElementById("shift-verdict").textContent,
      /completely fine|couple Saturday prestiges/i,
    );
    assert.match(
      doc.getElementById("shift-verdict").textContent,
      /220 shifts.*98\.5%.*shift budget/i,
    );
  } finally {
    await win.happyDOM.close();
  }
});

test("changing permits moves Silo Capacity without losing checklist progress", async () => {
  const win = await bootPage("/guides/epic-research");
  try {
    const doc = win.document;
    const silo = () => doc.querySelector('[data-epic-id="silo_capacity"]');
    const tier = () =>
      silo().closest(".g-check-tier").querySelector(".g-check-tier-title")
        .textContent;
    assert.match(tier(), /^Tier 5/);
    assert.equal(doc.querySelectorAll(".g-check-tier").length, 7);
    assert.equal(doc.querySelectorAll(".g-check-note").length, 4);
    silo().click();
    doc.querySelector('[data-permit-choice="standard"]').click();
    assert.match(tier(), /^Tier 2/);
    assert.ok(silo().checked);
    assert.equal(doc.querySelectorAll(".g-check-note").length, 1);
    assert.equal(
      doc.getElementById("epic-progress-text").textContent,
      "1 / 22 done",
    );
    for (const permit of ["standard", "pro"]) {
      const tiers = epicChecklist(permit).map((t) => t.items.map((i) => i.id));
      assert.equal(new Set(tiers.flat()).size, 22);
      assert.deepEqual(tiers[0], ["hold_to_hatch", "epic_hatchery"]);
      assert.deepEqual(tiers[1], [
        "cheaper_research",
        "epic_internal_incubators",
        "int_hatch_calm",
        "epic_egg_laying",
      ]);
      assert.deepEqual(tiers[4], ["epic_clucking", "epic_multiplier"]);
      assert.deepEqual(tiers[6], [
        "prophecy_bonus",
        "afx_mission_time",
        "afx_mission_capacity",
      ]);
    }
  } finally {
    win.close();
  }
});

test("Enlightenment Ankh scales its three sockets with local Clarity", async () => {
  const win = await bootPage("/guides/enlightenment-basics");
  try {
    const doc = win.document;
    const ankh = () => doc.querySelector(".g-ankh");
    const result = () => doc.querySelector(".g-ankh-result").textContent;
    const swap = (i) => doc.querySelector(`[data-socket="${i}"]`).click();
    for (const img of doc.querySelectorAll("#clarity-mechanics img")) {
      const file = new URL(img.src).pathname.split("/").pop();
      assert.ok(Object.hasOwn(ASSETS, file), file);
    }
    assert.equal(doc.querySelectorAll(".g-clarity-tiers img").length, 3);
    assert.ok(doc.querySelector('.g-ankh img[src*="tungsten_ankh_3"]'));
    assert.equal(
      doc.querySelectorAll('.g-sockets img[src*="life_stone_4"]').length,
      2,
    );
    assert.ok(ankh().classList.contains("is-partial"));
    assert.equal(
      doc.querySelectorAll('.g-sockets button[aria-pressed="true"]').length,
      1,
    );
    assert.match(result(), /\+50% egg value.*\+2%/s);
    swap(0);
    assert.ok(ankh().classList.contains("is-off"));
    assert.match(result(), /\+0% egg value.*inactive/s);
    swap(0);
    swap(1);
    assert.ok(ankh().classList.contains("is-active"));
    assert.match(result(), /\+100% egg value.*\+4%/s);
    swap(2);
    assert.ok(ankh().classList.contains("is-active"));
    assert.match(result(), /\+150% egg value/);
    assert.equal(
      doc.querySelectorAll('.g-sockets img[src*="life_stone"]').length,
      0,
    );
  } finally {
    win.close();
  }
});

test("old PoV gear bookmarks open the combined guide at the sets", async () => {
  const win = await bootPage("/guides/pov-artifacts");
  try {
    assert.equal(win.location.pathname, "/guides/pov-routes");
    assert.equal(win.location.hash, "#best-pov-gear");
    const gear = win.document.getElementById("best-pov-gear");
    assert.ok(gear);
    assert.match(
      gear.querySelector('a[data-guide-slug="ship-loot"]').textContent,
      /\u00A0→$/,
    );
  } finally {
    win.close();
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
    assert.match(get(".sc-note").textContent, /~[\d,]+ players in 115–125 PE/);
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

test("P.E.G.G. and Gusset update the housing target for each capacity", async () => {
  const win = await bootPage("/guides/enlightenment-diamond");
  try {
    const doc = win.document;
    const click = (q) => doc.querySelector(q).click();
    const eb = () => doc.getElementById("end-eb-val").textContent;
    const wd = () => doc.getElementById("end-wd-val").textContent;
    const strategy = () => doc.querySelector(".end-strategy").textContent;
    assert.match(
      strategy(),
      /Chicken Universes.*Multiversal Layering.*Wormhole Dampening.*Levels 1–5/s,
    );
    assert.equal(doc.querySelectorAll("[data-pegg]").length, 5);
    assert.equal(doc.querySelector("#end-checker-widget select"), null);

    for (const [gusset, clarity, levels] of [
      ["t4e", "T3", [5, 4, 4, 3, 2]],
      ["t4l", "T3", [0, 0, 0, 0, 0]],
      ["t2e", "T3", [10, 9, 8, 8, 7]],
      ["t3r", "T3", [12, 11, 11, 10, 9]],
      ["t2e", "T4", [4, 3, 3, 2, 1]],
      ["none", null, [17, 16, 15, 15, 13]],
    ]) {
      click(`[data-end-gusset="${gusset}"]`);
      if (clarity) click(`[data-clarity="${clarity}"]`);
      for (const [i, n] of levels.entries()) {
        click(`[data-pegg="${i}"]`);
        assert.equal(
          wd(),
          n === 0 ? "None needed" : n === 1 ? "1 level" : n + " levels",
        );
        const result = diamondEstimate({
          ...diamondDefaults,
          endGusset: gusset,
          clarity,
          pegg: i,
        });
        assert.equal(eb(), formatDiamondEB(result.eb));
        if (!n) assert.match(strategy(), /Skip Wormhole Dampening/);
        assert.ok(doc.querySelector("[data-away]"));
        assert.ok(doc.querySelector(".end-gear + .end-target"));
      }
    }
  } finally {
    win.close();
  }
});

test("Diamond EB formats sextillion percent across suffix boundaries", () => {
  assert.equal(formatDiamondEB(3890), "3.9S%");
  assert.equal(formatDiamondEB(650), "650s%");
  assert.equal(formatDiamondEB(1.76), "1.8s%");
  assert.equal(formatDiamondEB(1), "1s%");
  assert.equal(formatDiamondEB(999.99), "1S%");
  assert.equal(formatDiamondEB(0.924), "920Q%");
  assert.equal(formatDiamondEB(1347500), "1.3o%");
});

test("Away bonuses and gear change earnings separately from capacity", async () => {
  const win = await bootPage("/guides/enlightenment-diamond");
  try {
    const doc = win.document;
    const click = (q) => doc.querySelector(q).click();
    const eb = () => doc.getElementById("end-eb-val").textContent;
    const state = { ...diamondDefaults };
    const check = (values) => {
      Object.assign(state, values);
      assert.equal(eb(), formatDiamondEB(diamondEstimate(state).eb));
    };
    for (const [away, mult] of [
      ["wood", 2],
      ["chocolate", 3],
      ["both", 6],
    ]) {
      click(`[data-away="${away}"]`);
      assert.equal(
        eb(),
        formatDiamondEB(diamondEstimate(diamondDefaults).eb / mult),
      );
    }
    click('[data-pegg="4"]');
    check({ away: "both", pegg: 4 });
    click('[data-necklace="T4R"]');
    check({ necklace: "T4R" });
    click('[data-totem="T4L"]');
    check({ totem: "T4L" });
    click('[data-cube="T4L"]');
    check({ cube: "T4L" });
    assert.equal(doc.getElementById("end-wd-val").textContent, "2 levels");
    click('[data-clarity="mixed"]');
    assert.equal(doc.getElementById("end-wd-val").textContent, "None needed");
    check({ clarity: "mixed" });
    click('[data-end-gusset="t3r"]');
    assert.equal(
      doc.querySelector('[data-clarity][aria-pressed="true"]').dataset.clarity,
      "T3",
    );
    assert.equal(doc.getElementById("end-wd-val").textContent, "9 levels");
    check({ endGusset: "t3r", clarity: "T3" });
  } finally {
    win.close();
  }
});

test("every guide ends with external reading links before the pager", async () => {
  const win = await bootPage("/guides");
  try {
    const doc = win.document;
    for (const guide of GUIDES) {
      doc
        .querySelector(`a.g-nav-link[data-guide-slug="${guide.slug}"]`)
        .click();
      const links = Array.from(doc.querySelectorAll(".g-reading a"));
      assert.ok(links.length >= 2, guide.slug);
      assert.ok(doc.querySelector(".g-reading + .g-pager"));
      assert.equal(new Set(links.map((a) => a.href)).size, links.length);
      for (const link of links) {
        assert.equal(new URL(link.href).protocol, "https:");
        assert.equal(link.target, "_blank");
        assert.match(link.rel, /noopener/);
        assert.ok(!link.hasAttribute("data-guide-slug"));
      }
    }
  } finally {
    win.close();
  }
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
    get("[data-farm-connect]").click();
    assert.equal(get("#farm-dialog").open, true);
    get("#guide-cancel").click();
    await open();
    assert.equal(get("#guide-track").checked, true);
    get("#guide-load").click();
    await tick();
    assert.equal(win.localStorage.getItem("egg-forge-eid"), eid);
    assert.deepEqual(calls[0], {
      eid,
      guidesOnly: true,
    });
    assert.ok(!win.location.href.includes(eid));
    assert.ok(get(".end-status.enough"));
    assert.match(
      get("#end-checker-widget").textContent,
      /No housing delay expected/,
    );
    assert.ok(usingFarm());
    assert.ok(get('[data-end-gusset="t4l"][aria-pressed=true]'));
    assert.equal(get("[data-clarity=saved]").textContent, "T4 + 2 × T3");
    assert.match(get(".socket-plan summary").textContent, /2 to move/);
    assert.doesNotMatch(get(".socket-plan").textContent, /Life/);
    assert.match(
      get(".socket-plan").textContent,
      /T4L Gusset.*T4 \+ 2 × T3 Clarity/,
    );
    get("[data-necklace=T4R]").click();
    assert.equal(usingFarm(), false);
    get('[data-necklace="T4E@0.5"]').click();
    assert.ok(usingFarm());
    get('[data-end-gusset="t2e"]').click();
    assert.doesNotMatch(get(".socket-plan")?.textContent ?? "", /T4L Gusset/);
    get("[data-farm-reset=planner]").click();
    assert.ok(usingFarm());
    get("[data-mode=advanced]").click();
    assert.equal(get("[data-plan=light] option[selected]").value, "T3");
    assert.equal(get("[data-plan=te]").value, "15");
    assert.match(get(".socket-plan summary").textContent, /3 to move/);
    assert.match(get(".socket-plan").textContent, /T3 Clarity · T4 Life/);
    assert.equal(get("[data-plan=baseEB]").value, "6s");
    assert.match(get(".end-dates").textContent, /Platinum.*1B/s);
    const initial = get(".end-dates").textContent;
    get(".socket-plan").open = true;
    get(".estimate-notes").open = true;
    const calm = get("[data-plan=calm]");
    calm.value = "0";
    calm.dispatchEvent(new win.Event("input", { bubbles: true }));
    assert.notEqual(get(".end-dates").textContent, initial);
    assert.ok(get(".estimate-notes").open && get(".socket-plan").open);
    assert.equal(usingFarm(), false);
    get("[data-mode=basic]").click();
    assert.ok(get(".socket-plan").open);
    assert.equal(usingFarm(), false);
    get("[data-farm-reset=planner]").click();
    assert.equal(doc.activeElement, get("[data-mode=basic]"));
    get("[data-mode=advanced]").click();
    assert.ok(get(".estimate-notes").open && get(".socket-plan").open);
    assert.ok(usingFarm());
    assert.equal(get(".end-dates").textContent, initial);
    const nav = (slug) =>
      get('a.g-nav-link[data-guide-slug="' + slug + '"]').click();
    nav("ship-loot");
    await tick();
    assert.equal(get('[name="ship"]').value, "9");
    assert.equal(get('[name="stars"]').value, "4");
    assert.equal(get('[name="research"]').value, "6");
    const duration = get("[name=duration]");
    duration.value = "0";
    duration.dispatchEvent(new win.Event("change", { bubbles: true }));
    get('[data-choice=tier][value="3"]').click();
    get('[data-choice=launches][value="1"]').click();
    const target = get("[name=target]");
    const untargeted = get("#loot-explorer table").textContent;
    target.click();
    const targeted = get("#loot-explorer table").textContent;
    assert.notEqual(targeted, untargeted);
    assert.ok(target.checked && usingFarm());
    const ship = get('[name="ship"]');
    ship.value = "8";
    ship.dispatchEvent(new win.Event("change", { bubbles: true }));
    assert.equal(get('[name="stars"]').value, "2");
    assert.ok(usingFarm());
    get('[data-star="1"]').click();
    assert.equal(usingFarm(), false);
    get("[data-farm-reset=loot]").click();
    assert.ok(usingFarm());
    assert.equal(ship.value, "8");
    assert.equal(get('[name="stars"]').value, "2");
    assert.equal(doc.activeElement, ship);
    ship.value = "9";
    ship.dispatchEvent(new win.Event("change", { bubbles: true }));
    assert.ok(usingFarm());
    assert.equal(get('[name="stars"]').value, "4");
    assert.equal(duration.value, "0");
    assert.ok(target.checked);
    assert.equal(get("#loot-explorer table").textContent, targeted);
    target.click();
    assert.equal(get("#loot-explorer table").textContent, untargeted);
    get('[data-star="3"]').click();
    assert.equal(usingFarm(), false);
    get("[data-farm-reset=loot]").click();
    assert.equal(target.checked, false);
    assert.equal(get('[name="stars"]').value, "4");
    assert.equal(get('#loot-target-panel [data-ship-stars="9"]').value, "4");
    const henTargetStars = get('#loot-target-panel [data-ship-stars="9"]');
    henTargetStars.value = "8";
    henTargetStars.dispatchEvent(new win.Event("change", { bubbles: true }));
    assert.equal(get('[name="stars"]').value, "8");
    assert.equal(usingFarm(), false);
    get("#loot-target-panel [data-target-reset]").click();
    assert.equal(get('[name="stars"]').value, "4");
    assert.ok(usingFarm());
    nav("soul-eggs");
    assert.ok(usingFarm());
    assert.equal(get('[aria-label="Prophecy Eggs"]').value, "120");
    get(".sc-tabs button:last-child").click();
    assert.equal(get(".sc-val").value, "15");
    nav("fuel-tank");
    assert.equal(
      get('[data-fuel-cap][aria-pressed="true"]').dataset.fuelCap,
      "200",
    );
    assert.ok(usingFarm());
    get("#fuel-park-dm").click();
    assert.ok(usingFarm());
    get('[data-fuel-cap="10"]').click();
    assert.equal(usingFarm(), false);
    get("[data-farm-reset=fuel]").click();
    assert.equal(get("#fuel-park-dm").checked, false);
    assert.equal(doc.activeElement, get('[data-fuel-cap="200"]'));
    assert.ok(usingFarm());
    nav("epic-research");
    assert.ok(usingFarm());
    get('[data-epic-id="int_hatch_calm"]').click();
    assert.equal(usingFarm(), false);
    get("[data-farm-reset=epic]").click();
    assert.ok(usingFarm());
    assert.equal(get('[data-epic-id="int_hatch_calm"]').checked, true);
    assert.equal(
      get('[data-permit-choice="standard"]').getAttribute("aria-pressed"),
      "true",
    );
    assert.equal(calls.length, 1);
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
    assert.equal(win.sessionStorage.getItem("bock-tools-eid"), eid);
    guide.tank = null;
    nav("fuel-tank");
    assert.match(
      get("#fuel-tank-widget .farm-source").textContent,
      /Tank size unavailable/,
    );
    assert.equal(get("#fuel-tank-widget .farm-source button"), null);
  } finally {
    win.close();
  }
});

test("the Platinum guide links directly to estimated trophy times without an account", async () => {
  const win = await bootPage("/guides/enlightenment-basics");
  try {
    win.document
      .querySelector('#two-runs [data-guide-slug="enlightenment-diamond"]')
      .click();
    assert.ok(win.document.querySelector(".end-dates"));
    assert.match(
      win.document.querySelector("#end-output").textContent,
      /Using the target EB/,
    );
  } finally {
    win.close();
  }
});

test("new guide IDs default to tracking on manual submit only, with a non-destructive opt-out", async () => {
  const win = await bootPage("/guides/enlightenment-diamond#trophy-times");
  try {
    const get = (id) => win.document.getElementById(id);
    const iid = win.document.querySelector('[data-plan="hatchPct"]');
    assert.match(iid.parentElement.textContent, /Colleggtible IHR/);
    assert.equal(iid.max, "10.25");
    const id = "EI" + "1".repeat(16),
      calls = [];
    win.fetch = async (url, opts) => {
      if (url === "/api/tracking")
        return {
          ok: true,
          json: async () => ({ enabled: false, known: false, available: true }),
        };
      calls.push(JSON.parse(opts.body));
      return { ok: false, json: async () => ({ error: "Test" }) };
    };
    get("guide-connect").click();
    assert.equal(get("guide-track").checked, true);
    const type = () => {
      get("guide-eid").value = id;
      get("guide-eid").dispatchEvent(new win.Event("input", { bubbles: true }));
    };
    type();
    get("guide-load").click();
    await new Promise(setImmediate);
    assert.equal(calls[0].trackProgress, true);
    get("guide-track").click();
    assert.equal(get("guide-confirm").hidden, true);
    get("guide-load").click();
    await new Promise(setImmediate);
    assert.equal(calls[1].trackProgress, undefined);
    win.localStorage.setItem("egg-forge-tracking:" + id, "false");
    type();
    await new Promise(setImmediate);
    assert.equal(get("guide-track").checked, false);
  } finally {
    win.close();
  }
});

test("invalid growth fields keep the EB target and pause estimates through gear changes", async () => {
  const win = await bootPage("/guides/enlightenment-diamond#trophy-times");
  try {
    const find = (selector) => win.document.querySelector(selector);
    const edit = (key, value) => {
      const el = find('[data-plan="' + key + '"]');
      el.value = value;
      el.dispatchEvent(
        new win.Event(el.tagName === "SELECT" ? "change" : "input", {
          bubbles: true,
        }),
      );
    };
    const paused = () => {
      assert.ok(find("#end-eb-val"));
      assert.equal(find(".end-dates"), null);
      assert.equal(find(".end-strategy"), null);
      assert.doesNotMatch(find("#end-output").textContent, /housing delay/i);
      assert.match(find("#end-output").textContent, /Calm .*whole number/);
    };
    edit("baseEB", "1s");
    edit("calm", "");
    paused();
    edit("light", "none");
    paused();
    edit("endGusset", "none");
    paused();
    assert.equal(find('[data-plan="calm"]').value, "");
    edit("calm", "21");
    paused();
    edit("calm", "20");
    edit("baseEB", "1s");
    assert.ok(find(".end-status.short"));
    assert.ok(find(".end-strategy"));
    assert.match(find("#end-output").textContent, /Housing delay/);
    edit("population", "abc");
    assert.doesNotMatch(find("#end-output").textContent, /housing delay/i);
    edit("baseEB", "0");
    edit("population", "0.0");
    assert.ok(find(".end-dates"));
    assert.doesNotMatch(find("#end-output").textContent, /Using the target EB/);
  } finally {
    win.close();
  }
});

test("Diamond EB guide removes obsolete tips when research is covered", () => {
  const active = {
    population: 5e9,
    cash: 1e60,
    universes: 4,
    levels: { multi_layering: 3, wormhole_dampening: 4 },
  };
  const state = { ...diamondDefaults, active, population: "5B", baseEB: "50s" };
  assert.doesNotMatch(endResults(state), /Multiversal Layering/);
  active.levels.wormhole_dampening = 5;
  assert.match(endResults(state), /Focus on growth/);
  assert.doesNotMatch(endResults(state), /No housing delay expected/);
});
