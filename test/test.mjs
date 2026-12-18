import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  CATALOG,
  optimize,
  value,
  demoProfile,
  normalize,
} from "../src/domain/index.js";
let seed = 401;
const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const base = demoProfile();
function brute(items, goal, p) {
  let best = 1;
  function walk(start, set) {
    if (set.length === p.slots || start === items.length) {
      if (!p.required || set.some((x) => x.id === 26))
        best = Math.max(best, value(set, goal, p));
      return;
    }
    walk(start + 1, set);
    if (!set.some((x) => x.id === items[start].id))
      walk(start + 1, [...set, items[start]]);
  }
  walk(0, []);
  return best;
}
for (let trial = 0; trial < 70; trial++) {
  const arts = CATALOG.filter((x) => x.type === 0),
    stones = CATALOG.filter((x) => x.type === 1);
  const items = Array.from({ length: 11 }, (_, i) => {
    const a = arts[Math.floor(random() * arts.length)];
    return {
      ...a,
      uid: String(i),
      stones: Array.from(
        { length: a.slots },
        () => stones[Math.floor(random() * stones.length)],
      ),
    };
  });
  const p = {
    ...base,
    slots: trial % 2 ? 4 : 2,
    pe: Math.floor(random() * 250),
    rcb: 20 + random() * 520,
    feedBoost: random() > 0.5,
    soulBoost: random() > 0.5,
    away: random() > 0.5,
    lay: 10 + random() * 100,
    ship: 10 + random() * 100,
  };
  for (const goal of [
    "wealth",
    "research",
    "prestige",
    "growth",
    "duration",
    "delivery",
  ]) {
    const got = optimize(items, goal, p);
    const want = brute(items, goal, p);
    assert.ok(
      Math.abs(got.score / want - 1) < 1e-9,
      `optimizer mismatch ${goal}: ${got.score} vs ${want}`,
    );
    assert.equal(new Set(got.items.map((x) => x.id)).size, got.items.length);
    assert.ok(got.items.length <= p.slots);
  }
}
// Mixed-family delivery and enforced support regression.
const p = { ...base, slots: 4, lay: 100, ship: 20, required: true };
assert.ok(optimize(base.items, "delivery", p).items.some((x) => x.id === 26));
const source = await readFile(
  new URL("../build/worker.js", import.meta.url),
  "utf8",
);
const worker = (
  await import(
    "data:text/javascript;base64," + Buffer.from(source).toString("base64")
  )
).default;
const page = await worker.fetch(new Request("https://example.com/"));
assert.equal(page.status, 200);
const html = await page.text();
const js = html.match(/<script>([\s\S]*)<\/script>/)[1];
new Function(js);
const bad = await worker.fetch(
  new Request("https://example.com/api/profile", {
    method: "POST",
    body: JSON.stringify({ eid: "bad" }),
  }),
);
assert.equal(bad.status, 400);
const get = await worker.fetch(new Request("https://example.com/api/profile"));
assert.equal(get.status, 405);
assert.equal(
  normalize({ game: { permitLevel: 0 }, artifactsDb: { inventoryItems: [] } })
    .slots,
  2,
);
console.log(
  "420 optimizer comparisons match brute force; slot, family, support, HTML/script and API validation pass.",
);
if (process.env.LIVE_API_TEST === "1") {
  const live = await worker.fetch(
    new Request("https://example.com/api/profile", {
      method: "POST",
      body: JSON.stringify({ eid: "EI0000000000000000" }),
    }),
  );
  console.log(
    "Live upstream empty-ID response:",
    live.status,
    await live.text(),
  );
}
