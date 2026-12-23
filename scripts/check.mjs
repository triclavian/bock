// Run all offline regression suites against freshly assembled production sources.
import { buildSite, packageSite } from "./build.mjs";
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
const run = (command, args) => {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
};
await buildSite();
for (const file of [
  "build/browser.js",
  "build/guides-browser.js",
  "build/tools-browser.js",
  "build/worker.js",
]) {
  run(process.execPath, ["--check", file]);
}
run(process.execPath, [
  "node_modules/eslint/bin/eslint.js",
  "src",
  "scripts",
  "test",
  "ops",
]);
const suites = readdirSync("test")
  .filter((name) => /^test(?:-.*)?\.mjs$/.test(name))
  .sort();
run(process.execPath, [
  "--test",
  "--test-concurrency=1",
  ...suites.map((file) => "test/" + file),
]);

if (process.argv.includes("--package")) await packageSite();
