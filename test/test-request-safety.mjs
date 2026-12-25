import assert from "node:assert/strict";
import worker from "./helpers/worker.mjs";
import { wire } from "../src/server/protocol.js";
for (const [body, status] of [
  ["x".repeat(1025), 413],
  ["{", 400],
  ["null", 400],
]) {
  const response = await worker.fetch(
    new Request("https://example.com/api/profile", { method: "POST", body }),
  );
  assert.equal(response.status, status);
}
assert.throws(() => wire(Uint8Array.of(13, 1, 2, 3)), /Truncated/);
const response = await worker.fetch(new Request("https://example.com/"));
assert.match(
  response.headers.get("content-security-policy"),
  /script-src 'sha256-/,
);
const html = await response.text();
assert.doesNotMatch(html, /onerror=/);
assert.match(html, /fonts\.googleapis\.com\/css2\?family=Google\+Sans\+Flex/);
assert.match(html, /font-family:\s*"Google Sans Flex"/);
assert.match(html, /font-optical-sizing:\s*auto/);
console.log("Request byte limits, invalid JSON, fixed32 bounds and CSP pass.");

const policy = response.headers.get("content-security-policy");
assert.match(policy, /frame-ancestors 'none';/);
assert.ok(!policy.includes("frame-ancestors *"));
assert.match(
  policy,
  /style-src 'self' 'unsafe-inline' https:\/\/fonts\.googleapis\.com;/,
);
assert.match(policy, /font-src 'self' https:\/\/fonts\.gstatic\.com;/);

for (const path of ["/guides", "/tools"]) {
  const pageRes = await worker.fetch(new Request("https://example.com" + path));
  const pageHtml = await pageRes.text();
  assert.match(
    pageHtml,
    /fonts\.googleapis\.com\/css2\?family=Google\+Sans\+Flex/,
  );
  assert.match(pageHtml, /font-family:\s*"Google Sans Flex"/);
  assert.match(
    pageRes.headers.get("content-security-policy"),
    /font-src 'self' https:\/\/fonts\.gstatic\.com;/,
  );
}
