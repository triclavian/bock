// node scripts/import-guide-loot.mjs <directory with the three JSON downloads>
// Paths under https://github.com/wasmegg-carpet/egg/tree/<revision>/wasmegg
// artifact-explorer/data/loot.json and _common/eiafx/eiafx-{config,data}.json
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { normalMissionCapacity } from "../src/domain/mission-capacity.js";
import completion from "../src/data/completion-facts.json" with { type: "json" };
import assets from "../src/data/assets.json" with { type: "json" };

const revision = "f12cd5c61cba54a91a8892f70574d48a7eb3c7bf";
const read = (name) =>
  JSON.parse(readFileSync(join(process.argv[2], name + ".json")));
const { missions } = read("loot");
const { missionParameters } = read("eiafx-config");
const { artifact_families: families } = read("eiafx-data");
const artifacts = [
  [8, "Gusset"],
  [27, "Compass"],
  [24, "Metronome"],
  [0, "Lunar Totem"],
  [23, "Puzzle Cube"],
  [9, "Chalice"],
  [6, "Necklace"],
  [12, "Ankh"],
  [11, "Feather"],
  [28, "Monocle"],
  [25, "Bottle"],
  [26, "Deflector"],
  [10, "Book of Basan"],
  [5, "Light of Eggendil"],
].map(([id, name]) => {
  const family = families.find((f) => f.afx_id === id);
  const tiers = family.tiers.map((t) => {
    assert(Object.hasOwn(assets, t.icon_filename));
    return {
      icon: t.icon_filename,
      quality: t.quality,
      rarities: t.possible_afx_rarities,
      drops: t.available_from_missions,
    };
  });
  assert.equal(tiers.length, 4);
  return { id, name, tiers };
});

function sample(target, id) {
  if (!target) return null;
  const counts = Array(4).fill(null);
  for (const item of target.items) {
    if (item.afxId !== id) continue;
    assert(
      item.counts.length === 4 &&
        item.counts.every(
          (n) => Number.isSafeInteger(n) && n >= 0 && n <= target.totalDrops,
        ),
    );
    counts[item.afxLevel] = item.counts;
  }
  return [target.totalDrops, ...counts];
}

assert.equal(missionParameters.length, 11);
const ships = missionParameters.map((params, id) => {
  const name =
    id === 0 ? "Chicken One" : completion.ships.find((s) => s.id === id).name;
  const voyages = ["SHORT", "LONG", "EPIC"].map((type, index) => {
    const {
      minQuality,
      maxQuality,
      levelQualityBump,
      capacity,
      levelCapacityBump,
    } = params.durations.find((d) => d.durationType === type);
    const mission = missions.find(
      (m) => m.afxShip === id && m.afxDurationType === index,
    );
    assert.equal(
      mission.levels.length,
      params.levelMissionRequirements.length + 1,
    );
    const levels = mission.levels.map(({ level, targets }, stars) => {
      assert.equal(level, stars);
      assert.equal(
        normalMissionCapacity(params.ship, index, stars, 0),
        capacity + levelCapacityBump * stars,
      );
      const byTarget = new Map(targets.map((t) => [t.targetAfxId, t]));
      assert(byTarget.get(10000)?.totalDrops > 0);
      // The two columns are untargeted and targeting this row's family.
      return artifacts.map((a) => [
        sample(byTarget.get(10000), a.id),
        id >= 4 ? sample(byTarget.get(a.id), a.id) : null,
      ]);
    });
    return { minQuality, maxQuality, levelQualityBump, levels };
  });
  return { name, key: params.ship, canTarget: id >= 4, voyages };
});
writeFileSync(
  new URL("../src/data/guide-loot.json", import.meta.url),
  JSON.stringify({ revision, retrieved: "2026-12-19", artifacts, ships }) +
    "\n",
);
