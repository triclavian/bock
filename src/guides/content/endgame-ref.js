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
                text: "Once you can afford 10B habs, equip your Dilithium set, pop 1× 1000× Prism + 1× 10× Beacon, fill offline, and jump up to the next egg while the boost keeps running.",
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
      "life stones",
      "t3l ankh",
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
          {
            type: "p",
            text: "Add up the Clarity Stones in each artifact. That percentage applies only to that artifact’s bonus and its other stones.",
          },
          {
            type: "clarity-example",
            title: "Mix stones on a T3 Legendary Ankh",
            items: [
              {
                icon: "afx_clarity_stone_2.png",
                name: "T2 Clarity",
                value: "25%",
              },
              {
                icon: "afx_clarity_stone_3.png",
                name: "T3 Clarity",
                value: "50%",
              },
              {
                icon: "afx_clarity_stone_4.png",
                name: "T4 Clarity",
                value: "100%",
              },
            ],
          },
          {
            type: "p",
            text: "The Light of Eggendil works at full strength without Clarity, leaving every slot free for Life Stones.",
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
            sectionId: "trophy-times",
            text: "Estimate Platinum and Diamond times →",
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
      "Estimate your starting EB from your artifacts and Colleggtibles, then plan the 50–70 day run.",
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
      "neural linking",
      "platinum time",
      "light of eggendil",
      "ihr",
      "colleggtibles",
      "pegg",
      "P.E.G.G.",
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
        "Your Gusset and P.E.G.G. set the research target. Chocolate and Wood help pay for it.",
      ],
      [
        "Prep",
        "Fill your Fuel Tank first and finish BEFORE Egg Day (July 14).",
      ],
    ],
    sections: [
      {
        id: "gusset-eb-table",
        title: "Enlightenment calculator",
        icon: "afx_ornate_gusset_4.png",
        blocks: [
          { type: "end-checker" },
          {
            type: "p",
            text: "P.E.G.G. can save entire levels of habitat research. Wood and Chocolate multiply away earnings by 2× and 3×, or 6× together. The target estimates the starting EB to buy four Chicken Universes and the required Wormhole Dampening before habs fill. It assumes a Friday start, 70% off research on Fridays, full silos and 2× video.",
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
                lead: "Keep earning.",
                text: "Use a Light, Necklace, Lunar Totem and Chalice offline. On Standard, keep your two strongest earners until housing is funded. Switch to your growth artifacts once you can pay for the remaining upgrades.",
              },
              {
                lead: "Time big purchases.",
                text: "Buy cheap earnings and hatchery upgrades as you go. Save expensive research for the 70% Friday sale. Equip your Puzzle Cube to buy, then switch back.",
              },
              {
                lead: "Near capacity.",
                text: "Watch the population counter and equip your Clarity-powered Gusset just before habs fill.",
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
                "Max Enlightenment habs with a T4L Gusset, 3× T4 Clarity and max WD (19.845B without PEGG, 20.83725B with max PEGG).",
              ],
              [
                "ACRE",
                "All Common Research on Enlightenment",
                "Buying every common research tier on Enlightenment (huge EB + Lunar/Earnings set).",
              ],
              [
                "ASC",
                "All-Stars Club",
                "Maxing star levels on all 11 spaceships (purely cosmetic).",
              ],
              [
                "FED",
                "Full Egg Dedication",
                "Max habs on Edible through Universe with a T4L Gusset (14.175B each without PEGG, 14.88375B with max PEGG), plus NAH.",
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
      [
        "Golden Eggs",
        "Wait for sales and let ExLiners drop free artifacts first.",
      ],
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
    tldr: [],
    sections: [
      {
        id: "number-suffixes",
        title: "Number suffixes",
        icon: "egg_supermaterial.png",
        blocks: [
          {
            type: "p",
            text: "Case matters. From q to Q is one step, so 1Q = 1,000q. From d to D is two steps (d → U → D), so 1D = 1,000,000d.",
          },
          {
            type: "suffix-grid",
            items: [
              { sym: "k", exp: "10³", name: "Thousand" },
              { sym: "M", exp: "10⁶", name: "Million" },
              { sym: "B", exp: "10⁹", name: "Billion" },
              { sym: "T", exp: "10¹²", name: "Trillion" },
              { sym: "q", exp: "10¹⁵", name: "Quadrillion" },
              { sym: "Q", exp: "10¹⁸", name: "Quintillion" },
              { sym: "s", exp: "10²¹", name: "Sextillion" },
              { sym: "S", exp: "10²⁴", name: "Septillion" },
              { sym: "o", exp: "10²⁷", name: "Octillion" },
              { sym: "N", exp: "10³⁰", name: "Nonillion" },
              { sym: "d", exp: "10³³", name: "Decillion" },
              { sym: "U", exp: "10³⁶", name: "Undecillion" },
              { sym: "D", exp: "10³⁹", name: "Duodecillion" },
              { sym: "Td", exp: "10⁴²", name: "Tredecillion" },
              { sym: "qd", exp: "10⁴⁵", name: "Quattuordecillion" },
              { sym: "Qd", exp: "10⁴⁸", name: "Quindecillion" },
              { sym: "sd", exp: "10⁵¹", name: "Sexdecillion" },
              { sym: "Sd", exp: "10⁵⁴", name: "Septendecillion" },
              { sym: "Od", exp: "10⁵⁷", name: "Octodecillion" },
              { sym: "Nd", exp: "10⁶⁰", name: "Novemdecillion" },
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
                "Earnings multiplier while pulsing the red hatch button.",
              ],
              [
                "ExLiner",
                "Extended Atreggies Henliner",
                "Top main-farm mission for artifact loot.",
              ],
              [
                "ExHen",
                "Extended Henerprise",
                "Fuel-efficient choice on the Path of Virtue.",
              ],
              [
                "Bocks",
                "Farm currency",
                "Spend egg sale earnings on research, habs and vehicles.",
              ],
              [
                "Leggy / Shiny",
                "Artifact rarity",
                "A leggy is legendary. Shinies include rare, epic and legendary artifacts.",
              ],
              [
                "Stone holder",
                "Spare shiny",
                "An artifact used mainly for its stone slots.",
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
