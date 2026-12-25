import assert from "node:assert/strict";
import {
  CATALOG,
  COMPLETION_FACTS,
  POV_FACTS,
  normalize,
  prophecyCompletionTarget,
  completionShipProgress,
} from "../src/domain/index.js";
import fs from "node:fs";
const farmFacts = JSON.parse(fs.readFileSync("src/data/farm-facts.json"));
const spec = (a) => ({ name: a.id, level: a.level, rarity: a.rarity });
const item = (a, i, quantity = 1) => ({
  itemId: i,
  quantity,
  artifact: { spec: spec(a), stones: [] },
});
const row = (p, key) => p.completion.rows.find((r) => r.key === key);
const fresh = () => ({
  game: {
    eggsOfProphecy: 0,
    eggMedalLevel: Array(19).fill(0),
    epicResearch: [],
  },
  virtue: { eovEarned: Array(5).fill(0), eggsDelivered: Array(5).fill(0) },
  contracts: { contracts: [], archive: [] },
  artifactsDb: { inventoryItems: [], missionProgress: [] },
});
const all = () => {
  const b = fresh();
  b.game.eggsOfProphecy = prophecyCompletionTarget().total;
  b.game.eggMedalLevel.fill(5);
  b.game.epicResearch = COMPLETION_FACTS.epic.map((r) => ({
    id: r.id,
    level: r.max,
  }));
  b.virtue.eovEarned.fill(98);
  b.artifactsDb.inventoryItems = CATALOG.filter(
    (a) =>
      (a.type === 0 && a.tier === 4 && a.rarity === 3) ||
      (a.type === 1 && a.tier === 4),
  ).map((a, i) => item(a, i));
  b.artifactsDb.missionProgress = COMPLETION_FACTS.ships.map((s) => ({
    ship: s.id,
    level: s.requirements.length,
    points: s.requirements.reduce((n, x) => n + x, 0),
  }));
  b.contracts.archive = farmFacts.customEggs.map((e) => ({
    contract: { identifier: e.id, customEggId: e.id },
    maxFarmSizeReached: 1e10,
  }));
  return b;
};
assert.equal(normalize(fresh()).completion.score, 0);
const full = normalize(all());
assert.equal(full.completion.score, 100);
assert.equal(full.completion.complete, true);
assert.equal(
  full.completion.rows.reduce((n, r) => n + r.weight, 0),
  100,
);
assert.ok(full.completion.rows.every((r) => r.progress === 1));
assert.equal(row(full, "artifacts").total, 21);
assert.equal(row(full, "truth").total, 490);
assert.equal(row(full, "trophies").total, 95);
assert.equal(row(full, "research").total, 22);
assert.equal(row(full, "ships").total, 49);
assert.equal(row(full, "stones").total, 10);
const duplicate = all();
duplicate.artifactsDb.inventoryItems.forEach((a) => (a.quantity = 10000));
assert.equal(
  normalize(duplicate).completion.score,
  100,
  "duplicate quantities do not inflate collection scores",
);
const extraUnresolved = all();
extraUnresolved.contracts.archive.push({});
assert.equal(
  normalize(extraUnresolved).completion.score,
  100,
  "verified maxed Colleggtibles need no unresolved unrelated records",
);
const noLegend = all();
noLegend.artifactsDb.inventoryItems =
  noLegend.artifactsDb.inventoryItems.filter(
    (a) => a.artifact.spec.rarity !== 3,
  );
assert.equal(row(normalize(noLegend), "artifacts").progress, 0);
const common = all();
common.artifactsDb.inventoryItems = CATALOG.filter(
  (a) => a.type === 0 && a.tier === 4 && a.rarity === 0,
).map((a, i) => item(a, i));
assert.ok(
  Math.abs(row(normalize(common), "artifacts").progress - 0.4) < 1e-10,
  "T4 common collection earns 40% of artifact credit",
);
const oneMissing = all();
oneMissing.artifactsDb.inventoryItems.shift();
assert.ok(normalize(oneMissing).completion.score < 100);
const virtueOnly = all();
virtueOnly.artifactsDb.virtueAfxDb = {
  inventoryItems: virtueOnly.artifactsDb.inventoryItems,
};
virtueOnly.artifactsDb.inventoryItems = [];
const vp = normalize(virtueOnly);
assert.equal(row(vp, "artifacts").progress, 0);
assert.equal(
  row(vp, "stones").progress,
  0,
  "PoV duplicates do not complete home collections",
);
const socketed = all(),
  stones = socketed.artifactsDb.inventoryItems.filter(
    (i) =>
      CATALOG.find(
        (a) =>
          a.key ===
          [
            i.artifact.spec.name,
            i.artifact.spec.level,
            i.artifact.spec.rarity,
          ].join(":"),
      ).type === 1,
  );
socketed.artifactsDb.inventoryItems =
  socketed.artifactsDb.inventoryItems.filter((i) => !stones.includes(i));
stones.forEach((s, i) =>
  socketed.artifactsDb.inventoryItems[i].artifact.stones.push(s.artifact.spec),
);
assert.equal(
  row(normalize(socketed), "stones").progress,
  1,
  "socketed stones count",
);
const pending = all();
pending.virtue.eovEarned.fill(0);
pending.virtue.eggsDelivered.fill(POV_FACTS.thresholds.at(-1));
assert.equal(row(normalize(pending), "truth").done, 0);
assert.match(row(normalize(pending), "truth").note, /490 ready/);
assert.equal(normalize(pending).completion.score, 80);
const uneven = all();
uneven.virtue.eovEarned = [10000, 0, 0, 0, 0];
assert.equal(
  row(normalize(uneven), "truth").done,
  98,
  "per-egg caps cannot overflow other eggs",
);
const trophies = fresh();
trophies.game.eggMedalLevel[18] = 5;
assert.equal(row(normalize(trophies), "trophies").progress, 0.4);
trophies.game.eggMedalLevel = Array(18).fill(5).concat(0);
assert.equal(row(normalize(trophies), "trophies").progress, 0.6);
const almost = all();
almost.game.epicResearch.find((r) => r.id === "afx_mission_time").level = 59;
assert.equal(
  normalize(almost).completion.score,
  99.9,
  "never round an incomplete game to 100%",
);
const missing = all();
delete missing.game.eggMedalLevel;
assert.equal(row(normalize(missing), "trophies").known, false);
assert.equal(normalize(missing).completion.complete, false);
assert.equal(
  normalize(missing).completion.score,
  80,
  "missing categories keep fixed weights",
);
const snake = all();
snake.game.egg_medal_level = snake.game.eggMedalLevel;
delete snake.game.eggMedalLevel;
snake.game.epic_research = snake.game.epicResearch;
delete snake.game.epicResearch;
assert.equal(normalize(snake).completion.score, 100);
const missions = completionShipProgress({
  missionArchive: [
    { identifier: "a", ship: 1, status: 25, durationType: 2, level: 1 },
    { identifier: "a", ship: 1, status: 25, durationType: 2, level: 1 },
    { ship: 1, status: 0, durationType: 2 },
    { ship: 1, status: 30, durationType: 2 },
    { ship: 1, status: 25, type: 1, durationType: 2 },
  ],
  missionInfos: [
    {
      ship: "CHICKEN_NINE",
      status: "EXPLORING",
      durationType: "LONG",
      level: 1,
    },
  ],
});
assert.equal(missions.length, 1);
assert.equal(missions[0].points, 3.2);
assert.equal(missions[0].level, 1);
for (let n = 0, previous = 0; n <= 98; n++) {
  const b = fresh();
  b.virtue.eovEarned.fill(n);
  const score = normalize(b).completion.score;
  assert.ok(score >= previous);
  previous = score;
}
console.log(
  "Completion checks pass: 0/100 endpoints, weights, fixed targets, duplicate and domain isolation, partial collections, socketed stones, claimed TEs, Enlightenment weighting, ship points, missing-data handling, monotonic progress and no premature 100%.",
);

const peCap = prophecyCompletionTarget(
  Date.parse("2026-10-24T12:00:00Z") / 1000,
);
assert.equal(peCap.contracts, 163);
assert.equal(peCap.seasons, 8);
assert.equal(peCap.total, 235);
const currentPE = prophecyCompletionTarget().total;
assert.ok(currentPE >= peCap.total);
const noPE = all();
noPE.game.eggsOfProphecy = 0;
assert.equal(normalize(noPE).completion.score, 90);
assert.equal(row(normalize(noPE), "prophecy").done, 0);
noPE.game.eggsOfProphecy = 117;
assert.ok(
  Math.abs(row(normalize(noPE), "prophecy").progress - 117 / currentPE) < 1e-10,
);
noPE.game.eggsOfProphecy = currentPE + 1;
assert.equal(
  normalize(noPE).completion.score,
  100,
  "historical bonus PEs cannot block completion",
);
noPE.game.eggs_of_prophecy = 200;
delete noPE.game.eggsOfProphecy;
assert.equal(row(normalize(noPE), "prophecy").done, 200);
const absentPE = all();
delete absentPE.game.eggsOfProphecy;
assert.equal(row(normalize(absentPE), "prophecy").known, false);
assert.equal(normalize(absentPE).completion.complete, false);
const future = COMPLETION_FACTS.prophecy.seasons;
future.push({
  id: "future-test",
  released: Date.now() / 1000 + 86400,
  amount: 1,
});
assert.equal(prophecyCompletionTarget().total, currentPE);
future.pop();
console.log(
  "Prophecy completion passes: deduplicated contract targets, trophy/calendar/season rewards, claimed counts, proportional credit, historical bonus eggs, snake_case saves, missing fields and excluding future rewards.",
);
