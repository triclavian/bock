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
      "Earnings Bonus (EB) multiplies EVERY dollar you earn on Home Farms and Contracts.",
      "Soul Eggs add linearly, while Prophecy Eggs and Truth Eggs compound exponentially — never miss a PE!",
      "Every Truth Egg permanently adds +1% compounding EB & IHR on Home/Contracts (+10% inside PoV).",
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
            text: "With maxed Prophecy Bonus, just 10 extra Prophecy Eggs multiply your entire Earnings Bonus by 2.59x — and 50 PE multiply it by 117x! Always prioritize PE contracts and easy PE trophies.",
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
      "Rule #1: Whenever buying upgrades slows to a crawl, PRESTIGE! You will pass your old wall in minutes.",
      "Soul Egg earnings have steep diminishing returns — waiting 2x longer gives nowhere near 2x the Soul Eggs.",
      "Do casual unboosted prestiges anytime early on, and save boosts for 2x Prestige Saturdays.",
    ],
    sections: [
      {
        id: "diminishing-returns",
        title: "Why Waiting Doesn't Pay",
        icon: "egg_soul.png",
        blocks: [
          {
            type: "p",
            text: "Each new Soul Egg costs slightly more cash than the previous one (SE scales roughly with Cash^0.21). That means earning 10x more cash on the same farm only gives about 62% more Soul Eggs — NOT 10x!",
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
    tldr: [
      "Reach your highest egg (Universe), buy all research EXCEPT 1 level of Wormhole Dampening (so habs aren't 100% full!).",
      "Fill habs with a 1000x Prism + 10x Beacon (close app for 3x Calm!), THEN buy that last hab level so you can run chickens.",
      "Equip Dilithium Set → activate Prestige boosts → immediately swap to your Prestige Set → run chickens the whole time → Prestige!",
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
                text: "Buy 4 Chicken Universes, Hyperloop trains, and all research — EXCEPT leave 1 level of Wormhole Dampening (or Grav Plating) unbought so your habs don't lock you out of running chickens.",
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
                text: "Equip Dilithium Set → activate your Prestige combo below → immediately swap to your best Prestige artifacts (Feather, Necklace, Ankh, Book/Vial) → keep RCB maxed until timers hit 0 → Prestige!",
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
    tldr: [
      "Switch to Multistige once you can climb from Edible back to Universe in ~2 minutes (typically ~100Q%–1s% EB).",
      "Use a Dilithium Set before activating boosts so 10-minute boosts stretch to 18–25 minutes!",
      "Combo: 1× 1000x Prism + 1× 500x Soul Beacon + 1× 50x Bird Feed + 2× 50x Boost Beacons (Pro Permit).",
      "Prestige mid-boost once Universe hits ~3B–5B chickens (don't wait for full habs!), jump straight back to Universe, and repeat!",
    ],
    sections: [
      {
        id: "how-multistige-works",
        title: "Why Multistige Beats Single Preload",
        icon: "afx_dilithium_stone_4.png",
        blocks: [
          {
            type: "p",
            text: "Remember SE diminishing returns: you earn most of a leg's Soul Eggs in the first 2–3 minutes on Universe. By prestiging mid-boost and sprinting back to Universe while your boosts are still ticking, you reset diminishing returns over and over on a single GE spend!",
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
                text: "On Edible, immediately jump to your highest available egg (often Graviton/Dilithium/Terraform), buy 1 hab + quick research (tap 2–3 upgrades with multiple fingers!), jump to Dark Matter/AI, then Universe, max out, and run chickens again!",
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
    tldr: [
      "With a good Lunar Totem (T4E/T4L) + Lunar Stones, offline earnings rival or BEAT active prestiging — with zero finger strain!",
      "Works as both an easy Single Lunarstige (set boosts, close app for 10–25 min!) AND a fast Lunar Multistige.",
      "For Lunar Multistige, close the app for ~65–70 seconds per leg (so the 1-minute offline/IHC tick fires), return, prestige, rebuild Universe, repeat!",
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
            text: "Lunarstige is often equal to or faster than active Multistige all the way up until ~180+ Prophecy Eggs with T4 Prophecy Stones! Plus your Chalice/Calm isn't fighting active play.",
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
                text: "Build Universe (max habs, Hyperloops, research). Equip Dilithium Set → pop 1× 1000x Prism + 1× 500x Soul Beacon + 1× 50x Bird Feed + 2× 50x Boost Beacons (or 2× Feed + 1× Boost Beacon to save GE) → swap to Lunar Set → CLOSE THE APP until boosts expire → come back and Prestige!",
              },
              {
                lead: "2. Lunar Multistige (Higher SE/boost):",
                text: "Same boosts and Lunar Set, except you close the app for ~65–70 seconds (use a phone timer so you're definitely offline >60s for full Calm + Lunar away ticks), reopen, Prestige, rebuild Universe, and close the app for another ~65–70s until your boosts run out!",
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
      "You do NOT need these as a beginner or mid-game player — Preload, Multistige, and Lunarstige cover 99% of players.",
      "IHR-stige: swapping into a Chalice + Life Stone set while climbing back to Universe during a Multistige to fill habs faster.",
      "Piggy-stige: burning huge piles of GE on non-stop boosts during 2x/3x Saturdays or Egg Day (mainly for endgame players with huge Piggies).",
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
                text: "During a Multistige, you equip a Chalice + Life Stones (and Monocle) for ~10–15 seconds as soon as you land on Universe to rocket population up, then swap to your Prestige set. Great once you build Universe in <90 seconds.",
              },
              {
                icon: "icon_piggy.png",
                title: "Piggy-Stige",
                badge: "Endgame GE Burn",
                tone: "gold",
                text: "Canceling and re-popping expensive boosts (like 50x Boost Beacons) mid-run to skip waiting, burning millions of GE per hour for leaderboard SE gains. Only for late endgame!",
              },
            ],
          },
        ],
      },
    ],
  },
];
