import { build } from "esbuild";
import { readFile, writeFile, mkdir, copyFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
// Preserve cascade order when adding feature styles.
const stylesheets = [
  "base.css",
  "dashboard.css",
  "theme.css",
  "inventory.css",
  "completion.css",
  "stats-and-tooltips.css",
  "virtue.css",
  "units.css",
  "coop-members.css",
  "shift-budget.css",
  "ships.css",
  "growth-and-enlightenment.css",
  "fuel-planner.css",
  "progress.css",
];
const common = {
  absWorkingDir: root,
  bundle: true,
  charset: "ascii",
  target: "es2022",
  logLevel: "warning",
};
export const contentVersion = (data) =>
  createHash("sha256").update(data).digest("hex").slice(0, 20);
export const assetVersions = (assets) =>
  Object.fromEntries(
    Object.entries(assets).map(([name, data]) => [
      name,
      contentVersion(Buffer.from(data, "base64")),
    ]),
  );
export function pageWithScript(template, script) {
  if (/<\/script|<!--|[\u2028\u2029]/i.test(script))
    throw Error("Unsafe inline script output");
  const PAGE = template
    .replace("__ENGINE__", "")
    .replace("__APP__", () => script);
  if (/__(?:APP|ENGINE|STYLES)__/.test(PAGE))
    throw Error("Unexpanded page placeholder");
  const embedded = PAGE.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  if (embedded === undefined) throw Error("Missing page script");
  const digest = createHash("sha256").update(embedded).digest("base64");
  return {
    PAGE,
    CSP: `default-src 'self'; script-src 'sha256-${digest}'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self' https://chatgpt.com https://chat.openai.com; form-action 'self'`,
  };
}
export const escapeInlineScript = (script) =>
  script.replaceAll("<!--", "\\x3c!--");
export async function buildSite() {
  await mkdir(path.join(root, "build"), { recursive: true });
  const assets = JSON.parse(
    await readFile(path.join(root, "src/assets.json"), "utf8"),
  );
  await writeFile(
    path.join(root, "build/asset-versions.js"),
    `export default ${JSON.stringify(assetVersions(assets))};\n`,
  );
  const favicon = await readFile(path.join(root, "src/favicon.svg"), "utf8");
  const faviconVersion = contentVersion(favicon);
  const browser = await build({
    ...common,
    entryPoints: ["src/browser/main.js"],
    format: "iife",
    write: false,
  });
  const script = escapeInlineScript(browser.outputFiles[0].text);
  const styles = await Promise.all(
    stylesheets.map((file) =>
      readFile(path.join(root, "src/styles", file), "utf8"),
    ),
  );
  const template = (await readFile(path.join(root, "src/page.html"), "utf8"))
    .replace("__STYLES__", () => styles.join("\n"))
    .replace(/\/favicon\.svg\?v=[^"\s]+/, `/favicon.svg?v=${faviconVersion}`);
  const page = pageWithScript(template, script);
  page.FAVICON = favicon;
  page.FAVICON_VERSION = faviconVersion;
  page.PAGE_ETAG = `"${contentVersion(page.PAGE)}"`;
  await writeFile(
    path.join(root, "build/page.js"),
    Object.entries(page)
      .map(([n, v]) => `export const ${n} = ${JSON.stringify(v)};`)
      .join("\n"),
  );
  await writeFile(path.join(root, "build/browser.js"), script);
  await build({
    ...common,
    entryPoints: ["src/worker/index.js"],
    platform: "browser",
    format: "esm",
    outfile: "build/worker.js",
  });
}
export async function packageSite() {
  const dist = path.join(root, "dist");
  await rm(dist, { recursive: true, force: true });
  await mkdir(path.join(dist, "server"), { recursive: true });

  await copyFile(
    path.join(root, "build/worker.js"),
    path.join(dist, "server/index.js"),
  );
  console.log("Built " + dist);
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await buildSite();
  if (process.argv.includes("--package")) await packageSite();
}
