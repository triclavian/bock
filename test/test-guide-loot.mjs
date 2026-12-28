import assert from "node:assert/strict";
import { test } from "node:test";
import { Window } from "happy-dom";
import worker from "../build/worker.js";
import data from "../src/data/guide-loot.json" with { type: "json" };
import {
  lootOdds,
  missionAt,
  targetCandidates,
} from "../src/domain/guide-loot.js";
import { renderLoot } from "../src/guides/loot.js";

const base = {
  ship: 10,
  duration: 2,
  stars: 5,
  research: 10,
  launches: 3,
  target: false,
};
function odds(id, tier, r, overrides = {}) {
  const row = data.artifacts.findIndex((a) => a.id === id);
  return lootOdds(
    missionAt(data, { ...base, ...overrides }),
    data.artifacts[row],
    row,
    tier,
    r,
  );
}

test("loot data covers all 21 artifacts, 3 materials, and 10 stones and is independently cacheable", async () => {
  assert.equal(data.artifacts.length, 34);
  assert.equal(
    data.artifacts.filter((a) => !a.material && !a.stone).length,
    21,
  );
  assert.equal(data.artifacts.filter((a) => a.material).length, 3);
  assert.equal(data.artifacts.filter((a) => a.stone).length, 10);
  assert.ok(
    data.artifacts
      .filter((a) => a.stone)
      .every((a) => Number.isInteger(a.fragId)),
  );
  const url = "https://example.test/guide-data/ship-loot.json";
  const response = await worker.fetch(new Request(url));
  assert.deepEqual(await response.json(), data);
  const cached = await worker.fetch(
    new Request(url, {
      headers: { "If-None-Match": response.headers.get("etag") },
    }),
  );
  assert.equal(cached.status, 304);
});

test("T4L Totem fitted rate becomes the chance of at least one across all slots", () => {
  const p = odds(0, 4, 3);
  assert.ok(p.rate > 1e-5 && p.rate < 3e-5);
  assert.ok(Math.abs(p.chance - (1 - (1 - p.rate) ** 612)) < 1e-12);
  assert.ok(p.median >= 150 && p.median <= 260);
  assert.equal(odds(0, 4, 3, { launches: 1 }).chance, p.single);
  assert.ok(
    Math.abs(
      odds(0, 4, 3, { launches: 6 }).chance - (1 - (1 - p.chance) ** 2),
    ) < 1e-12,
  );
  assert.ok(odds(0, 4, 3, { research: 0 }).chance < p.chance);
});

test("quality bounds, targeting, rarity gaps, materials, and stones stay distinct", () => {
  assert.equal(
    odds(0, 4, 0, { ship: 9, duration: 0, stars: 5 }).reason,
    "Needs 6★",
  );
  // Boundary item (T1 Ankh q=2.0 on Short Chicken Nine: 0★ maxQ=1.9, 1★ maxQ=2.0, 2★ maxQ=2.1)
  // reports the first star with a positive rate consistently from 0★ and 1★.
  assert.equal(
    odds(12, 1, 0, { ship: 1, duration: 0, stars: 0 }).reason,
    "Needs 2★",
  );
  assert.equal(
    odds(12, 1, 0, { ship: 1, duration: 0, stars: 1 }).reason,
    "Needs 2★",
  );
  assert.ok(odds(12, 1, 0, { ship: 1, duration: 0, stars: 2 }).rate > 0);
  assert.equal(odds(8, 1, 0).reason, "Below mission range");
  assert.ok(odds(8, 1, 0, { target: true }).rate > 0.015);
  assert.ok(odds(8, 4, 3, { target: true }).rate > 0);
  assert.equal(odds(8, 4, 1).reason, "No such rarity");
  assert.equal(odds(10, 4, 0).reason, "Craft only");
  // Fitted equation fills previously sparse Legendary cells cleanly.
  assert.ok(odds(8, 4, 3, { stars: 0 }).rate > 0);
  assert.equal(odds(24, 4, 3, { stars: 0 }).reason, "Needs 2★");
  assert.ok(odds(24, 4, 3, { stars: 2 }).rate > 0);
  assert.ok(odds(12, 3, 3).chance > 0);
  // Targeting lowers the effective ceiling below T4 Light of Eggendil (q=16.1).
  assert.ok(odds(5, 4, 0, { stars: 8 }).rate > 0);
  assert.equal(
    odds(5, 4, 0, { stars: 8, target: true }).reason,
    "Above target range",
  );
  // Materials have 3 tiers and respond to targeting (including T1 below minQuality).
  assert.equal(odds(17, 4, 0).reason, "No T4");
  assert.equal(odds(17, 1, 0).reason, "Below mission range");
  assert.ok(odds(17, 1, 0, { target: true }).rate > 0.04);
  assert.ok(odds(17, 2, 0, { target: true }).rate > odds(17, 2, 0).rate * 3);
  assert.ok(odds(18, 2, 0, { target: true }).rate > odds(18, 2, 0).rate * 3);
  assert.ok(odds(43, 3, 0, { target: true }).rate > odds(43, 3, 0).rate * 2);
  // Stones have separate T1 fragment vs T2-T4 stone targeting pools and craft-only T4s.
  assert.equal(odds(39, 4, 0).reason, "Craft only");
  assert.equal(odds(40, 4, 0).reason, "Craft only");
  assert.equal(odds(31, 4, 0).reason, "Craft only");
  assert.ok(odds(33, 4, 0, { stars: 8 }).rate > 0);
  assert.equal(odds(33, 1, 0, { stars: 8 }).reason, "Below mission range");
  assert.ok(odds(33, 1, 0, { stars: 8, target: true }).rate > 0.025);
  assert.ok(
    odds(39, 2, 0, { stars: 8, target: true }).rate >
      odds(39, 2, 0, { stars: 8 }).rate * 3,
  );
  const propT3 = odds(39, 3, 0, { stars: 8, target: true, launches: 1 });
  assert.ok(Math.abs(propT3.single * 100 - 36.85) < 3);
});

test("targeting reproduces threshold spikes and high-sample 8★ ExLiner per-launch benchmarks", () => {
  const book1 = odds(10, 1, 0, { stars: 1, target: true }).rate;
  const book2 = odds(10, 1, 0, { stars: 2, target: true }).rate;
  const book8 = odds(10, 1, 0, { stars: 8, target: true }).rate;
  assert.ok(book2 > book1 * 1.35 && book2 > book8 * 2);

  const loe4 = odds(5, 1, 0, { stars: 4, target: true }).rate;
  const loe5 = odds(5, 1, 0, { stars: 5, target: true }).rate;
  const loe8 = odds(5, 1, 0, { stars: 8, target: true }).rate;
  assert.ok(loe5 > loe4 * 1.35 && loe5 > loe8 * 1.5);

  // Empirical 8★ ExLiner Book-targeted T3C (185,886 / 71,784,474 at 249 cap) = 47.57% per launch.
  const bookT3 = odds(10, 3, 0, { stars: 8, target: true, launches: 1 });
  assert.ok(
    Math.abs(bookT3.single * 100 - 47.57) < 2,
    `Expected ~47.57% per launch, got ${(bookT3.single * 100).toFixed(2)}%`,
  );
});

test("all ship levels and mission lengths have valid probabilities", () => {
  let missions = 0;
  for (const [ship, s] of data.ships.entries()) {
    assert.equal(s.voyages.length, 3);
    for (const [duration, v] of s.voyages.entries())
      for (let stars = 0; stars <= v.maxStars; stars++) {
        missions++;
        for (const target of [false, true]) {
          const m = missionAt(data, { ...base, ship, stars, duration, target });
          assert.ok(m.capacity > 0);
          let found = false;
          for (const [i, a] of data.artifacts.entries())
            for (const [tier, t] of a.tiers.entries())
              for (const r of t.rarities) {
                const p = lootOdds(m, a, i, tier + 1, r);
                if (p.reason) continue;
                found = true;
                assert.ok(
                  p.rate > 0 &&
                    p.rate <= 1 &&
                    p.chance >= p.single &&
                    p.single > 0 &&
                    p.expected > 0 &&
                    p.chance <= 1 &&
                    p.median >= 1,
                );
              }
          if (!target) assert.ok(found, s.name);
        }
      }
  }
  assert.equal(missions, 180);
});

test("explorer updates in place, shows paired bars and expected drops, and resets invalid settings", () => {
  const win = new Window();
  try {
    const root = win.document.body;
    renderLoot(root, data);
    const get = (q) => root.querySelector(q);
    // Default T4 shows 31 rows (21 artifacts + 10 stones; 3-tier materials have no T4).
    assert.equal(root.querySelectorAll("tbody tr").length, 31);
    const lunarRow = data.artifacts.findIndex((a) => a.id === 33);
    get(`[data-odd="${lunarRow}-0"]`).click();
    assert.match(get(".loot-detail").textContent, /T4 Lunar Stone · Odds/);
    get('[data-odd="3-3"]').click();
    assert.match(get(".loot-detail").textContent, /T4L Lunar Totem/);
    assert.match(get(".loot-detail").textContent, /Est\..*per item/);
    assert.match(get(".loot-detail").textContent, /avg in 3/);
    assert.equal(get("[name=double]"), null);
    const uBars = () =>
      Array.from(
        root.querySelectorAll(".loot-chart .loot-val-u"),
        (el) => el.textContent,
      );
    const tBars = () =>
      Array.from(
        root.querySelectorAll(".loot-chart .loot-val-t"),
        (el) => el.textContent,
      );
    const p = odds(0, 4, 3);
    const pt = odds(0, 4, 3, { target: true });
    assert.deepEqual(
      uBars(),
      [1, 3, 10, 30, 100].map(
        (n) =>
          Number((100 * (1 - (1 - p.rate) ** (204 * n))).toPrecision(3)) + "%",
      ),
    );
    assert.equal(tBars().length, 5);
    assert.ok(pt.rate > 0);
    get('.loot-chart [value="30"]').click();
    assert.equal(get("[name=stars]").value, "5");
    assert.equal(get('[data-odd="3-3"]').textContent.trim(), uBars()[3]);
    assert.match(get(".loot-detail").textContent, /avg in 30/);
    const before = uBars();
    get("[name=stars]").value = "8";
    get("[name=stars]").dispatchEvent(new win.Event("input"));
    assert.notDeepEqual(uBars(), before);
    assert.equal(get('[data-odd="3-3"]').textContent.trim(), uBars()[3]);
    assert.equal(get("[name=stars]").value, "8");
    // Crafting materials show expected drops for both untargeted and targeted in 30 launches.
    get('[data-choice=tier][value="3"]').click();
    const geodeRow = data.artifacts.findIndex((a) => a.id === 18);
    get(`[data-odd="${geodeRow}-0"]`).click();
    const geodeText = get(".loot-detail").textContent;
    assert.match(geodeText, /Untargeted.*avg in 30.*Targeted.*avg in 30/s);
    assert.equal(
      root.querySelectorAll(".loot-chart .loot-track.is-untargeted").length,
      5,
    );
    assert.equal(
      root.querySelectorAll(".loot-chart .loot-track.is-targeted").length,
      5,
    );
    get('[data-choice=tier][value="1"]').click();
    assert.equal(get(".loot-detail"), null);
    // T1 includes all 21 artifacts + 3 crafting materials + 10 stone fragments.
    assert.equal(root.querySelectorAll("tbody tr").length, 34);
    // With targeting off on 8★ ExLiner T1, Gold Meteorite ("Below mission range") is still
    // clickable so users can open the paired Untargeted vs Targeted comparison chart directly.
    const goldRow = data.artifacts.findIndex((a) => a.id === 17);
    const goldBtn = get(`[data-odd="${goldRow}-0"]`);
    assert.ok(goldBtn, "Gold Meteorite reason cell opens paired chart");
    assert.equal(goldBtn.textContent.trim(), "Below mission range");
    goldBtn.click();
    assert.match(get(".loot-detail").textContent, /T1 Gold Meteorite/);
    assert.match(get(".loot-detail").textContent, /Below mission range/);
    assert.match(get(".loot-detail").textContent, /avg in 30/);
    assert.ok(get(".loot-chart.is-paired"));
    get("[name=target]").click();
    assert.ok(get('[data-odd="0-0"]'));
    // Clicking a stone on T1 labels it as a Fragment without a rarity letter.
    get(`[data-odd="${lunarRow}-0"]`).click();
    assert.match(get(".loot-detail").textContent, /T1 Lunar Stone Fragment/);
    // Craft-only rows (T4 Book of Basan) stay non-clickable.
    get('[data-choice=tier][value="4"]').click();
    const bookRow = data.artifacts.findIndex((a) => a.id === 10);
    assert.equal(get(`[data-odd="${bookRow}-0"]`), null);
    get('[data-choice=tier][value="1"]').click();
    const select = get("[name=ship]");
    select.value = "0";
    select.dispatchEvent(new win.Event("change", { bubbles: true }));
    assert.ok(get("[name=target]").disabled);
    assert.equal(get("[name=stars]").value, "0");
    assert.ok(get('[data-odd="3-0"]'));
    // Non-targetable ships use single bars without a targeted row.
    get('[data-odd="3-0"]').click();
    assert.equal(get(".loot-chart.is-paired"), null);
    assert.match(get(".loot-detail").textContent, /avg in 30/);
  } finally {
    win.close();
  }
});

test("table and paired launch bars show absolute odds across rarity columns", () => {
  const win = new Window();
  try {
    const root = win.document.body;
    renderLoot(root, data);
    const get = (q) => root.querySelector(q);
    const ship = get("[name=ship]");
    ship.value = "5";
    ship.dispatchEvent(new win.Event("change", { bubbles: true }));
    get('[data-choice=tier][value="3"]').click();
    get('[data-choice=launches][value="10"]').click();
    const fill = (q) => Number(get(q).style.getPropertyValue("--chance"));
    const settings = { ship: 5, stars: 4, launches: 10 };
    for (const r of [0, 1, 2])
      assert.equal(
        fill(`[data-odd="6-${r}"] .loot-track`),
        odds(6, 3, r, settings).chance,
      );
    get('[data-odd="6-2"]').click();
    for (const launches of [1, 3, 10, 30, 100]) {
      assert.equal(
        fill(`.loot-chart [value="${launches}"] .loot-track.is-untargeted`),
        odds(6, 3, 2, { ...settings, launches, target: false }).chance,
      );
      assert.equal(
        fill(`.loot-chart [value="${launches}"] .loot-track.is-targeted`),
        odds(6, 3, 2, { ...settings, launches, target: true }).chance,
      );
    }
  } finally {
    win.close();
  }
});

test("targetCandidates ranks top missions, switches rate modes, and handles craft-only or low-star targets", () => {
  const maxStars = data.ships.map((s) => s.voyages[2].maxStars);
  const goldIdx = data.artifacts.findIndex((a) => a.id === 17);
  const gussetIdx = data.artifacts.findIndex((a) => a.id === 8);
  const propIdx = data.artifacts.findIndex((a) => a.id === 39);
  const metroIdx = data.artifacts.findIndex((a) => a.id === 24);
  const bookIdx = data.artifacts.findIndex((a) => a.id === 10);

  // Fast material drops use per-day mode.
  const t3Gold = targetCandidates(data, {
    artifactIndex: goldIdx,
    tier: 3,
    rarity: 0,
    starsByShip: maxStars,
    research: 10,
    ftl: 60,
  });
  assert.equal(t3Gold.status, "ok");
  assert.equal(t3Gold.mode, "per-day");
  assert.equal(t3Gold.rows[0].ship, 10);
  assert.equal(t3Gold.rows[0].duration, 2);
  assert.equal(t3Gold.rows[0].target, true);
  assert.ok(t3Gold.rows[0].perDay > 15 && t3Gold.rows[0].perDay < 30);
  assert.ok(t3Gold.rows.length <= 5);
  assert.ok(
    t3Gold.rows.every(
      (r, i) => i === 0 || r.perDay <= t3Gold.rows[i - 1].perDay,
    ),
  );

  // T1 Gold favors short Chicken Heavy (no targeting available on early ships).
  const t1Gold = targetCandidates(data, {
    artifactIndex: goldIdx,
    tier: 1,
    rarity: 0,
    starsByShip: maxStars,
    research: 10,
    ftl: 60,
  });
  assert.equal(t1Gold.mode, "per-day");
  assert.equal(t1Gold.rows[0].ship, 2);
  assert.equal(t1Gold.rows[0].duration, 0);
  assert.equal(t1Gold.rows[0].target, false);

  // Mid-rate stones (~0.9/day) use per-week mode.
  const t3Prop = targetCandidates(data, {
    artifactIndex: propIdx,
    tier: 3,
    rarity: 0,
    starsByShip: maxStars,
    research: 10,
    ftl: 60,
  });
  assert.equal(t3Prop.mode, "per-week");
  assert.ok(t3Prop.rows[0].perDay * 7 > 5 && t3Prop.rows[0].perDay * 7 < 8);

  // Rare legendary drops switch to time-per-item mode and drop <5% noise rows.
  const t4lGusset = targetCandidates(data, {
    artifactIndex: gussetIdx,
    tier: 4,
    rarity: 3,
    starsByShip: maxStars,
    research: 10,
    ftl: 60,
  });
  assert.equal(t4lGusset.status, "ok");
  assert.equal(t4lGusset.mode, "per-item");
  assert.equal(t4lGusset.rows[0].ship, 10);
  assert.equal(t4lGusset.rows[0].target, true);
  assert.ok(
    t4lGusset.rows[0].daysPerItem > 45 && t4lGusset.rows[0].daysPerItem < 90,
  );
  assert.equal(t4lGusset.rows.length, 4);
  const best = t4lGusset.rows[0];
  assert.equal(best.medianLaunches, 79);
  assert.equal(best.medianDays, 43.2); // 27 complete batches of three.

  // Lower FTL slows time-based rate proportionally without affecting early ships (<4).
  const t3GoldNoFtl = targetCandidates(data, {
    artifactIndex: goldIdx,
    tier: 3,
    rarity: 0,
    starsByShip: maxStars,
    research: 10,
    ftl: 0,
  });
  assert.ok(
    Math.abs(t3GoldNoFtl.rows[0].perDay / t3Gold.rows[0].perDay - 0.4) < 1e-9,
  );
  const t1GoldNoFtl = targetCandidates(data, {
    artifactIndex: goldIdx,
    tier: 1,
    rarity: 0,
    starsByShip: maxStars,
    research: 10,
    ftl: 0,
  });
  assert.equal(t1GoldNoFtl.rows[0].perDay, t1Gold.rows[0].perDay);

  // Craft-only tiers report craft-only explicitly.
  const t4Book = targetCandidates(data, {
    artifactIndex: bookIdx,
    tier: 4,
    rarity: 3,
    starsByShip: maxStars,
  });
  assert.equal(t4Book.status, "craft-only");
  assert.equal(t4Book.rows.length, 0);

  // Low stars report needs-stars with the minimum unlock star hint.
  const lowStars = data.ships.map(() => 0);
  const blocked = targetCandidates(data, {
    artifactIndex: metroIdx,
    tier: 4,
    rarity: 3,
    starsByShip: lowStars,
  });
  assert.equal(blocked.status, "needs-stars");
  assert.equal(blocked.unlock.stars, 2);
});

test("Loot Target UI shares ship stars, Zero-G, and FTL with Mission settings and switches rate/time units", () => {
  const win = new Window();
  try {
    const explorer = win.document.createElement("div");
    const target = win.document.createElement("div");
    win.document.body.append(explorer, target);
    const farm = {
      ship: 10,
      stars: { 10: 5, 9: 7, 8: 3 },
      research: 8,
      ftl: 40,
    };
    renderLoot(explorer, data, farm, target);

    // Defaults to T3 Gold Meteorite with items/day and saved stars/research/FTL.
    assert.match(target.querySelector(".target-rate").textContent, /\/ day$/);
    assert.match(
      target.querySelector("#target-foot").textContent,
      /Zero-G 8 \(\+40%\) · FTL 40 \(−40%\)/,
    );
    assert.equal(target.querySelector("#target-rarities").textContent, "");
    assert.equal(target.querySelector('[data-ship-stars="10"]').value, "5");
    assert.equal(target.querySelector('[data-ship-stars="9"]').value, "7");

    // Switching to T4L Gusset switches intelligently to time/drop (months).
    const gussetIdx = data.artifacts.findIndex((a) => a.id === 8);
    const goalSelect = target.querySelector('[name="goalItem"]');
    goalSelect.value = String(gussetIdx);
    goalSelect.dispatchEvent(new win.Event("change", { bubbles: true }));
    target.querySelector('[data-target-tier="4"]').click();
    target.querySelector('[data-target-rarity="3"]').click();
    assert.match(
      target.querySelector(".target-rate").textContent,
      /mo \/ drop$/,
    );
    assert.match(target.querySelector(".target-sub").textContent, /50% in/);
    // At 7★ Henerprise vs 5★ Henliner, 7★ Henerprise leads T4L Gusset!
    assert.equal(
      target.querySelector(".target-row.is-best strong").textContent,
      "Henerprise",
    );

    const first = target.querySelector(".target-row");
    const toggle = first.querySelector(".target-toggle");
    first.querySelector("select").click();
    assert.equal(toggle.getAttribute("aria-expanded"), "false");
    first.querySelector(".target-rate").click();
    assert.equal(toggle.getAttribute("aria-expanded"), "true");
    assert.doesNotMatch(first.textContent, /Speed vs/);
    const second = target.querySelectorAll(".target-row")[1];
    second.querySelector(".target-toggle").click();
    assert.match(second.textContent, /Speed vs. #1/);
    const slider = first.querySelector("input");
    const [best] = targetCandidates(data, {
      artifactIndex: gussetIdx,
      tier: 4,
      rarity: 3,
      starsByShip: farm.stars,
      research: farm.research,
      ftl: farm.ftl,
    }).rows;
    for (const p of [90, 50, 75, 95]) {
      first.querySelector(`button[value="${p}"]`).click();
      const launches = Number(slider.value) * 3;
      assert.ok(1 - (1 - best.single) ** launches >= p / 100);
      assert.ok(1 - (1 - best.single) ** (launches - 3) < p / 100);
      if (p === 50)
        assert.ok(
          first
            .querySelector(".target-chance-head strong")
            .textContent.endsWith(
              first
                .querySelector(".target-sub")
                .textContent.split("50% in ")[1],
            ),
        );
    }
    slider.value = "0";
    slider.dispatchEvent(new win.Event("input", { bubbles: true }));
    assert.match(
      slider.getAttribute("aria-valuetext"),
      /^0% chance in 0m, 0 launches$/,
    );
    toggle.click();
    assert.ok(first.querySelector(".target-timeline").hidden);

    // Changing Henliner stars inline in Loot Target updates the top explorer too!
    const henlinerStar = target.querySelector('[data-ship-stars="10"]');
    henlinerStar.value = "8";
    henlinerStar.dispatchEvent(new win.Event("change", { bubbles: true }));
    assert.equal(explorer.querySelector('[name="stars"]').value, "8");
    assert.equal(
      target.querySelector(".target-row.is-best strong").textContent,
      "Atreggies Henliner",
    );
    assert.equal(explorer.querySelector(".farm-source .is-farm"), null);

    // Changing Zero-G in the top explorer syncs into Loot Target.
    const topResearch = explorer.querySelector('[name="research"]');
    topResearch.value = "10";
    topResearch.dispatchEvent(new win.Event("change", { bubbles: true }));
    assert.equal(target.querySelector('[name="targetResearch"]').value, "10");
    assert.match(
      target.querySelector("#target-foot").textContent,
      /Zero-G 10 \(\+50%\)/,
    );

    // Max all ★ updates all ships in both views; Restore farm restores saved stars, Zero-G, and FTL.
    target.querySelector("[data-target-max]").click();
    const ftl = target.querySelector('[name="ftl"]');
    ftl.value = "60";
    ftl.dispatchEvent(new win.Event("change", { bubbles: true }));
    assert.match(
      target.querySelector(".target-sub").textContent,
      /114 launches · 50% in 43 days/,
    );
    assert.equal(target.querySelector('[data-fleet-stars="9"]').value, "8");
    target.querySelector("[data-target-reset]").click();
    assert.equal(explorer.querySelector('[name="stars"]').value, "5");
    assert.equal(explorer.querySelector('[name="research"]').value, "8");
    assert.equal(target.querySelector('[name="ftl"]').value, "40");
    assert.ok(explorer.querySelector(".farm-source .is-farm"));
  } finally {
    win.close();
  }
});

test("Loot target limits farm recommendations to flown ships until previewed", () => {
  const win = new Window();
  try {
    const explorer = win.document.createElement("div");
    const target = win.document.createElement("div");
    win.document.body.append(explorer, target);
    renderLoot(
      explorer,
      data,
      { ship: 2, stars: { 2: 1 }, research: 0, ftl: 0 },
      target,
    );
    const find = (q) => target.querySelector(q);
    assert.match(find(".target-empty").textContent, /ships flown/);
    find("[data-toggle-unflown]").click();
    assert.match(find(".target-row").textContent, /Unflown/);
    find("[data-target-reset]").click();
    find('[data-target-tier="1"]').click();
    assert.ok(find(".target-row"));
    assert.doesNotMatch(find("#target-results").textContent, /Unflown/);
  } finally {
    win.close();
  }
});
