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
      ["Same boost", "Two 50× Bird Feeds add up to 100×."],
      ["With a beacon", "50× Feed × 50× Boost Beacon gives 2,500×."],
      ["Beacon alone", "No benefit. It needs another active boost."],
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
            text: "Beacons have no effect on Soul Mirrors or on their own. For faster prism growth, close the app to use Calm.",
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
    sequential: true,
    tldr: [
      ["Pick a permit", "Standard has two slots. Pro has five."],
      ["Activate", "Equip Dilithium gear before starting boosts."],
      ["Swap", "Switch to gear for your goal while boosts run."],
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
      ["Quantity", "Buy five at a time for 20% off."],
      ["Timing", "Stack that discount with a Boost Sale to save 40% or more."],
      ["Priority", "Stock up on prisms, feed and beacons."],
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
            text: "Skip Money Printers, Warming Bulbs and low-tier boosts. Run chickens with Bird Feed for cash.",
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
    sequential: true,
    tldr: [
      ["Equip", "Wear as many Dilithium Stones as possible."],
      ["Activate", "Start boosts to lock in the longer duration."],
      ["Grow", "Swap to a Chalice and Life Stones, then close the app."],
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
                text: "Fill four spare shiny artifacts with your best Dilithium Stones. Choose gear by socket count.",
              },
              {
                icon: "b_icon_tachyon_prism_orange_big.png",
                title: "Step 2 · Activate your boosts",
                text: "Your 10-minute boosts instantly start with 15–25 minutes on the timer. Even T2/T3 Dilithium Stones give a huge free extension!",
              },
              {
                icon: "afx_the_chalice_4.png",
                title: "Step 3 · Swap immediately to IHR or Prestige Set",
                text: "The timer stays extended. For growth, switch to Chalice, Monocle, Gusset and Life Stones, then close the app.",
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
