// A caught network error can otherwise look like a successful fallback test.
// Never include the request URL, headers or body in failure output.
import { after } from "node:test";
import assert from "node:assert/strict";

let attempts = 0;
globalThis.fetch = async () => {
  attempts++;
  throw Error("Unexpected network request in an offline test");
};
after(() =>
  assert.equal(attempts, 0, "Mock fetch before requesting upstream data"),
);
