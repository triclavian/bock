import { read } from "./farm.js";

// [Base capacity, increase per star] by voyage (short, standard, extended, tutorial).
// https://github.com/wasmegg-carpet/egg/blob/main/wasmegg/_common/eiafx/eiafx-config.json
const capacityByShip = {
  CHICKEN_ONE: [
    [4, 0],
    [5, 1],
    [6, 1],
    [4, 0],
  ],
  CHICKEN_NINE: [
    [7, 1],
    [8, 1],
    [9, 1],
  ],
  CHICKEN_HEAVY: [
    [12, 1],
    [14, 2],
    [15, 2],
  ],
  BCR: [
    [18, 2],
    [20, 2],
    [22, 3],
  ],
  MILLENIUM_CHICKEN: [
    [10, 1],
    [12, 2],
    [14, 2],
  ],
  CORELLIHEN_CORVETTE: [
    [18, 3],
    [21, 3],
    [24, 4],
  ],
  GALEGGTICA: [
    [27, 4],
    [30, 5],
    [35, 6],
  ],
  CHICKFIANT: [
    [20, 3],
    [24, 4],
    [28, 5],
  ],
  VOYEGGER: [
    [30, 4],
    [35, 5],
    [40, 6],
  ],
  HENERPRISE: [
    [45, 5],
    [50, 6],
    [56, 7],
  ],
  ATREGGIES: [
    [60, 7],
    [78, 8],
    [86, 10],
  ],
};

const voyageIndex = { SHORT: 0, LONG: 1, EPIC: 2, TUTORIAL: 3 };

export function zeroGLevel(game) {
  const research = read(game, "epicResearch", "epic_research", null);
  if (!Array.isArray(research)) return null;
  const level =
    Number(research.find((r) => r.id === "afx_mission_capacity")?.level) || 0;
  return Math.min(10, Math.max(0, Math.trunc(level)));
}

export function normalMissionCapacity(ship, voyage, stars, level) {
  const index = voyageIndex[voyage] ?? voyage;
  const params = capacityByShip[ship]?.[index];
  if (!Array.isArray(params) || stars == null || level == null) return null;
  const [base, perStar] = params;
  return Math.floor(((base + stars * perStar) * (100 + 5 * level)) / 100);
}
