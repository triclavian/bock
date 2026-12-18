import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { database, api } from "./cloudflare.mjs";
const { id, query } = await database();
if (
  (await query("SELECT state FROM bock_import WHERE id=1"))[0]?.state !==
  "verified"
)
  throw Error("Missing verified migration");
const path = "workers/scripts/bock";
const form = new FormData();
const settings = {
  main_module: "index.js",
  compatibility_date: "2026-06-01",
  bindings: [{ type: "d1", name: "DB", id }],
  observability: { enabled: false },
};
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
await api(path, "PUT", form);
console.log("Worker ready");
await api(path + "/subdomain", "POST", {
  enabled: true,
  previews_enabled: false,
});
const cron = "* 2,3,4 * * *";
await api(path + "/schedules", "PUT", [{ cron }]);
const schedules = await api(path + "/schedules");
if (!schedules.schedules?.some((x) => x.cron === cron))
  throw Error("Check scheduled triggers");
console.log("Scheduled", cron);
const origin = "https://bock.triclavian.workers.dev";
for (let i = 0; i < 12; i++) {
  try {
    const res = await fetch(origin, { redirect: "error" });
    if (!res.ok || !(await res.text()).includes("github.com/triclavian/bock"))
      throw Error("Home HTTP " + res.status);
    const rpc = await fetch(origin + "/mcp", { method: "POST" });
    if (rpc.status !== 404) throw Error("Unexpected owner endpoint");
    const resp = await fetch(origin + "/api/tracking?eid=EI0000000000000000");
    if (!resp.ok || typeof (await resp.json()).enabled !== "boolean")
      throw Error("Tracking HTTP " + resp.status);
    console.log("Smoke tests passed", origin);
    break;
  } catch (e) {
    if (i === 11) throw e;
    await delay(5000);
  }
}
