import { build } from "esbuild";
import { readFile, writeFile, mkdir, cp, copyFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
// Preserve cascade order when adding feature styles.
const stylesheets = [
  "base.css",
  "artifact-glow.css",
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
  "layout-pass.css",
  "community-stats.css",
  "site-nav.css",
  "dark.css",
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
export function pageWithScript(template, script, { workerSelf = false } = {}) {
  if (/<\/script|<!--|[\u2028\u2029]/i.test(script))
    throw Error("Unsafe inline script output");
  const PAGE = template.replace("__APP__", () => script);
  if (/__(?:APP|STYLES)__/.test(PAGE))
    throw Error("Unexpanded page placeholder");
  const scripts = [...PAGE.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  if (!scripts.length) throw Error("Missing page script");
  const hashes = scripts
    .map(
      ([, code]) =>
        `'sha256-${createHash("sha256").update(code).digest("base64")}'`,
    )
    .join(" ");
  return {
    PAGE,
    CSP: `default-src 'self'; script-src ${hashes};${workerSelf ? " worker-src 'self';" : ""} style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`,
  };
}
export const escapeInlineScript = (script) =>
  script.replaceAll("<!--", "\\x3c!--");
const readSource = (file) => readFile(path.join(root, "src", file), "utf8");

async function writeModule(file, values) {
  const code = Object.entries(values)
    .map(([name, value]) => `export const ${name} = ${JSON.stringify(value)};`)
    .join("\n");
  await writeFile(path.join(root, "build", file), code);
}

async function buildPage(
  entry,
  template,
  output,
  styles,
  faviconVersion,
  cspOptions,
) {
  const bundle = await build({
    ...common,
    entryPoints: [`src/${entry}/main.js`],
    format: "iife",
    write: false,
  });
  const script = escapeInlineScript(bundle.outputFiles[0].text);
  const html = (await readSource(template))
    .replace("__STYLES__", () => styles.join("\n"))
    .replace(
      /\/favicon\.svg(?:\?v=[^"\s]+)?/,
      `/favicon.svg?v=${faviconVersion}`,
    );
  const { PAGE, CSP } = pageWithScript(html, script, cspOptions);
  await writeFile(path.join(root, "build", output), script);
  return { PAGE, CSP, PAGE_ETAG: `"${contentVersion(PAGE)}"` };
}

export async function buildSite() {
  await mkdir(path.join(root, "build"), { recursive: true });
  const assets = JSON.parse(await readSource("data/assets.json"));
  Object.assign(assets, JSON.parse(await readSource("data/tool-assets.json")));
  await writeFile(
    path.join(root, "build/asset-versions.js"),
    `export default ${JSON.stringify(assetVersions(assets))};\n`,
  );
  const staticDir = path.join(root, "build/static");
  await rm(staticDir, { recursive: true, force: true });
  await mkdir(path.join(staticDir, "assets"), { recursive: true });
  await mkdir(path.join(staticDir, "guide-data"));
  for (const [name, data] of Object.entries(assets)) {
    if (!/^[\w-]+\.(png|webp)$/.test(name))
      throw Error("Invalid image name: " + name);
    await writeFile(
      path.join(staticDir, "assets", name),
      Buffer.from(data, "base64"),
    );
  }
  for (const file of [
    "legendary-luck.pdf",
    "contract-score.pdf",
    "pov-route-methods.pdf",
  ])
    await copyFile(
      path.join(root, "src/data", file),
      path.join(staticDir, "guide-data", file),
    );
  const favicon = await readSource("favicon.svg");
  await writeFile(path.join(staticDir, "favicon.svg"), favicon);
  const faviconVersion = contentVersion(favicon);
  const styles = new Map(
    await Promise.all(
      stylesheets.map(async (file) => [
        file,
        await readSource("styles/" + file),
      ]),
    ),
  );
  const sharedEnd = [
    styles.get("community-stats.css"),
    styles.get("site-nav.css"),
    styles.get("dark.css"),
  ];
  const page = await buildPage(
    "browser",
    "page.html",
    "browser.js",
    [...styles.values()],
    faviconVersion,
  );
  await writeModule("page.js", {
    ...page,
    FAVICON_VERSION: faviconVersion,
  });

  const tools = await buildPage(
    "tools",
    "tools/page.html",
    "tools-browser.js",
    [
      styles.get("base.css"),
      styles.get("artifact-glow.css"),
      styles.get("theme.css"),
      styles.get("stats-and-tooltips.css"),
      styles.get("coop-members.css"),
      styles.get("completion.css"),
      styles.get("ships.css"),
      await readSource("tools/styles.css"),
      ...sharedEnd,
    ],
    faviconVersion,
  );
  await writeModule("tools.js", {
    TOOLS_PAGE: tools.PAGE,
    TOOLS_CSP: tools.CSP,
    TOOLS_ETAG: tools.PAGE_ETAG,
  });

  const { GUIDE_SLUGS } = await import("../src/guides/content/index.js");
  const guides = await buildPage(
    "guides",
    "guides/page.html",
    "guides-browser.js",
    [
      styles.get("artifact-glow.css"),
      await readSource("guides/styles.css"),
      ...sharedEnd,
    ],
    faviconVersion,
    { workerSelf: true },
  );
  const povWorkerBundle = await build({
    ...common,
    entryPoints: ["src/guides/pov-sim-worker.js"],
    format: "iife",
    minify: true,
    write: false,
  });
  const povWorker = povWorkerBundle.outputFiles[0].text;
  await writeFile(path.join(root, "build/pov-sim-worker.js"), povWorker);
  const loot = await readSource("data/guide-loot.json");
  await writeModule("guides.js", {
    GUIDE_LOOT: loot,
    GUIDE_LOOT_ETAG: `"${contentVersion(loot)}"`,
    GUIDES_POV_WORKER: povWorker,
    GUIDES_POV_WORKER_ETAG: `"${contentVersion(povWorker)}"`,
    GUIDES_PAGE: guides.PAGE,
    GUIDES_CSP: guides.CSP,
    GUIDES_ETAG: guides.PAGE_ETAG,
    GUIDES_SLUGS: GUIDE_SLUGS,
  });
  await build({
    ...common,
    entryPoints: ["src/server/worker.js"],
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
  await cp(path.join(root, "build/static"), path.join(dist, "static"), {
    recursive: true,
  });
  console.log("Built " + dist);
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await buildSite();
  if (process.argv.includes("--package")) await packageSite();
}
