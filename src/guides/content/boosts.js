export const boostsGuides = [
  {
    slug: "boost-basics",
    category: "boosts",
    title: "Boost Basics & Stacking Rules",
    shortTitle: "Boost Stacking",
    summary:
      "How boosts add vs. multiply — and the costly stacking mistakes to avoid.",
    icon: "b_icon_boost_beacon_orange.png",
    keywords: [
      "boosts",
      "stacking",
      "multiply",
      "add",
      "boost beacon",
      "bird feed",
      "tachyon prism",
      "soul beacon",
      "soul mirror",
      "mistakes",
    ],
    tldr: [
      "Boosts of the SAME type ADD together (two 50x Bird Feeds = 100x, NOT 2,500x).",
      "Boosts of DIFFERENT types MULTIPLY together (50x Bird Feed × 50x Boost Beacon = 2,500x!).",
      "Boost Beacons ONLY multiply other active boosts — running a Boost Beacon by itself does literally nothing!",
      "Always CLOSE the app while running Tachyon Prisms so Internal Hatchery Calm triples your chicken growth.",
    ],
    sections: [
      {
        id: "add-vs-multiply",
        title: "Same Type = Add · Different Type = Multiply",
        icon: "b_icon_jimbos_orange.png",
        blocks: [
          {
            type: "table",
            headers: ["Boost Type", "What It Boosts", "Stacks With Same Type"],
            rows: [
              [
                "Bird Feed (Jimbo's)",
                "Earnings / Cash (up to 50x)",
                "Adds (50x + 50x = 100x)",
              ],
              [
                "Tachyon Prism",
                "Internal Hatchery Rate (up to 1000x)",
                "Adds (10x + 10x = 20x)",
              ],
              [
                "Soul Beacon",
                "Soul Egg earning rate (up to 500x)",
                "Adds (500x + 500x = 1000x)",
              ],
              [
                "Boost Beacon",
                "Multiplies ALL OTHER active boosts (up to 50x)",
                "Adds (50x + 50x = 100x to other boosts)",
              ],
              [
                "Soul Mirror",
                "Copies highest EB in your Co-op (Contracts only)",
                "Not multiplied by Boost Beacons!",
              ],
            ],
          },
          {
            type: "callout",
            tone: "warn",
            tag: "Top 3 Boost Mistakes",
            text: "1) Boost Beacons do NOT multiply Soul Mirrors! 2) Running a 10x/50x Boost Beacon with no other boosts wastes it completely. 3) Watching the screen during a Tachyon Prism loses 3x offline Calm growth — close the app!",
          },
        ],
      },
    ],
  },
  {
    slug: "boost-combos",
    category: "boosts",
    title: "Best Boost Combos Cheat Sheet",
    shortTitle: "Boost Combos",
    summary:
      "Exact boost recipes for Prestiging and Contracts — switchable for Pro or Standard Permit.",
    icon: "b_icon_tachyon_prism_orange_big.png",
    keywords: [
      "boost combos",
      "recipes",
      "prestige combo",
      "contract combo",
      "pro permit",
      "standard permit",
      "tokens",
      "1000x prism",
    ],
    tldr: [
      "Toggle Pro Permit (5 boosts) or Standard Permit (2 boosts) below for slot-matched combos.",
      "Always equip your Dilithium Set BEFORE pressing activate, then immediately swap to your real artifacts!",
      "For Contracts, start with free 10x Prisms (0 tokens) right away before spending tokens on big combos.",
    ],
    sections: [
      {
        id: "prestige-recipes",
        title: "Prestige Boost Combos",
        icon: "b_icon_soul_beacon_orange.png",
        blocks: [{ type: "boost-combos", group: "prestige" }],
      },
      {
        id: "contract-recipes",
        title: "Contract Population Combos",
        icon: "b_icon_tachyon_prism_blue.png",
        blocks: [{ type: "boost-combos", group: "contract" }],
      },
    ],
  },
  {
    slug: "boost-shopping",
    category: "boosts",
    title: "Buying & Saving Boosts Cheaply",
    shortTitle: "Boost Shopping",
    summary:
      "Never pay full price: 5-packs (-20%), Boost Sales (-25%), and which boosts to skip.",
    icon: "icon_golden_egg.png",
    keywords: [
      "buy boosts",
      "5 pack",
      "boost sale",
      "cheap boosts",
      "bulb",
      "money printer",
      "tachyon",
      "ge",
    ],
    tldr: [
      "ALWAYS buy boosts in 5-packs for an instant 20% discount — never buy singles.",
      "Stack 5-packs with a Boost Sale event (25%–30% off) to save over 40% total!",
      "Skip Quantum Warming Bulbs, Money Printers, and 2x/3x/10x low-tier junk — stick to the core staples.",
    ],
    sections: [
      {
        id: "what-to-buy",
        title: "Boosts Worth Buying vs. Skipping",
        icon: "b_icon_tachyon_prism_purple.png",
        blocks: [
          {
            type: "icon-grid",
            items: [
              {
                icon: "b_icon_tachyon_prism_blue.png",
                title: "Large Tachyon (10x · 4h)",
                badge: "Buy 5-Packs!",
                tone: "green",
                text: "Costs 0 tokens in contracts and only ~2,000 GE in 5-packs. Staple opener for every contract.",
              },
              {
                icon: "b_icon_tachyon_prism_orange_big.png",
                title: "Legendary Tachyon (1000x · 10m)",
                badge: "Core Staple",
                tone: "green",
                text: "Pairs with 10x Boost Beacon to fill habs in contracts, trophies, and prestiges.",
              },
              {
                icon: "b_icon_boost_beacon_purple.png",
                title: "Epic Boost Beacon (10x · 10m)",
                badge: "Core Staple",
                tone: "green",
                text: "Huge value for filling habs cheaply (pairs with 1000x Prism) and budget prestiges.",
              },
              {
                icon: "b_icon_soul_beacon_orange.png",
                title: "500x Soul + 50x Feed + 50x Beacon",
                badge: "Saturday Prestige",
                text: "Stock up during Boost Sales once you reach Universe egg.",
              },
            ],
          },
          {
            type: "callout",
            tone: "warn",
            tag: "Skip These",
            text: "Don't buy Money Printers (Bird Feed + running chickens beats them massively), Quantum Warming Bulbs (wastes a boost slot), or expensive 1-hour/2-hour versions of 50x Beacons.",
          },
        ],
      },
    ],
  },
  {
    slug: "dilithium-ihr-sets",
    category: "boosts",
    title: "Dilithium Set & IHR Set Tricks",
    shortTitle: "Dilithium & IHR Sets",
    summary:
      "Snapshot 2.5x boost duration with Dilithium Stones, then swap to your IHR set for instant full habs.",
    icon: "afx_dilithium_stone_4.png",
    keywords: [
      "dilithium set",
      "dili set",
      "ihr set",
      "life stones",
      "chalice",
      "monocle",
      "duration",
      "boost timer",
      "swap",
    ],
    tldr: [
      "Dilithium Stones are ONLY checked at the exact moment you press Activate — equip them, pop boosts, and swap away immediately!",
      "4 shiny artifacts filled with T4 Dilithium Stones stretch a 10-minute boost to 25 minutes (151% longer!).",
      "Swap straight into your IHR Set (Chalice + Monocle + Life Stones + Gusset) and CLOSE the app for 3x Calm.",
    ],
    sections: [
      {
        id: "the-swap-sequence",
        title: "The 3-Step Boost Swap Sequence",
        icon: "afx_dilithium_monocle_4.png",
        blocks: [
          {
            type: "steps",
            items: [
              {
                icon: "afx_dilithium_stone_4.png",
                title: "Step 1 · Equip your Dilithium Set",
                text: "Put your best Dilithium Stones into ANY 4 unused shiny artifacts (even common-drop Epic/Legendary Brooches, Medallions, or Totems!). The base artifact effect doesn't matter — only the stone slots!",
              },
              {
                icon: "b_icon_tachyon_prism_orange_big.png",
                title: "Step 2 · Activate your boosts",
                text: "Your 10-minute boosts instantly start with 15–25 minutes on the timer. Even T2/T3 Dilithium Stones give a huge free extension!",
              },
              {
                icon: "afx_the_chalice_4.png",
                title: "Step 3 · Swap immediately to IHR or Prestige Set",
                text: "Remove the Dilithium set right away (the extended timer stays locked in!). For population growth, equip Chalice + Dilithium Monocle + Gusset + Life Stones and close the app!",
              },
            ],
          },
          {
            type: "callout",
            tone: "bock",
            tag: "Bock Tip",
            text: "Use the Duration goal in Bock to see your exact best Dilithium Set and total boost time multiplier, and the Growth goal for your best IHR Set!",
          },
        ],
      },
    ],
  },
];
