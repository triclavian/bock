// Reference values for playful real-world scale comparisons.
const eggMassKg = 0.057;
const eggLengthM = 0.057;
const goldEggVolumeCm3 = 53;
const goldDensityGCm3 = 19.32;
const troyOzGrams = 31.1034768;
const goldUsdPerTroyOz = 3635;
const goldEggMassKg = (goldEggVolumeCm3 * goldDensityGCm3) / 1000;
const goldEggUsd =
  ((goldEggVolumeCm3 * goldDensityGCm3) / troyOzGrams) * goldUsdPerTroyOz;

export const FUN_CONSTANTS = {
  eggMassKg,
  eggLengthM,
  goldEggVolumeCm3,
  goldDensityGCm3,
  troyOzGrams,
  goldUsdPerTroyOz,
  goldEggMassKg,
  goldEggUsd,
  worldEggsPerYear: 1.6e12,
  humanPopulation: 8.2e9,
  allGoldMinedKg: 2.16e8,
  lightYearM: 9.4607304725808e15,
};

const EGG_MASS_BENCHMARKS = [
  { value: 1.5e5, label: "Blue whale" },
  { value: 5.75e9, label: "Great Pyramid of Giza" },
  { value: 1.6e14, label: "Mount Everest" },
  { value: 1.4e21, label: "Earth’s oceans" },
  { value: 7.342e22, label: "the Moon" },
  { value: 5.972e24, label: "Earth" },
  { value: 1.898e27, label: "Jupiter" },
  { value: 1.9885e30, label: "the Sun" },
  { value: 2.98e42, label: "Milky Way" },
  { value: 1.5e53, label: "observable universe" },
];

const EGG_LENGTH_BENCHMARKS = [
  { value: 42195, label: "Marathon" },
  { value: 4.0075e7, label: "around Earth" },
  { value: 3.844e8, label: "to the Moon" },
  { value: 1.496e11, label: "to the Sun" },
  { value: 9e12, label: "across the Solar System" },
  { value: 4.01e16, label: "to Proxima Centauri" },
  { value: 1e21, label: "across the Milky Way" },
  { value: 2.4e22, label: "to Andromeda" },
  { value: 8.8e26, label: "across the observable universe" },
];

const GOLD_MASS_BENCHMARKS = [
  { value: 4.583e6, label: "Fort Knox" },
  { value: 2.16e8, label: "all gold ever mined" },
  { value: 5.75e9, label: "Great Pyramid of Giza" },
  { value: 1.6e14, label: "Mount Everest" },
];

export function compareScale(value, benchmarks) {
  if (!(Number.isFinite(value) && value > 0) || !benchmarks.length) return null;
  let chosen = null;
  for (const b of benchmarks) {
    if (value >= b.value) chosen = b;
  }
  if (!chosen) {
    const smallest = benchmarks[0];
    if (value / smallest.value >= 0.01) chosen = smallest;
    else return null;
  }
  return { ratio: value / chosen.value, label: chosen.label };
}

export function realWorldEggStats(eggsLaid) {
  if (!(Number.isFinite(eggsLaid) && eggsLaid > 0)) return null;
  const massKg = eggsLaid * FUN_CONSTANTS.eggMassKg;
  const lengthM = eggsLaid * FUN_CONSTANTS.eggLengthM;
  return {
    eggs: eggsLaid,
    massKg,
    massComparison: compareScale(massKg, EGG_MASS_BENCHMARKS),
    lengthM,
    lengthComparison: compareScale(lengthM, EGG_LENGTH_BENCHMARKS),
    worldYears: eggsLaid / FUN_CONSTANTS.worldEggsPerYear,
  };
}

export function realWorldGoldStats(ge) {
  if (!(Number.isFinite(ge) && ge > 0)) return null;
  const massKg = ge * FUN_CONSTANTS.goldEggMassKg;
  return {
    ge,
    usd: ge * FUN_CONSTANTS.goldEggUsd,
    massKg,
    minedFraction: massKg / FUN_CONSTANTS.allGoldMinedKg,
    massComparison: compareScale(massKg, GOLD_MASS_BENCHMARKS),
  };
}

export function realWorldFlockStats(peakChickens) {
  if (!(Number.isFinite(peakChickens) && peakChickens > 0)) return null;
  return {
    chickens: peakChickens,
    humanRatio: peakChickens / FUN_CONSTANTS.humanPopulation,
  };
}
