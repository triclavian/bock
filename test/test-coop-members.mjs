import { dbl as double, int as scalar } from "./helpers/wire.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { decodeCoop, field } from "../src/server/protocol.js";
import { createCoopMemberView, memberRates } from "../src/ui/coop-members.js";
import { memberRateDetails } from "../src/ui/member-rate-details.js";
import { memberEarningsDetails } from "../src/ui/member-eb.js";
import { catalogMap } from "../src/domain/catalog.js";
import { setupDom } from "./helpers/dom.mjs";
const spec = (name, level, rarity = 0) => [
  ...scalar(1, name),
  ...scalar(2, level),
  ...scalar(3, rarity),
];
const gear = [
  ...field(1, spec(8, 3, 3)),
  ...field(2, spec(1, 1)),
  ...field(2, spec(36, 2)),
];
const observedAt = 1800000000;
function snapshot() {
  return decodeCoop(
    new Uint8Array([
      ...field(1, "members"),
      ...double(16, 3600),
      ...field(4, [
        ...field(1, "private-id"),
        ...field(2, '<img src=x onerror="bad()">'),
        ...double(3, 1e15),
        ...double(6, 10),
        ...double(11, 16),
        ...scalar(25, 85),
        ...scalar(26, 20),
        ...field(15, [
          ...double(1, 1000),
          ...double(2, 2000),
          ...double(3, 0.02),
          ...double(5, 10),
        ]),
        ...field(18, [
          ...double(1, 2.4e17),
          ...scalar(2, 80),
          ...scalar(3, 1),
          ...scalar(11, 11),
          ...scalar(12, 3),
          ...field(14, [...field(1, "comfy_nests"), ...scalar(2, 10)]),
          ...double(22, -7200),
          ...field(17, gear),
        ]),
        ...field(13, double(1, 1.12)),
        ...field(27, field(1, [...scalar(1, 5), ...double(2, 1.05)])),
      ]),
      ...field(4, [
        ...field(1, "not-shared-id"),
        ...field(2, "Private farm"),
        ...double(6, 0),
        ...scalar(25, 49),
        ...scalar(26, 0),
        ...field(13, [...double(1, 1.1), ...double(3, 100)]),
        ...field(13, [...double(1, 1.2), ...double(3, 20)]),
      ]),
    ]),
    ["private-id"],
    observedAt,
  );
}
test("co-op UI fields decode equipment, socket stones, EB and uncapped check-in age without leaking account IDs", () => {
  const s = snapshot(),
    m = s.production[0];
  assert.equal(m.name, '<img src=x onerror="bad()">');
  assert.equal(m.isOwn, true);
  assert.equal(m.shipped, 1e15);
  assert.equal(s.secondsSinceAllGoalsAchieved, 3600);
  assert.equal(m.finalized, false);
  assert.equal(m.eb, 1e18);
  assert.equal(m.se, 2.4e17);
  assert.equal(m.pe, 85);
  assert.equal(Object.hasOwn(m, "te"), false);
  assert.equal(m.lastFarmSaveAt, observedAt - 7200);
  assert.equal(m.artifactSlots, 4);
  assert.equal(m.capacity, 2000);
  assert.ok(Math.abs(m.rateDetails.teamLay - 1.2) < 1e-12);
  assert.ok(Math.abs(s.production[1].rateDetails.teamLay - 1.12) < 1e-12);
  assert.deepEqual(m.rateDetails.vehicles, [11]);
  assert.deepEqual(m.rateDetails.trains, [3]);
  assert.deepEqual(m.rateDetails.research, [{ id: "comfy_nests", level: 10 }]);
  assert.deepEqual(m.rateDetails.collectibles, [{ dimension: 5, value: 1.05 }]);
  assert.deepEqual(m.artifacts[0], {
    spec: { name: 8, level: 3, rarity: 3 },
    stones: [
      { name: 1, level: 1, rarity: 0 },
      { name: 36, level: 2, rarity: 0 },
    ],
  });
  assert.ok(!JSON.stringify(s.production).includes("private-id"));
  assert.ok(!JSON.stringify(s).includes("not-shared-id"));
  assert.equal(s.production[1].artifacts, null);
  assert.equal(s.production[1].lastFarmSaveAt, null);
  assert.equal(s.production[1].eb, null);
  assert.equal(s.production[1].shipped, null);
  assert.equal(s.production[1].se, null);
  assert.equal(s.production[1].pe, 49);
});
test("member egg counts preserve missing versus zero and fall back to shared-farm PE", () => {
  const reply = decodeCoop(
    new Uint8Array([
      ...field(4, field(2, "Missing counts")),
      ...field(4, [
        ...scalar(25, 0),
        ...scalar(26, 0),
        ...field(18, [...double(1, 0), ...scalar(2, 5)]),
      ]),
      ...field(4, field(18, [...double(1, 123456), ...scalar(2, 42)])),
    ]),
    [],
    observedAt,
  );
  const counts = reply.production.map(({ se, pe }) => ({ se, pe }));
  assert.deepEqual(counts, [
    { se: null, pe: null },
    { se: 0, pe: 0 },
    { se: 123456, pe: 42 },
  ]);
  const { window } = setupDom('<div id="tip"></div>');
  const tip = window.document.getElementById("tip");
  tip.innerHTML = memberEarningsDetails({ eb: null, ...counts[0] });
  assert.deepEqual(
    [...tip.querySelectorAll(".craft-tip-row b")].map((n) => n.textContent),
    ["—", "—"],
  );
  tip.innerHTML = memberEarningsDetails({ eb: 0, ...counts[1] });
  assert.equal(tip.querySelector(".member-rate-total").textContent, "0%");
  assert.deepEqual(
    [...tip.querySelectorAll(".craft-tip-row b")].map((n) => n.textContent),
    ["0", "0"],
  );
});
test("member table keeps rows stable, updates ages and expands read-only artifact cards with actual stones", async () => {
  const { window } = setupDom(readFileSync("src/page.html", "utf8"));
  try {
    const root = window.document.getElementById("coop-members");
    const view = createCoopMemberView(root);
    const farm = {
      type: 3,
      contractId: "members",
      contractForecast: snapshot(),
    };
    view.render(farm);
    view.updateAges(observedAt);
    assert.equal(root.hidden, false);
    assert.deepEqual(
      [...root.querySelectorAll("thead th")].map((n) => n.textContent),
      [
        "Player",
        "Checked in",
        "Shipped",
        "Rate/hr",
        "Laying/hr",
        "Shipping/hr",
        "EB",
        "Artifacts",
      ],
    );
    assert.equal(
      root.querySelector(".member-name").textContent,
      '<img src=x onerror="bad()">',
    );
    const firstRow = root.querySelector(".member-row");
    assert.ok(firstRow.children[1].querySelector("time[data-check-in]"));
    assert.equal(root.querySelector(".member-final-check-in"), null);
    assert.ok(
      firstRow.children[2].querySelector('[data-rate-tip$="-shipped"]'),
    );
    assert.ok(
      firstRow.children[3].querySelector('[data-rate-tip$="-delivered"]'),
    );
    assert.equal(root.querySelector("img[onerror]"), null);
    assert.match(root.textContent, /2h ago/);
    assert.match(root.textContent, /36,000/);
    assert.match(root.textContent, /1 Q%/);
    assert.match(root.textContent, /Not shared/);
    assert.equal(root.querySelectorAll(".member-mini-stones").length, 0);
    assert.equal(root.querySelectorAll(".member-rate.is-delivered").length, 1);
    assert.equal(
      root.querySelector(".member-rate.is-delivered").textContent,
      "36,000",
    );
    const row = root.querySelector(".member-row");
    const eb = row.querySelector('[data-rate-tip="0-eb"]');
    eb.focus();
    const eggTip = root.querySelector('[role="tooltip"]');
    assert.equal(eggTip.hidden, false);
    assert.match(eggTip.textContent, /Earnings bonus1 Q%/);
    assert.match(eggTip.textContent, /Soul eggs240 q/);
    assert.match(eggTip.textContent, /Prophecy eggs85/);
    // Random tooltip jokes can mention eggs that have no data row.
    assert.deepEqual(
      [...eggTip.querySelectorAll(".member-egg-label")].map(
        (label) => label.textContent,
      ),
      ["Soul eggs", "Prophecy eggs"],
    );
    assert.equal(eggTip.querySelectorAll(".member-egg-icon svg").length, 2);
    eb.click();
    assert.equal(root.querySelector(".member-gear-row").hidden, true);
    const shipped = row.querySelector('[data-rate-tip="0-shipped"]');
    shipped.click();
    assert.equal(
      eggTip.querySelector(".member-rate-total").textContent,
      "100%",
    );
    assert.match(eggTip.textContent, /Awaiting check-in \(est\.\)/);
    const contributionJoke = eggTip.querySelector(".tooltip-joke").textContent;
    view.updateAges(observedAt + 60);
    assert.equal(
      eggTip.querySelector(".tooltip-joke").textContent,
      contributionJoke,
      "live backlog updates preserve the currently open joke",
    );
    shipped.dispatchEvent(new window.FocusEvent("focusin", { bubbles: true }));
    assert.equal(
      eggTip.querySelector(".tooltip-joke").textContent,
      contributionJoke,
      "focus on an already open tooltip does not reroll",
    );
    assert.equal(root.querySelector(".member-gear-row").hidden, true);
    const laying = row.querySelector('[data-rate-tip="0-lay"]');
    laying.focus();
    const tip = root.querySelector('[role="tooltip"]');
    assert.equal(tip.hidden, false);
    assert.match(tip.textContent, /Chickens1,000/);
    assert.match(tip.textContent, /Habs full50%/);
    assert.match(tip.textContent, /Research\+100%/);
    assert.match(tip.textContent, /Teammate Deflectors\+20%/);
    laying.click();
    assert.equal(root.querySelector(".member-gear-row").hidden, true);
    window.document.dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    assert.equal(tip.hidden, true);
    row.querySelector('[data-rate-tip="0-ship"]').click();
    assert.match(tip.textContent, /Hyperloop cars3/);
    assert.match(tip.textContent, /Colleggtibles\+5%/);
    assert.match(tip.textContent, /Shipping used100%/);
    root
      .querySelector(".member-table-scroll")
      .dispatchEvent(new window.Event("scroll"));
    assert.equal(tip.hidden, true);
    // The first button is now a rate; the gear button still mirrors row expansion.
    const gearToggle = row.querySelector("[data-member-gear]");
    row.querySelector("th").click();
    const expanded = root.querySelector(".member-gear-row");
    assert.equal(expanded.hidden, false);
    assert.equal(gearToggle.getAttribute("aria-expanded"), "true");
    assert.equal(expanded.querySelectorAll(".artifact").length, 4);
    assert.match(expanded.textContent, /T3 Tachyon stone/);
    assert.match(expanded.textContent, /T4 Quantum stone/);
    assert.equal(
      expanded.querySelectorAll(".socket-fee, .artifact-craft").length,
      0,
    );
    view.render({ ...farm });
    assert.equal(root.querySelector(".member-row"), row);
    assert.equal(expanded.hidden, false);
    view.updateAges(observedAt + 3600);
    assert.match(row.textContent, /3h ago/);
    gearToggle.click();
    assert.equal(expanded.hidden, true);
    row.dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
    );
    assert.equal(expanded.hidden, false);
    row.dispatchEvent(
      new window.KeyboardEvent("keydown", { key: " ", bubbles: true }),
    );
    assert.equal(expanded.hidden, true);
    view.render({ type: 2 });
    assert.equal(root.hidden, true);
    assert.equal(root.innerHTML, "");
  } finally {
    await window.happyDOM.close();
  }
});

test("finished member table summarizes check-ins and keeps shipped tooltips compact", () => {
  const { window } = setupDom('<div id="members"></div>');
  const root = window.document.getElementById("members");
  const view = createCoopMemberView(root);
  const coop = snapshot();
  coop.allGoalsAchieved = true;
  coop.production[0].finalized = true;
  coop.production[1].shipped = 0;
  view.render({ type: 3, contractId: "members", contractForecast: coop });
  const summary = root.querySelector(".member-shipping-summary");
  assert.equal(summary.hidden, false);
  assert.equal(summary.textContent, "1/2 checked in after finish");
  const marks = [...root.querySelectorAll(".member-final-check-in")];
  assert.deepEqual(
    marks.map((mark) => [mark.textContent, mark.getAttribute("aria-label")]),
    [
      ["✓", "Final check-in complete"],
      ["×", "Awaiting final check-in"],
    ],
  );
  const row = root.querySelector(".member-row");
  row.querySelector('[data-rate-tip="0-shipped"]').click();
  const tip = root.querySelector('[role="tooltip"]');
  assert.match(tip.textContent, /Team contribution100%/);
  assert.match(tip.textContent, /After finishChecked in/);
  assert.doesNotMatch(
    tip.textContent,
    /Waiting at finish|Delivery \/ h|Offline counted/,
  );
  view.updateAges(observedAt + 86400);
  assert.equal(root.querySelector(".member-row"), row);
  assert.equal(summary.textContent, "1/2 checked in after finish");
  assert.equal(root.querySelector(".has-backlog"), null);
  root.querySelector('[data-rate-tip="1-shipped"]').click();
  assert.match(tip.textContent, /Team contribution0%/);
  assert.match(tip.textContent, /After finishAwaiting check-in/);
  assert.equal(root.querySelector(".member-gear-row").hidden, true);
});

test("member headers sort raw values both ways without rebuilding expanded rows or resetting update age", async () => {
  const { window } = setupDom('<div id="members"></div>');
  try {
    const root = window.document.getElementById("members");
    const view = createCoopMemberView(root);
    const coop = snapshot();
    const base = coop.production[0];
    coop.production = [
      {
        ...base,
        name: "Zoe",
        shipped: 900,
        rate: 30,
        eb: 1e12,
        population: 1000,
        ship: 50,
        lastFarmSaveAt: observedAt - 7200,
      },
      {
        ...base,
        name: "Amy",
        shipped: 1000,
        rate: 20,
        eb: 1e15,
        population: 2000,
        ship: 40,
        lastFarmSaveAt: observedAt - 1800,
      },
      {
        ...base,
        name: "Bob",
        shipped: 1000,
        rate: 20,
        eb: 1e13,
        population: 1500,
        ship: 60,
        lastFarmSaveAt: observedAt - 3600,
      },
      {
        name: "Unknown",
        shipped: null,
        rate: null,
        eb: null,
        lastFarmSaveAt: null,
        hasProductionParams: false,
      },
    ];
    const farm = { type: 3, contractId: "members", contractForecast: coop };
    view.render(farm);
    view.updateAges(observedAt + 120);
    assert.doesNotMatch(root.textContent, /Delivery limit/);
    const updated = root.querySelector("[data-team-updated]");
    assert.equal(updated.textContent, "2m ago");
    assert.equal(updated.dateTime, new Date(observedAt * 1000).toISOString());
    const order = () =>
      [...root.querySelectorAll(".member-row")].map((row) =>
        Number(row.dataset.memberIndex),
      );
    const button = (key) =>
      root.querySelector('button[data-member-sort="' + key + '"]');
    assert.deepEqual(order(), [1, 2, 0, 3]);
    assert.equal(
      button("shipped").parentElement.getAttribute("aria-sort"),
      "descending",
    );
    const row = root.querySelector('[data-member-index="0"]');
    row.querySelector("th").click();
    const details = root.querySelector("#" + row.getAttribute("aria-controls"));
    assert.equal(details.hidden, false);
    for (const [key, first, second] of [
      ["shipped", [0, 1, 2, 3], [1, 2, 0, 3]],
      ["player", [1, 2, 3, 0], [0, 3, 2, 1]],
      ["checked-in", [1, 2, 0, 3], [0, 2, 1, 3]],
      ["delivered", [0, 1, 2, 3], [1, 2, 0, 3]],
      ["lay", [1, 2, 0, 3], [0, 2, 1, 3]],
      ["ship", [2, 0, 1, 3], [1, 0, 2, 3]],
      ["eb", [1, 2, 0, 3], [0, 2, 1, 3]],
    ]) {
      button(key).click();
      assert.deepEqual(order(), first, key + " first click");
      button(key).click();
      assert.deepEqual(order(), second, key + " second click");
      assert.equal(root.querySelectorAll("th[aria-sort]").length, 1);
      assert.equal(root.querySelector('[data-member-index="0"]'), row);
      assert.equal(row.nextElementSibling, details);
      assert.equal(details.hidden, false);
    }
    view.updateAges(observedAt + 3600);
    assert.equal(updated.textContent, "1h ago");
    assert.equal(updated, root.querySelector("[data-team-updated]"));
    const refreshed = structuredClone(farm);
    refreshed.contractForecast.observedAt += 3600;
    view.render(refreshed);
    view.updateAges(observedAt + 3600);
    assert.deepEqual(order(), [0, 2, 1, 3]);
    assert.equal(
      button("eb").parentElement.getAttribute("aria-sort"),
      "ascending",
    );
    assert.equal(
      root.querySelector("[data-team-updated]").textContent,
      "just now",
    );
    refreshed.contractForecast = {
      ...refreshed.contractForecast,
      observedAt: null,
    };
    view.render(refreshed);
    assert.equal(root.querySelector("[data-team-updated]"), null);
  } finally {
    await window.happyDOM.close();
  }
});

test("rate details combine stones, weight fleet research and distinguish contract rules from team bonuses", () => {
  const member = {
    population: 1e9,
    capacity: 2e9,
    lay: 1,
    ihr: 50,
    ship: 2e9,
    rate: 1e9,
    rateDetails: {
      teamLay: 1.3,
      research: [{ id: "hover_upgrades", level: 1 }],
      vehicles: [0, 11],
      trains: [1, 2],
      collectibles: [{ dimension: 4, value: 1.05 }],
    },
  };
  const stone = [...catalogMap.values()].find(
    (a) => a.family === "Tachyon stone" && a.tier === 3,
  );
  const metronome = [...catalogMap.values()].find(
    (a) => a.family === "Quantum metronome" && a.tier === 4 && a.rarity === 0,
  );
  const items = [{ ...metronome, stones: [stone, stone] }];
  const farm = {
    rulesKnown: true,
    modifiers: [{ dimension: "EGG_LAYING_RATE", value: 2 }],
  };
  const rates = memberRates(member);
  const laying = memberRateDetails(member, items, farm, "lay", rates);
  assert.match(laying, /Habs full<\/span><b>50%/);
  assert.match(laying, /Eggs\/hen\/min<\/span><b>60/);
  assert.match(laying, /IHR\/hab\/min<\/span><b>3,000/);
  const missingIHR = memberRateDetails(
    { ...member, ihr: null },
    items,
    farm,
    "lay",
    rates,
  );
  assert.match(missingIHR, /IHR\/hab\/min<\/span><b>—/);
  assert.match(laying, /Tachyon stones<\/span><b>\+8.16%/);
  assert.match(laying, /Teammate Deflectors<\/span><b>\+30%/);
  assert.match(laying, /Contract rule<\/span><b>\+100%/);
  assert.match(laying, /Colleggtibles<\/span><b>\+5%/);
  assert.doesNotMatch(laying, /Fleet research/);
  const shipping = memberRateDetails(member, items, farm, "ship", rates);
  assert.match(shipping, /Fleet research<\/span><b>\+5%/);
  assert.match(shipping, /Spare capacity/);
  assert.doesNotMatch(
    shipping,
    /Teammate Deflectors|Tachyon stones|Contract rule/,
  );
  const delivered = memberRateDetails(member, items, farm, "delivered", rates);
  assert.match(delivered, /Laying\/hr/);
  assert.match(delivered, /Shipping\/hr/);
  assert.match(delivered, /Laying limited/);
  assert.doesNotMatch(delivered, /NaN|undefined/);
});

test("co-op fleet details support packed repeated integers as well as unpacked fields", () => {
  const reply = decodeCoop(
    new Uint8Array(
      field(4, field(18, [...field(11, [11, 10, 0]), ...field(12, [4, 1, 1])])),
    ),
    [],
    observedAt,
  );
  assert.deepEqual(reply.production[0].rateDetails.vehicles, [11, 10, 0]);
  assert.deepEqual(reply.production[0].rateDetails.trains, [4, 1, 1]);
});

test("anonymous co-op UUIDs never leak into decoded responses", () => {
  const reply = decodeCoop(
    new Uint8Array(field(4, [...field(21, "private-uuid"), ...scalar(22, 1)])),
    [],
    observedAt,
  );
  assert.equal(reply.production[0].finalized, true);
  assert.ok(!JSON.stringify(reply).includes("private-uuid"));
});

test("member production and shipping highlights follow the actual limiting capacity", () => {
  const base = { population: 100, lay: 2, ship: 300 };
  let rates = memberRates(base);
  assert.equal(rates.production, 720000);
  assert.equal(rates.shipping, 1080000);
  assert.equal(rates.productionDelivered, true);
  assert.equal(rates.shippingDelivered, false);
  rates = memberRates({ ...base, ship: 100 });
  assert.equal(rates.productionDelivered, false);
  assert.equal(rates.shippingDelivered, true);
  rates = memberRates({ ...base, ship: 200 });
  assert.equal(rates.productionDelivered, true);
  assert.equal(rates.shippingDelivered, true);
  assert.equal(rates.balanced, true);
  rates = memberRates({ ...base, hasProductionParams: false });
  assert.equal(rates.production, null);
  assert.equal(rates.shipping, null);
  assert.equal(rates.productionDelivered, false);
  assert.equal(rates.shippingDelivered, false);
});

test("group active boosts without gear and omit timers", () => {
  const boost = (s) =>
    field(15, [...field(1, "tachyon_prism_orange"), ...double(2, s)]);
  const coop = decodeCoop(
    new Uint8Array(
      field(4, field(18, [...boost(384), ...boost(372), ...boost(0)])),
    ),
    [],
  );
  const { window } = setupDom('<div id="members"></div>');
  const root = window.document.getElementById("members");
  createCoopMemberView(root).render({ type: 3, contractForecast: coop });
  const row = root.querySelector(".member-gear-row");
  assert.ok(row.hidden);
  root.querySelector("[data-member-row]").click();
  assert.equal(row.hidden, false);
  assert.match(row.textContent, /2000× Tachyon Prism/);
  assert.doesNotMatch(row.textContent, /6m|10m|check-in|×2/i);
  assert.equal(row.querySelectorAll("img").length, 2);
});

test("combine boosts of different tiers and display member count out of maxCoopSize", () => {
  const boost = (id, s) => field(15, [...field(1, id), ...double(2, s)]);
  const coop = {
    ...decodeCoop(
      new Uint8Array(
        field(
          4,
          field(18, [
            ...boost("tachyon_prism_orange", 500),
            ...boost("tachyon_prism_blue_v2", 400),
            ...boost("tachyon_prism_blue_v2", 300),
            ...boost("dilithium_bulb", 200),
            ...boost("boost_beacon_blue", 200),
          ]),
        ),
      ),
      [],
    ),
    maxCoopSize: 6,
  };
  const { window } = setupDom('<div id="members"></div>');
  const root = window.document.getElementById("members");
  createCoopMemberView(root).render({
    type: 3,
    contractId: "fast-slopes",
    contractForecast: coop,
  });
  assert.match(
    root.querySelector(".member-heading").textContent,
    /1\/6 members/,
  );
  root.querySelector("[data-member-row]").click();
  const row = root.querySelector(".member-gear-row");
  assert.match(row.textContent, /1020× Tachyon Prism/);
  assert.doesNotMatch(
    row.textContent,
    /(?:^|\D)1000× Tachyon Prism|(?:^|\D)20× Tachyon Prism/,
  );
  assert.match(row.textContent, /Dilithium Warming Bulb/);
  assert.match(row.textContent, /2× Boost Beacon/);
  assert.equal(row.querySelectorAll(".member-boosts img").length, 5);
});

test("mobile compact teammate artifacts show full details on click/hover and stay quiet on desktop", () => {
  const coop = {
    observedAt: 1700000000,
    production: [
      {
        name: "h3lmdallr",
        rate: 1e12,
        shipped: 1e15,
        artifactSlots: 4,
        artifacts: [
          {
            spec: { name: 9, level: 3, rarity: 3 },
            stones: [{ name: 39, level: 2 }],
          },
        ],
      },
    ],
  };
  const { window } = setupDom('<div id="members"></div>');
  let mobile = false;
  window.matchMedia = (q) => ({
    matches: mobile && q === "(max-width: 700px)",
  });
  const root = window.document.getElementById("members");
  createCoopMemberView(root).render({
    type: 3,
    contractId: "compact-gear",
    contractForecast: coop,
  });
  root.querySelector("[data-member-row]").click();
  const card = root.querySelector(".member-loadout [data-gear-tip]");
  const tip = root.querySelector(".member-rate-tip");
  assert.ok(card);
  assert.doesNotMatch(card.textContent, /×1/);

  // On desktop, full card details are already visible so clicking does not pop up a duplicate tooltip.
  card.click();
  assert.equal(tip.hidden, true);

  // On mobile, first tap fires mouseover -> focusin -> click and must keep the tip open.
  mobile = true;
  card.dispatchEvent(new window.Event("mouseover", { bubbles: true }));
  card.dispatchEvent(new window.Event("focusin", { bubbles: true }));
  card.click();
  assert.equal(tip.hidden, false);
  assert.match(tip.textContent, /The chalice/);
  assert.match(tip.textContent, /internal hatchery rate/i);
  assert.match(tip.textContent, /T4 Prophecy stone/);

  // A second tap closes the pinned tip.
  card.click();
  assert.equal(tip.hidden, true);

  // Keyboard focus followed by Enter pins the tip open; a second Enter closes it.
  card.dispatchEvent(new window.Event("focusin", { bubbles: true }));
  assert.equal(tip.hidden, false);
  card.dispatchEvent(
    new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
  );
  assert.equal(tip.hidden, false);
  card.dispatchEvent(
    new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
  );
  assert.equal(tip.hidden, true);
});
