const SUFFIX_ROWS = [
  ["k / M / B / T", "10³ – 10¹²", "Thousand, Million, Billion, Trillion"],
  [
    "q / Q",
    "10¹⁵ / 10¹⁸",
    "Quadrillion / Quintillion (lowercase q = smaller!)",
  ],
  ["s / S", "10²¹ / 10²⁴", "Sextillion / Septillion (lowercase s = smaller!)"],
  ["o / N", "10²⁷ / 10³⁰", "Octillion / Nonillion"],
  ["d / U / D", "10³³ / 10³⁶ / 10³⁹", "Decillion / Undecillion / Duodecillion"],
  [
    "Td / qd / Qd",
    "10⁴² / 10⁴⁵ / 10⁴⁸",
    "Tredecillion / Quattuordecillion / Quindecillion",
  ],
  ["sd / Sd / Od / Nd", "10⁵¹ – 10⁶⁰", "Sexdecillion → Novemdecillion"],
  [
    "V / uV / dV …",
    "10⁶³+",
    "Vigintillion and beyond (V, uV, dV, tV, qV, QV…)",
  ],
];

export const endgameRefGuides = [
  {
    slug: "trophies",
    category: "endgame",
    title: "Normal Trophies (Universe → Edible)",
    shortTitle: "Normal Trophies",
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
      "Always hunt Trophies BACKWARDS starting at Universe and working down toward Edible!",
      "Higher eggs pay far more cash, so you can afford 10B hab space (Wormhole Dampening) much earlier.",
      "Edible through Tachyon Diamond (10B) trophies reward 19 total Prophecy Eggs (Edible alone gives 5 PE!).",
      "Knock out multiple trophies on one 1000x Prism + 10x Beacon once your EB lets you afford 10B habs on lower eggs.",
    ],
    sections: [
      {
        id: "backwards-order",
        title: "Why Backwards Order Works",
        icon: "icon_trophy_gold.png",
        blocks: [
          {
            type: "flow",
            nodes: [
              {
                icon: "egg_universe.png",
                label: "Universe → Dilithium",
                sub: "Easy GE & SE",
              },
              {
                icon: "egg_tachyon.png",
                label: "Tachyon → Fusion",
                sub: "1–2 PE each",
              },
              {
                icon: "egg_rocketfuel.png",
                label: "Super Mat → Rocket",
                sub: "2 PE each",
              },
              {
                icon: "egg_edible.png",
                label: "Medical → Edible",
                sub: "3–5 PE each!",
              },
            ],
          },
          {
            type: "bullets",
            items: [
              {
                lead: "The 10B hab hurdle:",
                text: "4 Chicken Universes hold 7.56B chickens before Wormhole Dampening. To reach 10B, you need either Wormhole Dampening levels or a shiny Gusset (or both!).",
              },
              {
                lead: "Sweeping multiple trophies cheaply:",
                text: "Once your EB lets you unlock 10B hab space on e.g. Graviton → Universe easily, you can equip a Dilithium Set, pop a 1000x Prism + 10x Beacon, fill habs offline on one egg, upgrade to the next egg, and sweep 2–3 Diamond trophies on a single boost set!",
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
    summary:
      "How Enlightenment works, additive Clarity Stones, and grabbing 11 easy Prophecy Eggs early.",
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
      "Enlightenment Egg is worth $0.0000001 (10⁻⁷), bans ALL boosts, and disables normal artifacts unless they hold Clarity Stones.",
      "Light of Eggendil is the one exception — it ALWAYS works on Enlightenment with zero Clarity Stones needed!",
      "Clarity Stones ADD together — three T3 Clarity Stones (50% each) give 150% artifact power!",
      "Grab Bronze → Platinum (1B chickens) early for 11 easy Prophecy Eggs in ~1–2 weeks (this also unlocks Path of Virtue!).",
    ],
    sections: [
      {
        id: "clarity-mechanics",
        title: "Clarity Stones & Early 11 PE",
        icon: "afx_light_eggendil_4.png",
        blocks: [
          {
            type: "icon-grid",
            items: [
              {
                icon: "afx_light_eggendil_4.png",
                title: "Light of Eggendil",
                badge: "Always Active",
                tone: "gold",
                text: "Multiplies Enlightenment egg value (up to 10,000x at T4). Needs no Clarity Stones.",
              },
              {
                icon: "afx_clarity_stone_3.png",
                title: "T3 Clarity Stone (50%)",
                badge: "Stacks Past 100%!",
                text: "1 stone = 50% effect, 2 stones = 100%, 3 stones = 150%! Works on Chalice, Gusset, Totem, Brooch, etc.",
              },
              {
                icon: "icon_trophy_plat.png",
                title: "Early Platinum (1B)",
                badge: "+11 PE!",
                tone: "green",
                text: "Bronze (1) + Silver (2) + Gold (3) + Platinum (5) = 11 PE in ~1–2 weeks once you have a Light + basic Clarity Stones. Also delivers the 100T eggs needed to unlock Path of Virtue!",
              },
              {
                icon: "afx_clarity_stone_4.png",
                title: "T4 Clarity Stone (100%)",
                badge: "Endgame Craft",
                text: "Expensive late-game craft — you do NOT need any T4 Clarity Stones for Diamond Enlightenment!",
              },
            ],
          },
          {
            type: "callout",
            tone: "tip",
            tag: "Mix Clarity + Life Stones!",
            text: "On a 3-slot Legendary artifact (like T4L Necklace/Ankh/Brooch), slotting 1× T3 Clarity + 2× T4 Life Stones gives you active Life Stone growth on Enlightenment — much faster than waiting bare!",
          },
        ],
      },
    ],
  },
  {
    slug: "enlightenment-diamond",
    category: "endgame",
    title: "Diamond Enlightenment (EnD) Prep",
    shortTitle: "Diamond EnD Prep",
    summary:
      "Required EB by Gusset, key artifacts, 50–70 day timeline, and checking readiness in Bock.",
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
      "friday",
    ],
    tldr: [
      "Diamond Enlightenment (10B chickens) awards 10 Prophecy Eggs and takes ~50–70 days depending on your Chalice & Life Stones.",
      "Your shiny Gusset is the biggest factor in how much EB you need — a T4E or T4L Gusset slashes required EB dramatically!",
      "Always buy expensive Wormhole Dampening levels on Friday's 70% Common Research Sale with your Puzzle Cube equipped!",
      "NEVER guess if you're ready — check Bock's Enlightenment Planner before starting so you don't get stuck at 9B chickens!",
    ],
    sections: [
      {
        id: "gusset-eb-table",
        title: "Rough EB Needed by Gusset Tier",
        icon: "afx_ornate_gusset_4.png",
        blocks: [
          {
            type: "p",
            text: "Assuming a T4 Light of Eggendil, solid Necklace/Ankh/Cube (or a T4E/T4L Lunar Totem!), and buying Wormhole Dampening on Friday 70% Research Sales:",
          },
          {
            type: "table",
            headers: [
              "Gusset + T3 Clarity",
              "Wormhole Dampening Needed",
              "Ballpark EB Needed",
            ],
            rows: [
              [
                "T4L Gusset (3× T3 = 150%)",
                "0 levels!",
                "Almost any EB (~1s%–10s% easily affords 4 Chicken Universes)",
              ],
              [
                "T4E Gusset (2× T3 = 100%)",
                "5 levels",
                "~10s% – 100s% (even lower with T4E/L Lunar Totem!)",
              ],
              [
                "T2E Gusset (2× T3 = 100%)",
                "10 levels",
                "~10S% – 100S% (much easier with T4E/L Totem or T4 Light)",
              ],
              [
                "No Shiny Gusset",
                "17 levels",
                "~10o% – 1N%+ (almost always better to get a T2E/T4E Gusset first)",
              ],
            ],
          },
          {
            type: "callout",
            tone: "bock",
            tag: "Bock Tip",
            text: "Load your ID in Bock and open the Enlightenment Planner — it uses your EXACT artifacts, Cube, Totem, and Friday sale discounts to tell you if 10B hab space is guaranteed and your exact finish date!",
          },
        ],
      },
      {
        id: "end-tips",
        title: "Practical EnD Survival Tips",
        icon: "afx_the_chalice_4.png",
        blocks: [
          {
            type: "bullets",
            items: [
              {
                lead: "Fill your Fuel Tank FIRST:",
                text: "You'll be parked on Enlightenment for ~2 months! Fill your Fuel Tank with Henliner fuel before starting so you can keep launching ships the whole time.",
              },
              {
                lead: "Finish before Egg Day (July 14):",
                text: "Check your finish date in Bock so you don't get trapped on Enlightenment during Egg Day's massive prestige event!",
              },
              {
                lead: "You only need to equip the Gusset at the end:",
                text: "Wear your IHR/Chalice + Life Stone set for 90% of the run, and only equip the Gusset once population approaches your bare hab cap.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "enlightenment-challenges",
    category: "endgame",
    title: "Endgame Challenges (NAHE / ACRE / FED)",
    shortTitle: "Endgame Challenges",
    summary:
      "Quick decoder for the optional community challenges you'll see veterans talk about.",
    icon: "afx_clarity_stone_4.png",
    keywords: [
      "nahe",
      "acre",
      "fed",
      "asc",
      "all stars club",
      "nobel prize",
      "animal husbandry",
      "challenges",
      "endgame",
    ],
    tldr: [
      "These are 100% optional community bragging-rights milestones with NO extra in-game rewards — ignore them until after EnD!",
      "NAHE = Nobel Prize in Animal Husbandry (max 19.845B chickens on Enlightenment with a T4L Gusset + 3× T4 Clarity Stones!).",
      "ACRE = All Common Research on Enlightenment; ASC = All-Stars Club (max stars on every spaceship).",
    ],
    sections: [
      {
        id: "challenge-list",
        title: "Community Endgame Acronyms",
        icon: "icon_trophy_diamond.png",
        blocks: [
          {
            type: "table",
            headers: ["Acronym", "Name", "What It Requires"],
            rows: [
              [
                "EnD",
                "Enlightenment Diamond",
                "10B chickens on Enlightenment (+10 PE — the real in-game milestone!).",
              ],
              [
                "NAHE",
                "Nobel Prize in Animal Husbandry",
                "19.845B chickens on Enlightenment (T4L Gusset + 3× T4 Clarity Stones + maxed WD).",
              ],
              [
                "ACRE",
                "All Common Research on Enlightenment",
                "Buying every single common research tier on Enlightenment (huge EB + Lunar/Earnings gear).",
              ],
              [
                "ASC",
                "All-Stars Club",
                "Maxing star levels on all 11 spaceships (purely cosmetic completion).",
              ],
              [
                "FED",
                "Full Enlightenment Drone / Diamond",
                "Various community variants — usually paired with NAHE/ACRE endgame flexing.",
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
      "Skim this 1-minute list once and you'll dodge the exact traps that cost new players millions of GE and months of progress.",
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
                text: "Wait a few days for Sunday's 35% Epic Research Sale or 30% Crafting Sale — instant huge GE savings.",
              },
              {
                icon: "r_icon_internal_hatchery_calm.png",
                title: "3. Staying online while Tachyon Prisms run",
                text: "Internal Hatchery Calm triples your hatchery speed ONLY while the app is closed. Pop prisms and close the game!",
              },
              {
                icon: "ei_hab_icon_chicken_universe.png",
                title: "4. Filling habs 100% before a Preloaded Prestige",
                text: "If habs hit 100%, you can't run chickens and lose your Running Chicken Bonus! Always leave 1 level of Wormhole Dampening unbought.",
              },
              {
                icon: "r_icon_silo_capacity.png",
                title: "5. Not checking in to Contracts",
                text: "Offline eggs aren't counted until you open the contract farm! Always check in before silos empty and at the end.",
              },
              {
                icon: "egg_truth.png",
                title: "6. Avoiding Path of Virtue out of fear of shifts",
                text: "Even 100 shifts leaves 83.7% of your SE untouched, and 150–200 shifts is still fine. Don't miss permanent compounding TE!",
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
                text: "If upgrades stall, prestige! You'll breeze right past your old wall in minutes.",
              },
              {
                icon: "icon_piggy.png",
                title: "10. Cracking a tiny Piggy Bank",
                text: "Let contracts and the daily calendar overflow your Piggy into the multi-millions before ever thinking about cracking it.",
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
      "Artifact shorthand = Tier + Rarity (e.g., T4L = Tier 4 Legendary, T4E = Tier 4 Epic, T3R = Tier 3 Rare).",
      "Watch capitalization in big numbers: lowercase is SMALLER than uppercase — q (10¹⁵) < Q (10¹⁸), s (10²¹) < S (10²⁴)!",
    ],
    sections: [
      {
        id: "common-terms",
        title: "Common Abbreviations",
        icon: "egg_quantum.png",
        blocks: [
          {
            type: "table",
            headers: ["Term", "Meaning", "Quick Context"],
            rows: [
              [
                "SE / PE / TE",
                "Soul Eggs / Prophecy Eggs / Truth Eggs",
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
                "Premium currency for Epic Research, boosts, and crafting.",
              ],
              [
                "IHR / IHC",
                "Internal Hatchery Rate / Calm",
                "Automatic chickens/min (3x faster offline with Calm!).",
              ],
              [
                "RCB",
                "Running Chicken Bonus",
                "Cash multiplier while holding/pulsing the red hatch button.",
              ],
              [
                "ExLiner / ExHen",
                "Extended Henliner / Extended Henerprise",
                "Best endgame spaceship missions for T4 & Legendary loot.",
              ],
              [
                "DubCap",
                "2x Ship Capacity Event",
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
                "4 spare shinies full of Dilithium Stones equipped right before popping boosts.",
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
                "Path of Virtue / 8-step Virtue Egg loop",
                "Curiosity → Integrity → Kindness (×2) → Resilience → Humility.",
              ],
              [
                "EnD / NAHE / ACRE",
                "Enlightenment Diamond / Max Habs / All Research",
                "10B EnD (+10 PE) plus optional endgame community challenges.",
              ],
            ],
          },
        ],
      },
      {
        id: "number-suffixes",
        title: "Egg, Inc. Number Suffixes",
        icon: "egg_supermaterial.png",
        blocks: [
          {
            type: "p",
            text: "Notice that lowercase letters always come BEFORE uppercase letters (q < Q, s < S, d < D):",
          },
          {
            type: "table",
            headers: ["Suffix", "Power of 10", "Name"],
            rows: SUFFIX_ROWS,
          },
        ],
      },
    ],
  },
];
