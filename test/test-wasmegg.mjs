import { assessAutoMerge, describeSync } from "../scripts/describe-sync.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { field, varint } from "../src/server/protocol.js";
import {
  iconSource,
  mergeEggs,
  mergeSeasons,
  resizeIcon,
} from "../scripts/sync-wasmegg.mjs";
import { releasedContracts } from "../scripts/update-contract-facts.mjs";
import { buildProphecyTarget } from "../scripts/update-prophecy-target.mjs";

test("missing icon metadata reports an invalid source", () => {
  assert.throws(
    () => iconSource(Buffer.from(field(1, "demo"))),
    /Invalid Auxbrain icon source/,
  );
});

function double(n, value) {
  const b = Buffer.alloc(8);
  b.writeDoubleLE(value);
  return [...varint(n * 8 + 1), ...b];
}
function egg(
  id = "test-egg",
  url = "https://www.auxbrain.com/dlc/eggs/test.png",
) {
  return Buffer.from([
    ...field(1, id),
    ...field(2, "TEST EGG"),
    ...field(7, [...field(4, url), ...field(5, "a".repeat(64))]),
    ...[1.01, 1.02, 1.03, 1.05].flatMap((v) =>
      field(8, [8, 3, ...double(2, v)]),
    ),
  ]).toString("base64");
}
function seasonRow(id, name, start, pe = 1) {
  const goal = [...double(1, 15000), 24, 4, ...double(5, pe)];
  const grade = [8, 1, ...field(2, goal)];
  return {
    id,
    proto: Buffer.from([
      ...field(1, id),
      ...field(2, grade),
      ...field(3, name),
      ...double(4, start),
    ]).toString("base64"),
  };
}
function contractRow(id, start, pe = 0) {
  const goals = pe
    ? field(3, [...double(1, 100), 24, 4, ...double(5, pe)])
    : [];
  return {
    id,
    proto: Buffer.from([
      ...field(1, id),
      16,
      4,
      ...goals,
      ...field(9, "Example"),
      ...double(17, start),
    ]).toString("base64"),
  };
}
test("custom eggs import once with normalized icon names and refresh bonuses", async () => {
  const result = await mergeEggs([egg()], [], {}, async ({ digest }) => {
    assert.equal(digest, "a".repeat(64));
    return "image";
  });
  assert.equal(result.icons["egg_testegg.png"], "image");
  assert.equal(result.eggs[0].name, "Test Egg");
  const previous = structuredClone(result.eggs);
  previous[0].buffs[3].value = 1;
  assert.deepEqual(
    await mergeEggs([egg()], previous, result.icons, assert.fail),
    result,
  );
  await assert.rejects(mergeEggs([], previous, result.icons), /Incomplete/);
  await assert.rejects(
    mergeEggs([egg("testegg")], previous, result.icons),
    /Duplicate icon/,
  );
  await assert.rejects(
    mergeEggs(
      [egg("test", "https://example.org/test.png")],
      [],
      {},
      assert.fail,
    ),
    /Invalid Auxbrain/,
  );
  assert.throws(
    () => resizeIcon(Buffer.from("bad"), "a".repeat(64)),
    /checksum/,
  );
});
test("contracts retain repeated IDs, defer future starts and reject incomplete history", () => {
  const row = (start) => contractRow("demo", start);
  const rows = [row(0), row(0), row(3), row(4)];
  const released = releasedContracts(rows, [], 3);
  assert.deepEqual(
    released.map((c) => c.startTime),
    [0, 0, 3],
  );
  assert.deepEqual(releasedContracts(rows, released, 3), released);
  assert.equal(releasedContracts(rows, released, 4).length, 4);
  assert.throws(() => releasedContracts(rows.slice(1), released, 4), /drop/);
  assert.throws(
    () => releasedContracts([{ ...row(0), id: "wrong" }], [], 3),
    /Invalid contract/,
  );
});

test("seasons and prophecy targets defer future releases and reject drops", () => {
  const s1 = seasonRow("winter_2026", "Winter 2026", 100, 1);
  const s2 = seasonRow("spring_2026", "Spring 2026", 200, 1);
  const seasons = mergeSeasons([s1, s2], [], 150);
  assert.deepEqual(
    seasons.map((s) => s.id),
    ["winter_2026"],
  );
  assert.equal(seasons[0].grades[1][0].rewardAmount, 1);
  assert.throws(() => mergeSeasons([s2], seasons, 250), /Incomplete/);
  assert.throws(
    () => mergeSeasons([{ ...s1, id: "mismatch" }], [], 150),
    /Invalid or duplicate/,
  );

  const c1 = contractRow("c1", 50, 1);
  const c2 = contractRow("c2", 250, 1);
  const target = buildProphecyTarget([c1, c2], [s1, s2], null, 150);
  assert.deepEqual(target, {
    contracts: [{ id: "c1", released: 50, amount: 1 }],
    seasons: [{ id: "winter_2026", released: 100, amount: 1 }],
  });
  assert.throws(() => buildProphecyTarget([c2], [s1, s2], target, 300), /drop/);
});

test("sync describes new releases separately from already known eggs", () => {
  const demoEgg = { id: "demo", name: "Demo", buffs: [] };
  const before = { eggs: [demoEgg], assets: {}, contracts: [] };
  const release = {
    identifier: "demo-release",
    name: "Breakfast",
    customEggId: "demo",
    startTime: 86400,
    gradeSpecs: [{}, {}],
  };
  const after = { ...before, contracts: [release] };
  assert.deepEqual(describeSync(before, after), {
    title: "Add Breakfast contract (Demo)",
    body: "- Add Breakfast contract (Demo) — 1970-01-02, 2 grades",
  });
  const rerun = { ...release, startTime: 172800 };
  const result = describeSync(after, {
    ...after,
    contracts: [release, rerun],
    eggs: [{ ...demoEgg, buffs: [{ value: 1.05 }] }],
  });
  assert.match(result.body, /Update Demo buffs/);
  assert.match(result.body, /Add Breakfast contract .*1970-01-03/);
  assert.doesNotMatch(result.body, /1970-01-02/);
});

test("sync handles duplicate legacy records, seasons, prophecy deltas, and untrusted labels", () => {
  const c = { identifier: "demo", name: "Old", startTime: 0, gradeSpecs: [] };
  const before = {
    eggs: [],
    assets: {},
    contracts: [c, { ...c, name: "Other" }],
    seasons: [{ id: "s1", name: "Fall 2026", start: 1, grades: {} }],
    prophecy: {
      trophies: 40,
      calendar: 24,
      contracts: [{ id: "c1", released: 1, amount: 1 }],
      seasons: [{ id: "s1", released: 1, amount: 1 }],
    },
  };
  const after = {
    ...before,
    contracts: [{ ...c, name: "New\n@team <link>" }, c],
  };
  const result = describeSync(before, after);
  assert.equal(result.title, "Update New team link contract");
  assert.equal(result.body.split("\n").length, 1);
  assert.equal(
    describeSync(before, { ...before, eggs: [{ id: "toast", name: "Toast" }] })
      .title,
    "Add Toast egg",
  );
  const seasonUpdate = describeSync(before, {
    ...before,
    seasons: [
      ...before.seasons,
      { id: "s2", name: "Winter 2027", start: 2, grades: {} },
    ],
    prophecy: {
      ...before.prophecy,
      seasons: [
        ...before.prophecy.seasons,
        { id: "s2", released: 2, amount: 1 },
      ],
    },
  });
  assert.match(seasonUpdate.body, /Add Winter 2027 season/);
  assert.match(seasonUpdate.body, /Update prophecy target \(\+1 PE\)/);
});

test("auto-merge guardrails allow clean additions and block mutations or oversized diffs", () => {
  const base = {
    eggs: [{ id: "a", name: "Alpha", buffs: [] }],
    assets: { "egg_a.png": "abc" },
    contracts: [
      { identifier: "c1", name: "First", startTime: 10, gradeSpecs: [] },
    ],
    seasons: [{ id: "s1", name: "Fall 2026", start: 10, grades: {} }],
    prophecy: {
      trophies: 40,
      calendar: 24,
      contracts: [{ id: "c1", released: 10, amount: 1 }],
      seasons: [{ id: "s1", released: 10, amount: 1 }],
    },
  };
  const cleanAdd = {
    eggs: [...base.eggs, { id: "b", name: "Beta", buffs: [] }],
    assets: { ...base.assets, "egg_b.png": "def" },
    contracts: [
      ...base.contracts,
      { identifier: "c2", name: "Second", startTime: 20, gradeSpecs: [] },
    ],
    seasons: [
      ...base.seasons,
      { id: "s2", name: "Winter 2027", start: 20, grades: {} },
    ],
    prophecy: {
      ...base.prophecy,
      contracts: [
        ...base.prophecy.contracts,
        { id: "c2", released: 20, amount: 1 },
      ],
      seasons: [
        ...base.prophecy.seasons,
        { id: "s2", released: 20, amount: 1 },
      ],
    },
  };
  assert.deepEqual(
    assessAutoMerge(base, cleanAdd, { bundleBytes: 5_000_000 }),
    {
      safe: true,
      reasons: [],
    },
  );

  // Mutating an existing contract triggers manual review.
  const mutatedContract = assessAutoMerge(base, {
    ...base,
    contracts: [{ ...base.contracts[0], name: "Edited" }],
  });
  assert.equal(mutatedContract.safe, false);
  assert.match(mutatedContract.reasons[0], /Modified 1 existing contract/);

  // Adding too many contracts triggers manual review.
  const bulkAdd = assessAutoMerge(base, {
    ...base,
    contracts: [
      ...base.contracts,
      ...Array.from({ length: 6 }, (_, i) => ({
        identifier: "n" + i,
        name: "N" + i,
        startTime: 20 + i,
        gradeSpecs: [],
      })),
    ],
  });
  assert.equal(bulkAdd.safe, false);
  assert.match(bulkAdd.reasons[0], /Added 6 contracts/);

  // Oversized icon or bundle triggers manual review.
  const hugeIcon = assessAutoMerge(base, {
    ...base,
    assets: { ...base.assets, "egg_big.png": "x".repeat(30_000) },
  });
  assert.equal(hugeIcon.safe, false);
  assert.match(hugeIcon.reasons[0], /size cap/);

  const hugeBundle = assessAutoMerge(base, cleanAdd, {
    bundleBytes: 10_000_000,
  });
  assert.equal(hugeBundle.safe, false);
  assert.match(hugeBundle.reasons[0], /Worker bundle size/);
});
