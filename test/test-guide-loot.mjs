import assert from "node:assert/strict";
import { test } from "node:test";
import { Window } from "happy-dom";
import worker from "../build/worker.js";
import data from "../src/data/guide-loot.json" with { type: "json" };
import { lootOdds, missionAt } from "../src/domain/guide-loot.js";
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
