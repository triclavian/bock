import assert from "node:assert/strict";
import { test } from "node:test";
import { contractRules } from "../src/ui/contract-rules.js";

test("contract rules summarize all grade modifiers, including costs and future dimensions", () => {
  assert.equal(
    contractRules({
      modifiers: [
        { dimension: 4, value: 3 },
        { dimension: "SHIPPING_CAPACITY", value: 0.5 },
        { dimension: 9, value: 2 },
        { dimension: 7, value: 50 },
        { dimension: "NEW_EFFECT", value: 4 },
        { dimension: 42, value: 0.25 },
      ],
    }),
    "3× egg laying · 0.5× shipping capacity · 2× research cost · 50× vehicle cost · 4× new effect · 0.25× modifier 42",
  );
  assert.equal(
    contractRules({
      modifiers: [
        { dimension: 4, value: 2 },
        { dimension: "EGG_LAYING_RATE", value: 1.5 },
        { dimension: 5, value: 1 },
        { dimension: 9, value: NaN },
      ],
    }),
    "3× egg laying",
  );
});

test("unknown contract rules stay distinct from known standard rules", () => {
  assert.equal(
    contractRules({
      rulesKnown: false,
      modifiers: [{ dimension: 4, value: 3 }],
    }),
    "Unavailable",
  );
  assert.match(
    contractRules({ rulesKnown: true, modifiers: [] }),
    /^Standard rules/,
  );
});
