export const prestigingGuides = [
  {
    slug: "earnings-bonus",
    category: "prestige",
    title: "Earnings Bonus: SE, PE & TE",
    shortTitle: "Earnings Bonus (EB)",
    lead: "Your Earnings Bonus (EB) multiplies farm income and grows permanently with Soul, Prophecy and Truth Eggs.",
    summary:
      "How Soul Eggs, Prophecy Eggs, and Truth Eggs multiply together — plus EB Farmer Ranks.",
    icon: "egg_of_prophecy.png",
    keywords: [
      "earnings bonus",
      "eb",
      "soul eggs",
      "se",
      "prophecy eggs",
      "pe",
      "truth eggs",
      "te",
      "roles",
      "ranks",
      "kilofarmer",
      "zettafarmer",
      "yottafarmer",
      "weccafarmer",
    ],
    tldr: [
      ["Soul Eggs", "Base multiplier—double your SE to double your EB."],
      ["Prophecy Eggs", "Exponential—each PE multiplies your entire SE bonus."],
      [
        "Truth Eggs",
        "+1% EB and +1% hatchery growth outside PoV (+10% inside).",
      ],
    ],
    sections: [
      {
        id: "mystical-eggs",
        title: "The Three Mystical Eggs",
        icon: "egg_soul.png",
        blocks: [
          {
            type: "icon-grid",
            items: [
              {
                icon: "egg_soul.png",
                title: "Soul Eggs (SE)",
                badge: "Base Multiplier",
                text: "Earned by prestiging. Each SE adds +10% to +150% EB (with maxed Soul Food). Diminishing returns within a single run.",
              },
              {
                icon: "egg_of_prophecy.png",
                title: "Prophecy Eggs (PE)",
                badge: "Exponential!",
                tone: "gold",
                text: "From Contracts, Daily Calendar (first 24 months), and Trophies (40). Each PE multiplies your total EB by 1.05x–1.10x!",
              },
              {
                icon: "egg_truth.png",
                title: "Truth Eggs (TE)",
                badge: "EB + IHR!",
                tone: "truth",
                text: "From Path of Virtue. Each TE compounds +1% EB AND +1% Internal Hatchery Rate on Home/Contracts (+10% inside PoV).",
              },
            ],
          },
          {
            type: "p",
            text: "Divide pending Soul Eggs by banked Soul Eggs to estimate your Base EB gain, holding other bonuses constant. Claiming 25q adds 25% with 100q banked, but only 5% with 500q.",
          },
          { type: "diagram", name: "earnings" },
          {
            type: "p",
            text: "Base EB = SE × bonus per Soul Egg × PE multiplier × TE multiplier. The examples assume maxed Prophecy Bonus research.",
          },
        ],
      },
      {
        id: "eb-ranks",
        title: "Community EB Farmer Ranks",
        icon: "icon_trophy_gold.png",
        blocks: [
          {
            type: "p",
            text: "Use Base EB on the dashboard for a consistent comparison across artifact swaps. Each rank covers 1,000× of EB and splits into three sub-ranks: I (1×), II (10×), and III (100×).",
          },
          {
            type: "table",
            headers: ["Rank", "EB range", "Typical milestones"],
            rows: [
              [
                "Farmer",
                "0% – 999%",
                "Brand-new farm, learning Edible → Superfood",
              ],
              ["Kilofarmer", "1k% – 999k%", "Early eggs, finishing Challenges"],
              [
                "Megafarmer",
                "1M% – 999M%",
                "Unlocking Rocket Fuel & first spaceships",
              ],
              [
                "Gigafarmer",
                "1B% – 999B%",
                "Early-mid eggs, climbing ship ladder",
              ],
              [
                "Terafarmer",
                "1T% – 999T%",
                "Mid eggs, pushing toward Dark Matter & AI",
              ],
              [
                "Petafarmer",
                "1q% – 999q%",
                "Reaching Universe Egg, first Preload prestiges",
              ],
              [
                "Exafarmer",
                "1Q% – 999Q%",
                "Universe comfortable, starting Multistige",
              ],
              [
                "Zettafarmer",
                "1s% – 999s%",
                "Diamond Enlightenment range (with T4E/T4L Gusset)",
              ],
              [
                "Yottafarmer",
                "1S% – 999S%",
                "Comfortable EnD, fast Multistige & Lunarstige",
              ],
              [
                "Xennafarmer",
                "1o% – 999o%",
                "Late-game powerhouse, strong AAA carries",
              ],
              [
                "Weccafarmer",
                "1N% – 999N%",
                "Effortless AAA carries, deep PoV & crafting",
              ],
              [
                "Vendafarmer+",
                "1d%+",
                "Ultra-endgame (Uda, Treda, and beyond)",
              ],
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "soul-eggs",
    category: "prestige",
    title: "Should I prestige more?",
    shortTitle: "Compare Soul Eggs",
    lead: "Compare your Soul Eggs with players at similar Prophecy Egg counts. Below the median? Try a boosted run on a double prestige day.",
    summary: "See how your Soul Eggs and Truth Eggs compare at your PE.",
    icon: "egg_soul.png",
    keywords: [
      "SE",
      "PE",
      "TE",
      "percentile",
      "median",
      "Truth Eggs",
      "compare",
    ],
    tldr: [],
    sections: [
      {
        id: "compare",
        title: "Prophecy Eggs",
        blocks: [{ type: "soul-comparison" }],
      },
    ],
  },
  {
    slug: "when-to-prestige",
    category: "prestige",
    title: "When to Prestige",
    shortTitle: "When to Prestige",
    lead: "Prestiging restarts your farm at Edible Egg and banks Soul Eggs so the next climb goes faster.",
    summary:
      "Stop getting stuck! How to tell when it's time to prestige at every stage of the game.",
    icon: "egg_soul.png",
    keywords: [
      "when to prestige",
      "stuck",
      "wall",
      "diminishing returns",
      "saturday",
      "soul eggs",
      "reset",
    ],
    tldr: [
      ["Still growing?", "Keep upgrading while research is affordable."],
      ["Stalled?", "Prestige now—waiting on one farm gives tiny SE gains."],
      ["Using boosts?", "Save big boost sets for Saturday's 2× Prestige."],
    ],
    sections: [
      {
        id: "diminishing-returns",
        title: "Why Waiting Doesn't Pay",
        icon: "egg_soul.png",
        blocks: [
          {
            type: "prestige-curve",
            caption:
              "Earning 10× as many bocks adds only 62% more Soul Eggs. Prestige when gains slow down.",
          },
          {
            type: "p",
            text: "Check your pending SE, run chickens for a minute and check again. If the counter barely moves and the next big egg-value upgrade is out of reach, bank the gain. If a doubler is a minute away, buy it first and see how quickly the counter moves.",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Early game (before Universe):",
                text: "Prestige any time research stops moving and unclaimed SE is a noticeable jump (+50% to 2×+). Never sit stuck for days.",
              },
              {
                lead: "Once you reach Universe:",
                text: "Save big prestige boosts for Saturday's 2× Prestige event. Spend Sun–Fri on ships, contracts, trophies, or Path of Virtue.",
              },
              {
                lead: "Never run two prestige boost sets back-to-back:",
                text: "Because of diminishing returns, a second set on the same farm earns a tiny fraction of the first. Always prestige in between!",
              },
            ],
          },
        ],
      },
      {
        id: "which-method",
        title: "Which Prestige Style Should You Use?",
        icon: "egg_universe.png",
        blocks: [
          {
            type: "methods",
            headers: ["Your Stage", "Best Method", "Why"],
            rows: [
              [
                "Before Universe Egg",
                "Unboosted / Free Boosts",
                "Climb fast and save GE for Epic Research.",
              ],
              [
                "Universe takes 2+ min",
                "Preloaded Single Prestige",
                "Fill Universe habs once, run 10m of prestige boosts, prestige.",
              ],
              [
                "Universe takes < 2 min to reach",
                "Multistige",
                "Prestige 2–6+ times inside one extended set of boosts!",
              ],
              [
                "Have T4E/T4L Lunar Totem + Stones",
                "Lunarstige (Single or Multi)",
                "Close the app and let away earnings print SE with zero tapping!",
              ],
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "prestige-preload",
    category: "prestige",
    title: "Preloaded Single Prestige",
    shortTitle: "Preload Prestige",
    lead: "A preload fills your largest farm before you start earnings boosts for a single prestige.",
    summary:
      "The cleanest step-by-step Saturday prestige method before you start multistiging.",
    icon: "b_icon_soul_beacon_orange.png",
    keywords: [
      "preload",
      "preloaded",
      "single prestige",
      "bird feed",
      "soul beacon",
      "boost beacon",
      "wormhole dampening",
      "standard permit",
      "dilithium",
      "stacking",
    ],
    sequential: true,
    tldr: [
      [
        "Prepare",
        "Max Universe research except the last Wormhole Dampening level.",
      ],
      ["Fill", "Pop a Prism + Beacon offline, then buy that final hab level."],
      [
        "Cash in",
        "Start boosts in your Dilithium set, swap to your Prestige set, run chickens.",
      ],
    ],
    sections: [
      {
        id: "preload-steps",
        title: "Step-by-Step Preloaded Run",
        icon: "afx_phoenix_feather_4.png",
        blocks: [
          { type: "timeline", multi: false },
          {
            type: "steps",
            items: [
              {
                icon: "egg_universe.png",
                title: "1. Build Universe & leave 1 hab upgrade unbought",
                text: "Buy four Chicken Universes, Hyperloops and all research except the last level of Wormhole Dampening. Save enough bocks to buy it later. The empty space you’ll open up is what lets you run chickens during the earnings boosts.",
              },
              {
                icon: "b_icon_tachyon_prism_orange_big.png",
                title: "2. Fill habs offline",
                text: "Equip your Dilithium set and start a 1000× Prism and 10× Boost Beacon (10 minutes each). Switch to Chalice, Monocle and Life Stones, then close the app. Check the extended Prism timer before you leave so you know when to return.",
              },
              {
                icon: "r_icon_lab_upgrade.png",
                title: "3. Open the last hab level",
                text: "After the prism finishes, buy that final level of Wormhole Dampening (or equip a Gusset) so you have room to run chickens and trigger your full Running Chicken Bonus.",
              },
              {
                icon: "b_icon_soul_beacon_orange.png",
                title: "4. Run your Prestige boosts",
                text: "Equip your Dilithium set → activate your Prestige boosts (duration locks in immediately!) → swap to Feather, Necklace, Ankh, and Book/Vial → run chickens until boosts expire, then prestige.",
              },
            ],
          },
          {
            type: "p",
            text: "Test the red button before spending your prestige boosts. If chickens can’t run, check for a full hab and open more space first. An active Prism can fill that last bit of space in seconds.",
          },
          { type: "boost-combos", group: "prestige" },
          {
            type: "callout",
            tone: "warn",
            tag: "Skip Warming Bulb!",
            text: "Never spend a boost slot on a Quantum Warming Bulb during a prestige—pulsing the red button manually frees up a whole 50x Bird Feed or Boost Beacon slot.",
          },
        ],
      },
    ],
  },
  {
    slug: "prestige-multistige",
    category: "prestige",
    title: "Multistige",
    shortTitle: "Multistige",
    lead: "A multistige fits several trips to Universe and back into one set of boosts.",
    summary:
      "How to squeeze 2–6+ prestiges out of ONE set of boosts once you reach Universe fast.",
    icon: "afx_phoenix_feather_4.png",
    keywords: [
      "multistige",
      "multi",
      "legs",
      "blind jump",
      "dilithium",
      "universe",
      "100Q",
      "1s",
      "fast prestige",
      "ihrstige",
      "ihr-stige",
      "piggystige",
      "piggy-stige",
    ],
    sequential: true,
    tldr: [
      ["Ready?", "Can you return to Universe in under two minutes?"],
      [
        "Boost",
        "Activate in your Dilithium set, then swap to your Prestige set.",
      ],
      [
        "Repeat",
        "Prestige at 3B–5B chickens and rebuild while boosts keep running.",
      ],
    ],
    sections: [
      {
        id: "how-multistige-works",
        title: "One timer, several prestiges",
        icon: "afx_dilithium_stone_4.png",
        blocks: [
          { type: "timeline", multi: true },
          { type: "boost-combos", group: "timed" },
          {
            type: "steps",
            items: [
              {
                icon: "egg_universe.png",
                title: "1. Start on a fresh Universe farm",
                text: "Build Universe up (4 Chicken Universes, Hyperloop trains, max research) BEFORE activating boosts—free leg #1 setup!",
              },
              {
                icon: "afx_dilithium_stone_4.png",
                title: "2. Activate boosts in your Dilithium Set",
                text: "Start the combo for your permit, then immediately swap to your Prestige set.",
              },
              {
                icon: "afx_phoenix_feather_4.png",
                title: "3. Run chickens to ~3B–5B population, then PRESTIGE",
                text: "Watch your Soul Egg rate slow around 3B–5B chickens (~2–3 min). Hit Prestige while your boosts are STILL running!",
              },
              {
                icon: "egg_darkmatter.png",
                title: "4. Blind-jump back to Universe fast",
                text: "Jump to your highest available egg, buy 1 hab + quick research, then skip straight to Universe. Max research and run chickens again.",
              },
            ],
          },
          {
            type: "p",
            text: "Time a practice rebuild without boosts, from prestige until you’re running chickens on a fully researched Universe farm. If it takes two minutes and you have 90 seconds left, finish on Universe.",
          },
          {
            type: "p",
            text: "Need a break mid-multistige? Move to Enlightenment to pause your boosts. They resume automatically with the remaining time when you prestige.",
          },
          {
            type: "callout",
            tone: "bock",
            tag: "Bock Tip",
            text: "Under Prestige, choose Multiple to compare legs. Expand the comparison to change the EB-based rebuild time or use the base timer.",
          },
        ],
      },
      {
        id: "advanced-variants",
        title: "Advanced Discord Variants (IHR-Stige & Piggy-Stige)",
        icon: "afx_the_chalice_4.png",
        blocks: [
          {
            type: "icon-grid",
            items: [
              {
                icon: "afx_the_chalice_4.png",
                title: "IHR-Stige",
                badge: "Multistige Upgrade",
                text: "Right after reaching Universe on each leg, wear Chalice + Monocle + Life Stones for 10–15 seconds to spike population, then swap to your Prestige set.",
              },
              {
                icon: "icon_piggy.png",
                title: "Piggy-Stige",
                badge: "Endgame GE Burn",
                tone: "gold",
                text: "Cancel and restart expensive boosts mid-run to skip rebuild downtime. Only for huge GE reserves on major events like Egg Day.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "prestige-lunarstige",
    category: "prestige",
    title: "Lunarstige (Offline Prestiging)",
    shortTitle: "Lunarstige (AFK)",
    lead: "Lunarstige uses a Lunar Totem and away earnings to build Soul Eggs while the app is closed.",
    summary:
      "Earn massive Soul Eggs with the app closed using Lunar Totem + Lunar Stones — zero tapping!",
    icon: "afx_lunar_totem_4.png",
    keywords: [
      "lunarstige",
      "lunar",
      "lunar multi",
      "lunar totem",
      "lunar stone",
      "offline prestige",
      "afk",
      "lazy",
      "65 seconds",
    ],
    sequential: true,
    tldr: [
      ["Equip", "Use a T4E or T4L Lunar Totem filled with Lunar Stones."],
      ["Go offline", "Close the app for the whole boost (or 65–70s per leg)."],
      ["Return", "Prestige. For multiple legs, rebuild Universe and repeat."],
    ],
    sections: [
      {
        id: "lunar-set",
        title: "What Artifacts You Need",
        icon: "afx_lunar_stone_4.png",
        blocks: [
          {
            type: "loadout-list",
            rows: [
              {
                name: "Lunarstige Artifact Set",
                note: "Fill every single slot with your best T3/T4 Lunar Stones!",
                items: [
                  {
                    icon: "afx_lunar_totem_4.png",
                    name: "Lunar Totem",
                    sub: "T4E or T4L!",
                  },
                  {
                    icon: "afx_phoenix_feather_4.png",
                    name: "Phoenix Feather",
                    sub: "SE Gain",
                  },
                  {
                    icon: "afx_demeters_necklace_4.png",
                    name: "Necklace",
                    sub: "Egg Value",
                  },
                  {
                    icon: "afx_tungsten_ankh_4.png",
                    name: "Ankh (or Book)",
                    sub: "Egg Value / PE",
                  },
                ],
              },
            ],
          },
          {
            type: "callout",
            tone: "tip",
            tag: "Surprisingly Strong",
            text: "Each check-in interrupts the Lunar Totem bonus. Set a timer and leave the app closed. Maxed Internal Hatchery Calm also triples growth while away.",
          },
        ],
      },
      {
        id: "two-lunar-styles",
        title: "Two Ways to Lunarstige",
        icon: "b_icon_boost_beacon_orange.png",
        blocks: [
          { type: "diagram", name: "lunar" },
          { type: "boost-combos", group: "timed" },
          {
            type: "bullets",
            items: [
              {
                lead: "1. Lazy Single Lunarstige (All-in-One):",
                text: "Max Universe. Start your permit’s combo in your Dilithium set. Swap to your Lunar set, close the app, and prestige when boosts end.",
              },
              {
                lead: "2. Lunar Multistige (Higher SE/boost):",
                text: "Same setup, but close the app for 65–70 seconds per leg, reopen, prestige, rebuild Universe, and repeat until boosts expire.",
              },
            ],
          },
          {
            type: "p",
            text: "Compare one active run and one lunar run with the same boosts and event multiplier. Add up the Soul Eggs from every prestige in each set. A smaller gain per leg can still win if you finish more legs.",
          },
        ],
      },
    ],
  },
];
