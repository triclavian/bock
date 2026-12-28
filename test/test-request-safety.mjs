import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import worker from "./helpers/worker.mjs";
import { wire } from "../src/server/protocol.js";

test("profile rejects wrong methods, malformed requests and oversized UTF-8 bodies", async () => {
  const url = "https://example.test/api/profile";
  assert.equal((await worker.fetch(new Request(url))).status, 405);
  // One more byte must fail before ID validation, even with <1024 characters.
  const exact = JSON.stringify({ eid: "é".repeat(507) });
  assert.equal(Buffer.byteLength(exact), 1024);
  for (const [body, status, message] of [
    [exact, 400, /Use the EI ID/],
    [exact + " ", 413, /Request too large/],
    ["{", 400, /Invalid JSON/],
    ["null", 400, /Invalid JSON/],
    ["[]", 400, /Invalid JSON/],
    ['{"eid":"bad"}', 400, /Use the EI ID/],
  ]) {
    const response = await worker.fetch(
      new Request(url, { method: "POST", body }),
    );
    assert.equal(response.status, status);
    assert.match((await response.json()).error, message);
  }
});

test("truncated fixed32 fields fail decoding", () => {
  assert.throws(() => wire(Uint8Array.of(13, 1, 2, 3)), /Truncated/);
});

for (const path of ["/", "/guides", "/tools"]) {
  test(
    path + " authorizes only the shipped script and preserves page protections",
    async () => {
      const response = await worker.fetch(
        new Request("https://example.test" + path),
      );
      assert.equal(response.status, 200);
      const html = await response.text();
      const scripts = [
        ...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi),
      ];
      assert.equal(scripts.length, 2);
      const hashes = scripts
        .map(
          ([, code]) =>
            `'sha256-${createHash("sha256").update(code).digest("base64")}'`,
        )
        .join(" ");
      const directives = response.headers
        .get("content-security-policy")
        .split(";")
        .map((s) => s.trim());
      assert.deepEqual(
        directives.filter((d) => d.startsWith("script-src")),
        [`script-src ${hashes}`],
      );
      assert.match(html, /<meta name="color-scheme" content="light dark"/);
      assert.ok(directives.includes("frame-ancestors 'none'"));
      assert.ok(
        directives.includes(
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        ),
      );
      assert.ok(
        directives.includes("font-src 'self' https://fonts.gstatic.com"),
      );
      assert.equal(response.headers.get("referrer-policy"), "no-referrer");
      assert.doesNotMatch(html, /onerror=/);
      assert.match(
        html,
        /fonts\.googleapis\.com\/css2\?family=Google\+Sans\+Flex/,
      );
      assert.match(html, /font-family:\s*"Google Sans Flex"/);
      assert.match(html, /font-optical-sizing:\s*auto/);
    },
  );
}
