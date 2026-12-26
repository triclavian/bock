import {
  CATALOG,
  COMPLETION_FACTS,
  prophecyCompletionTarget,
} from "../../src/domain/index.js";
import farmFacts from "../../src/data/farm-facts.json" with { type: "json" };

const spec = (a) => ({ name: a.id, level: a.level, rarity: a.rarity });
export const item = (a, i, quantity = 1) => ({
  itemId: i,
  quantity,
  artifact: { spec: spec(a), stones: [] },
});
export const fresh = () => ({
  game: {
    eggsOfProphecy: 0,
    eggMedalLevel: Array(19).fill(0),
    epicResearch: [],
  },
  virtue: { eovEarned: Array(5).fill(0), eggsDelivered: Array(5).fill(0) },
  contracts: { contracts: [], archive: [] },
  artifactsDb: { inventoryItems: [], missionProgress: [] },
});
export function completeBackup(b) {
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
}
