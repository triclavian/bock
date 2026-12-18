import { FARM_FACTS } from "../domain/farm.js";
import { fmt } from "./display.js";

const labels = {
  1: "earnings",
  2: "away earnings",
  3: "internal hatchery rate",
  4: "egg laying",
  5: "shipping capacity",
  6: "habitat capacity",
  7: "vehicle cost",
  8: "habitat cost",
  9: "research cost",
};

export function contractRules(farm) {
  if (farm.rulesKnown === false) return "Unavailable";
  const combined = new Map();
  for (const modifier of farm.modifiers || []) {
    const dimension =
      FARM_FACTS.dimensions[modifier.dimension] ?? modifier.dimension;
    if (!Number.isFinite(modifier.value) || modifier.value < 0) continue;
    combined.set(dimension, (combined.get(dimension) ?? 1) * modifier.value);
  }
  const rules = [...combined]
    .filter(([, value]) => Math.abs(value - 1) > 1e-9)
    .map(([dimension, value]) => {
      const label =
        labels[dimension] ||
        (typeof dimension === "string"
          ? dimension.toLowerCase().replaceAll("_", " ")
          : "modifier " + dimension);
      return fmt(value) + "× " + label;
    });
  return rules.join(" · ") || "Standard rules.";
}
