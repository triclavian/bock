export const prestigingGuides = [
  {
    slug: "earnings-bonus",
    category: "prestige",
    title: "Earnings Bonus: SE, PE & TE",
    shortTitle: "Earnings Bonus (EB)",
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
      ["Soul Eggs", "Double your SE to double your Earnings Bonus."],
      ["Prophecy Eggs", "Each PE multiplies the bonus from your Soul Eggs."],
      ["Truth Eggs", "+1% earnings and hatchery growth outside PoV."],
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
            type: "callout",
            tone: "tip",
            tag: "Why PE Are King",
            text: "With max Prophecy Bonus, ten more PE multiply earnings by about 2.6×.",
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
            text: "You'll see these community rank names on Discord and Reddit (each step has I, II, and III at 1x, 10x, 100x):",
          },
          {
            type: "table",
            headers: ["Rank", "Starting EB", "Typical Stage"],
            rows: [
              [
                "Farmer → Megafarmer",
                "0% – 10B%",
                "Early eggs, Challenges, first ships",
              ],
              [
                "Gigafarmer → Terafarmer",
                "100B% – 10q%",
                "Mid eggs, pushing to Universe",
              ],
              [
                "Petafarmer → Exafarmer",
                "100q% – 10s%",
                "Universe unlocked, starting Multistige",
              ],
              [
                "Zettafarmer",
                "100s% – 10S%",
                "Diamond Enlightenment range (with T4E/T2E Gusset)",
              ],
              [
                "Yottafarmer",
                "100S% – 10o%",
                "Comfortable EnD, fast Multistige / Lunarstige",
              ],
              [
                "Xennafarmer → Weccafarmer",
                "100o% – 10d%",
                "Late-game powerhouse, effortless AAA carries",
              ],
              ["Vendafarmer+", "100d%+", "Ultra-endgame"],
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "when-to-prestige",
    category: "prestige",
    title: "When to Prestige",
    shortTitle: "When to Prestige",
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
      ["Stalled?", "Prestige now. Soul Egg gains slow over time."],
      ["Using boosts?", "Save them for a prestige event, usually Saturday."],
    ],
    sections: [
      {
        id: "diminishing-returns",
        title: "Why Waiting Doesn't Pay",
        icon: "egg_soul.png",
        blocks: [
          {
            type: "p",
            text: "Soul Eggs scale roughly with cash raised to 0.21. Earning 10× the cash on one farm gives only 62% more Soul Eggs.",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Early game (before Universe):",
                text: "Prestige any time research stops moving and your unclaimed SE is a meaningful jump (even +50% to 2x+ your current SE). Never sit stuck for days!",
              },
              {
                lead: "Once you reach Universe:",
                text: "Save your big boost sets for Saturday's 2x Prestige event. Spend Sun–Fri running ships, contracts, trophies, or Path of Virtue.",
              },
              {
                lead: "Never run two prestige boost sets without prestiging in between!",
                text: "Because of diminishing returns, running a second set on the same farm yields a tiny fraction of the first set. Always prestige first!",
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
            type: "table",
            headers: ["Your Stage", "Best Method", "Why"],
            rows: [
              [
                "Before Universe Egg",
                "Unboosted / Free Boosts",
                "Cheap boosts or none — climb fast, save GE for Epic Research.",
              ],
              [
                "Universe takes > 3 min to reach",
                "Preloaded Single Prestige",
                "Fill Universe habs once, run 10m of prestige boosts, prestige.",
              ],
              [
                "Universe takes < 2 min to reach",
                "Multistige",
                "Prestige 2–6+ times inside one extended set of boosts!",
              ],
              [
                "Have good Lunar Totem + Stones",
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
    ],
    sequential: true,
    tldr: [
      ["Prepare", "Leave one Wormhole Dampening level unbought."],
      ["Fill", "Use a prism and beacon offline. Buy the last level."],
      ["Cash in", "Boost in Dilithium gear, swap sets and run chickens."],
    ],
    sections: [
      {
        id: "preload-steps",
        title: "Step-by-Step Preloaded Run",
        icon: "afx_phoenix_feather_4.png",
        blocks: [
          {
            type: "steps",
            items: [
              {
                icon: "egg_universe.png",
                title: "1. Build your highest egg & leave 1 hab upgrade",
                text: "Buy four Chicken Universes, Hyperloops and all research except the last level of Wormhole Dampening.",
              },
              {
                icon: "b_icon_tachyon_prism_orange_big.png",
                title: "2. Fill habs offline",
                text: "Equip Dilithium Set (if you have one) → pop 1× 1000x Prism (10m) + 1× 10x Boost Beacon (10m) → swap to Chalice + Monocle + Life Stones → CLOSE the app for 10 minutes!",
              },
              {
                icon: "r_icon_lab_upgrade.png",
                title: "3. Open the last hab level",
                text: "After the prism finishes, buy that final level of Wormhole Dampening (or equip a Gusset) so you have space to run chickens and trigger your full Running Chicken Bonus.",
              },
              {
                icon: "b_icon_soul_beacon_orange.png",
                title: "4. Run your Prestige boosts",
                text: "Start boosts in Dilithium gear. Swap to Feather, Necklace, Ankh and Book or Vial. Run chickens until boosts expire, then prestige.",
              },
            ],
          },
          { type: "boost-combos", group: "prestige" },
          {
            type: "callout",
            tone: "warn",
            tag: "Don't Use Warming Bulb!",
            text: "Never spend a boost slot on a Quantum Warming Bulb during a prestige! Pulsing the red button manually is easy and frees up a whole 50x Bird Feed or Boost Beacon slot.",
          },
        ],
      },
    ],
  },
  {
    slug: "prestige-multistige",
    category: "prestige",
    title: "Multistige (Multi-Leg Prestiging)",
    shortTitle: "Multistige",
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
    ],
    sequential: true,
    tldr: [
      ["Ready?", "Can you return to Universe in about two minutes?"],
      ["Boost", "Activate in Dilithium gear, then swap to prestige gear."],
      ["Repeat", "Prestige at 3–5B chickens and rebuild while boosts last."],
    ],
    sections: [
      {
        id: "how-multistige-works",
        title: "Why Multistige Beats Single Preload",
        icon: "afx_dilithium_stone_4.png",
        blocks: [
          {
            type: "p",
            text: "Soul Egg gains slow after 2–3 minutes on Universe. Prestiging resets the rate while your boosts keep running.",
          },
          {
            type: "steps",
            items: [
              {
                icon: "egg_universe.png",
                title: "1. Start on a fresh Universe farm",
                text: "Build Universe up (4 Chicken Universes, Hyperloop trains, max research) BEFORE activating boosts — free leg #1 setup!",
              },
              {
                icon: "afx_dilithium_stone_4.png",
                title: "2. Activate boosts in your Dilithium Set",
                text: "Pop 1× 1000x Prism (10m), 1× 500x Soul Beacon (10m), 1× 50x Bird Feed (10m), and 2× 50x Boost Beacons (10m). Immediately swap to your Prestige artifact set!",
              },
              {
                icon: "afx_phoenix_feather_4.png",
                title: "3. Run chickens until ~3B–5B population, then PRESTIGE",
                text: "Watch your Soul Egg rate slow down around 3B–5B chickens (roughly 2–3 minutes). Hit Prestige while boosts are STILL running!",
              },
              {
                icon: "egg_darkmatter.png",
                title: "4. Blind-jump back to Universe fast",
                text: "Jump to your highest egg, buy a hab and quick research, then skip ahead to Universe. Max research and run chickens again.",
              },
            ],
          },
          {
            type: "callout",
            tone: "bock",
            tag: "Bock Tip",
            text: "In Bock, click Prestige and toggle Multistige on — it optimizes your set for fresh-leg runs (without locking a Gusset!) and shows your Dilithium boost timer.",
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
      ["Equip", "Use a T4E or T4L Lunar Totem with Lunar Stones."],
      ["Go offline", "Close the app for the boost or 65–70 seconds per leg."],
      ["Return", "Prestige. For multiple legs, rebuild Universe and repeat."],
    ],
    sections: [
      {
        id: "lunar-set",
        title: "What Gear You Need",
        icon: "afx_lunar_stone_4.png",
        blocks: [
          {
            type: "loadout-list",
            rows: [
              {
                name: "Lunarstige Artifact Set",
                note: "Fill every single socket with your best T3/T4 Lunar Stones!",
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
            text: "Lunarstige can rival active Multistige until around 180 PE with T4 Prophecy Stones. Calm also works while you’re away.",
          },
        ],
      },
      {
        id: "two-lunar-styles",
        title: "Two Ways to Lunarstige",
        icon: "b_icon_boost_beacon_orange.png",
        blocks: [
          {
            type: "bullets",
            items: [
              {
                lead: "1. Lazy Single Lunarstige (All-in-One):",
                text: "Max Universe. In Dilithium gear, start a 1000× Prism, 500× Soul Beacon, 50× Feed and two 50× Beacons. Switch to Lunar gear, close the app and prestige when boosts end.",
              },
              {
                lead: "2. Lunar Multistige (Higher SE/boost):",
                text: "Use the same setup. Go offline for 65–70 seconds to trigger Calm and Lunar earnings. Prestige, rebuild Universe and repeat until boosts expire.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "prestige-advanced",
    category: "prestige",
    title: "IHR-Stige & Piggy-Stige (Quick Guide)",
    shortTitle: "IHR & Piggy-Stige",
    summary:
      "Plain-English explainer of the advanced prestige acronyms you'll see on Discord.",
    icon: "afx_the_chalice_4.png",
    keywords: [
      "ihrstige",
      "ihr-stige",
      "piggystige",
      "piggy-stige",
      "advanced prestige",
      "duostige",
      "monocle",
      "chalice",
    ],
    tldr: [
      ["Start here", "Learn Preload or Multistige first."],
      ["IHR-stige", "Use a Chalice and Life Stones during the rebuild."],
      ["Piggy-stige", "Spend large GE reserves on repeated boosted runs."],
    ],
    sections: [
      {
        id: "quick-decoder",
        title: "What Those Discord Terms Mean",
        icon: "afx_dilithium_monocle_4.png",
        blocks: [
          {
            type: "icon-grid",
            items: [
              {
                icon: "afx_the_chalice_4.png",
                title: "IHR-Stige",
                badge: "Multistige Upgrade",
                text: "On reaching Universe, wear a Chalice, Monocle and Life Stones for 10–15 seconds to grow population. Switch to prestige gear.",
              },
              {
                icon: "icon_piggy.png",
                title: "Piggy-Stige",
                badge: "Endgame GE Burn",
                tone: "gold",
                text: "Restart expensive boosts mid-run to avoid downtime. Reserve this for large GE balances and high-multiplier events.",
              },
            ],
          },
        ],
      },
    ],
  },
];
