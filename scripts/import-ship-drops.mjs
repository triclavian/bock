// Usage: node scripts/import-ship-drops.mjs /path/to/wasmegg/loot.json
// Retain only extended Henliner, untargeted and own-family target buckets.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const input = process.argv[2];
if (!input)
  throw Error(
    "Pass the downloaded Wasmegg artifact-explorer/data/loot.json path",
  );
const raw = readFileSync(input);
const mission = JSON.parse(raw).missions.find(
  (m) => m.missionId === "atreggies-extended",
);
if (mission?.levels.length !== 9)
  throw Error("Expected nine Henliner star buckets");
const levels = Array(9);
for (const level of mission.levels) {
  const items = {};
  for (const target of level.targets)
    for (const item of target.items) {
      if (![10000, item.afxId].includes(target.targetAfxId)) continue;
      const key = `${item.afxId}:${item.afxLevel}:0`;
      items[key] ||= {};
      items[key][target.targetAfxId === 10000 ? "untargeted" : "targeted"] = [
        item.counts.reduce((n, count) => n + count, 0),
        target.totalDrops,
      ];
    }
  levels[level.level] = items;
}
writeFileSync(
  new URL("../src/data/ship-drop-facts.json", import.meta.url),
  JSON.stringify({
    source:
      "https://github.com/wasmegg-carpet/egg/blob/main/wasmegg/artifact-explorer/data/loot.json",
    sha256: createHash("sha256").update(raw).digest("hex"),
    retrieved: new Date().toISOString().slice(0, 10),
    capacity: 86,
    levelCapacityBump: 10,
    levels,
  }),
);
