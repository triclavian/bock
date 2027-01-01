import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { extname, join, relative } from "node:path";

const types = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};

// Static header rules match paths, so use the unversioned TTL even with ?v=.
const headers = `/*
  X-Content-Type-Options: nosniff
/assets/*
  Cache-Control: public, max-age=86400
/favicon.svg
  Cache-Control: public, max-age=86400
/apple-touch-icon.png
  Cache-Control: public, max-age=86400
/icon-192.png
  Cache-Control: public, max-age=86400
/icon-512.png
  Cache-Control: public, max-age=86400
/icon-maskable-512.png
  Cache-Control: public, max-age=86400
/guide-data/*
  Cache-Control: public, max-age=3600`;

export function staticAssets(dir) {
  const manifest = {};
  const files = new Map();
  for (const file of readdirSync(dir, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (file.isDirectory()) continue;
    const path = join(file.parentPath, file.name);
    const url = "/" + relative(dir, path).replaceAll("\\", "/");
    if (
      !/^\/(assets\/[\w-]+\.(png|webp)|guide-data\/[\w-]+\.pdf|favicon\.svg|apple-touch-icon\.png|icon-(?:192|512|maskable-512)\.png)$/.test(
        url,
      )
    )
      throw Error("Unexpected public file " + url);
    const bytes = readFileSync(path);
    const type = types[extname(url)];
    const hash = createHash("sha256")
      .update(type)
      .update(bytes)
      .digest("hex")
      .slice(0, 32);
    manifest[url] = { hash, size: bytes.length };
    files.set(hash, { bytes, type });
  }
  if (!files.size) throw Error("Empty static asset directory");
  // Existing PNG links to WebP artwork share the uploaded bytes and MIME type.
  for (const [url, entry] of Object.entries(manifest)) {
    if (url.endsWith(".webp")) manifest[url.slice(0, -5) + ".png"] ??= entry;
  }
  return { manifest, files };
}

// https://developers.cloudflare.com/workers/static-assets/direct-upload/
export async function uploadAssets(scriptPath, api, dir = "dist/static") {
  const { manifest, files } = staticAssets(dir);
  const { jwt, buckets } = await api(
    scriptPath + "/assets-upload-session",
    "POST",
    { manifest },
  );
  if (!jwt || !Array.isArray(buckets))
    throw Error("Invalid asset upload session");
  let completion = jwt;
  for (const bucket of buckets) {
    const form = new FormData();
    for (const hash of bucket) {
      const file = files.get(hash);
      if (!file) throw Error("Unexpected asset hash");
      form.set(
        hash,
        new Blob([file.bytes.toString("base64")], { type: file.type }),
        hash,
      );
    }
    const result = await api(
      "workers/assets/upload?base64=true",
      "POST",
      form,
      jwt,
    );
    completion = result?.jwt;
  }
  if (!completion) throw Error("Incomplete asset upload");
  return {
    jwt: completion,
    config: { _headers: headers, html_handling: "none" },
  };
}
