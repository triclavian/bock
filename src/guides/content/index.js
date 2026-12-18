import { homeFarmGuides } from "./home-farm.js";
import { prestigingGuides } from "./prestiging.js";
import { boostsGuides } from "./boosts.js";
import { shipsGuides } from "./ships.js";
import { artifactsGuides } from "./artifacts.js";
import { contractGuides } from "./contracts.js";
import { povGuides } from "./pov.js";
import { endgameRefGuides } from "./endgame-ref.js";

export const CATEGORIES = [
  {
    id: "home",
    title: "Home Farm",
    description:
      "Eggs, bottlenecks, Epic Research order, drones, Piggy, and events.",
    icon: "egg_edible.png",
  },
  {
    id: "prestige",
    title: "Prestiging & EB",
    description:
      "When to prestige, Preload, Multistige, Lunarstige, and EB ranks.",
    icon: "egg_soul.png",
  },
  {
    id: "boosts",
    title: "Boosts & Tricks",
    description:
      "Stacking rules, permit-matched combos, sales, and Dilithium sets.",
    icon: "b_icon_boost_beacon_orange.png",
  },
  {
    id: "ships",
    title: "Spaceships & Fuel",
    description:
      "Shorts to Henliner, ExLiners, Fuel Tank ratios, targeting, and DubCap.",
    icon: "afx_ship_atreggies.png",
  },
  {
    id: "artifacts",
    title: "Artifacts & Crafting",
    description:
      "Core loadouts, stones, crafting timing, demoting, and Colleggtibles.",
    icon: "afx_quantum_metronome_4.png",
  },
  {
    id: "contracts",
    title: "Contracts & Co-ops",
    description:
      "Free 10x prisms, Soul Mirrors, etiquette, CS/AAA, and check-ins.",
    icon: "egg_chocolate.png",
  },
  {
    id: "pov",
    title: "Path of Virtue",
    description:
      "5 Virtue Eggs, shift efficiency, 0 → 80 TE CIKCIKRH loops, and FAQ.",
    icon: "egg_truth.png",
  },
  {
    id: "endgame",
    title: "Trophies, EnD & FAQ",
    description:
      "Backwards trophies, Enlightenment, Top 10 Mistakes, and Glossary.",
    icon: "egg_enlightenment.png",
  },
];

export const QUICK_PATHS = [
  {
    slug: "home-farm",
    icon: "egg_edible.png",
    title: "New to Egg, Inc.?",
    subtitle: "Eggs, research & the 4 farm limits",
  },
  {
    slug: "epic-research",
    icon: "r_icon_soul_food.png",
    title: "Epic Research Order",
    subtitle: "What to buy first + checklist",
  },
  {
    slug: "when-to-prestige",
    icon: "egg_soul.png",
    title: "How to Prestige",
    subtitle: "Preload, Multistige & Lunarstige",
  },
  {
    slug: "ships",
    icon: "afx_ship_atreggies.png",
    title: "Ships & Crafting",
    subtitle: "Shorts → ExLiners & when to craft",
  },
  {
    slug: "contracts-basics",
    icon: "b_icon_soul_mirror_blue.png",
    title: "Contracts Playbook",
    subtitle: "Free 10x prisms, Soul Mirror & check-in",
  },
  {
    slug: "pov-routes",
    icon: "egg_truth.png",
    title: "Path of Virtue (0→80 TE)",
    subtitle: "CIKCIKRH loop & shift costs",
  },
];

export const EPIC_CHECKLIST = [
  {
    tier: "Tier 1 · Buy First (Biggest Early Boost)",
    items: [
      {
        id: "hold_to_hatch",
        name: "Hold to Hatch",
        icon: "r_icon_hold_to_hatch.png",
        note: "Huge QoL — hold the button instead of tapping.",
      },
      {
        id: "cheaper_research",
        name: "Lab Upgrade",
        icon: "r_icon_lab_upgrade.png",
        note: "Up to -50% common research cost everywhere.",
      },
      {
        id: "int_hatch_calm",
        name: "Internal Hatchery Calm",
        icon: "r_icon_internal_hatchery_calm.png",
        note: "Up to 3x chicken growth while the app is closed!",
      },
      {
        id: "epic_internal_incubators",
        name: "Epic Int. Hatcheries",
        icon: "r_icon_epic_hatchery.png",
        note: "Doubles your base Internal Hatchery Rate.",
      },
      {
        id: "hold_to_research",
        name: "Hold to Research",
        icon: "r_icon_hold_to_research.png",
        note: "Grab a few levels early so buying tiers feels snappy.",
      },
      {
        id: "silo_capacity",
        name: "Silo Capacity",
        icon: "r_icon_silo_capacity.png",
        note: "Longer offline time per silo (great for overnight).",
      },
    ],
  },
  {
    tier: "Tier 2 · Core Power (Contracts & Prestiging)",
    items: [
      {
        id: "soul_eggs",
        name: "Soul Food",
        icon: "r_icon_soul_food.png",
        note: "Huge EB multiplier per Soul Egg (140 levels — buy steadily).",
      },
      {
        id: "prestige_bonus",
        name: "Prestige Bonus",
        icon: "r_icon_prestige_bonus.png",
        note: "Up to +200% Soul Eggs gained every prestige.",
      },
      {
        id: "epic_egg_laying",
        name: "Epic Comfy Nests",
        icon: "r_icon_epic_egg_laying.png",
        note: "Up to +100% egg laying rate (vital for contracts).",
      },
      {
        id: "transportation_lobbyist",
        name: "Transportation Lobbyists",
        icon: "r_icon_transportation_lobbyist.png",
        note: "Up to +150% vehicle shipping capacity.",
      },
      {
        id: "accounting_tricks",
        name: "Accounting Tricks",
        icon: "r_icon_accounting_tricks.png",
        note: "Raises Farm Value to unlock the next egg sooner.",
      },
      {
        id: "cheaper_contractors",
        name: "Cheaper Contractors & Bust Unions",
        icon: "r_icon_cheaper_contractors.png",
        note: "-50% hab & vehicle costs (especially helpful in PoV & EnD).",
      },
    ],
  },
  {
    tier: "Tier 3 · Mid & Late Game",
    items: [
      {
        id: "prophecy_bonus",
        name: "Prophecy Bonus",
        icon: "r_icon_prophecy_bonus.png",
        note: "Expensive! Huge payoff once you own 20+ Prophecy Eggs.",
      },
      {
        id: "int_hatch_sharing",
        name: "Internal Hatchery Sharing",
        icon: "r_icon_internal_hatchery_sharing.png",
        note: "Full habs send hatch rate to remaining open habs.",
      },
      {
        id: "drone_rewards",
        name: "Drone Rewards",
        icon: "r_icon_drone_rewards.png",
        note: "Higher chance of bigger cash & GE drone drops.",
      },
      {
        id: "video_doubler_time",
        name: "Video Doubler Time & Epic Multiplier",
        icon: "r_icon_epic_multiplier.png",
        note: "Nice QoL & bigger Running Chicken Bonus.",
      },
    ],
  },
  {
    tier: "Tier 4 · Spaceships (Max When Reaching Henerprise / Henliner)",
    items: [
      {
        id: "afx_mission_time",
        name: "FTL Drive Upgrades",
        icon: "r_icon_afx_mission_duration.png",
        note: "Up to -60% mission time for late ships (massive upgrade!).",
      },
      {
        id: "afx_mission_capacity",
        name: "Zero-g Quantum Containment",
        icon: "r_icon_afx_mission_capacity.png",
        note: "Up to +50% more artifacts per ship launch.",
      },
    ],
  },
];

export const BOOST_COMBOS = {
  prestige: {
    pro: [
      {
        name: "Standard Preloaded Prestige (5 boosts)",
        note: "Best all-around Saturday combo once habs are ~95% full.",
        items: [
          {
            icon: "b_icon_jimbos_orange.png",
            name: "2× 50x Bird Feed",
            sub: "10m",
          },
          {
            icon: "b_icon_soul_beacon_orange.png",
            name: "1× 500x Soul Beacon",
            sub: "10m",
          },
          {
            icon: "b_icon_boost_beacon_orange.png",
            name: "2× 50x Boost Beacon",
            sub: "10m",
          },
        ],
      },
      {
        name: "Budget Preloaded Prestige (Saves GE)",
        note: "Much cheaper than 2× 50x Boost Beacons, still strong SE.",
        items: [
          {
            icon: "b_icon_jimbos_orange.png",
            name: "2× 50x Bird Feed",
            sub: "10m",
          },
          {
            icon: "b_icon_soul_beacon_orange.png",
            name: "1× 500x Soul Beacon",
            sub: "10m",
          },
          {
            icon: "b_icon_boost_beacon_purple.png",
            name: "2× 10x Boost Beacon",
            sub: "10m",
          },
        ],
      },
      {
        name: "Multistige / Lunarstige All-in-One (5 boosts)",
        note: "Use once you reach Universe in ~2 min (or offline with Lunar Set!).",
        items: [
          {
            icon: "b_icon_jimbos_orange.png",
            name: "1× 50x Bird Feed",
            sub: "10m",
          },
          {
            icon: "b_icon_tachyon_prism_orange_big.png",
            name: "1× 1000x Prism",
            sub: "10m",
          },
          {
            icon: "b_icon_soul_beacon_orange.png",
            name: "1× 500x Soul Beacon",
            sub: "10m",
          },
          {
            icon: "b_icon_boost_beacon_orange.png",
            name: "2× 50x Boost Beacon",
            sub: "10m",
          },
        ],
      },
    ],
    standard: [
      {
        name: "Standard Permit Top SE Prestige (2 boosts)",
        note: "Fill habs first, leave room to run chickens, then pop both!",
        items: [
          {
            icon: "b_icon_soul_beacon_orange.png",
            name: "1× 500x Soul Beacon",
            sub: "10m",
          },
          {
            icon: "b_icon_boost_beacon_orange.png",
            name: "1× 50x Boost Beacon",
            sub: "10m",
          },
        ],
      },
      {
        name: "Standard Permit Budget Prestige (2 boosts)",
        note: "Much cheaper GE alternative — still great Saturday gains!",
        items: [
          {
            icon: "b_icon_jimbos_orange.png",
            name: "1× 50x Bird Feed",
            sub: "10m",
          },
          {
            icon: "b_icon_soul_beacon_orange.png",
            name: "1× 500x Soul Beacon",
            sub: "10m",
          },
        ],
      },
      {
        name: "Standard Permit Pre-Fill (Before Prestiging)",
        note: "Close the app during the prism so Internal Hatchery Calm runs 3x!",
        items: [
          {
            icon: "b_icon_tachyon_prism_orange_big.png",
            name: "1× 1000x Prism",
            sub: "10m",
          },
          {
            icon: "b_icon_boost_beacon_purple.png",
            name: "1× 10x Boost Beacon",
            sub: "10m",
          },
        ],
      },
    ],
  },
  contract: {
    pro: [
      {
        name: "Opening Freebie (0 Tokens)",
        note: "Start immediately on every contract while earning tokens.",
        items: [
          {
            icon: "b_icon_tachyon_prism_blue.png",
            name: "5× 10x Prism",
            sub: "4h · 0 tokens",
          },
        ],
      },
      {
        name: "Fast Full-Habs (8 Tokens)",
        note: "Equip Chalice + Monocle + Life Stones, pop, and close the app!",
        items: [
          {
            icon: "b_icon_tachyon_prism_orange_big.png",
            name: "1× 1000x Prism",
            sub: "10m · 4 tokens",
          },
          {
            icon: "b_icon_boost_beacon_purple.png",
            name: "1× 10x Boost Beacon",
            sub: "10m · 4 tokens",
          },
        ],
      },
      {
        name: "Low-Token Full-Habs (4–6 Tokens)",
        note: "With a good Chalice + Dilithium set, 1000x (1h) fills habs for just 4 tokens.",
        items: [
          {
            icon: "b_icon_tachyon_prism_orange.png",
            name: "1× 1000x Prism",
            sub: "1h · 4 tokens",
          },
          {
            icon: "b_icon_tachyon_prism_purple.png",
            name: "Optional 100x Prism",
            sub: "20m · 2 tokens",
          },
        ],
      },
    ],
    standard: [
      {
        name: "Opening Freebie (0 Tokens)",
        note: "Run 2 free 10x Prisms right away while earning tokens.",
        items: [
          {
            icon: "b_icon_tachyon_prism_blue.png",
            name: "2× 10x Prism",
            sub: "4h · 0 tokens",
          },
        ],
      },
      {
        name: "Fast Full-Habs (8 Tokens)",
        note: "Equip Chalice + Monocle (or Gusset), pop both, and close app for 3x Calm!",
        items: [
          {
            icon: "b_icon_tachyon_prism_orange_big.png",
            name: "1× 1000x Prism",
            sub: "10m · 4 tokens",
          },
          {
            icon: "b_icon_boost_beacon_purple.png",
            name: "1× 10x Boost Beacon",
            sub: "10m · 4 tokens",
          },
        ],
      },
      {
        name: "Budget Full-Habs (4 Tokens)",
        note: "Great when tokens are slow — just stay offline during the 1-hour prism.",
        items: [
          {
            icon: "b_icon_tachyon_prism_orange.png",
            name: "1× 1000x Prism",
            sub: "1h · 4 tokens",
          },
        ],
      },
    ],
  },
};

export const GUIDES = [
  ...homeFarmGuides,
  ...prestigingGuides,
  ...boostsGuides,
  ...shipsGuides,
  ...artifactsGuides,
  ...contractGuides,
  ...povGuides,
  ...endgameRefGuides,
];

export const GUIDE_MAP = new Map(GUIDES.map((g) => [g.slug, g]));
export const GUIDE_SLUGS = GUIDES.map((g) => g.slug);
