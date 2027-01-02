import { plannerRecipes } from "../domain/crafting-planner.js";
import { esc } from "../ui/display.js";
import { catalog } from "../ui/inventory-export.js";

const T4L_PRIORITY = [
  "8:3:0",
  "24:3:0",
  "27:3:0",
  "9:3:0",
  "11:3:0",
  "26:3:0",
  "10:3:0",
  "28:3:0",
  "5:3:0",
  "25:3:0",
  "0:3:0",
  "29:3:0",
  "12:3:0",
  "6:3:0",
  "23:3:0",
  "7:3:0",
  "21:3:0",
  "3:3:0",
  "30:3:0",
  "22:3:0",
  "4:3:0",
];
const t4lRank = (key) => {
  const i = T4L_PRIORITY.indexOf(key);
  return i === -1 ? T4L_PRIORITY.length : i;
};

const homeGoals = {
  Contracts: ["8:3:0", "24:3:0", "27:3:0", "26:3:0"],
  Enlightenment: ["8:3:0", "9:3:0", "40:2:0"],
  Prestige: ["11:3:0", "10:3:0", "28:3:0", "0:3:0"],
};
const virtueGoals = {
  Delivery: ["8:3:0", "24:3:0", "27:3:0"],
  Earnings: ["6:3:0", "12:3:0", "0:3:0"],
};
export const sharedGoals = {
  "Missing T4Ls": [...plannerRecipes.values()]
    .filter(
      (t) => catalog.get(t.key).tier === 4 && t.odds?.some(([r]) => r === 3),
    )
    .map((t) => t.key)
    .sort((a, b) => t4lRank(a) - t4lRank(b)),
  "Max crafting XP": [],
};
export const ROLE_LABELS = {
  prep: "Prerequisite",
  push: "Level push",
  xp: "XP",
  target: "Target",
};
export const RANKING_LIMIT = 20;

export function goalPresets(virtue) {
  return {
    ...(virtue ? virtueGoals : homeGoals),
    ...sharedGoals,
    Custom: [],
  };
}

export function initialTargets(goalName, list, farmData) {
  if (goalName === "Missing T4Ls") {
    return list.filter((k) => ownedCount(farmData, k, 3) === 0);
  }
  // Deprioritize artifacts where a Legendary is already owned on this farm.
  const unowned = list.filter((k) => ownedCount(farmData, k, 3) === 0);
  const owned = list.filter((k) => ownedCount(farmData, k, 3) > 0);
  return [...unowned, ...owned];
}

export function label(key) {
  const a = catalog.get(key);
  return esc("T" + a.tier + " " + (a.family ?? a.name));
}

export function artifactOptions() {
  const groups = [
    ["T4 artifacts", []],
    ["T3 artifacts", []],
    ["T2 artifacts", []],
  ];
  for (const key of plannerRecipes.keys()) {
    const a = catalog.get(key);
    if (a.kind !== "Artifact") continue;
    const idx = a.tier === 4 ? 0 : a.tier === 3 ? 1 : 2;
    groups[idx][1].push(key);
  }
  return groups
    .filter(([, keys]) => keys.length)
    .map(
      ([name, keys]) =>
        `<optgroup label="${esc(name)}">${keys
          .sort((a, b) => label(a).localeCompare(label(b)))
          .map((k) => `<option value="${k}">${label(k)}</option>`)
          .join("")}</optgroup>`,
    )
    .join("");
}

export function stoneOptions() {
  const groups = [
    ["Stones", []],
    ["Materials", []],
  ];
  for (const key of plannerRecipes.keys()) {
    const a = catalog.get(key);
    if (a.kind === "Artifact") continue;
    groups[a.kind === "Material" ? 1 : 0][1].push(key);
  }
  return groups
    .filter(([, keys]) => keys.length)
    .map(
      ([name, keys]) =>
        `<optgroup label="${esc(name)}">${keys
          .sort((a, b) => label(a).localeCompare(label(b)))
          .map((k) => `<option value="${k}">${label(k)}</option>`)
          .join("")}</optgroup>`,
    )
    .join("");
}

export function ownedCount(farmData, key, rarity) {
  const full = key.slice(0, -1) + rarity;
  if (farmData.ownedCounts) return farmData.ownedCounts[full] ?? 0;
  return farmData.owned?.includes(full) ? 1 : 0;
}

export function availableTiers(key) {
  const odds = plannerRecipes.get(key)?.odds ?? [];
  return {
    odds,
    hasR: odds.some(([r]) => r === 1),
    hasE: odds.some(([r]) => r === 2),
    hasL: odds.some(([r]) => r === 3),
  };
}

export function formatPct(p) {
  if (p <= 0) return "0.00%";
  if (p > 0.99995) return "&gt;99.99%";
  if (p < 0.00005) return "&lt;0.01%";
  return (100 * p).toFixed(2) + "%";
}
