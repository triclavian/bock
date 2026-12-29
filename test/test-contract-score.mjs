import assert from "node:assert/strict";
import { test } from "node:test";
import {
  contractScore,
  scoreMember,
  scoreFromTotals,
} from "../src/domain/contract-score.js";
import { farmContext } from "../src/domain/farm.js";
import { decodeBackup, field } from "../src/server/protocol.js";
import { int, dbl } from "./helpers/wire.mjs";

const day = 86400;
const player = {
  isOwn: true,
  shipped: 20,
  rate: 1 / 3600,
  offlineSeconds: 3600,
};
const c = {
  grade: 5,
  lengthSeconds: 6 * day,
  secondsRemaining: 4 * day,
  observedAt: 1800000000,
  totalAmount: 200,
  target: 450,
  maxCoopSize: 10,
  player,
  savedBuffs: { lay: 1, earnings: 1 },
};
const estimate = (changes = {}, ready = day) =>
  contractScore({ c: { ...c, ...changes }, ready });

test("AAA fair share includes pending eggs and future delivery at the coop ETA", () => {
  // 20 + 1 pending + 24 future = 45, exactly one share even in an underfilled coop.
  // Three days out of six gives 1.5x speed, 23,625 base points.
  assert.deepEqual(estimate(), {
    score: 26047,
    noRuns: 24807,
    ratio: 1,
    speed: 1.5,
    artifacts: 0,
    runCap: 9,
    runBonus: 5,
    flatBonus: 5,
  });
  assert.equal(estimate({ grade: 4, leggacy: true }).score, 18605);
  assert.equal(estimate({ maxCoopSize: 50 }).runCap, 20);
  assert.equal(
    estimate({ player: { ...player, shipped: 600 } }).score,
    estimate({ player: { ...player, shipped: 900 } }).score,
  );
});

test("C, B and A use their grade multiplier and no flat or assumed token bonus", () => {
  for (const [grade, multiplier] of [
    [1, 1],
    [2, 2],
    [3, 3.5],
  ]) {
    const result = estimate({ grade });
    const base = 3375 * multiplier;
    assert.equal(result.noRuns, Math.ceil(base));
    assert.equal(result.score, Math.ceil((base * 106) / 100));
    assert.equal(result.runCap, 20);
    assert.equal(result.runBonus, 6);
    assert.equal(result.flatBonus, 0);
  }
  // Three slots over three days need five runs, including repeat visits.
  assert.equal(
    estimate({
      grade: 2,
      maxCoopSize: 3,
      lengthSeconds: 3 * day,
      secondsRemaining: 2 * day,
    }).runCap,
    5,
  );
});

test("check-in delay only changes speed and stops at the deadline", () => {
  const forecast = {
    c: {
      ...c,
      contributors: [
        { buffHistory: [{ serverTimestamp: day, eggLayingRate: 1.12 }] },
      ],
    },
    ready: day,
  };
  const prompt = contractScore(forecast);
  const late = contractScore({ ...forecast, checkInDelay: 7200 });
  assert.equal(late.speed, 1 + 4 * (1 - 74 / 144) ** 3);
  assert.equal(late.ratio, prompt.ratio);
  assert.equal(late.artifacts, prompt.artifacts);
  assert.ok(late.score < prompt.score && late.noRuns < prompt.noRuns);
  assert.equal(contractScore({ ...forecast, checkInDelay: 4 * day }).speed, 1);
  assert.equal(contractScore({ ...forecast, checkInDelay: -1 }), null);
  assert.equal(
    contractScore({ ...forecast, ready: 5 * day, checkInDelay: 7200 }),
    null,
  );
});

test("run credit follows membership while fair share still uses capacity", () => {
  const production = [player, {}, {}];
  const aaa = estimate({ production });
  assert.equal(aaa.ratio, 1);
  assert.equal(aaa.runCap, 2);
  assert.equal(estimate({ grade: 3, production }).runCap, 9);
  const solo = estimate({ production: [player] });
  assert.equal(solo.runCap, 0);
  assert.equal(solo.score, solo.noRuns);
});

test("historical runs use fractional thresholds and the bonus multiplies teamwork", () => {
  const totals = {
    length: 3 * day,
    duration: 1.5 * day,
    members: 3,
    ratio: 1,
    buffs: 0,
    runs: 3,
  };
  for (const invalid of [
    { members: 0 },
    { members: -1 },
    { runs: -1 },
    { runs: NaN },
    { runs: Infinity },
    { duration: 4 * day },
  ])
    assert.equal(scoreFromTotals({ ...totals, grade: 1, ...invalid }), null);
  // Three of 4.5 runs earn 4%.
  const lower = scoreFromTotals({ ...totals, grade: 1 });
  assert.equal(lower.runCap, 5);
  assert.equal(lower.runBonus, 4);
  assert.equal(lower.score, 2340);
  const upper = scoreFromTotals({ ...totals, grade: 5, runs: 1, buffs: 7.5 });
  assert.equal(upper.runBonus, 2.5);
  assert.equal(
    scoreFromTotals({ ...totals, grade: 5, members: 1, runs: 1 }).runBonus,
    5,
  );
  assert.equal(upper.score, Math.ceil(15750 * 1.1 * 1.05));
});

test("lower grades cap artifact credit after weighting uptime", () => {
  const gear = { lay: 1.2, earnings: 2 };
  assert.equal(estimate({ grade: 1, savedBuffs: gear }).artifacts, 10);
  const result = estimate({
    grade: 3,
    contributors: [
      {
        buffHistory: [
          { eggLayingRate: 1.2, earnings: 2, serverTimestamp: day },
        ],
      },
    ],
  });
  // Full buffs earn 11.25% for two thirds of the projected duration.
  assert.ok(Math.abs(result.artifacts - 7.5) < 1e-10);
});

test("buff history weights elapsed and projected time and caps each artifact at T3C", () => {
  for (const stamp of [day, c.observedAt - day]) {
    const result = estimate({
      contributors: [
        {
          buffHistory: [
            { eggLayingRate: 1, earnings: 1, serverTimestamp: 2 * day },
            { eggLayingRate: 1.2, earnings: 2, serverTimestamp: stamp },
          ],
        },
      ],
    });
    assert.equal(result.artifacts, 6.25);
  }
  assert.equal(
    estimate({ savedBuffs: { lay: 1.12, earnings: 1.5 } }).artifacts,
    9.375,
  );
  assert.equal(
    estimate({ savedBuffs: { lay: 1.2, earnings: 2 } }).artifacts,
    9.375,
  );
});

test("clock skew and omitted buff fields preserve earlier artifact uptime", () => {
  const result = estimate({
    contributors: [
      {
        buffHistory: [
          { eggLayingRate: 1.12, serverTimestamp: c.observedAt - 2 * day },
          { earnings: 1.5, serverTimestamp: c.observedAt + 1 },
        ],
      },
    ],
  });
  // Two days of Deflector and a projected day of Ship in a Bottle.
  assert.equal(result.artifacts, 5.625);
});

test("completed contracts estimate score until an official score arrives", () => {
  // 6d contract completed after 3d, observed 2h after completion (left = 3d - 2h).
  const closed = {
    ...c,
    allGoalsAchieved: true,
    secondsRemaining: 3 * day - 7200,
    secondsSinceAllGoalsAchieved: 7200,
    totalAmount: 450,
    player: { ...player, shipped: 45 },
    contributors: [
      {
        buffHistory: [
          { eggLayingRate: 1.12, serverTimestamp: 3 * day + 7200 },
          // Unequipped after completion: must not reduce completion buff uptime.
          { eggLayingRate: 1, serverTimestamp: 3600 },
        ],
      },
    ],
  };
  const result = contractScore({ c: closed, ready: 0, checkInDelay: 7200 });
  assert.equal(result.ratio, 1);
  assert.equal(result.speed, 1.5);
  assert.equal(result.artifacts, 7.5);
  // Grace period after original deadline (negative secondsRemaining, finished 1h early).
  const grace = contractScore({
    c: {
      ...closed,
      secondsRemaining: -3600,
      secondsSinceAllGoalsAchieved: 7200,
    },
    ready: 0,
  });
  assert.equal(grace.speed, 1 + 4 * (1 - (6 * day - 3600) / (6 * day)) ** 3);
  // Target reached before allGoalsAchieved flag updates uses since = 0.
  const justHit = contractScore({
    c: { ...c, totalAmount: 450, player: { ...player, shipped: 45 } },
    ready: 0,
  });
  assert.equal(justHit.ratio, 1);
  assert.equal(justHit.speed, 1 + 4 * (1 - 2 / 6) ** 3);
  // Official score supersedes the live estimate.
  assert.equal(
    contractScore({ c: { ...closed, officialScore: 28000 }, ready: 0 }),
    null,
  );
  assert.equal(estimate({ officialScore: 26000 }), null);
});

test("no estimate for unsupported, late or unknown attempts", () => {
  for (const changes of [
    { grade: 6 },
    { grade: 0 },
    { player: null },
    { maxCoopSize: 1 },
    { lengthSeconds: null },
    { secondsRemaining: day - 1 },
    { secondsRemaining: null },
    { allGoalsAchieved: true },
    { allGoalsAchieved: true, secondsSinceAllGoalsAchieved: -1 },
    { savedBuffs: null },
    { player: { ...player, shipped: null } },
  ])
    assert.equal(estimate(changes), null);
});

test("masked rosters require a unique player and matching evidence", () => {
  const member = { name: "Farmer", shipped: 100 };
  const coop = { ...c, production: [member] };
  const progress = { coopSharedEndTime: c.observedAt + c.secondsRemaining };
  assert.equal(scoreMember(coop, "Farmer", progress), member);
  assert.equal(
    scoreMember(coop, "Farmer", { coopLastUploadedContribution: 100 }),
    member,
  );
  assert.equal(scoreMember(coop, "Farmer", { coopSharedEndTime: 1 }), null);
  assert.equal(
    scoreMember({ ...coop, production: [member, member] }, "Farmer", progress),
    null,
  );
  assert.equal(scoreMember(coop, "Other", progress), null);
  assert.equal(
    scoreMember({ ...coop, secondsRemaining: null }, "Farmer", {
      coopSharedEndTime: c.observedAt,
    }),
    null,
  );
  assert.equal(
    scoreMember({ ...coop, observedAt: null }, "Farmer", {
      coopSharedEndTime: c.secondsRemaining,
    }),
    null,
  );
});

test("masked scores use the normalized observation time and the local coop code", () => {
  const member = { name: "Farmer", shipped: 20, rate: 1 };
  const local = {
    contract_identifier: "sample",
    coop_identifier: "Fresh",
    progress: { coopSharedEndTime: c.observedAt + c.secondsRemaining },
  };
  const status = {
    contract_identifier: "sample",
    coop_identifier: "fresh",
    client_timestamp: c.observedAt,
    seconds_remaining: c.secondsRemaining,
    production: [member],
  };
  const backup = {
    user_name: "Farmer",
    farms: [{ farm_type: 3, egg_type: 5, contract_id: "sample" }],
    contracts: { contracts: [local], current_coop_statuses: [status] },
  };
  const forecast = () => farmContext(backup).farms[0].contractForecast;
  assert.equal(forecast().player, member);
  delete status.client_timestamp;
  backup.approx_time = c.observedAt;
  assert.equal(forecast().player, member);
  local.coop_identifier = "other";
  assert.equal(forecast().player, null);
  local.coop_identifier = "";
  assert.equal(forecast().player, null);
});

test("a live farm uses its grade duration and outgoing buffs, never an archived attempt", () => {
  const definition = [
    ...field(1, "sample"),
    ...int(5, 10),
    ...dbl(7, 10 * day),
    ...field(20, [...int(1, 5), ...dbl(4, 6 * day), ...field(2, dbl(2, 450))]),
  ];
  const local = [
    ...field(1, definition),
    ...field(2, "coop"),
    ...field(13, "own"),
    ...int(18, 5),
    ...dbl(11, 20),
  ];
  const status = [
    ...field(1, "sample"),
    ...field(3, "coop"),
    ...int(17, 5),
    ...dbl(5, 4 * day),
    ...field(4, [
      ...field(1, "own"),
      ...dbl(3, 20),
      ...dbl(6, 1 / 3600),
      ...field(13, [...dbl(1, 1.12), ...dbl(2, 1.5), ...dbl(3, 2 * day)]),
    ]),
  ];
  const backup = decodeBackup(
    new Uint8Array(
      field(1, [
        ...field(12, [...int(19, 3), ...int(1, 5), ...field(20, "sample")]),
        ...field(13, [...field(1, local), ...field(4, status)]),
      ]),
    ),
  );
  const forecast = () => farmContext(backup).farms[0].contractForecast;
  assert.equal(forecast().lengthSeconds, 6 * day);
  assert.equal(forecast().maxCoopSize, 10);
  assert.equal(estimate(forecast()).artifacts, 9.375);
  assert.equal(
    backup.contracts.contracts[0].progress.coopLastUploadedContribution,
    20,
  );
  assert.equal(forecast().officialScore, null);
  backup.contracts.contracts[0].score = 26100;
  assert.equal(forecast().officialScore, 26100);
  backup.contracts.archive = backup.contracts.contracts.splice(0);
  assert.equal(forecast().player, null);
  assert.equal(forecast().officialScore, null);
});
