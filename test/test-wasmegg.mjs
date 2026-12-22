import { describeSync } from "../scripts/describe-sync.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { field, varint } from "../src/server/protocol.js";
import { iconSource, mergeEggs, resizeIcon } from "../scripts/sync-wasmegg.mjs";
import { releasedContracts } from "../scripts/update-contract-facts.mjs";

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
  const row = (start) => ({
    id: "demo",
    proto: Buffer.from([
      ...field(1, "demo"),
      16,
      4,
      ...field(9, "Example"),
      ...double(17, start),
    ]).toString("base64"),
  });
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

test("sync handles duplicate legacy records and untrusted labels", () => {
  const c = { identifier: "demo", name: "Old", startTime: 0, gradeSpecs: [] };
  const before = {
    eggs: [],
    assets: {},
    contracts: [c, { ...c, name: "Other" }],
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
});
