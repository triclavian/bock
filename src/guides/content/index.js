import { homeFarmGuides } from "./home-farm.js";
import { prestigingGuides } from "./prestiging.js";
import { shipsGuides } from "./ships.js";
import { artifactsGuides } from "./artifacts.js";
import { contractGuides } from "./contracts.js";
import { povGuides } from "./pov.js";
import { endgameRefGuides } from "./endgame-ref.js";

export const CATEGORIES = [
  {
    id: "home",
    title: "Home Farm",
    hint: "Research, GE and events",
    icon: "egg_edible.png",
  },
  {
    id: "prestige",
    title: "Prestiging & EB",
    hint: "Soul Eggs, ranks and runs",
    icon: "egg_soul.png",
  },
  {
    id: "ships",
    title: "Spaceships & Fuel",
    hint: "Unlocks, fuel and targeting",
    icon: "afx_ship_atreggies.png",
  },
  {
    id: "artifacts",
    title: "Artifacts & Crafting",
    hint: "Loadouts, stones and cleanup",
    icon: "afx_quantum_metronome_4.png",
  },
  {
    id: "contracts",
    title: "Contracts & Co-ops",
    hint: "Scoring and delivery",
    icon: "egg_chocolate.png",
  },
  {
    id: "pov",
    title: "Path of Virtue",
    hint: "Virtue Eggs, routes and shifts",
    icon: "egg_truth.png",
  },
  {
    id: "endgame",
    title: "Trophies, EnD & FAQ",
    hint: "Enlightenment and glossary",
    icon: "egg_enlightenment.png",
  },
];

export function epicChecklist(permit = "pro") {
  const pro = permit === "pro";
  const silo = {
    id: "silo_capacity",
    name: "Silo Capacity",
    icon: "r_icon_silo_capacity.png",
    note: pro
      ? "Extend time away to 30 hours with ten silos."
      : "Extend time away to 6 hours with two silos.",
  };
  return [
    {
      tier: "Tier 0 · Easier chicken runs",
      items: [
        {
          id: "hold_to_hatch",
          name: "Hold to Hatch",
          icon: "r_icon_hold_to_hatch.png",
          note: "Hold the hatch button to send a steady stream of chickens.",
        },
        {
          id: "epic_hatchery",
          name: "Epic Hatchery",
          icon: "r_icon_epic_hatchery.png",
          note: "Refill the hatchery faster so you can keep running chickens.",
        },
      ],
    },
    {
      tier: "Tier 1 · Research, growth and laying",
      items: [
        {
          id: "cheaper_research",
          name: "Lab Upgrade",
          icon: "r_icon_lab_upgrade.png",
          note: "Cut Common Research costs by up to 50% on every farm.",
        },
        {
          id: "epic_internal_incubators",
          name: "Epic Int. Hatcheries",
          icon: "r_icon_epic_internal_hatchery.png",
          note: "Double the rate at which habs produce chickens.",
        },
        {
          id: "int_hatch_calm",
          name: "Internal Hatchery Calm",
          icon: "r_icon_internal_hatchery_calm.png",
          note: "Triple internal hatchery growth while away. Close the app during a Tachyon Prism.",
        },
        {
          id: "epic_egg_laying",
          name: "Epic Comfy Nests",
          icon: "r_icon_epic_egg_laying.png",
          note: "Double egg laying to finish contracts sooner.",
        },
      ],
      anchor: "hyperloop-and-tank",
      milestone: "Hyperloop Station · 50,000 GE",
      advice:
        "Buy it once a full fleet of Quantum Transporters can’t keep up. The station is permanent. You buy trains and cars with farm cash.",
    },
    {
      tier: "Tier 2 · Habs and shipping",
      items: [
        {
          id: "cheaper_contractors",
          name: "Cheaper Contractors",
          icon: "r_icon_cheaper_contractors.png",
          note: "Cut hab costs by up to 50%.",
        },
        {
          id: "transportation_lobbyist",
          name: "Transportation Lobbyists",
          icon: "r_icon_transportation_lobbyist.png",
          note: "Increase vehicle capacity by up to 150%.",
        },
        {
          id: "bust_unions",
          name: "Bust Unions",
          icon: "r_icon_bust_unions.png",
          note: "Cut vehicle costs by up to 50%.",
        },
        ...(!pro ? [silo] : []),
      ],
    },
    {
      tier: "Tier 3 · Farm value and Soul Eggs",
      items: [
        {
          id: "accounting_tricks",
          name: "Accounting Tricks",
          icon: "r_icon_accounting_tricks.png",
          note: "Double farm value to unlock the next egg sooner.",
        },
        {
          id: "drone_rewards",
          name: "Drone Rewards",
          icon: "r_icon_drone_rewards.png",
          note: "Improve your chances of a bigger drone payout.",
        },
        {
          id: "soul_eggs",
          name: "Soul Food",
          icon: "r_icon_soul_food.png",
          note: "Raise the earnings bonus from each Soul Egg you own.",
        },
        {
          id: "prestige_bonus",
          name: "Prestige Bonus",
          icon: "r_icon_prestige_bonus.png",
          note: "Earn up to 3× as many Soul Eggs per prestige.",
        },
      ],
      milestone: pro && "Fuel Tank · First two upgrades",
      advice:
        "Move to 200B (50,000 GE), then 10T (250,000 GE) when refueling starts interrupting launches.",
    },
    {
      tier: "Tier 4 · Running Chicken Bonus",
      items: [
        {
          id: "epic_clucking",
          name: "Epic Clucking",
          icon: "r_icon_epic_clucking.png",
          note: "Each running chicken adds more to your earnings bonus.",
        },
        {
          id: "epic_multiplier",
          name: "Epic Multiplier",
          icon: "r_icon_epic_multiplier.png",
          note: "Raise the cap on your Running Chicken Bonus.",
        },
      ],
    },
    {
      tier: "Tier 5 · Faster rebuilds and longer breaks",
      items: [
        {
          id: "int_hatch_sharing",
          name: "Internal Hatchery Sharing",
          icon: "r_icon_internal_hatchery_sharing.png",
          note: "Send chicks from full habs to those with room left.",
        },
        {
          id: "hold_to_research",
          name: "Hold to Research",
          icon: "r_icon_hold_to_research.png",
          note: "Buy levels faster by holding a research button during rebuilds.",
        },
        ...(pro ? [silo] : []),
        {
          id: "video_doubler_time",
          name: "Video Doubler Time",
          icon: "r_icon_video_doubler_time.png",
          note: "Extend the 2× bonus to 8 hours per ad. With ads disabled, the free bonus lasts 1 hour.",
        },
      ],
      milestone: pro && "Fuel Tank · 100T (1,000,000 GE)",
      advice:
        "An Extended Henerprise takes 10T of fuel at home. This upgrade lets you stock several launches at once.",
    },
    {
      tier: "Tier 6 · Compounding earnings and ships",
      items: [
        {
          id: "prophecy_bonus",
          name: "Prophecy Bonus",
          icon: "r_icon_prophecy_bonus.png",
          note: "Raise the bonus per Prophecy Egg from 5% to 10%. With 20 PE and no artifacts, that’s 2.5× the earnings.",
        },
        {
          id: "afx_mission_time",
          name: "FTL Drive Upgrades",
          icon: "r_icon_afx_mission_duration.png",
          note: "Shorten missions by up to 60% from Quintillion Chicken onward.",
        },
        {
          id: "afx_mission_capacity",
          name: "Zero-g Quantum Containment",
          icon: "r_icon_afx_mission_capacity.png",
          note: "Bring back up to 50% more artifacts per mission.",
        },
      ],
      milestone: pro && "Fuel Tank · 200T to 500T",
      advice:
        "Extra storage saves refill trips. Finish Epic Research and set aside GE for boosts and crafting before buying these upgrades.",
    },
  ];
}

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
  timed: {
    pro: [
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
        name: "Growth + Soul Eggs (2 boosts)",
        note: "Without Boost Beacons, growth is slower. If rebuilding takes too long, prefill and do a single prestige.",
        items: [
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
  ...shipsGuides,
  ...artifactsGuides,
  ...contractGuides,
  ...povGuides,
  ...endgameRefGuides,
];

export const GUIDE_MAP = new Map(GUIDES.map((g) => [g.slug, g]));
export const GUIDE_ALIASES = new Map(
  Object.entries({
    "boost-basics": "prestige-preload#preload-steps",
    "boost-combos": "prestige-preload#preload-steps",
    "boost-shopping": "golden-eggs#drone-farming",
    "dilithium-ihr-sets": "prestige-preload#preload-steps",
    "prestige-advanced": "prestige-multistige#advanced-variants",
    "ship-events": "events#weekly-calendar",
    "enlightenment-challenges": "enlightenment-diamond#challenge-list",
    "pov-artifacts": "pov-routes#best-pov-gear",
    "pov-faq": "pov-basics#how-te-work",
    "drones-gifts": "golden-eggs#drone-farming",
    "progression-roadmap": "home-farm#game-stages",
    "ship-targeting": "ships#when-to-target",
    "demoting-consuming": "crafting#never-consume",
    "best-legendaries": "artifacts#legendary-tiers",
    "contract-checkins": "coop-etiquette#why-checkins-matter",
  }),
);
export const GUIDE_SLUGS = [...GUIDE_MAP.keys(), ...GUIDE_ALIASES.keys()];
