import { build } from "esbuild";
import { readFile, writeFile, mkdir, copyFile, rm } from "node:fs/promises";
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
export function pageWithScript(template, script) {
  if (/<\/script|<!--|[\u2028\u2029]/i.test(script))
    throw Error("Unsafe inline script output");
  const PAGE = template.replace("__APP__", () => script);
  if (/__(?:APP|STYLES)__/.test(PAGE))
    throw Error("Unexpanded page placeholder");
  const embedded = PAGE.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  if (embedded === undefined) throw Error("Missing page script");
  const digest = createHash("sha256").update(embedded).digest("base64");
  return {
    PAGE,
    CSP: `default-src 'self'; script-src 'sha256-${digest}'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`,
  };
}
export const escapeInlineScript = (script) =>
  script.replaceAll("<!--", "\\x3c!--");
export async function buildSite() {
  await mkdir(path.join(root, "build"), { recursive: true });
  const assets = JSON.parse(
    await readFile(path.join(root, "src/data/assets.json"), "utf8"),
  );
  Object.assign(
    assets,
    JSON.parse(
      await readFile(path.join(root, "src/data/tool-assets.json"), "utf8"),
    ),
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
  const toolsBrowser = await build({
    ...common,
    entryPoints: ["src/tools/main.js"],
    format: "iife",
    write: false,
  });
  const toolsStyles = await readFile(
    path.join(root, "src/tools/styles.css"),
    "utf8",
  );
  const shared = [
    "base.css",
    "artifact-glow.css",
    "theme.css",
    "stats-and-tooltips.css",
    "coop-members.css",
    "completion.css",
    "ships.css",
  ].map((file) => styles[stylesheets.indexOf(file)]);
  const siteNavStyles = styles[stylesheets.indexOf("site-nav.css")];
  const communityStatsStyles =
    styles[stylesheets.indexOf("community-stats.css")];
  const darkStyles = styles[stylesheets.indexOf("dark.css")];
  const toolsTemplate = (
    await readFile(path.join(root, "src/tools/page.html"), "utf8")
  )
    .replace("__STYLES__", () =>
      [
        ...shared,
        toolsStyles,
        communityStatsStyles,
        siteNavStyles,
        darkStyles,
      ].join("\n"),
    )
    .replaceAll("/favicon.svg", "/favicon.svg?v=" + faviconVersion);
  const toolsScript = escapeInlineScript(toolsBrowser.outputFiles[0].text);
  const toolsPage = pageWithScript(toolsTemplate, toolsScript);
  await writeFile(
    path.join(root, "build/tools.js"),
    `export const TOOLS_PAGE = ${JSON.stringify(toolsPage.PAGE)}, TOOLS_CSP = ${JSON.stringify(toolsPage.CSP)}, TOOLS_ETAG = '"${contentVersion(toolsPage.PAGE)}"';\n`,
  );
  await writeFile(path.join(root, "build/tools-browser.js"), toolsScript);
  const { GUIDE_SLUGS } = await import("../src/guides/content/index.js");
  const guidesBrowser = await build({
    ...common,
    entryPoints: ["src/guides/main.js"],
    format: "iife",
    write: false,
  });
  const guidesScript = escapeInlineScript(guidesBrowser.outputFiles[0].text);
  const guidesStyles = await readFile(
    path.join(root, "src/guides/styles.css"),
    "utf8",
  );
  const guidesTemplate = (
    await readFile(path.join(root, "src/guides/page.html"), "utf8")
  )
    .replace("__STYLES__", () =>
      [
        styles[stylesheets.indexOf("artifact-glow.css")],
        guidesStyles,
        communityStatsStyles,
        siteNavStyles,
        darkStyles,
      ].join("\n"),
    )
    .replace(/\/favicon\.svg\?v=[^"\s]+/, `/favicon.svg?v=${faviconVersion}`);
  const guidesPage = pageWithScript(guidesTemplate, guidesScript);
  const loot = await readFile(
    path.join(root, "src/data/guide-loot.json"),
    "utf8",
  );
  const report = await readFile(path.join(root, "src/data/legendary-luck.pdf"));
  const guidesModule = {
    LUCK_REPORT: report.toString("base64"),
    LUCK_REPORT_ETAG: `"${contentVersion(report)}"`,
    GUIDE_LOOT: loot,
    GUIDE_LOOT_ETAG: `"${contentVersion(loot)}"`,
    GUIDES_PAGE: guidesPage.PAGE,
    GUIDES_CSP: guidesPage.CSP,
    GUIDES_ETAG: `"${contentVersion(guidesPage.PAGE)}"`,
    GUIDES_SLUGS: GUIDE_SLUGS,
  };
  await writeFile(
    path.join(root, "build/guides.js"),
    Object.entries(guidesModule)
      .map(([n, v]) => `export const ${n} = ${JSON.stringify(v)};`)
      .join("\n"),
  );
  await writeFile(path.join(root, "build/guides-browser.js"), guidesScript);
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
  console.log("Built " + dist);
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await buildSite();
  if (process.argv.includes("--package")) await packageSite();
}
