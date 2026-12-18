import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeBackup, field, varint } from "../src/server/protocol.js";
import { normalize } from "../src/domain/profile.js";
import { savedFuelTank, savedFuelTanks } from "../src/domain/fuel-tank.js";
import {
  fuelAmount,
  fuelTankHtml,
  fuelAppearance,
} from "../src/ui/fuel-tank.js";
import ASSETS from "../src/data/assets.json" with { type: "json" };
import { FARM_FACTS } from "../src/domain/farm.js";
import { setupDom } from "./helpers/dom.mjs";

const double = (n) => {
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setFloat64(0, n, true);
  return [...bytes];
};
const d = (key, n) => [...varint(key * 8 + 1), ...double(n)];
const integer = (key, n) => [...varint(key * 8), ...varint(n)];
const fixture = (home, virtue = []) =>
  new Uint8Array(
    field(1, [...field(14, home), ...field(29, field(5, virtue))]),
  );

test("wire decoding retains exact packed/unpacked fuel amounts and keeps PoV fuel separate", () => {
  const amounts = Array(19).fill(0);
  amounts[8] = 1_999_999_999_999.9998;
  amounts[10] = 6e12;
  const virtue = Array(25).fill(0);
  virtue[19] = 123; // Reserved slot is not Curiosity.
  virtue[20] = 3e12;
  virtue[22] = 8e12;
  const bytes = fixture(
    [
      ...integer(15, 3),
      ...field(16, amounts.flatMap(double)),
      ...d(18, 0),
      ...d(18, 0),
    ],
    [...integer(15, 7), ...virtue.flatMap((n) => d(16, n))],
  );
  const decoded = decodeBackup(bytes);
  assert.equal(decoded.artifacts.tankLevel, 3);
  assert.deepEqual(decoded.artifacts.tankFuels, amounts);
  assert.deepEqual(decoded.virtue.afx.tankFuels, virtue);
  const p = normalize(decoded);
  assert.equal(p.fuelTanks.normal.capacity, 100e12);
  assert.equal(p.fuelTanks.normal.fuels[0].amount, amounts[8]);
  assert.deepEqual(
    p.fuelTanks.normal.fuels.map((f) => f.name),
    ["Tachyon", "Dilithium"],
  );
  assert.deepEqual(
    p.fuelTanks.virtue.fuels.map((f) => f.name),
    ["Curiosity", "Humility"],
  );
  assert.equal(p.fuelTanks.virtue.total, 11e12);
  assert.equal(p.fuelTanks.virtue.capacity, 100e12);
  assert.equal(savedFuelTanks({}).normal, null);
  assert.equal(
    savedFuelTank({ tankLevel: null, tankFuels: Array(25).fill(0) }),
    null,
  );
  assert.equal(savedFuelTank({ tankLevel: 0, tankFuels: [] }).capacity, 2e9);
  assert.equal(savedFuelTank({ tankLevel: 99, tankFuels: [] }).capacity, null);
  assert.throws(
    () => decodeBackup(fixture(field(16, [1, 2]))),
    /packed doubles/,
  );
});

test("PoV capacity uses the shared upgrade while balances and empty space stay separate", () => {
  const fuels = Array(25).fill(0);
  fuels[20] = 2e12;
  fuels[24] = 3e12;
  const backup = {
    artifacts: { tank_level: 3, tank_fuels: [1e12] },
    virtue: { afx: { tank_level: 0, tank_fuels: fuels } },
  };
  const tanks = savedFuelTanks(backup);
  assert.equal(tanks.normal.total, 1e12);
  assert.equal(tanks.virtue.total, 5e12);
  assert.equal(tanks.virtue.capacity, 100e12);
  const { window } = setupDom('<div id="tank"></div>');
  const el = window.document.getElementById("tank");
  el.innerHTML = fuelTankHtml(tanks.virtue, true);
  assert.match(
    el.querySelector(".fuel-tank-heading").textContent,
    /5 T \/ 100 T/,
  );
  assert.equal(el.querySelector(".fuel-tank-space").style.width, "95%");
  assert.match(
    el.querySelector(".fuel-empty .tank-amount").textContent,
    /^95 T/,
  );
  assert.match(el.textContent, /Curiosity/);
  assert.match(el.textContent, /Kindness/);
  assert.doesNotMatch(el.textContent, /Edible/);
  for (const [level, capacity] of [
    2e9, 200e9, 10e12, 100e12, 200e12, 300e12, 400e12, 500e12,
  ].entries()) {
    const empty = savedFuelTanks({
      artifacts: { tankLevel: level },
      virtue: { afx: { tankFuels: [] } },
    }).virtue;
    assert.equal(empty.capacity, capacity);
    assert.equal(empty.total, 0);
    assert.match(fuelTankHtml(empty, true), /fuel-empty/);
  }
  assert.equal(savedFuelTanks({ artifacts: { tankLevel: 3 } }).virtue, null);
  for (const artifacts of [undefined, { tankLevel: 99 }]) {
    const unknown = savedFuelTanks({ ...backup, artifacts }).virtue;
    assert.equal(unknown.capacity, null);
    assert.equal(unknown.total, 5e12);
    assert.doesNotMatch(fuelTankHtml(unknown, true), /fuel-empty/);
  }
});

test("rounded-up whole fuel balances reveal deficits without an epsilon or false warning at exact targets", () => {
  const near = 1_999_999_999_999.9998;
  const result = fuelAmount(near);
  assert.equal(result.label, "2 T");
  assert.equal(result.target, 2e12);
  assert.equal(result.shortfall, 0.000244140625);
  assert.equal(fuelAmount(1.999e12).target, 2e12);
  assert.equal(fuelAmount(1.999e12).shortfall, 1e9);
  assert.equal(fuelAmount(2e12).target, null);
  assert.equal(fuelAmount(2e12 + 1).target, null);
  assert.equal(fuelAmount(1.99e12).target, null);
  assert.equal(
    fuelAmount(33.375e12).target,
    null,
    "ordinary fractional rounding is not a whole-fuel warning",
  );
  assert.equal(
    fuelAmount(2.499e12, 2.5e12).target,
    2.5e12,
    "saved fractional limits also get a precise warning",
  );
});

test("tank markup stays compact, focusable and explicit about stored precision", () => {
  const { window } = setupDom('<div id="tank"></div>');
  const tank = savedFuelTank({
    tank_level: 3,
    tank_fuels: [0, 0, 0, 1.999e12, 0, 6e12],
  });
  const el = window.document.getElementById("tank");
  el.innerHTML = fuelTankHtml(tank);
  const warning = el.querySelector(".tank-amount.is-short");
  assert.ok(warning.textContent.startsWith("Just under 2 T"));
  assert.equal(warning.tabIndex, 0);
  const tip = el.querySelector("#" + warning.getAttribute("aria-describedby"));
  assert.equal(tip.getAttribute("role"), "tooltip");
  assert.match(tip.textContent, /1,999,000,000,000/);
  assert.match(tip.textContent, /1 B short of 2 T/);
  assert.equal(el.querySelectorAll(".fuel-row:not(.fuel-empty)").length, 2);
  assert.equal(el.querySelectorAll("img.fuel-egg").length, 2);
  const segments = [...el.querySelectorAll(".fuel-tank-segment")];
  const width = segments.reduce((n, s) => n + parseFloat(s.style.width), 0);
  assert.ok(Math.abs(width - (100 * tank.total) / tank.capacity) < 1e-10);
  assert.ok(width < 100, "empty tank capacity remains visible");
  const emptyWidth = parseFloat(
    el.querySelector(".fuel-tank-space").style.width,
  );
  assert.ok(Math.abs(width + emptyWidth - 100) < 1e-10);
  assert.match(
    el.querySelector(".fuel-empty .tank-amount").textContent,
    /^92 T/,
  );
  assert.match(
    el.querySelector(".fuel-tank-bar").getAttribute("aria-label"),
    /92 T empty/,
  );
  for (const total of [tank.capacity, tank.capacity + 1]) {
    const full = window.document.createElement("div");
    full.innerHTML = fuelTankHtml({
      ...tank,
      total,
      fuels: [{ ...tank.fuels[0], amount: total }],
    });
    assert.equal(full.querySelector(".fuel-empty"), null);
    assert.equal(full.querySelector(".fuel-tank-space"), null);
  }
  const pov = window.document.createElement("div");
  pov.innerHTML = fuelTankHtml({ ...tank, capacity: null }, true);
  const povWidth = [...pov.querySelectorAll(".fuel-tank-segment")].reduce(
    (n, s) => n + parseFloat(s.style.width),
    0,
  );
  assert.ok(
    Math.abs(povWidth - 100) < 1e-10,
    "unknown capacity shows composition rather than an invented capacity",
  );
  assert.equal(pov.querySelector(".fuel-empty"), null);
  assert.equal(pov.querySelector(".fuel-tank-space"), null);
  assert.equal(
    new Set([50, 51, 52, 53, 54].map((id) => fuelAppearance(id).color)).size,
    5,
  );
  for (const egg of FARM_FACTS.eggs) {
    const key = new URL(
      fuelAppearance(egg.id).icon,
      "https://example.test",
    ).pathname.slice(8);
    assert.equal(
      Buffer.from(ASSETS[key], "base64").subarray(0, 8).toString("hex"),
      "89504e470d0a1a0a",
      "real local icon for " + egg.name,
    );
  }
  assert.equal(
    el.querySelectorAll(
      ".fuel-row:not(.fuel-empty) .tank-amount:not(.is-short)",
    ).length,
    1,
  );
  assert.equal(fuelTankHtml(null), "");
  assert.match(
    fuelTankHtml(savedFuelTank({ tankLevel: 0, tankFuels: [] })),
    /Empty/,
  );
  const vacant = window.document.createElement("div");
  vacant.innerHTML = fuelTankHtml(
    savedFuelTank({ tankLevel: 0, tankFuels: [] }),
  );
  assert.equal(vacant.querySelector(".fuel-tank-space").style.width, "100%");
  assert.match(
    vacant.querySelector(".fuel-empty .tank-amount").textContent,
    /^2 B/,
  );
  assert.doesNotMatch(fuelTankHtml(tank), /onerror|NaN|undefined/);
});

test("Virtue fuel uses the largest safe diversion and all short-flight ingredients", async () => {
  const { fuelHeadroom, tankSummary } = await import("../src/ui/fuel-tank.js");
  for (const [shipping, percent] of [
    [0, 100],
    [10, 90],
    [11, 50],
    [50, 50],
    [51, 10],
    [90, 10],
    [91, 0],
  ]) {
    const h = fuelHeadroom({ laying: 100, shipping });
    assert.equal(h.percent, percent);
    assert.ok(h.rate <= h.excess);
  }
  assert.equal(fuelHeadroom({ laying: 100, shipping: 100 }), null);
  const tank = {
    fuels: [
      { egg: 51, name: "Integrity", amount: 4.2e12 },
      { egg: 52, name: "Humility", amount: 16e12 },
    ],
    total: 20.2e12,
    capacity: 100e12,
  };
  const stats = { laying: 100, shipping: 48 };
  const html = tankSummary(tank, stats, 51);
  assert.match(html, /800 × Short Corvette/);
  assert.match(html, /50% free fuel/);
  assert.match(
    tankSummary({ ...tank, capacity: tank.total }, stats, 51),
    /Tank full/,
  );
  tank.fuels[0].limit = 4.2e12;
  assert.match(tankSummary(tank, stats, 51), /Egg limit reached/);
  tank.fuels.pop();
  assert.doesNotMatch(tankSummary(tank, stats, 51), /Short Corvette/);
});
