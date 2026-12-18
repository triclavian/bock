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
    tldr: [
      "Send Short missions of your highest unlocked ship all the way until you unlock Atreggies Henliner.",
      "Once you unlock Atreggies Henliner, run Extended Henliners (ExLiners) almost exclusively.",
      "Never stall to max stars on earlier ships — their loot is completely outclassed once Henliner arrives.",
      "Max FTL Drive Upgrades and Zero-g Quantum Containment in Epic Research as soon as you reach late ships.",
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
                text: "Extended Henliners have dramatically higher quality and capacity — that's where T4 artifacts and Legendaries drop! Maxing 8★ takes ~420 days on Extended vs ~380 days on Shorts (barely 10% slower), so running Shorts throws away a full year of top-tier loot for almost no time saved.",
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
      "Extended Henliners burn 4 eggs: 2T Tachyon, 6T Dilithium, 6T Antimatter, and 6T Dark Matter per launch.",
      "Best trick: store 3 of the eggs in your Fuel Tank and sit on the 4th egg (usually Dark Matter or Tachyon) to fuel directly!",
      "Upgrade your Fuel Tank (Pro Permit) once you hit Voyegger/Henerprise — a 100T+ tank holds weeks of launches.",
      "Use Bock's Fuel Tank Planner for exact slider percentages and remaining launch counts.",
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
                text: "Without Pro Permit tank upgrades, you'll prestige through the fuel eggs as needed to load each launch. Stick to Shorts until Henliner so fuel needs stay tiny as long as possible.",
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
      "Higher ship stars raise BOTH artifact capacity and maximum drop quality (better odds at T4s and Legendaries).",
      "Leave Extended Henliners UNTARGETED at first — targeting lowers overall drop quality across other slots.",
      "Only target later when chasing a specific crafting bottleneck (Books, Gold Meteorites, Tau Ceti Geodes, Gussets, Deflectors).",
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
                text: "You need a little of everything — Necklaces, Ankhs, Cubes, Chalices, Metronomes, Compasses, Stones, and Ingredients. Untargeted ExLiners give the best overall T4 & Legendary drop rate.",
              },
              {
                lead: "Late Game → Target Specific Bottlenecks:",
                text: "Once you own most common Legendaries and are crafting endgame T4L pieces, targeting Books of Basan (for T4 Book / T4 Feather / T4 Deflector), Gold Meteorites, or Tau Ceti Geodes speeds up those specific crafts dramatically.",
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
      "2x Capacity ('DubCap') doubles every artifact returned by ships LAUNCHED during the event — send Extended Henliners!",
      "Ships launched even 1 minute before DubCap ends still get 2x capacity when they return days later.",
      "Never leave empty launch pads for days waiting for a rumored event — keeping ships flying almost always beats idling.",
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
                text: "Always launch Extended Henliners during DubCap (usually lasts 48 hours). If your ships are returning just before the event ends, check in so you squeeze in a second full wave of 3 ExLiners!",
              },
              {
                lead: "75% Mission Duration:",
                text: "Great for squeezing in extra Extended Henliners (or fast Short missions if you're still unlocking ships or leveling early stars).",
              },
              {
                lead: "Staggered vs. Synced launches:",
                text: "Sending 1 ship per day (staggered) guarantees you'll always have at least 1–2 free pads when a surprise DubCap drops, while synced waves (all 3 at once) are easier to manage. Pick whichever fits your schedule!",
              },
            ],
          },
        ],
      },
    ],
  },
];
