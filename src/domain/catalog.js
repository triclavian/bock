import rawCatalog from "../data/catalog.json" with { type: "json" };
import effects from "../data/effect-map.json" with { type: "json" };
const CATALOG = rawCatalog.map((item) => ({
  ...item,
  ...(effects[item.id]?.guaranteedVariants?.includes(item.key)
    ? { guaranteed: true }
    : {}),
  ...(effects[item.id] ? { modelEffect: effects[item.id] } : {}),
}));
import STONE_FAMILIES from "../data/stone-facts.json" with { type: "json" };

// Recipes and rarity parameters from the public game artifact configuration.
const catalogMap = new Map(CATALOG.map((x) => [x.key, x]));
const RARITIES = ["Common", "Rare", "Epic", "Legendary"];
const GOALS = {
  current: { name: "Current artifact set", short: "Current", unit: "equipped" },
  wealth: {
    name: "Wealth building",
    short: "Earnings",
    icon: "↗",
    desc: "Build cash faster with the strongest earnings combination in your inventory.",
    unit: "earnings",
  },
  research: {
    name: "Research buying power",
    short: "Research",
    icon: "◈",
    desc: "Balance cash generation with research discounts. Equip this set while buying common research.",
    unit: "buying power",
  },
  prestige: {
    name: "Prestige",
    short: "Prestige",
    icon: "✧",
    desc: "Maximize the earnings × soul-egg collection factor for a single preloaded prestige.",
    unit: "fresh soul-egg gain",
  },
  growth: {
    name: "Hatchery growth",
    short: "Hatchery",
    icon: "♧",
    desc: "Maximize internal hatchery rate while a Tachyon Prism is active. Stay away for hatchery calm.",
    unit: "boosted hatchery rate",
  },
  duration: {
    name: "Boost duration",
    short: "Boost time",
    icon: "◷",
    desc: "Equip before activating boosts, then switch back to your earnings or growth set.",
    unit: "boost duration",
  },
  drones: { name: "Drone farming", short: "Drones", unit: "Golden Egg yield" },
  delivery: {
    name: "Contract delivery",
    short: "Delivery",
    icon: "⇉",
    desc: "Balance laying and shipping capacity. Enter your rates without artifacts in Farm assumptions.",
    unit: "egg delivery rate",
  },
  custom: {
    name: "Custom artifact set",
    short: "Custom",
    unit: "manually selected",
  },
};
const materialNames = {
  17: "Gold meteorite",
  18: "Tau Ceti geode",
  43: "Solar titanium",
};
const ENUMS = {
  GOLD_METEORITE: 17,
  TAU_CETI_GEODE: 18,
  SOLAR_TITANIUM: 43,
  PROPHECY_STONE_FRAGMENT: 48,
  CLARITY_STONE_FRAGMENT: 52,
  LIFE_STONE_FRAGMENT: 51,
  QUANTUM_STONE_FRAGMENT: 49,
  DILITHIUM_STONE_FRAGMENT: 44,
  SOUL_STONE_FRAGMENT: 47,
  TERRA_STONE_FRAGMENT: 50,
  TACHYON_STONE_FRAGMENT: 2,
  SHELL_STONE_FRAGMENT: 45,
  LUNAR_STONE_FRAGMENT: 46,
  LUNAR_TOTEM: 0,
  NEODYMIUM_MEDALLION: 3,
  BEAK_OF_MIDAS: 4,
  LIGHT_OF_EGGENDIL: 5,
  DEMETERS_NECKLACE: 6,
  VIAL_MARTIAN_DUST: 7,
  ORNATE_GUSSET: 8,
  THE_CHALICE: 9,
  BOOK_OF_BASAN: 10,
  PHOENIX_FEATHER: 11,
  TUNGSTEN_ANKH: 12,
  AURELIAN_BROOCH: 21,
  CARVED_RAINSTICK: 22,
  PUZZLE_CUBE: 23,
  QUANTUM_METRONOME: 24,
  SHIP_IN_A_BOTTLE: 25,
  TACHYON_DEFLECTOR: 26,
  INTERSTELLAR_COMPASS: 27,
  DILITHIUM_MONOCLE: 28,
  TITANIUM_ACTUATOR: 29,
  MERCURYS_LENS: 30,
  TACHYON_STONE: 1,
  DILITHIUM_STONE: 31,
  SHELL_STONE: 32,
  LUNAR_STONE: 33,
  SOUL_STONE: 34,
  PROPHECY_STONE: 39,
  QUANTUM_STONE: 36,
  TERRA_STONE: 37,
  LIFE_STONE: 38,
  CLARITY_STONE: 40,
  INFERIOR: 0,
  LESSER: 1,
  NORMAL: 2,
  GREATER: 3,
  SUPERIOR: 4,
  COMMON: 0,
  RARE: 1,
  EPIC: 2,
  LEGENDARY: 3,
};

export {
  catalogMap,
  RARITIES,
  GOALS,
  ENUMS,
  CATALOG,
  STONE_FAMILIES,
  materialNames,
};

export const gearCode = (a) => "T" + a.tier + ["", "R", "E", "L"][a.rarity];
