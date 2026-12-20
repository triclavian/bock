export const shipsGuides = [
  {
    slug: "ships",
    category: "ships",
    title: "Ships & Targeting",
    shortTitle: "Ships & Targeting",
    lead: "Each launch counts toward unlocking the next ship, even on a short mission.",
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
      "dubcap",
      "2x capacity",
      "mission event",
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
    sequential: true,
    tldr: [
      [
        "Ships 1–10",
        "Spam Short missions on your newest ship to unlock the next.",
      ],
      [
        "Ship 11",
        "Switch to Extended Atreggies Henliners (ExLiners) for top loot.",
      ],
      [
        "Events & ER",
        "Launch ExLiners on 2× Capacity (DubCap) and max ship ER.",
      ],
    ],
    sections: [
      {
        id: "the-rule",
        title: "All 11 Ships: Shorts First, Then Extended Henliner",
        icon: "afx_ship_henerprise.png",
        blocks: [
          {
            type: "p",
            text: "Spaceships unlock on Rocket Fuel egg at 10,000+ Soul Eggs. Early ship loot gets replaced immediately, so rush through Ships 1–10 with Shorts:",
          },
          {
            type: "ship-roadmap",
            shortShips: [
              { num: 1, name: "Chicken One", icon: "afx_ship_chicken_1.png" },
              { num: 2, name: "Chicken Nine" },
              {
                num: 3,
                name: "Chicken Heavy",
                icon: "afx_ship_chicken_heavy.png",
              },
              { num: 4, name: "BCR", icon: "afx_ship_bcr.png" },
              { num: 5, name: "Quintillion" },
              { num: 6, name: "Cornish-Hen" },
              { num: 7, name: "Galeggtica", icon: "afx_ship_galeggtica.png" },
              { num: 8, name: "Defihent" },
              { num: 9, name: "Voyegger", icon: "afx_ship_voyegger.png" },
              { num: 10, name: "Henerprise", icon: "afx_ship_henerprise.png" },
            ],
            finalShip: {
              num: 11,
              name: "Atreggies Henliner",
              icon: "afx_ship_atreggies.png",
              sub: "Switch to Extended (ExLiner) here — best loot & 8★ path!",
            },
          },
          {
            type: "p",
            text: "A ship unlock and a star are different goals. The next ship asks for a number of launches and enough Soul Eggs. If the launch counter is complete but the next ship is still locked, check its SE requirement before sending more shorts.",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Why Extended Henliners (ExLiners) instead of Shorts?",
                text: "Extended missions drop far higher-tier artifacts and still reach 8★ in ~420 days (vs ~380 for Shorts).",
              },
              {
                lead: "2× Capacity (DubCap) & Fast Ship events:",
                text: "Launch Extended Henliners BEFORE a DubCap event ends (return time doesn't matter) for double loot. Between events, keep ships flying nonstop.",
              },
              {
                lead: "All-Stars Club (ASC):",
                text: "Maxing stars on all 11 ships is purely cosmetic—only consider it AFTER your Henliner is 8★.",
              },
            ],
          },
        ],
      },
      {
        id: "ship-epic-research",
        title: "Ship Epic Research",
        blocks: [
          {
            type: "icon-grid",
            items: [
              {
                icon: "r_icon_afx_mission_duration.png",
                title: "FTL Drive Upgrades",
                badge: "−60% duration at max",
                tone: "green",
                text: "Shortens missions from Quintillion Chicken onward. A four-day trip drops below two days.",
              },
              {
                icon: "r_icon_afx_mission_capacity.png",
                title: "Zero-g Quantum Containment",
                badge: "+50% capacity at max",
                tone: "green",
                text: "Bring back more artifacts per launch without spending extra fuel.",
              },
            ],
          },
        ],
      },
      {
        id: "when-to-target",
        title: "Untargeted vs. Targeted Missions",
        icon: "afx_tau_ceti_geode_3.png",
        blocks: [
          {
            type: "p",
            text: "Open the recipe for your next craft and work backward. If you have enough Compasses but lack the geodes to combine them, target geodes. Check again after a few returns so you can change targets when the shortage moves.",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "0★ – 4★ Henliner → Go Untargeted:",
                text: "Builds a strong foundation across every family—Necklaces, Ankhs, Cubes, Chalices, Metronomes, and Lunar Totems.",
              },
              {
                lead: "Late Game → Target Specific Bottlenecks:",
                text: "Target Books of Basan (for T4 Books, Feathers, Deflectors) or Gold Meteorites / Tau Ceti Geodes when crafting ingredients hold you back.",
              },
              {
                lead: "Trade-off of targeting:",
                text: "Targeting pulls more drops into your chosen family (often lower tiers to craft up), slightly lowering the quality of non-targeted slots.",
              },
            ],
          },
          {
            type: "guide-link",
            slug: "ship-loot",
            text: "Compare targeted and untargeted drop odds →",
          },
        ],
      },
    ],
  },
  {
    slug: "ship-loot",
    category: "ships",
    title: "Ship Loot Explorer",
    shortTitle: "Ship Loot Explorer",
    lead: "Pick a ship and slide the stars to see your chance of bringing home at least one of each artifact or material.",
    summary:
      "Compare artifact and material odds by ship, star level, tier and rarity.",
    icon: "afx_ship_henerprise.png",
    keywords: [
      "loot",
      "drop rates",
      "drops",
      "odds",
      "legendary",
      "epic",
      "rare",
      "common",
      "T1 T2 T3 T4",
      "PoV",
      "Path of Virtue",
      "Humility",
      "Lunar Totem",
      "Gusset",
      "Compass",
      "Metronome",
      "Necklace",
      "Ankh",
      "Puzzle Cube",
      "Feather",
      "Chalice",
      "Monocle",
      "Book of Basan",
      "Light of Eggendil",
      "Tachyon Deflector",
      "Ship in a Bottle",
      "Gold Meteorite",
      "Tau Ceti Geode",
      "Solar Titanium",
      "materials",
      "ingredients",
      "Henliner",
      "Henerprise",
      "targeting",
      "DubCap",
    ],
    tldr: [],
    sections: [
      {
        id: "mission-odds",
        title: "Mission settings",
        blocks: [{ type: "ship-loot" }],
      },
    ],
  },
  {
    slug: "fuel-tank",
    category: "ships",
    title: "Fuel Tank & Refueling Setup",
    shortTitle: "Fuel Tank Setup",
    lead: "The Fuel Tank stores eggs from previous farms so you can launch ships without revisiting every fuel egg.",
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
      [
        "Per ExLiner",
        "2T Tachyon + 6T Dilithium + 6T Antimatter + 6T Dark Matter (20T total).",
      ],
      [
        "Stretch capacity",
        "Park your home farm on Dark Matter and tank the other 3 fuels (+42% launches).",
      ],
      [
        "Exact sliders",
        "Use the tank planner to set the fill limit for each fuel.",
      ],
    ],
    sections: [
      {
        id: "henliner-fuel",
        title: "Extended Henliner Fuel Split",
        icon: "afx_ship_atreggies.png",
        blocks: [
          { type: "fuel-tank-calc" },
          {
            type: "p",
            text: "Fill Tachyon, Dilithium and Antimatter to the planner’s targets first. Top off with Dark Matter, or stay on Dark Matter and supply 6T per launch directly from your farm.",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Park on one fuel egg:",
                text: "Sitting on Dark Matter (or Antimatter/Dilithium) lets you store only 3 fuels in your tank, stretching capacity by over 40%.",
              },
              {
                lead: "Standard Permit (2B tank):",
                text: "Prestige through the fuel eggs as needed. Short missions keep fuel costs low until you reach Henliner.",
              },
              {
                lead: "Watch slider rounding:",
                text: "Leave a tiny sliver of buffer on the first fuels so the last egg doesn't fall 0.1T short of a launch.",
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
];
