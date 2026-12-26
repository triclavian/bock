import { capturePng } from "./helpers/png.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Window } from "happy-dom";
import {
  CATALOG,
  COMPLETION_FACTS,
  normalize,
  prophecyCompletionTarget,
} from "../src/domain/index.js";
import {
  downloadCompletionPng,
  balanceRows,
  completionCardData,
  defaultCardName,
  featuredArtifacts,
  mountCompletionExport,
} from "../src/ui/completion-png.js";

const farmFacts = JSON.parse(fs.readFileSync("src/data/farm-facts.json"));
const spec = (a) => ({ name: a.id, level: a.level, rarity: a.rarity });
const item = (a, i, quantity = 1) => ({
  itemId: i,
  quantity,
  artifact: { spec: spec(a), stones: [] },
});

const fresh = () => ({
  userName: "Eggspresso",
  eiUserId: "EI0000000000000000",
  stats: { numPrestiges: 64 },
  artifacts: { craftingXp: 0 },
  game: {
    soulEggsD: 4.12e17,
    eggsOfProphecy: 108,
    eggMedalLevel: Array(19).fill(0),
    epicResearch: [],
  },
  virtue: { eovEarned: Array(5).fill(0), eggsDelivered: Array(5).fill(0) },
  contracts: { contracts: [], archive: [] },
  artifactsDb: { inventoryItems: [], missionProgress: [] },
});

const full = () => {
  const b = fresh();
  b.userName = "GoldenHen";
  b.stats.numPrestiges = 1240;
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
  b.artifactsDb.artifactStatus = [
    { spec: { name: 12, level: 3 }, count: 240 },
    { spec: { name: 8, level: 3 }, count: 185 },
  ];
  b.artifactsDb.lootGroups = [
    {
      ship: 10,
      durationType: 2,
      level: 8,
      capacity: 156,
      target: null,
      count: 412,
    },
    {
      ship: 9,
      durationType: 2,
      level: 8,
      capacity: 104,
      target: null,
      count: 318,
    },
  ];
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

test("completionCardData formats stats, curation, and privacy cleanly", () => {
  assert.equal(defaultCardName({ name: "Your farm" }), "");
  assert.equal(defaultCardName({ name: "  CluckNorris  " }), "CluckNorris");
  assert.equal(defaultCardName({}), "");
  assert.equal(defaultCardName({ name: "EI" + "0".repeat(16) }), "");

  assert.deepEqual(
    balanceRows(
      Array.from({ length: 15 }, (_, i) => i),
      8,
    ).map((r) => r.length),
    [8, 7],
  );
  assert.deepEqual(
    balanceRows(
      Array.from({ length: 21 }, (_, i) => i),
      8,
    ).map((r) => r.length),
    [7, 7, 7],
  );

  const freshProfile = normalize(fresh());
  const freshCard = completionCardData(freshProfile);
  assert.equal(freshCard.name, "Eggspresso");
  assert.equal(freshCard.virtue.empty, true);
  assert.ok(freshCard.virtue.emptyLine.length > 0);
  assert.equal(freshCard.stats.crafts, "—");
  assert.equal(freshCard.stats.missions, "—");
  assert.equal(freshCard.ships.henliner.launched, false);
  assert.equal(freshCard.ships.henerprise.launched, false);
  assert.equal(freshCard.colleggtibles.sub, "0 / 15 maxed");
  assert.ok(!freshCard.colleggtibles.sub.includes("confirmed"));
  assert.ok(
    freshCard.colleggtibles.items.some((c) => c.id === "burrito" && c.icon),
  );
  assert.ok(!freshCard.meta.includes("EI0000000000000000"));
  assert.ok(!freshCard.meta.includes("Eggspresso"));

  assert.equal(
    completionCardData(freshProfile, { name: "CustomHandle" }).name,
    "CustomHandle",
  );
  assert.equal(completionCardData(freshProfile, { name: "" }).name, "");
  assert.equal(
    completionCardData(freshProfile, { name: "Farmer ei" + "0".repeat(16) })
      .name,
    "Farmer",
  );

  const t4l = (family) =>
    CATALOG.find(
      (a) =>
        a.type === 0 && a.tier === 4 && a.rarity === 3 && a.family === family,
    );
  const t4e = (family) =>
    CATALOG.find(
      (a) =>
        a.type === 0 && a.tier === 4 && a.rarity === 2 && a.family === family,
    );
  const t4c = (family) =>
    CATALOG.find(
      (a) =>
        a.type === 0 && a.tier === 4 && a.rarity === 0 && a.family === family,
    );

  const partial = fresh();
  partial.artifactsDb.inventoryItems = [
    item(t4l("Beak of Midas"), 1),
    item(t4l("Phoenix feather"), 2),
    item(t4e("Book of Basan"), 3),
    item(t4c("Gusset"), 4),
  ];
  const partialCard = completionCardData(normalize(partial));
  const shown = partialCard.artifacts.rows.flat();
  assert.deepEqual(
    shown.map((a) => a.name),
    ["Phoenix feather", "Beak of Midas", "Book of Basan"],
  );

  const manyFamilies = CATALOG.filter(
    (a) => a.type === 0 && a.tier === 4 && a.rarity === 3,
  ).map((a, i) => ({
    id: a.id,
    name: a.family,
    image: a.image,
    bestTier: 4,
    rarity: i < 10 ? 3 : 2,
    done: i < 10,
  }));
  assert.equal(featuredArtifacts(manyFamilies).length, 10);

  const fullProfile = normalize(full());
  assert.equal(fullProfile.totalCrafts, 425);
  assert.equal(fullProfile.totalMissions, 730);
  const fullCard = completionCardData(fullProfile);
  assert.equal(fullCard.complete, true);
  assert.equal(fullCard.scoreText, "100%");
  assert.equal(fullCard.maxedCount, 8);
  assert.equal(fullCard.enDiamond, true);
  assert.equal(fullCard.stats.crafts, "425");
  assert.equal(fullCard.stats.missions, "730");
  assert.equal(fullCard.virtue.empty, false);
  assert.equal(fullCard.ships.henliner.launched, true);
  assert.equal(fullCard.ships.henliner.stars, 8);
  assert.equal(fullCard.ships.other.stars, 33);
  assert.equal(fullCard.ships.other.max, 33);
  assert.deepEqual(
    fullCard.artifacts.rows.map((r) => r.length),
    [7, 7, 7],
  );
  assert.equal(fullCard.artifacts.rows[0][0].name, "Book of Basan");

  const partialEgg = full();
  partialEgg.contracts.archive = [
    {
      contract: { identifier: "burrito-1", customEggId: "burrito" },
      maxFarmSizeReached: 1e10,
    },
    { contract: { identifier: "mystery" } },
  ];
  const partialEggCard = completionCardData(normalize(partialEgg));
  assert.equal(partialEggCard.colleggtibles.sub, "1 / 15 maxed");
  assert.ok(partialEggCard.colleggtibles.pct.startsWith("≥"));
});

test("Game Completion export dialog matches Legendary Luck name modal behavior", async () => {
  const pageHtml = fs.readFileSync("src/page.html", "utf8");
  assert.ok(!pageHtml.includes("Weighted milestones"));
  assert.ok(pageHtml.includes('id="completion-download"'));
  assert.ok(pageHtml.includes('id="completion-export-dialog"'));

  const window = new Window();
  window.document.documentElement.innerHTML = pageHtml;
  const trigger = window.document.getElementById("completion-download");
  const dialog = window.document.getElementById("completion-export-dialog");
  const input = dialog.querySelector("#completion-export-name");
  const clear = dialog.querySelector(".completion-export-clear");
  const form = dialog.querySelector("form");

  let activeProfile = normalize(fresh());
  const calls = [];
  let failNext = false;
  mountCompletionExport(
    dialog,
    trigger,
    () => activeProfile,
    async (profile, { name }) => {
      if (failNext) throw new Error("boom");
      calls.push({ score: profile.completion.score, name });
    },
  );
  const submit = () => {
    form.dispatchEvent(
      new window.Event("submit", { bubbles: true, cancelable: true }),
    );
    return new Promise((resolve) => setTimeout(resolve, 0));
  };

  trigger.click();
  assert.equal(dialog.open, true);
  assert.equal(input.value, "Eggspresso");
  assert.equal(clear.hidden, false);

  const cluck = [
    ...dialog.querySelectorAll(".completion-export-presets button"),
  ].find((b) => b.textContent === "Cluck Norris");
  cluck.click();
  assert.equal(input.value, "Cluck Norris");
  assert.equal(cluck.getAttribute("aria-pressed"), "true");
  await submit();
  assert.equal(dialog.open, false);
  assert.equal(calls.at(-1).name, "Cluck Norris");

  // Reopening remembers chosen name; Clear omits name on export.
  trigger.click();
  assert.equal(input.value, "Cluck Norris");
  clear.click();
  assert.equal(input.value, "");
  assert.equal(clear.hidden, true);
  assert.equal(cluck.getAttribute("aria-pressed"), "false");
  await submit();
  assert.equal(dialog.open, false);
  assert.equal(calls.at(-1).name, "");

  // Switching profiles resets the prefilled name.
  activeProfile = normalize(full());
  trigger.click();
  assert.equal(input.value, "GoldenHen");

  // Errors stay inside the open dialog so the user can retry.
  failNext = true;
  await submit();
  assert.equal(dialog.open, true);
  assert.match(dialog.querySelector('[role="alert"]').textContent, /Couldn’t/);
  window.close();
});

test("completion download prints the selected name and score without the account ID", async (t) => {
  const files = capturePng(t);
  for (const backup of [fresh(), full()]) {
    const profile = normalize(backup);
    await downloadCompletionPng(profile, { name: "Farm " + backup.eiUserId });
    const { name, labels } = files.at(-1);
    assert.equal(name, "Bock-Game-Completion.png");
    assert.ok(labels.includes("Farm"));
    assert.ok(labels.includes(completionCardData(profile).scoreText));
    assert.doesNotMatch(labels.join(" "), /EI\d{16}|undefined|NaN/i);
  }
  assert.equal(files.length, 2);
});
