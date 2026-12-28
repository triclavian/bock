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

test("contract eggs resolve to local, versioned artwork", () => {
  for (const [id, name] of [
    [100, "chocolate"],
    [101, "easter"],
    [102, "waterballoon"],
    [103, "firework"],
    [104, "pumpkin"],
  ]) {
    const url = eggIcon(id);
    assert.match(url, new RegExp(`/egg_${name}\\.webp\\?v=`));
    assert.ok(assets["egg_" + name + ".webp"]);
  }
  for (const egg of FARM_FACTS.customEggs) {
    const url = eggIcon(200, egg.id);
    assert.match(url, /\.webp\?v=[a-f0-9]{20}$/);
    assert.ok(assets[new URL(url, "https://example.test").pathname.slice(8)]);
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

test("image versions follow bytes; artifact, stone, egg and favicon URLs include versions", () => {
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
  assert.match(eggIcon(1), /\.webp\?v=[a-f0-9]{20}/);
  assert.ok(PAGE.includes(`/favicon.svg?v=${FAVICON_VERSION}`));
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

test("all game icons use high-density WebP and resolve legacy PNG names", () => {
  const names = Object.keys(assets).filter(
    (name) => !name.startsWith("trophy_"),
  );
  assert.ok(names.length >= 251);
  for (const name of names) {
    const bytes = Buffer.from(assets[name], "base64");
    assert.equal(bytes.toString("ascii", 8, 16), "WEBPVP8X", name);
    // VP8X stores the canvas width and height minus one.
    assert.ok(bytes.readUIntLE(24, 3) + 1 >= 256, name);
    const height = name === "ei_vehicle_icon_hyperloop_engine.webp" ? 64 : 256;
    assert.ok(bytes.readUIntLE(27, 3) + 1 >= height, name);
    const legacy = name.replace(/\.webp$/, ".png");
    assert.equal(
      assetUrl("/assets/" + legacy),
      "/assets/" + name + "?v=" + ASSET_VERSIONS[name],
    );
  }
});
