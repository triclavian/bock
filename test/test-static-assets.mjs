import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, readFileSync, rmdirSync } from "node:fs";
import { staticAssets, uploadAssets } from "../ops/assets.mjs";
import versions from "../build/asset-versions.js";
import { assetUrl } from "../src/ui/asset-url.js";
import { contentVersion } from "../scripts/build.mjs";

const dir = "build/static";
const { manifest, files } = staticAssets(dir);
const script = "workers/scripts/bock";
const webp = "/assets/afx_ornate_gusset_4.webp";
const pdf = "/guide-data/contract-score.pdf";

test("static paths expose original bytes with the correct media types and versioned links", () => {
  const worker = readFileSync("build/worker.js", "utf8");
  assert.equal(worker.includes(readFileSync("src/favicon.svg", "utf8")), false);
  function check(url, type, expected) {
    const { hash, size } = manifest[url];
    const file = files.get(hash);
    assert.equal(file.type, type);
    assert.equal(size, expected.length);
    assert.deepEqual(file.bytes, expected);
    assert.equal(worker.includes(expected.toString("base64")), false, url);
  }
  for (const [name, version] of Object.entries(versions)) {
    const url = "/assets/" + name;
    const bytes = readFileSync(dir + url);
    assert.equal(contentVersion(bytes), version);
    assert.equal(assetUrl(url), url + "?v=" + version);
    check(url, name.endsWith(".webp") ? "image/webp" : "image/png", bytes);
    if (name.endsWith(".webp"))
      assert.deepEqual(manifest[url.replace(/\.webp$/, ".png")], manifest[url]);
  }
  check("/favicon.svg", "image/svg+xml", readFileSync("src/favicon.svg"));
  for (const icon of [
    "apple-touch-icon.png",
    "icon-192.png",
    "icon-512.png",
    "icon-maskable-512.png",
  ])
    check("/" + icon, "image/png", readFileSync("src/icons/" + icon));
  for (const name of ["legendary-luck", "contract-score"])
    check(
      "/guide-data/" + name + ".pdf",
      "application/pdf",
      readFileSync("src/data/" + name + ".pdf"),
    );
  assert.equal(assetUrl("/assets/constructor"), "/assets/constructor");
  assert.equal(manifest["/assets/constructor"], undefined);
});

test("unchanged releases attach the session token without uploading files", async () => {
  const metadata = await uploadAssets(
    script,
    async (path, method, body, token) => {
      assert.equal(path, script + "/assets-upload-session");
      assert.equal(method, "POST");
      assert.deepEqual(body, { manifest });
      assert.equal(token, undefined);
      return { jwt: "complete", buckets: [] };
    },
    dir,
  );
  assert.equal(metadata.jwt, "complete");
  assert.match(metadata.config._headers, /X-Content-Type-Options: nosniff/);
  assert.match(metadata.config._headers, /max-age=86400/);
});

test("send only requested files using the session token and attach the final completion token", async () => {
  const hashes = [manifest[webp].hash, manifest[pdf].hash];
  let index = 0;
  const metadata = await uploadAssets(
    script,
    async (path, method, body, token) => {
      if (path.endsWith("/assets-upload-session"))
        return { jwt: "session", buckets: hashes.map((hash) => [hash]) };
      assert.equal(path, "workers/assets/upload?base64=true");
      assert.equal(method, "POST");
      assert.equal(token, "session");
      const hash = hashes[index++];
      assert.deepEqual([...body.keys()], [hash]);
      const part = body.get(hash);
      assert.equal(part.type, files.get(hash).type);
      assert.deepEqual(
        Buffer.from(await part.text(), "base64"),
        files.get(hash).bytes,
      );
      return index === 2 ? { jwt: "complete" } : {};
    },
    dir,
  );
  assert.equal(index, 2);
  assert.equal(metadata.jwt, "complete");
});

test("never publish an incomplete asset set", async () => {
  for (const hash of [manifest[pdf].hash, "missing"]) {
    await assert.rejects(
      uploadAssets(
        script,
        async (path) =>
          path.endsWith("/assets-upload-session")
            ? { jwt: "session", buckets: [[hash]] }
            : {},
        dir,
      ),
      hash === "missing" ? /Unexpected asset hash/ : /Incomplete asset upload/,
    );
  }
});

test("empty static directories fail before starting an upload", async (t) => {
  const empty = mkdtempSync("build/empty-assets-");
  t.after(() => rmdirSync(empty));
  await assert.rejects(
    uploadAssets(script, () => assert.fail("Unexpected upload"), empty),
    /Empty static asset directory/,
  );
});
