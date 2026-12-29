import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { database, api } from "./cloudflare.mjs";
import { uploadAssets } from "./assets.mjs";
const { id } = await database();
const path = "workers/scripts/bock";
const service = "bock-collector";
async function upload(scriptPath, privateService) {
  const form = new FormData();
  const settings = {
    main_module: privateService ? "collector.js" : "index.js",
    compatibility_date: "2026-06-01",
    bindings: [
      { type: "d1", name: "DB", id },
      ...(privateService
        ? []
        : [{ type: "service", name: "COLLECTOR", service }]),
    ],
    observability: { enabled: false },
  };
  if (!privateService) {
    settings.keep_bindings = ["secret_text"];
    settings.assets = await uploadAssets(scriptPath, api);
  }
  form.set(
    "metadata",
    new Blob([JSON.stringify(settings)], { type: "application/json" }),
    "metadata.json",
  );
  form.set(
    "index.js",
    new Blob([readFileSync("dist/server/index.js")], {
      type: "application/javascript+module",
    }),
    "index.js",
  );
  if (privateService)
    form.set(
      "collector.js",
      new Blob(['export { collector as default } from "./index.js";'], {
        type: "application/javascript+module",
      }),
      "collector.js",
    );
  await api(scriptPath, "PUT", form);
}
const privatePath = "workers/scripts/" + service;
await upload(privatePath, true);
await api(privatePath + "/subdomain", "POST", {
  enabled: false,
  previews_enabled: false,
});
await upload(path, false);
console.log("Worker ready");
await api(path + "/subdomain", "POST", {
  enabled: true,
  previews_enabled: false,
});
const cron = "* * * * *";
await api(path + "/schedules", "PUT", [{ cron }]);
const schedules = await api(path + "/schedules");
if (schedules.schedules?.length !== 1 || schedules.schedules[0].cron !== cron)
  throw Error("Check scheduled triggers");
console.log("Scheduled", cron);
const origin = "https://bock.triclavian.workers.dev";
for (let i = 0; i < 12; i++) {
  try {
    const res = await fetch(origin, { redirect: "error" });
    if (!res.ok || !(await res.text()).includes("github.com/triclavian/bock"))
      throw Error("Home HTTP " + res.status);
    const icon = "/assets/afx_ornate_gusset_4.webp";
    const reportPath = "/guide-data/contract-score.pdf";
    for (const [url, file, type] of [
      [icon, icon, "image/webp"],
      [icon.replace(".webp", ".png"), icon, "image/webp"],
      [reportPath, reportPath, "application/pdf"],
    ]) {
      const asset = await fetch(origin + url, { redirect: "error" });
      if (
        !asset.ok ||
        asset.headers.get("content-type")?.split(";")[0] !== type ||
        asset.headers.get("x-content-type-options") !== "nosniff" ||
        !readFileSync("dist/static" + file).equals(
          Buffer.from(await asset.arrayBuffer()),
        )
      )
        throw Error("Static asset mismatch " + url);
    }
    const resp = await fetch(origin + "/api/tracking?eid=EI0000000000000000");
    if (!resp.ok || typeof (await resp.json()).enabled !== "boolean")
      throw Error("Tracking HTTP " + resp.status);
    const stats = await fetch(origin + "/api/community-stats");
    const report = stats.ok && (await stats.json());
    if (
      !Array.isArray(report.te) ||
      !Array.isArray(report.ge) ||
      !Array.isArray(report.crafts) ||
      !Array.isArray(report.missions)
    )
      throw Error("Community stats HTTP " + stats.status);
    console.log("Community stats ready");
    console.log("Smoke tests passed", origin);
    break;
  } catch (e) {
    if (i === 11) throw e;
    await delay(5000);
  }
}
