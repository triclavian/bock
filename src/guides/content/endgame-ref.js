export const endgameRefGuides = [
  {
    slug: "trophies",
    category: "endgame",
    title: "Normal Trophies (Universe → Edible)",
    shortTitle: "Normal Trophies",
    lead: "After Challenges, reaching population milestones earns trophies, with Diamond at 10 billion chickens.",
    summary:
      "Always work backwards from Universe down to Edible — and grab 19 Prophecy Eggs!",
    icon: "icon_trophy_diamond.png",
    keywords: [
      "trophies",
      "trophy",
      "diamond",
      "backwards",
      "edible",
      "superfood",
      "medical",
      "rocket fuel",
      "super material",
      "fusion",
      "quantum",
      "immortality",
      "tachyon",
      "prophecy eggs",
    ],
    tldr: [
      [
        "Order",
        "Start at Universe (easiest) and work down to Edible (hardest).",
      ],
      [
        "10B hurdle",
        "Check that your hab capacity reaches 10B before boosting.",
      ],
      ["Reward", "Tachyon down to Edible award 19 permanent Prophecy Eggs."],
    ],
    sections: [
      {
        id: "backwards-order",
        title: "Diamond Trophy Reward Tiers (Easiest → Hardest)",
        icon: "icon_trophy_gold.png",
        blocks: [
          { type: "diagram", name: "trophies" },
          {
            type: "p",
            text: "Work backward when choosing your next target. Lower-value eggs make the same research harder to afford. Within one boost timer you can only move up, so start with the cheapest egg you can finish and collect easier trophies on the way back to Universe.",
          },
          {
            type: "guide-link",
            slug: "enlightenment-basics",
            text: "Enlightenment disables boosts. See its separate trophy rules →",
          },
          {
            type: "table",
            headers: ["Tier", "Eggs Included", "Diamond (10B) Reward"],
            rows: [
              [
                "Warmup",
                "Universe, Nebula, AI, Dark Matter, Antimatter, Terraform, Prodigy, Dilithium, Graviton",
                "Golden Eggs & Soul Eggs (0 PE)",
              ],
              [
                "Mid",
                "Tachyon, Immortality, Quantum, Fusion, Super Material",
                "5 PE (1 each)",
              ],
              ["Harder", "Rocket Fuel", "2 PE"],
              [
                "Hardest",
                "Medical (3 PE), Superfood (4 PE), Edible (5 PE)",
                "12 PE total",
              ],
            ],
          },
          {
            type: "bullets",
            items: [
              {
                lead: "The 10B hab hurdle:",
                text: "4 Chicken Universes hold 7.56B chickens before Wormhole Dampening. To reach 10B, buy Wormhole Dampening levels or equip a shiny Gusset (or both).",
              },
              {
                lead: "Sweeping multiple trophies cheaply:",
                text: "Once you can afford 10B habs, equip Dilithium gear, pop 1× 1000× Prism + 1× 10× Beacon, fill offline, and jump up to the next egg while the boost keeps running.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "enlightenment-basics",
    category: "endgame",
    title: "Enlightenment Egg & Clarity Stones",
    shortTitle: "Enlightenment Basics",
    lead: "On the final egg, aim for Platinum first and come back for Diamond months later.",
    summary:
      "How to activate artifacts, earn 11 Prophecy Eggs and unlock Path of Virtue.",
    icon: "egg_enlightenment.png",
    keywords: [
      "enlightenment",
      "clarity stone",
      "light of eggendil",
      "platinum",
      "11 pe",
      "no boosts",
      "additive",
      "150%",
    ],
    tldr: [
      [
        "First target",
        "Reach 1B chickens for Platinum. Deliver 100T eggs to unlock PoV.",
      ],
      [
        "No boosts",
        "All boosts are disabled—only artifacts, research, and time work.",
      ],
      [
        "Clarity Stones",
        "Required to turn on artifacts (except Light of Eggendil).",
      ],
    ],
    sections: [
      {
        id: "enlightenment-rules",
        title: "What changes on Enlightenment?",
        blocks: [{ type: "diagram", name: "rules" }],
      },
      {
        id: "clarity-mechanics",
        title: "How Clarity Stones work",
        icon: "afx_clarity_stone_3.png",
        blocks: [
          { type: "diagram", name: "clarity" },
          {
            type: "p",
            text: "Add the Clarity in each artifact separately. T2 adds 25%, T3 adds 50% and T4 adds 100%. Three T3s give a Chalice 150% of its usual bonus.",
          },
          { type: "diagram", name: "mixed" },
          {
            type: "bullets",
            items: [
              {
                lead: "Mixing stones.",
                text: "One T3 Clarity in a Legendary Chalice powers the Chalice and both Life Stones at half strength. Clarity in another artifact won’t help.",
              },
              {
                lead: "Light of Eggendil (LoE).",
                text: "The Light raises egg value without Clarity. Put Life Stones directly into any sockets it has.",
              },
            ],
          },
        ],
      },
      {
        id: "two-runs",
        title: "Two runs, months apart",
        icon: "icon_trophy_plat.png",
        blocks: [
          { type: "diagram", name: "runs" },
          {
            type: "p",
            text: "Start with a Light and a Clarity-powered Chalice. Bronze through Platinum pay 1 + 2 + 3 + 5 = 11 PE. Check deliveries before leaving. Path of Virtue unlocks at 100T Enlightenment eggs shipped, even if you reach 1B chickens first.",
          },
          {
            type: "p",
            text: "Once both goals are done, prestige out. Return for Diamond when your earnings and Gusset can support 10B chickens. T4 Clarity Stones are optional.",
          },
          {
            type: "guide-link",
            slug: "enlightenment-diamond",
            text: "Check your Diamond setup →",
          },
        ],
      },
    ],
  },
  {
    slug: "enlightenment-diamond",
    category: "endgame",
    title: "Diamond Enlightenment",
    shortTitle: "Diamond EnD Prep",
    lead: "Raising 10 billion chickens on Enlightenment earns the Diamond trophy and 10 Prophecy Eggs.",
    summary:
      "Interactive Gusset & EB readiness check, 50–70 day survival tips, and optional post-EnD challenges.",
    icon: "icon_trophy_diamond.png",
    keywords: [
      "diamond enlightenment",
      "end",
      "10b",
      "gusset",
      "wormhole dampening",
      "eb required",
      "t2e",
      "t4e",
      "t4l",
      "enlightenment planner",
      "colleggtibles",
      "pegg",
      "P.E.G.G.",
      "ice",
      "waterballoon",
      "wood",
      "chocolate",
      "friday",
      "nah",
      "acre",
      "fed",
      "asc",
    ],
    tldr: [
      [
        "Target",
        "10B chickens on Enlightenment (+10 PE) — plan for 50–70 days.",
      ],
      [
        "Readiness",
        "Your Gusset and P.E.G.G. determine how much habitat research you need.",
      ],
      [
        "Prep",
        "Fill your Fuel Tank first and finish BEFORE Egg Day (July 14).",
      ],
    ],
    sections: [
      {
        id: "gusset-eb-table",
        title: "Can you fit 10B chickens?",
        icon: "afx_ornate_gusset_4.png",
        blocks: [
          {
            type: "p",
            text: "Four Chicken Universes with all other hab research start at 7.56B. P.E.G.G., a Clarity-powered Gusset and Wormhole Dampening (WD) close the gap.",
          },
          { type: "diagram", name: "capacity" },
          { type: "end-checker" },
          {
            type: "p",
            text: "With a T4E Gusset and two T3 Clarity Stones, max P.E.G.G. cuts the requirement from five WD levels to two.",
          },
          {
            type: "callout",
            tone: "bock",
            tag: "Bock Tip",
            text: "Check your exact EB, gear, and finish date in Bock's Enlightenment Planner before starting your run.",
          },
        ],
      },
      {
        id: "end-tips",
        title: "When to switch to the Gusset",
        icon: "afx_the_chalice_4.png",
        blocks: [
          { type: "diagram", name: "phases" },
          {
            type: "bullets",
            items: [
              {
                lead: "Grow first.",
                text: "Wear a Chalice, Light and Life Stones. Maxed Internal Hatchery Calm triples growth offline. On Friday’s 70% research sale, switch to earnings gear, buy WD at a discount, then switch back.",
              },
              {
                lead: "Near capacity.",
                text: "Add the Clarity-powered Gusset just before your habs fill. Use the population counter to time the swap.",
              },
              {
                lead: "Fill your Fuel Tank FIRST:",
                text: "A 500T tank holds 25 Extended Henliner launches at 20T each. Once that fuel runs out, refilling means leaving Enlightenment and losing your trophy progress. Plan for a break from ships.",
              },
              {
                lead: "Finish before Egg Day (July 14):",
                text: "Check your finish date in Bock so you don't get stuck on Enlightenment during the biggest prestige event of the year.",
              },
            ],
          },
        ],
      },
      {
        id: "challenge-list",
        title: "Post-EnD challenges",
        icon: "afx_clarity_stone_4.png",
        blocks: [
          {
            type: "table",
            headers: ["Acronym", "Name", "What It Requires"],
            rows: [
              [
                "NAH",
                "Nobel Prize in Animal Husbandry",
                "19.845B chickens on Enlightenment (T4L Gusset + 3× T4 Clarity + maxed WD).",
              ],
              [
                "ACRE",
                "All Common Research on Enlightenment",
                "Buying every common research tier on Enlightenment (huge EB + Lunar/Earnings gear).",
              ],
              [
                "ASC",
                "All-Stars Club",
                "Maxing star levels on all 11 spaceships (purely cosmetic).",
              ],
              [
                "FED",
                "Full Egg Dedication",
                "Reach maximum population with a T4L Gusset on every egg from Edible through Enlightenment, including NAH.",
              ],
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "common-mistakes",
    category: "endgame",
    title: "Top 10 Beginner Mistakes FAQ",
    shortTitle: "Top 10 Mistakes",
    lead: "These early decisions affect how quickly you can grow, prestige and build your artifact sets.",
    summary:
      "The ten classic Egg, Inc. traps from r/EggsInc — dodge all of these and save months!",
    icon: "egg_pumpkin.png",
    keywords: [
      "mistakes",
      "beginner mistakes",
      "traps",
      "dont",
      "avoid",
      "faq",
      "rookie",
      "tips",
    ],
    tldr: [
      ["Golden Eggs", "Wait for sales and let ExLiners drop free gear first."],
      [
        "Boosts",
        "Equip Dilithium before activating, and close app during Prisms.",
      ],
      [
        "Contracts",
        "Check in to upload offline eggs and skip public auto-join.",
      ],
    ],
    sections: [
      {
        id: "top-ten",
        title: "The 10 Classic Traps to Avoid",
        icon: "egg_pumpkin.png",
        blocks: [
          {
            type: "steps",
            items: [
              {
                icon: "afx_gold_meteorite_3.png",
                title: "1. Crafting before 2–3★ Henliner",
                text: "Nearly everything you craft early drops FREE from Extended Henliners. Spend GE on Epic Research first!",
              },
              {
                icon: "r_icon_soul_food.png",
                title: "2. Buying Epic Research or Crafting off-sale",
                text: "Wait for Sunday's 35% Epic Research Sale or 30% Crafting Sale—instant huge GE savings.",
              },
              {
                icon: "r_icon_internal_hatchery_calm.png",
                title: "3. Staying online while Tachyon Prisms run",
                text: "Maxed Internal Hatchery Calm triples growth while you’re away. Before starting a Prism, check for empty hab space and enough silo time. Otherwise the farm can stall while the boost timer runs down.",
              },
              {
                icon: "ei_hab_icon_chicken_universe.png",
                title: "4. Filling habs 100% before a Preloaded Prestige",
                text: "If habs hit 100%, you can't run chickens and lose your Running Chicken Bonus! Always leave 1 level of Wormhole Dampening unbought.",
              },
              {
                icon: "r_icon_silo_capacity.png",
                title: "5. Not checking in to Contracts",
                text: "Offline eggs aren't counted until you open the contract farm! Check in before silos empty and at the finish.",
              },
              {
                icon: "egg_truth.png",
                title: "6. Avoiding Path of Virtue out of fear of shifts",
                text: "Starting with 1s SE and zero shifts, you keep 83.7% after 100 shifts. Check your own starting point in Shift Budget because later shifts cost more.",
              },
              {
                icon: "afx_tau_ceti_geode_3.png",
                title: "7. Consuming ingredients or shinies without demoting",
                text: "NEVER consume Meteorites, Geodes, or Titanium. Always DEMOTE duplicate Rares/Epics for direct GE first!",
              },
              {
                icon: "egg_chocolate.png",
                title: "8. Relying on public auto-join Co-ops",
                text: "Use Discord or r/EggsIncCoOp for active teammates, fast finishes, and way higher Contract Scores.",
              },
              {
                icon: "egg_soul.png",
                title: "9. Sitting stuck on an egg instead of prestiging",
                text: "Compare the pending Soul Eggs with what you have banked. If you can double your SE now, you can double your Base EB for the next climb. Check for unfinished trophy goals first.",
              },
              {
                icon: "icon_piggy.png",
                title: "10. Cracking a tiny Piggy Bank",
                text: "Price the permanent upgrades you want first. Daily rewards and contracts can keep growing the Piggy past its cap. Wait until one crack covers your list.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "glossary",
    category: "endgame",
    title: "Glossary & Big Numbers",
    shortTitle: "Glossary & Numbers",
    lead: "Egg, Inc. shortens large numbers with letters. Each step along the scale multiplies the value by 1,000.",
    summary:
      "Quick decoder for every Egg, Inc. acronym, artifact shorthand, and big number suffix.",
    icon: "egg_ai.png",
    keywords: [
      "glossary",
      "abbreviations",
      "acronyms",
      "numbers",
      "suffixes",
      "eb",
      "ihr",
      "rcb",
      "exliner",
      "exhen",
      "end",
      "t4l",
      "se",
      "pe",
      "te",
      "cs",
      "dubcap",
    ],
    tldr: [
      ["Gear", "T4L = Tier 4 Legendary; T3R = Tier 3 Rare."],
      ["Eggs", "SE = Soul Eggs, PE = Prophecy Eggs, TE = Truth Eggs."],
      ["Numbers", "Case matters—lowercase comes first (1 Q = 1,000 q)."],
    ],
    sections: [
      {
        id: "number-suffixes",
        title: "Egg, Inc. Number Suffixes (One Per Chip)",
        icon: "egg_supermaterial.png",
        blocks: [
          {
            type: "p",
            text: "Compare the suffix first. For example, 0.3Q is 300q, so a farm with 275q Soul Eggs needs another 25q to reach it. Watch for letters between a lowercase and uppercase pair. Going from d to D takes two steps through U, a factor of one million.",
          },
          {
            type: "suffix-grid",
            items: [
              { sym: "k", exp: "10³", name: "Thousand" },
              { sym: "M", exp: "10⁶", name: "Million" },
              { sym: "B", exp: "10⁹", name: "Billion" },
              { sym: "T", exp: "10¹²", name: "Trillion" },
              { sym: "q", exp: "10¹⁵", name: "Quadrillion", pair: true },
              { sym: "Q", exp: "10¹⁸", name: "Quintillion", pair: true },
              { sym: "s", exp: "10²¹", name: "Sextillion", pair: true },
              { sym: "S", exp: "10²⁴", name: "Septillion", pair: true },
              { sym: "o", exp: "10²⁷", name: "Octillion" },
              { sym: "N", exp: "10³⁰", name: "Nonillion" },
              { sym: "d", exp: "10³³", name: "Decillion", pair: true },
              { sym: "U", exp: "10³⁶", name: "Undecillion" },
              { sym: "D", exp: "10³⁹", name: "Duodecillion", pair: true },
              { sym: "Td", exp: "10⁴²", name: "Tredecillion" },
              { sym: "qd", exp: "10⁴⁵", name: "Quattuordec." },
              { sym: "Qd", exp: "10⁴⁸", name: "Quindecillion" },
              { sym: "sd", exp: "10⁵¹", name: "Sexdecillion" },
              { sym: "Sd", exp: "10⁵⁴", name: "Septendec." },
              { sym: "Od", exp: "10⁵⁷", name: "Octodecillion" },
              { sym: "Nd", exp: "10⁶⁰", name: "Novemdec." },
              { sym: "V", exp: "10⁶³", name: "Vigintillion" },
            ],
          },
        ],
      },
      {
        id: "common-terms",
        title: "Common Abbreviations",
        icon: "egg_quantum.png",
        blocks: [
          {
            type: "p",
            text: "In a co-op post, “T4E Gusset, 10B habs, send runs” means the player has a Tier 4 Epic Gusset and room for ten billion chickens. They’re asking teammates to visit and send chickens to help fill that space.",
          },
          {
            type: "table",
            headers: ["Term", "Meaning", "Quick Context"],
            rows: [
              [
                "SE / PE / TE",
                "Soul / Prophecy / Truth Eggs",
                "Your three permanent mystical egg multipliers.",
              ],
              [
                "EB",
                "Earnings Bonus (%)",
                "Total income bonus from SE × PE × TE.",
              ],
              [
                "GE",
                "Golden Eggs",
                "Currency for Epic Research, boosts, and crafting.",
              ],
              [
                "IHR / IHC",
                "Internal Hatchery Rate / Calm",
                "Automatic chickens/min (3× faster offline with Calm).",
              ],
              [
                "RCB",
                "Running Chicken Bonus",
                "Cash multiplier while pulsing the red hatch button.",
              ],
              [
                "ExLiner / ExHen",
                "Extended Henliner / Henerprise",
                "Endgame spaceship missions for T4 & Legendary loot.",
              ],
              [
                "DubCap",
                "2× Ship Capacity Event",
                "48-hour event doubling artifacts on ships launched during it.",
              ],
              [
                "T1–T4 + C/R/E/L",
                "Tier 1–4 + Common / Rare / Epic / Legendary",
                "e.g. T4L Gusset = Tier 4 Legendary Ornate Gusset.",
              ],
              [
                "Dili Set",
                "Dilithium Stone Set",
                "4 spare shinies full of Dilithium Stones worn before popping boosts.",
              ],
              [
                "SIAB",
                "Ship in a Bottle",
                "Co-op artifact boosting teammates' earnings early in contracts.",
              ],
              [
                "CS",
                "Contract Score",
                "Score driven mainly by finish time + Deflector/Runs teamwork.",
              ],
              [
                "PoV / CIKCIKRH",
                "Path of Virtue / 8-step loop",
                "Curiosity → Integrity → Kindness (×2) → Resilience → Humility.",
              ],
              [
                "EnD / NAH / ACRE",
                "Enlightenment Diamond / Max Habs / All Research",
                "10B EnD (+10 PE) plus optional endgame community challenges.",
              ],
            ],
          },
        ],
      },
    ],
  },
];
