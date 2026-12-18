export const shipsGuides = [
  {
    slug: "ships",
    category: "ships",
    title: "Spaceships Roadmap (Shorts → ExLiners)",
    shortTitle: "Spaceships Roadmap",
    summary:
      "Run Shorts on every ship until Atreggies Henliner, then run Extended Henliners.",
    icon: "afx_ship_atreggies.png",
    keywords: [
      "ships",
      "spaceships",
      "rockets",
      "shorts",
      "extended",
      "exliner",
      "exhen",
      "henliner",
      "atreggies",
      "henerprise",
      "stars",
      "unlock",
    ],
    sequential: true,
    tldr: [
      ["Unlock", "Send short missions on your newest ship."],
      ["Henliner", "Switch to extended missions for better loot."],
      ["Research", "Max FTL Drive and Zero-g Quantum Containment."],
    ],
    sections: [
      {
        id: "the-rule",
        title: "Why Shorts First, Then Extended Henliners",
        icon: "afx_ship_henerprise.png",
        blocks: [
          {
            type: "p",
            text: "Spaceships unlock on Rocket Fuel egg once you have 10,000+ Soul Eggs. There are 11 ships total, and the strategy couldn't be simpler:",
          },
          {
            type: "flow",
            nodes: [
              {
                icon: "afx_ship_chicken_1.png",
                label: "Chicken One → BCR",
                sub: "Send Shorts",
              },
              {
                icon: "afx_ship_galeggtica.png",
                label: "Corvette → Defihent",
                sub: "Send Shorts",
              },
              {
                icon: "afx_ship_voyegger.png",
                label: "Voyegger → Henerprise",
                sub: "Send Shorts",
              },
              {
                icon: "afx_ship_atreggies.png",
                label: "Atreggies Henliner",
                sub: "Send Extended!",
              },
            ],
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Why Shorts before Henliner?",
                text: "Unlocking the next ship only counts launch count, not duration. Shorts finish fastest, and any shiny gear from early ships is instantly replaced by Henliner drops.",
              },
              {
                lead: "Why Extended Henliners (ExLiners) instead of Short Henliners?",
                text: "Extended Henliners carry better loot and reach eight stars in about 420 days, versus 380 for shorts.",
              },
              {
                lead: "All-Stars Club (ASC):",
                text: "Some endgame players go back to max stars on all 11 ships purely as a completionist badge — only ever consider that AFTER your Henliner is 8★!",
              },
            ],
          },
        ],
      },
      {
        id: "ship-epic-research",
        title: "Ship Epic Research",
        icon: "r_icon_afx_mission_duration.png",
        blocks: [
          {
            type: "icon-grid",
            items: [
              {
                icon: "r_icon_afx_mission_duration.png",
                title: "FTL Drive Upgrades",
                badge: "-60% Time",
                tone: "green",
                text: "Cuts mission time from Quintillion Chicken onward. Turns a 4-day Extended Henliner into under 2 days!",
              },
              {
                icon: "r_icon_afx_mission_capacity.png",
                title: "Zero-g Quantum Containment",
                badge: "+50% Loot",
                tone: "green",
                text: "Adds up to 50% more artifacts on every single ship launch. Huge multiplier over hundreds of ExLiners.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "fuel-tank",
    category: "ships",
    title: "Fuel Tank & Refueling Setup",
    shortTitle: "Fuel Tank Setup",
    summary:
      "How to fill your Fuel Tank for Extended Henliners without constantly prestiging.",
    icon: "egg_darkmatter.png",
    keywords: [
      "fuel tank",
      "fuel",
      "refuel",
      "henliner fuel",
      "tachyon",
      "dilithium",
      "antimatter",
      "dark matter",
      "sliders",
      "tank size",
    ],
    tldr: [
      ["Per ExLiner", "2T Tachyon plus 6T each of the other three fuels."],
      ["Storage", "Tank three fuels and farm the fourth directly."],
      ["Planning", "Use Bock’s Fuel Tank Planner for slider settings."],
    ],
    sections: [
      {
        id: "henliner-fuel",
        title: "Extended Henliner Fuel Ratios",
        icon: "afx_ship_atreggies.png",
        blocks: [
          {
            type: "icon-grid",
            items: [
              {
                icon: "egg_tachyon.png",
                title: "Tachyon",
                badge: "2T / launch",
                text: "10% of total fuel — smallest slice.",
              },
              {
                icon: "egg_dilithium.png",
                title: "Dilithium",
                badge: "6T / launch",
                text: "30% of total fuel.",
              },
              {
                icon: "egg_antimatter.png",
                title: "Antimatter",
                badge: "6T / launch",
                text: "30% of total fuel.",
              },
              {
                icon: "egg_darkmatter.png",
                title: "Dark Matter",
                badge: "6T / launch",
                text: "30% of total fuel — great egg to park on!",
              },
            ],
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Park on one fuel egg:",
                text: "Sitting on Dark Matter (or Antimatter/Dilithium) lets you store only 3 eggs in your tank, stretching your tank capacity by over 40%!",
              },
              {
                lead: "Standard Permit (2B tank):",
                text: "On Standard, prestige through the fuel eggs as needed. Short missions keep fuel costs low until Henliner.",
              },
              {
                lead: "Watch the 100% slider rounding:",
                text: "Leave a tiny sliver of buffer or use Bock's exact slider limits so egg #3 doesn't run 0.1T short of your last launch!",
              },
            ],
          },
          {
            type: "callout",
            tone: "bock",
            tag: "Bock Tip",
            text: "Open Bock's Fuel Tank dialog to see how many ExLiners your current tank can launch and get an exact refill plan for your tank size.",
          },
        ],
      },
    ],
  },
  {
    slug: "ship-targeting",
    category: "ships",
    title: "Ship Stars, Quality & Targeting",
    shortTitle: "Stars & Targeting",
    summary:
      "How star levels boost loot, and when to leave ships untargeted vs. targeting.",
    icon: "afx_book_of_basan_4.png",
    keywords: [
      "targeting",
      "target",
      "stars",
      "quality",
      "loot",
      "books",
      "geodes",
      "gold",
      "gusset",
      "henliner stars",
    ],
    tldr: [
      ["More stars", "Increase cargo capacity and potential loot quality."],
      ["Early flights", "Leave extended Henliners untargeted for variety."],
      ["Later flights", "Target a specific missing ingredient or artifact."],
    ],
    sections: [
      {
        id: "when-to-target",
        title: "Untargeted vs. Targeted Missions",
        icon: "afx_tau_ceti_geode_3.png",
        blocks: [
          {
            type: "bullets",
            items: [
              {
                lead: "0★ – 4★ Henliner → Go Untargeted:",
                text: "Start untargeted to build a range of gear, including Necklaces, Ankhs, Cubes, Chalices and Metronomes.",
              },
              {
                lead: "Late Game → Target Specific Bottlenecks:",
                text: "Target Books of Basan for T4 Books, Feathers and Deflectors. Target Gold Meteorites or Tau Ceti Geodes when short on ingredients.",
              },
              {
                lead: "How targeting affects drops:",
                text: "Targeting pulls more drops into your chosen family (often lower tiers to craft up), slightly lowering the quality of non-targeted slots.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "ship-events",
    category: "ships",
    title: "Mission Events (DubCap & Fast Ships)",
    shortTitle: "Mission Events",
    summary:
      "How to maximize 2x Capacity ('DubCap') and Reduced Mission Duration Sundays.",
    icon: "afx_ship_henerprise.png",
    keywords: [
      "dubcap",
      "2x capacity",
      "mission event",
      "reduced duration",
      "stagger",
      "ships event",
      "sunday",
    ],
    tldr: [
      ["During DubCap", "Launch extended Henliners for double cargo."],
      ["Deadline", "Launch before the event ends. Return time doesn’t matter."],
      ["Between events", "Keep ships flying while you wait."],
    ],
    sections: [
      {
        id: "playing-ship-events",
        title: "Getting the Most Out of Ship Events",
        icon: "afx_ship_atreggies.png",
        blocks: [
          {
            type: "bullets",
            items: [
              {
                lead: "2x Capacity (DubCap):",
                text: "Launch extended Henliners during DubCap. If they return before it ends, send a second wave immediately.",
              },
              {
                lead: "75% Mission Duration:",
                text: "Great for squeezing in extra Extended Henliners (or fast Short missions if you're still unlocking ships or leveling early stars).",
              },
              {
                lead: "Staggered vs. Synced launches:",
                text: "Stagger launches daily for more chances to catch DubCap, or launch all three together for easier scheduling.",
              },
            ],
          },
        ],
      },
    ],
  },
];
