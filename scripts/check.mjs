// Run all offline regression suites against freshly assembled production sources.
import { buildSite, packageSite } from "./build.mjs";
import { availableParallelism } from "node:os";
import { readdirSync } from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";

async function run(command, args) {
  const child = spawn(command, args, {
    stdio: "inherit",
    shell: command === "npm" && process.platform === "win32",
  });
  const [status, signal] = await once(child, "exit");
  if (status !== 0)
    throw Error(
      `${command} ${args.slice(0, 2).join(" ")} failed (${signal ?? status})`,
    );
}

async function checkSite() {
  await buildSite();
  for (const file of [
    "browser",
    "guides-browser",
    "tools-browser",
    "sw",
    "worker",
  ]) {
    await run(process.execPath, ["--check", `build/${file}.js`]);
  }
  const suites = readdirSync("test")
    .filter((name) => /^test(?:-.*)?\.mjs$/.test(name))
    .sort();
  await run(process.execPath, [
    "--test",
    // Keep DOMs, mocks and databases isolated and bound peak memory on CI.
    `--test-concurrency=${Math.min(4, availableParallelism())}`,
    "--import=./test/helpers/offline.mjs",
    ...suites.map((file) => "test/" + file),
  ]);
}

// Formatting and lint only read source files. Neither needs the built bundles.
const packaging = process.argv.includes("--package");
const checks = [
  checkSite(),
  run(process.execPath, [
    "node_modules/eslint/bin/eslint.js",
    "src",
    "scripts",
    "test",
    "ops",
  ]),
];
if (packaging) checks.push(run("npm", ["run", "format:check"]));
await Promise.all(checks);
if (packaging) await packageSite();
