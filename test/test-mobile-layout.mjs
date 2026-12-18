import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import worker from "../build/worker.js";

const page = await worker.fetch(new Request("https://example.test/"));
const html = await page.text();
const probe = `<script>
const all = s => Array.from(document.querySelectorAll(s));
const rows = {};
for (const el of all(".overall .stat")) {
  const y = el.offsetTop;
  rows[y] = (rows[y] || 0) + 1;
}
const clipped = all(".overall .stat, .stat-label, .stat-value, .goal, .inventory-subtabs button, .loadout .artifact-header, .loadout-change").filter(el => el.scrollWidth > el.clientWidth + 1 && el.clientWidth).map(el => [el.className, el.innerText, el.scrollWidth - el.clientWidth]);
document.body.textContent = "RESULT" + JSON.stringify([innerWidth, rows, clipped, all(".goal").map(el => el.innerText)]) + "END";
</script>`;
const file = resolve("build/mobile.html");
writeFileSync(file, html.replace("</body>", probe + "</body>"));
for (const width of [320, 375, 390, 430, 500, 700, 1440]) {
  const out = execFileSync(
    "google-chrome",
    [
      "--headless",
      "--no-sandbox",
      "--disable-gpu",
      "--hide-scrollbars",
      "--window-size=" + width + ",844",
      "--dump-dom",
      pathToFileURL(file).href,
    ],
    { encoding: "utf8", maxBuffer: 16000000, timeout: 15000 },
  );
  console.log(out.match(/RESULT(.*?)END/)?.[1] || "Missing layout result");
}
