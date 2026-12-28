import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import worker from "../build/worker.js";
import { PAGE, PAGE_ETAG, FAVICON_VERSION } from "../build/page.js";
import ASSET_VERSIONS from "../build/asset-versions.js";
import { assetUrl } from "../src/ui/asset-url.js";
import { image } from "../src/ui/display.js";
import { eggIcon } from "../src/ui/eggs.js";
import { FARM_FACTS } from "../src/domain/farm.js";
import { contentVersion, assetVersions } from "../scripts/build.mjs";

const request = (path = "/", options) =>
  worker.fetch(new Request(`https://example.test${path}`, options));
const assets = {
  ...JSON.parse(
    readFileSync(new URL("../src/data/assets.json", import.meta.url)),
  ),
  ...JSON.parse(
    readFileSync(new URL("../src/data/tool-assets.json", import.meta.url)),
  ),
};

test("contract eggs resolve to bundled, versioned artwork", async () => {
  for (const [id, name] of [
    [100, "chocolate"],
    [101, "easter"],
    [102, "waterballoon"],
    [103, "firework"],
    [104, "pumpkin"],
  ]) {
    const url = eggIcon(id);
    assert.match(url, new RegExp(`/egg_${name}\\.png\\?v=`));
    const response = await request(url);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/png");
    assert.deepEqual(
      Buffer.from(await response.arrayBuffer()),
      Buffer.from(assets[`egg_${name}.png`], "base64"),
    );
  }
  for (const egg of FARM_FACTS.customEggs) {
    const url = eggIcon(200, egg.id);
    assert.match(url, /\.png\?v=[a-f0-9]{20}$/);
    assert.equal((await request(url)).status, 200);
  }
  assert.equal(eggIcon(200, "future-egg"), null);
});

test("unchanged pages revalidate without a body and retain security headers", async () => {
  const first = await request();
  assert.equal(first.status, 200);
  assert.equal(first.headers.get("cache-control"), "private, no-cache");
  assert.equal(first.headers.get("etag"), PAGE_ETAG);
  assert.equal(await first.text(), PAGE);
  for (const tag of [
    PAGE_ETAG,
    `W/${PAGE_ETAG}`,
    `"old", W/${PAGE_ETAG}`,
    "*",
  ]) {
    const response = await request("/", { headers: { "if-none-match": tag } });
    assert.equal(response.status, 304);
    assert.equal(await response.text(), "");
    for (const header of [
      "etag",
      "cache-control",
      "content-security-policy",
      "referrer-policy",
      "x-content-type-options",
    ])
      assert.equal(response.headers.get(header), first.headers.get(header));
  }
  const changed = await request("/", { headers: { "if-none-match": '"old"' } });
  assert.equal(changed.status, 200);
  assert.equal(await changed.text(), PAGE);
  const head = await request("/", { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
  assert.equal(head.headers.get("etag"), PAGE_ETAG);
  assert.notEqual(contentVersion(PAGE + "changed"), contentVersion(PAGE));
});

test("every versioned bundled image uses immutable caching and conditional responses", async () => {
  for (const [name, version] of Object.entries(ASSET_VERSIONS)) {
    const path = assetUrl(`/assets/${name}`);
    assert.equal(path, `/assets/${name}?v=${version}`);
    const response = await request(path);
    assert.equal(response.status, 200);
    assert.equal(
      response.headers.get("content-type"),
      name.endsWith(".webp") ? "image/webp" : "image/png",
    );
    assert.equal(
      response.headers.get("cache-control"),
      "public, max-age=31536000, immutable",
    );
    assert.deepEqual(
      Buffer.from(await response.arrayBuffer()),
      Buffer.from(assets[name], "base64"),
    );
    const cached = await request(path, {
      headers: { "if-none-match": response.headers.get("etag") },
    });
    assert.equal(cached.status, 304);
    assert.equal(await cached.text(), "");
    const head = await request(path, { method: "HEAD" });
    assert.equal(await head.text(), "");
    const legacy = await request(`/assets/${name}`);
    assert.equal(legacy.headers.get("cache-control"), "public, max-age=86400");
    assert.equal(legacy.headers.get("etag"), response.headers.get("etag"));
    const staleVersion = await request(`/assets/${name}?v=old`);
    assert.equal(
      staleVersion.headers.get("cache-control"),
      "public, max-age=86400",
    );
  }
  assert.equal((await request("/assets/constructor?v=abc")).status, 404);
  assert.equal(assetUrl("/assets/constructor"), "/assets/constructor");
});

test("image versions follow bytes; artifact, stone, egg and favicon URLs include versions", async () => {
  const before = { a: "YQ==", b: "Yg==" };
  const original = assetVersions(before);
  assert.deepEqual(assetVersions({ ...before }), original);
  const changed = assetVersions({ ...before, a: "Yw==" });
  assert.notEqual(changed.a, original.a);
  assert.equal(changed.b, original.b);
  const catalog = JSON.parse(
    readFileSync(new URL("../src/data/catalog.json", import.meta.url)),
  );
  assert.match(image(catalog[0]), /\.webp\?v=[a-f0-9]{20}/);
  assert.match(
    image({ id: 31, image: "/assets/afx_dilithium_stone_3.png" }, true),
    /\.webp\?v=[a-f0-9]{20}/,
  );
  assert.match(eggIcon(1), /\.png\?v=[a-f0-9]{20}/);
  assert.ok(PAGE.includes(`/favicon.svg?v=${FAVICON_VERSION}`));
  const favicon = await request(`/favicon.svg?v=${FAVICON_VERSION}`);
  assert.equal(
    favicon.headers.get("cache-control"),
    "public, max-age=31536000, immutable",
  );
  const cached = await request(`/favicon.svg?v=${FAVICON_VERSION}`, {
    headers: { "if-none-match": favicon.headers.get("etag") },
  });
  assert.equal(cached.status, 304);
  assert.equal(await cached.text(), "");
});

test("personal API responses stay uncached even with conditional request headers", async () => {
  const response = await request("/api/profile", {
    method: "POST",
    headers: { "content-type": "application/json", "if-none-match": "*" },
    body: "{}",
  });
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.notEqual(response.status, 304);
  assert.equal(response.headers.get("etag"), null);
});

test("artifact artwork uses high-density WebP for every tier", () => {
  const names = Object.keys(assets).filter((name) =>
    /^afx_(?!ship_)/.test(name),
  );
  assert.ok(names.length >= 129);
  for (const name of names) {
    const bytes = Buffer.from(assets[name], "base64");
    assert.equal(bytes.toString("ascii", 8, 16), "WEBPVP8X", name);
    // VP8X stores the canvas width and height minus one.
    assert.ok(bytes.readUIntLE(24, 3) + 1 >= 256, name);
    assert.ok(bytes.readUIntLE(27, 3) + 1 >= 256, name);
    const legacy = name.replace(/\.webp$/, ".png");
    assert.equal(
      assetUrl("/assets/" + legacy),
      "/assets/" + name + "?v=" + ASSET_VERSIONS[name],
    );
  }
});
