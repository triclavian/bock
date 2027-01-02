import assert from "node:assert/strict";
import { test } from "node:test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { progressHtml } from "../src/ui/enlightenment-progress.js";
import { shipRow } from "../src/ui/ship-flights.js";
import { gearCards } from "../src/ui/coop-members.js";
import { catalogMap } from "../src/domain/catalog.js";
import { PAGE } from "../build/page.js";

test("dashboard aligns labels and values at responsive widths", (t) => {
  const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
  if (!existsSync(chrome)) return t.skip("Chrome is unavailable");
  const dir = mkdtempSync(join(tmpdir(), "bock-layout-"));
  try {
    const file = join(dir, "layout.html");
    const trophies = progressHtml(
      {
        stats: { population: 800e6 },
        claimedTrophy: 3,
        growthRate: 120000,
        growthCapacity: 8e9,
        away: true,
      },
      {
        eb: 0.5,
        actualEB: 2e18,
        gear: "T4L Gusset + T3/T3/T2 Clarity",
        gusset: { code: "T4L", stones: ["T3", "T3", "T2"] },
        wd: 0,
        ready: true,
      },
      Date.UTC(2026, 11, 22),
    );
    const ship = shipRow(
      {
        name: "Atreggies Henliner",
        voyage: "Extended",
        launchStars: 8,
        durationSeconds: 3600,
        returnsAt: 1800000000,
      },
      0,
    );
    const sampleStone = (key) => catalogMap.get(key);
    const sampleGear = gearCards(
      [
        {
          ...catalogMap.get("24:3:3"),
          stones: [
            sampleStone("37:2:0"),
            sampleStone("37:2:0"),
            sampleStone("38:2:0"),
          ],
        },
        {
          ...catalogMap.get("27:3:3"),
          stones: [sampleStone("37:2:0"), sampleStone("37:2:0")],
        },
        {
          ...catalogMap.get("26:3:1"),
          stones: [sampleStone("38:2:0")],
        },
        {
          ...catalogMap.get("8:3:3"),
          stones: [
            sampleStone("37:2:0"),
            sampleStone("37:2:0"),
            sampleStone("37:2:0"),
          ],
        },
      ],
      4,
    );
    const script = `<script>
      const report = [];
      const box = el => el.getBoundingClientRect();
      const frame = document.querySelector("iframe");
      const doc = frame.contentDocument;
      const get = selector => doc.querySelector(selector);
      doc.open();
      doc.write("<!doctype html>" + document.getElementById("dashboard").innerHTML);
      doc.close();
      get('[data-farm-index="1"]').click();
      get('#bottleneck [data-upgrade="artifacts"]').click();
      const comparison = get("#metric-unit");
      if (comparison.textContent !== "Delivery vs equipped" || get("#multiplier").textContent !== "+34%")
        report.push("delivery comparison");
      const progress = get("#contract-progress");
      progress.hidden = false;
      progress.innerHTML = '<details class="contract-score"><summary>Est. score <b>125,000 CXP</b> with 20 chicken runs</summary></details>';
      const score = get(".contract-score");
      const style = frame.contentWindow.getComputedStyle(score);
      if (style.borderTopWidth !== "0px" || style.paddingLeft !== "0px" ||
          frame.contentWindow.getComputedStyle(score.querySelector("summary")).fontSize !== style.fontSize)
        report.push("contract score styling");
      const coopMembers = get("#coop-members");
      coopMembers.hidden = false;
      coopMembers.innerHTML = '<div class="member-heading">Coop <span>4/6 members</span></div><div class="member-table-scroll"><table class="member-table"><tbody><tr class="member-row"><th scope="row">h3lmdallr</th><td>17m ago</td><td>6.69 q</td><td>12.0 q</td><td>12.0 q</td><td>14.0 q</td><td>10 o%</td><td>Gear</td></tr><tr class="member-gear-row"><td colspan="8">' + ${JSON.stringify(sampleGear)} + '<div class="member-boosts"><span>1020× Tachyon Prism</span></div></td></tr></tbody></table></div>';
      const strip = get("#enlightenment-progress");
      strip.hidden = false;
      strip.innerHTML = ${JSON.stringify(trophies)};
      get("#ship-flights").hidden=false;
      get("#ship-flights-list").innerHTML='<div class="ship-flight-group"><ul>'+ ${JSON.stringify(ship)} +'</ul></div>';
      const card=get(".ship-flight-info");
      const chip=get(".flight-voyage");
      get("#profile-pill").classList.add("is-connected");
      get("#profile-name").textContent = "A longer farm name";
      get("#refresh-btn").classList.remove("hidden");
      get("#inventory-count").textContent = "(21,421)";
      get("#stone-inventory-count").textContent = "(9,924)";
      get('[data-stat="earnings"] .stat-number').innerHTML = '31.7 <span class="suffix">s%</span>';
      get('[data-stat="gold"] .stat-number').innerHTML = '1.45 <span class="suffix">M</span>';
      get('[data-stat="soul"] .stat-number').innerHTML = '345.6 <span class="suffix">q</span>';
      for (const width of [320, 360, 375, 381, 393, 412, 480, 700, 701, 768, 800, 960, 961, 1070, 1100, 1101, 1280, 1440]) {
        frame.width = width;
        const rows = new Map();
        const errors = [];
        if (width <= 700) {
          const scroll = coopMembers.querySelector(".member-table-scroll");
          const cards = [...coopMembers.querySelectorAll(".member-loadout .artifact")];
          for (const pos of [0, scroll.scrollWidth]) {
            scroll.scrollLeft = pos;
            const sBox = box(scroll);
            const widths = cards.map(c => box(c).width);
            if (cards.length !== 4 || Math.max(...widths) - Math.min(...widths) > 1)
              errors.push("member gear widths@" + pos + ":" + widths.map(w => w.toFixed(1)).join(","));
            if (cards.some(c => box(c).left < sBox.left - 1 || box(c).right > sBox.right + 1))
              errors.push("member gear clipped@" + pos);
          }
          scroll.scrollLeft = 0;

          const loadout = get("#loadout");
          const loadoutCards = [...loadout.querySelectorAll(":scope > .artifact")];
          const loadoutBox = box(loadout);
          const loadoutWidths = loadoutCards.map(c => box(c).width);
          if (
            loadoutCards.length !== 4 ||
            new Set(loadoutCards.map(c => Math.round(box(c).top))).size !== 1 ||
            Math.max(...loadoutWidths) - Math.min(...loadoutWidths) > 1
          )
            errors.push("loadout 4-wide:" + loadoutWidths.map(w => w.toFixed(1)).join(","));
          if (loadoutCards.some(c => box(c).left < loadoutBox.left - 1 || box(c).right > loadoutBox.right + 1))
            errors.push("loadout clipped");

          const firstLoadoutCard = loadout.querySelector("[data-card-tip]");
          if (firstLoadoutCard) {
            firstLoadoutCard.click();
            const detailTip = get("#artifact-detail-tip");
            const tipBox = box(detailTip);
            if (detailTip.hidden || tipBox.left < 10 || tipBox.right > width - 10)
              errors.push("detail tip bounds:" + tipBox.left.toFixed(1) + "," + tipBox.right.toFixed(1));
            firstLoadoutCard.click();
          }

          const invView = get("#inventory-view");
          invView.value = "cards";
          invView.dispatchEvent(new frame.contentWindow.Event("change"));
          const invGrid = get("#inventory-grid");
          const invRow = [...invGrid.querySelectorAll(".inventory-card")].slice(0, 4);
          const invBox = box(invGrid);
          const invWidths = invRow.map(c => box(c).width);
          if (
            invRow.length === 4 &&
            (new Set(invRow.map(c => Math.round(box(c).top))).size !== 1 ||
              Math.max(...invWidths) - Math.min(...invWidths) > 1)
          )
            errors.push("inventory 4-wide:" + invWidths.map(w => w.toFixed(1)).join(","));
          if (invRow.some(c => box(c).left < invBox.left - 1 || box(c).right > invBox.right + 1))
            errors.push("inventory clipped");
          invView.value = "overview";
          invView.dispatchEvent(new frame.contentWindow.Event("change"));
          const firstFamily = invGrid.querySelector("[data-family-expand]");
          if (firstFamily) {
            firstFamily.click();
            const familyCards = [...invGrid.querySelectorAll(".family-cards .inventory-card")];
            if (familyCards.length > 1) {
              const row = familyCards.slice(0, Math.min(4, familyCards.length));
              const fWidths = row.map(c => box(c).width);
              const fBox = box(invGrid.querySelector(".family-cards"));
              if (
                new Set(row.map(c => Math.round(box(c).top))).size !== 1 ||
                Math.max(...fWidths) - Math.min(...fWidths) > 1 ||
                row.some(c => box(c).left < fBox.left - 1 || box(c).right > fBox.right + 1)
              )
                errors.push("family cards 4-wide:" + fWidths.map(w => w.toFixed(1)).join(","));
            }
            invGrid.querySelector("[data-family-expand]")?.click();
          }
          invView.value = "auto";
          invView.dispatchEvent(new frame.contentWindow.Event("change"));
        }
        if (score.scrollWidth > score.clientWidth + 1) errors.push("contract score overflow");
        const lineHeight = parseFloat(frame.contentWindow.getComputedStyle(comparison).lineHeight);
        if (!comparison.clientWidth || box(comparison).height > lineHeight + 1)
          errors.push("delivery comparison wrapped");
        if (!card.clientWidth || card.scrollWidth > card.clientWidth+1 || Math.abs(box(chip).right - box(card).right)>1 || Math.abs(box(chip).top-box(card).top)>1 || box(get(".ship-stars")).right > box(chip).left)
          errors.push("voyage chip placement");
        const medals = [...strip.querySelectorAll("li")];
        if (medals.length !== 5 || new Set(medals.map(el => box(el).top)).size !== 1)
          errors.push("trophies wrapped");
        if (!strip.clientWidth || [strip, ...medals].some(el => el.scrollWidth > el.clientWidth + 1))
          errors.push("trophy overflow");
        for (const cell of doc.querySelectorAll(".overall .stat")) {
          const row = box(cell).top;
          const value = cell.querySelector(".stat-value");
          const label = cell.querySelector(".stat-label");
          if (label.scrollWidth > label.clientWidth + 1 || value.scrollWidth > value.clientWidth + 1)
            errors.push("overflow " + cell.dataset.stat);
          const positions = [box(label).top, box(value).top, box(value).bottom];
          if (!rows.has(row)) rows.set(row, positions);
          if (positions.some((v, i) => Math.abs(rows.get(row)[i] - v) > 1))
            errors.push(cell.dataset.stat || "completion");
        }
        if (rows.size !== (width > 1100 ? 1 : 2)) errors.push("rows");
        const headerEl = get(".site-header");
        const header = get(".header-inner");
        const donate = box(get("#header-donate"));
        const settings = box(get("#settings-btn"));
        const pill = box(get("#profile-pill"));
        const padding = parseFloat(frame.contentWindow.getComputedStyle(header).paddingRight);
        if (Math.abs(box(header).right - padding - donate.right) > 1) errors.push("donate");
        if (box(headerEl).height > 62) errors.push("header tall");
        if (Math.abs(settings.top - donate.top) > 1 || Math.abs(pill.top - donate.top) > 2) errors.push("actions misaligned");
        if (width > 960 && box(get(".identity")).right > box(get(".site-nav")).left) errors.push("nav overlap");
        if (width > 960 && box(get(".site-nav")).right > pill.left) errors.push("pill overlap");
        if (width <= 960 && box(get(".site-header-left")).right > pill.left) errors.push("mobile header overlap");
        const subtabs = [...doc.querySelectorAll(".inventory-subtabs button")];
        if (new Set(subtabs.map(b => Math.round(box(b).height))).size !== 1 || subtabs.some(b => box(b).height > 44))
          errors.push("subtabs wrapped");
        const craft = get(".craft-options");
        const craftItems = [...craft.children];
        if (craftItems.some(el => box(el).top >= box(craftItems[0]).bottom))
          errors.push("craft options wrapped");
        if (errors.length) report.push([width, errors]);
      }
      const customBtn = get('#goals [data-goal="custom"]');
      if (customBtn) {
        customBtn.click();
        for (const width of [320, 375, 412, 700]) {
          frame.width = width;
          const errors = [];
          const customSlots = [...get("#loadout").querySelectorAll(".custom-slot")];
          const customWidths = customSlots.map(s => box(s).width);
          if (
            customSlots.length === 4 &&
            (new Set(customSlots.map(s => Math.round(box(s).top))).size !== 1 ||
              Math.max(...customWidths) - Math.min(...customWidths) > 1)
          )
            errors.push("custom 4-wide:" + customWidths.map(w => w.toFixed(1)).join(","));
          for (const slotIndex of [0, 1, 2, 3]) {
            const trigger = get("#custom-slot-" + slotIndex);
            if (!trigger) continue;
            trigger.click();
            const popup = get("#custom-popup-" + slotIndex);
            const pBox = box(popup);
            if (popup.hidden || pBox.left < 10 || pBox.right > width - 10)
              errors.push("custom popup " + slotIndex + ":" + pBox.left.toFixed(1) + "," + pBox.right.toFixed(1));
            trigger.click();
          }
          if (errors.length) report.push(["custom@" + width, errors]);
        }
      }
      document.body.textContent = "RESULT " + JSON.stringify(report);
    </script>`;
    const offlinePage = PAGE.replace(
      /<link\b[^>]*href="https:\/\/[^"]*"[^>]*>/gi,
      "",
    );
    writeFileSync(
      file,
      `<!doctype html><iframe height="1200" style="border:0"></iframe><template id="dashboard">${offlinePage}</template>${script}`,
    );
    const html = execFileSync(
      chrome,
      [
        "--headless",
        "--disable-gpu",
        "--no-first-run",
        "--user-data-dir=" + dir,
        "--dump-dom",
        pathToFileURL(file).href,
      ],
      {
        encoding: "utf8",
        timeout: 30000,
        maxBuffer: 8e6,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    assert.equal(html.match(/RESULT (\[.*?\])<\/body>/)?.[1], "[]");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
