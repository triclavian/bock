import assert from "node:assert/strict";
import { test } from "node:test";
import expected from "./fixtures/optimizer-v82.json" with { type: "json" };
import preloads from "./fixtures/optimizer-prestige.json" with { type: "json" };
import { CATALOG } from "../src/domain/catalog.js";
import { optimize, demoProfile } from "../src/domain/engine.js";
import {
  optimizerCases,
  optimizerGoals,
  planSignature,
} from "./helpers/optimizer-cases.mjs";
test("1050 optimizer plans retain expected scores, choices, sockets and tie-breaking", () => {
  const actual = optimizerCases(CATALOG, demoProfile).flatMap(
    ({ items, params }) =>
      optimizerGoals.map((goal) =>
        planSignature(optimize(items, goal, params)),
      ),
  );
  assert.equal(actual.length, expected.length, "golden case count");
  for (const [i, plan] of actual.entries()) {
    // Keep the v82 snapshot intact. Only preloads affected by Gusset capacity
    // have new reference scores or choices.
    if (preloads[i])
      assert.equal(optimizerGoals[i % optimizerGoals.length], "prestige");
    const baseline = preloads[i] ?? expected[i];
    assert.deepEqual(plan.items, baseline.items, `case ${i} choices`);
    // V8 versions can differ by an ULP in pow/exponentiation. Keep choices
    // exact and tolerate only numerical noise in scores; never round fixtures.
    assert.ok(
      Math.abs(plan.score - baseline.score) <=
        1e-12 * Math.max(1, Math.abs(baseline.score)),
      `case ${i} score: ${plan.score} vs ${baseline.score}`,
    );
  }
});
