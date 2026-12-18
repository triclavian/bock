import assert from "node:assert/strict";
import { test } from "node:test";
import {
  contractComplete,
  completionTime,
  checkedInAfterFinish,
  estimateBacklog,
  teamShipping,
} from "../src/domain/contract-shipping.js";
import { memberShippedDetails } from "../src/ui/member-shipped.js";
import { setupDom } from "./helpers/dom.mjs";

const now = 1_800_000_000;
const member = {
  shipped: 100,
  rate: 10,
  ship: 1000,
  lastFarmSaveAt: now - 7200,
  siloSeconds: 3600,
  offlineSeconds: 3600,
};
const coop = {
  observedAt: now,
  target: 1000,
  totalAmount: 400,
  secondsRemaining: 86400,
  production: [member, { shipped: 300 }],
};

test("unbanked eggs use delivered rate and stop at silo expiry or contract deadline", () => {
  assert.equal(estimateBacklog(member, coop).pending, 36000);
  assert.equal(estimateBacklog(member, coop, now + 7200).pending, 36000);
  const growing = { ...member, lastFarmSaveAt: now - 600, siloSeconds: 108000 };
  assert.equal(estimateBacklog(growing, coop, now + 600).pending, 12000);
  assert.equal(
    estimateBacklog(growing, { ...coop, secondsRemaining: 600 }, now + 7200)
      .pending,
    12000,
  );
  assert.equal(
    estimateBacklog({ ...growing, finalized: true }, coop).pending,
    0,
  );
  assert.equal(
    estimateBacklog({ rate: 10, offlineSeconds: 0 }, coop).pending,
    null,
  );
  assert.equal(estimateBacklog({ ...growing, rate: NaN }, coop).pending, null);
  assert.equal(
    estimateBacklog({ ...growing, lastFarmSaveAt: now + 300 }, coop).pending,
    0,
  );
  assert.equal(
    estimateBacklog({ rate: 2, offlineSeconds: 10 }, {}).pending,
    20,
  );
});

test("finished contracts show check-in status without reconstructing historical backlog", () => {
  const complete = {
    ...coop,
    allGoalsAchieved: true,
    secondsSinceAllGoalsAchieved: 3600,
  };
  assert.equal(completionTime(complete), now - 3600);
  assert.equal(estimateBacklog(member, complete).pending, null);
  assert.equal(checkedInAfterFinish(member, complete), false);
  const checked = { ...member, finalized: true, lastFarmSaveAt: now + 10 };
  assert.equal(checkedInAfterFinish(checked, complete), true);
  assert.equal(checkedInAfterFinish({ finalized: true }, complete), true);
  assert.equal(
    checkedInAfterFinish({ lastFarmSaveAt: now - 3600 }, complete),
    true,
  );
  assert.equal(checkedInAfterFinish({ lastFarmSaveAt: null }, complete), false);
  assert.equal(contractComplete({ target: 100, totalAmount: 100 }), true);
  assert.equal(
    completionTime({ ...complete, secondsSinceAllGoalsAchieved: null }),
    null,
  );
  assert.equal(
    checkedInAfterFinish(
      { lastFarmSaveAt: now },
      { ...complete, secondsSinceAllGoalsAchieved: null },
    ),
    false,
  );
});

test("shipped tooltip emphasizes team share, active backlog and post-finish check-ins", () => {
  const { window } = setupDom('<div id="tip"></div>');
  const tip = window.document.getElementById("tip");
  tip.innerHTML = memberShippedDetails(member, coop, now);
  assert.match(tip.textContent, /Team contribution25%/);
  assert.match(tip.textContent, /Awaiting check-in \(est\.\)36,000/);
  assert.match(tip.textContent, /Total with check-in36,100/);
  assert.equal(tip.querySelector(".member-rate-total").textContent, "25%");
  assert.doesNotMatch(tip.textContent, /Delivery \/ h/);
  const team = teamShipping(coop, now);
  assert.equal(team.pending, 36000);
  assert.equal(team.known, 1);
  const complete = {
    ...coop,
    allGoalsAchieved: true,
    secondsSinceAllGoalsAchieved: 3600,
  };
  tip.innerHTML = memberShippedDetails(
    {
      ...member,
      shipped: 36100,
      backlogAtFinish: {
        pending: 36000,
        offlineSeconds: 3600,
        asOf: now - 3600,
      },
    },
    complete,
    now + 86400,
  );
  assert.match(tip.textContent, /After finishAwaiting check-in/);
  assert.doesNotMatch(
    tip.textContent,
    /Waiting at finish|Offline counted|Delivery \/ h|Total with check-in|72,100|NaN|undefined/,
  );
  tip.innerHTML = memberShippedDetails(
    { ...member, finalized: true },
    complete,
    now,
  );
  assert.match(tip.textContent, /After finishChecked in/);
  tip.innerHTML = memberShippedDetails(
    { ...member, lastFarmSaveAt: now },
    complete,
    now,
  );
  assert.match(tip.textContent, /After finishChecked in/);
  assert.equal(
    teamShipping({
      ...complete,
      production: [member, { ...member, finalized: true }],
    }).checkedIn,
    1,
  );
  assert.equal(
    teamShipping({
      totalAmount: 0,
      production: [{ shipped: 100 }, { shipped: 300 }],
    }).shipped,
    400,
  );
  tip.innerHTML = memberShippedDetails(
    { ...member, lastFarmSaveAt: now },
    coop,
    now,
  );
  assert.match(tip.textContent, /Offline counted0 sec/);
  assert.doesNotMatch(tip.textContent, /Ready|Total with check-in/);
});
