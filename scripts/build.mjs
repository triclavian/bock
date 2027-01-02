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
export function pageWithScript(template, script, { workerSelf = true } = {}) {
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
  { faviconVersion, appleTouchIconVersion },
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
    )
    .replace(
      /\/apple-touch-icon\.png(?:\?v=[^"\s]+)?/,
      `/apple-touch-icon.png?v=${appleTouchIconVersion}`,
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
  const iconVersions = {};
  for (const icon of [
    "apple-touch-icon.png",
    "icon-192.png",
    "icon-512.png",
    "icon-maskable-512.png",
  ]) {
    const bytes = await readFile(path.join(root, "src/icons", icon));
    await writeFile(path.join(staticDir, icon), bytes);
    iconVersions[icon] = contentVersion(bytes);
  }
  const pageVersions = {
    faviconVersion,
    appleTouchIconVersion: iconVersions["apple-touch-icon.png"],
  };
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
    pageVersions,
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
    pageVersions,
  );
  await writeModule("tools.js", {
    TOOLS_PAGE: tools.PAGE,
    TOOLS_CSP: tools.CSP,
    TOOLS_ETAG: tools.PAGE_ETAG,
  });

  const povWorkerBundle = await build({
    ...common,
    entryPoints: ["src/guides/pov-sim-worker.js"],
    format: "iife",
    minify: true,
    write: false,
  });
  const povWorker = povWorkerBundle.outputFiles[0].text;
  const povWorkerVersion = contentVersion(povWorker);
  await writeFile(path.join(root, "build/pov-sim-worker.js"), povWorker);
  await writeModule("pov-worker-version.js", {
    POV_WORKER_VERSION: povWorkerVersion,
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
    pageVersions,
  );
  const loot = await readSource("data/guide-loot.json");
  await writeModule("guides.js", {
    GUIDE_LOOT: loot,
    GUIDE_LOOT_ETAG: `"${contentVersion(loot)}"`,
    GUIDES_POV_WORKER: povWorker,
    GUIDES_POV_WORKER_VERSION: povWorkerVersion,
    GUIDES_POV_WORKER_ETAG: `"${povWorkerVersion}"`,
    GUIDES_PAGE: guides.PAGE,
    GUIDES_CSP: guides.CSP,
    GUIDES_ETAG: guides.PAGE_ETAG,
    GUIDES_SLUGS: GUIDE_SLUGS,
  });

  const manifestJson = JSON.stringify({
    id: "/",
    name: "The Bock Stops Here",
    short_name: "Bock",
    description: "Egg, Inc. farm stats, artifact sets, and guides.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f6f6fa",
    theme_color: "#5654d7",
    icons: [
      {
        src: `/icon-192.png?v=${iconVersions["icon-192.png"]}`,
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `/icon-512.png?v=${iconVersions["icon-512.png"]}`,
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `/icon-maskable-512.png?v=${iconVersions["icon-maskable-512.png"]}`,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: `/favicon.svg?v=${faviconVersion}`,
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
    shortcuts: [
      {
        name: "Dashboard",
        short_name: "Dashboard",
        url: "/?tab=dashboard",
      },
      {
        name: "Progress",
        short_name: "Progress",
        url: "/?tab=progress",
      },
      {
        name: "Guides",
        short_name: "Guides",
        url: "/guides",
      },
    ],
  });
  const swCacheVersion = contentVersion(
    guides.PAGE + loot + povWorker + faviconVersion + manifestJson,
  );
  await writeModule("sw-config.js", {
    SW_CACHE_NAME: `bock-guides-${swCacheVersion}`,
    SW_PRECACHE: [
      "/guides",
      "/guide-data/ship-loot.json",
      `/guide-data/pov-sim-worker.js?v=${povWorkerVersion}`,
      "/manifest.webmanifest",
      `/favicon.svg?v=${faviconVersion}`,
      `/apple-touch-icon.png?v=${iconVersions["apple-touch-icon.png"]}`,
      `/icon-192.png?v=${iconVersions["icon-192.png"]}`,
      `/icon-512.png?v=${iconVersions["icon-512.png"]}`,
    ],
    GUIDE_SLUGS,
  });
  const swBundle = await build({
    ...common,
    entryPoints: ["src/sw.js"],
    format: "iife",
    minify: true,
    write: false,
  });
  const swScript = swBundle.outputFiles[0].text;
  await writeFile(path.join(root, "build/sw.js"), swScript);
  await writeModule("pwa.js", {
    MANIFEST_JSON: manifestJson,
    MANIFEST_ETAG: `"${contentVersion(manifestJson)}"`,
    SW_SCRIPT: swScript,
    SW_ETAG: `"${contentVersion(swScript)}"`,
    APPLE_TOUCH_ICON_VERSION: iconVersions["apple-touch-icon.png"],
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
