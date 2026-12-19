import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { progressDemo } from "../src/domain/progress-demo.js";
import { setupDom } from "./helpers/dom.mjs";

for (const empty of [false, true]) {
  test(
    empty
      ? "rarity lanes distinguish zero counts from unknown history"
      : "rarity lanes keep small inventories readable beside thousands of Common artifacts",
    async () => {
      const { window } = setupDom(
        readFileSync("src/page.html", "utf8"),
        new Map(),
        "https://example.test/",
        false,
      );
      const eid = "EI1234567890123456";
      const profile = JSON.parse(
        readFileSync("test/fixtures/pov.json", "utf8"),
      );
      profile.eiUserId = eid;
      const base = progressDemo().at(-1);
      const now = Date.now() / 1000;
      const snapshots = [1, 2].map((mult, index) => ({
        ...base,
        t: now - (2 - index) * 86400,
        common: empty ? 0 : 10000 * mult,
        rare: empty ? 0 : 100 * mult,
        epic: empty ? null : 10 * mult,
        legendary: empty ? 0 : mult,
        artifacts: empty ? 0 : 10111 * mult,
      }));
      window.fetch = async (url) =>
        new window.Response(
          JSON.stringify(
            url === "/api/profile"
              ? profile
              : url === "/api/progress"
                ? { snapshots, nextCursor: null }
                : { known: true, enabled: true },
          ),
        );
      window.HTMLElement.prototype.scrollIntoView = () => {};
      try {
        window.eval(readFileSync("build/browser.js", "utf8"));
        const $ = (id) => window.document.getElementById(id);
        $("eid").value = eid;
        $("load-btn").click();
        for (
          let i = 0;
          i < 40 && !$("profile-pill").classList.contains("is-connected");
          i++
        )
          await new Promise((resolve) => setImmediate(resolve));
        assert.ok($("profile-pill").classList.contains("is-connected"));
        $("tab-progress").click();
        for (
          let i = 0;
          i < 40 && !$("progress-rar-chart").querySelector(".rarity-lane");
          i++
        )
          await new Promise((resolve) => setImmediate(resolve));
        const chart = $("progress-rar-chart");
        const lanes = [...chart.querySelectorAll(".rarity-lane")];
        assert.equal(lanes.length, 4);
        assert.doesNotMatch(chart.innerHTML, /NaN|Infinity|progress-area/);
        assert.match(
          $("progress-rar-legend").textContent,
          /Separate scale per rarity/,
        );
        assert.equal(chart.querySelector("svg").getAttribute("height"), "360");
        assert.equal(
          $("progress-te-chart").querySelector("svg").getAttribute("height"),
          "360",
        );
        assert.equal(
          $("progress-ge-chart").querySelector("svg").getAttribute("height"),
          "360",
        );
        if (empty) {
          assert.match(lanes[2].textContent, /—.*No history yet/s);
          assert.equal(lanes[2].querySelector("path"), null);
          assert.equal(chart.querySelectorAll(".rarity-line").length, 3);
        } else {
          assert.match(lanes[0].textContent, /Common.*20,000/s);
          assert.match(lanes[3].textContent, /Legendary.*2/s);
          lanes.forEach((lane, index) => {
            const path = lane.querySelector("path").getAttribute("d");
            const firstY = Number(path.match(/^M[\d.]+ ([\d.]+)/)[1]);
            const nextY = Number(path.match(/V([\d.]+)/)[1]);
            assert.equal(
              firstY - nextY,
              20,
              "each doubling has the same readable height on its own scale",
            );
            assert.equal(nextY, 42 + index * 82);
            const text = lane.querySelectorAll("text");
            assert.ok(
              Number(text[2].getAttribute("y")) -
                Number(text[0].getAttribute("y")) >=
                24,
              "axis labels stay below the rarity heading",
            );
          });
          const svg = chart.querySelector("svg");
          svg.getBoundingClientRect = () => ({ left: 0, width: 220 });
          chart.onpointermove({ target: svg, clientX: 212 });
          assert.equal(chart.querySelectorAll(".cursor circle").length, 4);
          assert.match(chart.querySelector(".tip").textContent, /Legendary2/);
          chart.onclick({ target: svg, clientX: 212 });
          assert.match($("progress-pin").textContent, /Pinned/);
        }
      } finally {
        await window.happyDOM.close();
      }
    },
  );
}
