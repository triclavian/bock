import assert from "node:assert/strict";
import worker from "./helpers/worker.mjs";
import { wire } from "../src/protocol.js";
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
assert.doesNotMatch(await response.text(), /onerror=/);
console.log("Request byte limits, invalid JSON, fixed32 bounds and CSP pass.");

const policy = response.headers.get("content-security-policy");
assert.match(
  policy,
  /frame-ancestors 'self' https:\/\/chatgpt\.com https:\/\/chat\.openai\.com;/,
);
assert.ok(!policy.includes("frame-ancestors *"));
