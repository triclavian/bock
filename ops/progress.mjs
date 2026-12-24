import { appendFileSync } from "node:fs";
import { progressReport } from "./progress-report.mjs";

process.env.TZ = "America/Chicago";
const output = process.env.GITHUB_STEP_SUMMARY;
try {
  const { database } = await import("./cloudflare.mjs");
  const { query } = await database();
  const { status, summary, failed } = await progressReport(query);
  if (output) appendFileSync(output, summary);
  console.log(summary);
  if (failed) {
    console.error("::error::" + status);
    process.exitCode = 1;
  }
} catch {
  const message =
    "Could not verify progress. Check Cloudflare access and D1 availability.";
  if (output) appendFileSync(output, "## " + message + "\n");
  console.error("::error::" + message);
  process.exitCode = 1;
}
