import assert from "node:assert/strict";
import { test } from "node:test";
import { catalogMap } from "../src/domain/catalog.js";
import { applyEffect } from "../src/domain/effects.js";
import { earningsBonus } from "../src/domain/shared.js";
import {
  inferredTruthEggs,
  memberEarningsDetails,
} from "../src/ui/member-eb.js";
import { setupDom } from "./helpers/dom.mjs";

function fixture(te, items = [], soulFood = 140, prophecy = 5) {
  const bonuses = { soul: 0, prop: 0 };
  for (const a of items)
    for (const x of [a, ...a.stones]) applyEffect(bonuses, x);
  const member = {
    se: 30_904_856_433_023_144,
    pe: 49,
    artifacts: items.map((a) => ({ stones: a.stones })),
    rateDetails: {
      research: [
        { id: "soul_eggs", level: soulFood },
        { id: "prophecy_bonus", level: prophecy },
      ],
    },
  };
  member.eb = earningsBonus({
    ...member,
    te,
    soulBase: 0.1 + soulFood * 0.01 + bonuses.soul,
    prophecyBase: 0.05 + prophecy * 0.01 + bonuses.prop,
  });
  return member;
}

test("TE inversion accounts for researched and equipped EB bonuses and reported log precision", () => {
  const book = [...catalogMap.values()].find(
    (a) => a.id === 10 && a.tier === 3 && a.rarity === 0,
  );
  const soul = [...catalogMap.values()].find(
    (a) => a.id === 34 && a.tier === 3,
  );
  const prophecyStone = [...catalogMap.values()].find(
    (a) => a.id === 39 && a.tier === 3,
  );
  const host = [...catalogMap.values()].find(
    (a) => a.id === 12 && a.tier === 3 && a.rarity === 3,
  );
  const sets = [
    [],
    [
      { ...book, stones: [] },
      { ...host, stones: [soul, prophecyStone] },
    ],
  ];
  for (const items of sets)
    for (const te of [0, 20, 195, 490])
      for (const [soulFood, prophecy] of [
        [140, 5],
        [76, 3],
        [0, 0],
      ]) {
        const m = fixture(te, items, soulFood, prophecy);
        assert.equal(inferredTruthEggs(m, items), te);
        const wire = {
          ...m,
          eb: 10 ** Math.fround(Math.log10(m.eb / 100)) * 100,
        };
        assert.equal(inferredTruthEggs(wire, items), te);
      }
  const { window } = setupDom('<div id="tip"></div>');
  const tip = window.document.getElementById("tip");
  tip.innerHTML = memberEarningsDetails({ ...fixture(20), te: 99 }, []);
  assert.match(tip.textContent, /Truth eggs \(calc\.\)20/);
  assert.doesNotMatch(tip.textContent, /99/);
});

test("missing, unknown or inconsistent inputs hide calculated TE instead of inventing counts", () => {
  const m = fixture(20);
  for (const bad of [
    { se: null },
    { se: 0 },
    { pe: null },
    { eb: Infinity },
    { rateDetails: null },
    { rateDetails: { research: [] } },
    { artifacts: null },
    { artifacts: [{ stones: [] }] },
    { eb: m.eb * 1.003 },
    { eb: m.eb / 1.01 ** 21 },
    { eb: fixture(491).eb },
  ]) {
    const member = { ...m, ...bad };
    assert.equal(inferredTruthEggs(member, []), null);
    assert.doesNotMatch(memberEarningsDetails(member, []), /Truth eggs/);
  }
  assert.equal(
    inferredTruthEggs({ ...m, artifacts: [{ stones: [] }] }, [null]),
    null,
  );
  const host = { ...catalogMap.get("12:2:3"), stones: [] };
  assert.equal(
    inferredTruthEggs({ ...m, artifacts: [{ stones: [{}] }] }, [host]),
    null,
  );
});
