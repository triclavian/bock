export const homeFarmGuides = [
  {
    slug: "home-farm",
    category: "home",
    title: "Home Farm & Progression",
    shortTitle: "Home Farm & Progression",
    lead: "Chickens lay eggs, trucks sell them, and the cash pays for upgrades that unlock the next egg.",
    summary:
      "Eggs, farm value, common research, and the four limits that slow any farm down.",
    icon: "egg_edible.png",
    keywords: [
      "eggs",
      "farm value",
      "common research",
      "bottleneck",
      "habs",
      "shipping",
      "laying",
      "running chicken bonus",
      "rcb",
      "silos",
      "offline",
      "beginner",
      "roadmap",
      "progression",
      "what next",
      "challenges",
      "trophies",
      "unlock",
      "early game",
      "mid game",
      "late game",
      "endgame",
    ],
    tldr: [
      ["Eggs", "Move up as soon as the next regular egg unlocks."],
      ["Research", "Prioritize Egg Value, hatchery growth, and laying."],
      ["Stuck?", "Find which of the 4 stages below is capped—or prestige."],
    ],
    sections: [
      {
        id: "four-limits",
        title: "What’s slowing your farm?",
        icon: "ei_hab_icon_chicken_universe.png",
        blocks: [
          {
            type: "bottleneck-pipeline",
            stages: [
              {
                num: "1",
                icon: "ei_hab_icon_chicken_universe.png",
                title: "Habs",
                sign: "Red / Full bar",
                fix: "Build a larger hab.",
              },
              {
                num: "2",
                icon: "r_icon_epic_egg_laying.png",
                title: "Laying",
                sign: "Trucks have spare room",
                fix: "Buy egg-laying research.",
              },
              {
                num: "3",
                icon: "ei_vehicle_icon_hyperloop_engine.png",
                title: "Shipping",
                sign: "Red truck bar",
                fix: "Upgrade your trucks.",
              },
              {
                num: "4",
                icon: "egg_universe.png",
                title: "Cash",
                sign: "Can't afford upgrades",
                fix: "Run chickens for a cash bonus.",
              },
            ],
          },
          {
            type: "p",
            text: "Start with the red bar. If your trucks are full, faster laying just leaves more eggs at the depot. Buy a vehicle, then check again. Once the trucks have room, more chickens or faster laying will raise your income.",
          },
          {
            type: "callout",
            tone: "bock",
            tag: "Bock Tip",
            text: "Load your Egg ID in Bock to see a traffic light showing your exact active bottleneck and the cheapest upgrade to break through it.",
          },
        ],
      },
      {
        id: "eggs-and-value",
        title: "Eggs & Farm Value",
        icon: "egg_universe.png",
        blocks: [
          {
            type: "p",
            text: "Moving to a higher egg resets chickens, cash, buildings, vehicles and Common Research. You keep Epic Research, artifacts and the Soul Eggs waiting on your prestige screen. Higher egg prices make rebuilding faster, from $0.25 on Edible to $100T on Universe.",
          },
          {
            type: "flow",
            nodes: [
              { icon: "egg_edible.png", label: "Edible", sub: "$0.25" },
              {
                icon: "egg_rocketfuel.png",
                label: "Rocket Fuel",
                sub: "Unlocks Ships",
              },
              { icon: "egg_tachyon.png", label: "Tachyon", sub: "Early-mid" },
              {
                icon: "egg_darkmatter.png",
                label: "Dark Matter",
                sub: "Late-mid",
              },
              {
                icon: "egg_universe.png",
                label: "Universe",
                sub: "Best SE egg",
              },
              {
                icon: "egg_enlightenment.png",
                label: "Enlightenment",
                sub: "Challenge egg",
              },
            ],
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Never linger on low eggs:",
                text: "Unless you're fueling a ship or chasing a trophy, always move to your highest unlocked egg.",
              },
              {
                lead: "What unlocks the next egg:",
                text: "Farm Value (not wallet cash). Bigger habs, egg-value research, and more chickens push Farm Value up fastest.",
              },
            ],
          },
        ],
      },
      {
        id: "common-research",
        title: "Common Research & Active vs. Offline Play",
        icon: "r_icon_lab_upgrade.png",
        blocks: [
          {
            type: "bullets",
            items: [
              {
                lead: "Egg Value (2x / 3x / 10x):",
                text: "Always #1 for cash. Doublers and 10x jumps are your biggest leaps.",
              },
              {
                lead: "Internal Hatchery Rate (IHR):",
                text: "Hatches chickens automatically every minute—and up to 3× faster while the app is closed (Internal Hatchery Calm).",
              },
              {
                lead: "Running Chicken Bonus (RCB):",
                text: "Pulse the red hatch button so the hatchery bar never hits zero—this multiplies cash by hundreds of times. Leave room in your habs or you can't run chickens.",
              },
              {
                lead: "Offline Silos & Lunar Totem:",
                text: "Silos keep your farm running up to 6h (Standard) or 30h (Pro). Later, a Lunar Totem + Lunar Stones lets offline cash rival active play.",
              },
            ],
          },
          {
            type: "callout",
            tag: "Before you log off",
            text: "For a short visit, buy egg value first and run chickens while you spend the cash. Before leaving overnight, give your hatcheries room to grow. Check hab space, buy internal hatchery upgrades and refill your silos. A full hab wastes the rest of the night’s growth.",
          },
        ],
      },
      {
        id: "game-stages",
        title: "The 5 Stages of Egg, Inc.",
        icon: "egg_universe.png",
        blocks: [
          {
            type: "steps",
            items: [
              {
                icon: "egg_edible.png",
                title: "Stage 1 · Challenges & First Prestiges",
                text: "Finish challenges to unlock trophies. Prestige whenever upgrades stall and buy Tier 1 Epic Research at 35% off.",
              },
              {
                icon: "afx_ship_chicken_1.png",
                title: "Stage 2 · Unlocking Ships & Climbing Eggs",
                text: "At 10k SE on Rocket Fuel egg, unlock the Launch Pad and spam Short missions up the ship ladder. Join Contracts every week for free GE and Prophecy Eggs.",
              },
              {
                icon: "egg_universe.png",
                title: "Stage 3 · Reaching Universe & Henliner",
                text: "Use Saturday 2× Prestige events to reach Universe. Send short missions until Atreggies Henliner, then switch to Extended.",
              },
              {
                icon: "icon_trophy_plat.png",
                title: "Stage 4 · Trophies, Platinum EnD & Path of Virtue",
                text: "Sweep 10B trophies backwards from Universe to Edible (+19 PE), grab Platinum Enlightenment (+11 PE), and start Path of Virtue for Truth Eggs.",
              },
              {
                icon: "icon_trophy_diamond.png",
                title: "Stage 5 · Diamond Enlightenment & 80+ TE",
                text: "With a shiny Gusset + Light of Eggendil + Chalice, clear 10B Diamond Enlightenment (+10 PE), push 80+ TE in PoV, max 8★ Henliner, and craft endgame Legendaries.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "epic-research",
    category: "home",
    title: "Epic Research Order",
    shortTitle: "Epic Research",
    lead: "Spend Golden Eggs on Epic Research once and keep the upgrades across farms and prestiges.",
    summary:
      "What to buy first with Golden Eggs, plus when to unlock Hyperloop and Fuel Tank.",
    icon: "r_icon_soul_food.png",
    keywords: [
      "epic research",
      "golden eggs",
      "ge",
      "buy order",
      "priority",
      "35% sale",
      "hyperloop",
      "fuel tank",
      "soul food",
      "prophecy bonus",
      "ftl drive",
      "internal hatchery calm",
      "checklist",
    ],
    tldr: [
      ["When", "Wait for the 35% Epic Research sale (every other Sunday)."],
      ["First buys", "Cut lab costs and speed up offline hatcheries."],
      ["Later", "Save Prophecy Bonus until you have about 20 PE."],
    ],
    sections: [
      {
        id: "priority-order",
        title: "Recommended Buy Order (Checklist)",
        icon: "r_icon_internal_hatchery_calm.png",
        blocks: [
          {
            type: "callout",
            tone: "warn",
            tag: "Save 35%",
            text: "A 35% off Epic Research sale runs every other Sunday. A 10,000 GE purchase drops to 6,500 GE. Set aside any GE you need for boosts before spending the rest.",
          },
          {
            type: "p",
            text: "Pick the upgrade you’ll use most. If you check in twice a day, Internal Hatchery Calm helps on every offline stretch. If you’re jumping through eggs in minutes, Lab Upgrade saves cash on every rebuild. Check each item off once you’ve maxed it.",
          },
          { type: "epic-checklist" },
        ],
      },
      {
        id: "hyperloop-and-tank",
        title: "When to Buy Hyperloop & Fuel Tank",
        icon: "ei_vehicle_icon_hyperloop_engine.png",
        blocks: [
          {
            type: "bullets",
            items: [
              {
                lead: "Hyperloop Station (50,000 GE, permanent):",
                text: "Buy as soon as your contracts or late eggs hit the cap of 17 Quantum Transporters (usually alongside Tier 2 Epic Research).",
              },
              {
                lead: "Fuel Tank Upgrades (Pro Permit):",
                text: "Upgrade when refueling interrupts your launches. A 10T tank can help with earlier ships, but a single Extended Henliner needs 20T across four eggs.",
              },
              {
                lead: "Hold off on crafting:",
                text: "Finish core Epic Research before spending GE on artifact crafting—ships give you tons of gear for free.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "golden-eggs",
    category: "home",
    title: "Golden Eggs, Drones, Piggy & Permits",
    shortTitle: "GE, Drones & Permits",
    lead: "Golden Eggs (GE) pay for permanent upgrades, boosts and crafting.",
    summary:
      "How to farm GE from 4x Drones, Standard vs. Pro Permit, Piggy Bank, Ultra, and smart GE spending.",
    icon: "icon_golden_egg.png",
    keywords: [
      "golden eggs",
      "ge",
      "drones",
      "elite drone",
      "4x drone",
      "gifts",
      "video doubler",
      "ads",
      "brooch",
      "medallion",
      "beak",
      "piggy",
      "piggy bank",
      "crack piggy",
      "pro permit",
      "standard permit",
      "ultra",
      "f2p",
      "boost sale",
    ],
    tldr: [
      ["Free GE", "Farm 4× Drone events and demote spare shiny artifacts."],
      [
        "Permits",
        "Pro Permit is the best one-time upgrade; F2P can still clear everything.",
      ],
      [
        "Spending",
        "Wait for sales (35% ER, 30% Craft, Boost Sales) and let Piggy hit millions.",
      ],
    ],
    sections: [
      {
        id: "drone-farming",
        title: "4x Drone GE Farming & Gifts",
        icon: "afx_beak_of_midas_4.png",
        blocks: [
          {
            type: "p",
            text: "Normal and fast Elite drones drop cash or Golden Eggs. On 4× Drone events, equipping a Drone set is the best free GE farm in the game:",
          },
          {
            type: "loadout-list",
            rows: [
              {
                name: "Standard Drone GE Set",
                note: "Works on any egg; tap drones while idling.",
                items: [
                  {
                    icon: "afx_aurelian_brooch_4.png",
                    name: "Aurelian Brooch",
                    sub: "+Drone Rewards",
                  },
                  {
                    icon: "afx_neo_medallion_4.png",
                    name: "Medallion",
                    sub: "+Drone Frequency",
                  },
                  {
                    icon: "afx_beak_of_midas_4.png",
                    name: "Beak of Midas",
                    sub: "Guaranteed GE (T4L)",
                  },
                ],
              },
              {
                name: "Enlightenment Overclocked Drone Set",
                note: "Clarity Stones stack past 100% — 3× T3 Clarity = 150% Brooch/Medallion!",
                items: [
                  {
                    icon: "egg_enlightenment.png",
                    name: "Enlightenment Egg",
                    sub: "Bonus >100%",
                  },
                  {
                    icon: "afx_clarity_stone_3.png",
                    name: "Clarity Stones",
                    sub: "2–3 per shiny",
                  },
                  {
                    icon: "afx_beak_of_midas_4.png",
                    name: "T4R/L Beak",
                    sub: "100% GE drops",
                  },
                ],
              },
            ],
          },
          {
            type: "callout",
            tag: "Standard Permit",
            text: "With two artifact slots, start with Brooch and Medallion for bigger, more frequent drops. If too many rewards are cash, try a Beak in place of the Medallion. Compare the GE you collect over two equal sessions during the same event.",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "2× Video Doubler:",
                text: "Stacks with boosts on home farms and contracts. Turn off ads in Settings → Privacy & Data for a free 1-hour version.",
              },
              {
                lead: "Buying boosts cheaply:",
                text: "Only buy boosts in 5-packs during Boost Sales (10× 4h Prisms, 1000× Prisms, 10×/50× Beacons, 50× Feed, 500× Soul Beacons). Skip Money Printers and Warming Bulbs.",
              },
            ],
          },
        ],
      },
      {
        id: "permits",
        title: "Standard Permit vs. Pro Permit",
        icon: "afx_dilithium_monocle_4.png",
        blocks: [
          {
            type: "table",
            headers: [
              "Feature",
              "Standard Permit (Free)",
              "Pro Permit (One-time)",
            ],
            rows: [
              ["Artifact Slots", "2 slots", "4 slots"],
              ["Simultaneous Boosts", "2 boosts", "5 boosts"],
              [
                "Max Silos",
                "2 silos (up to 6h away)",
                "10 silos (up to 30h away)",
              ],
              ["Fuel Tank", "2B capacity", "Upgradable up to 500T"],
            ],
          },
          {
            type: "callout",
            tone: "tip",
            tag: "F2P Friendly",
            text: "Standard Permit can reach AAA contracts, 8★ Henliner, and Diamond Enlightenment. Pro Permit simply saves time.",
          },
        ],
      },
      {
        id: "piggy-and-ultra",
        title: "Piggy Bank & Ultra Subscription",
        icon: "icon_piggy.png",
        blocks: [
          {
            type: "p",
            text: "Only the GE in your wallet is available to spend today. If a contract offers a Piggy fill, the reward goes into the bank. Check which reward you’re getting before counting on it for Sunday’s sale.",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Let the Piggy overflow:",
                text: "Contracts and daily calendar rewards push your Piggy far past its cap. Wait for 5M–20M+ GE before cracking so one crack covers Epic Research and your Fuel Tank.",
              },
              {
                lead: "Egg, Inc. Ultra:",
                text: "Optional subscription adding a Friday legacy PE contract, a 25%–40% Piggy bonus, and occasional extra events (Ultra Pro also removes ads).",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "events",
    category: "home",
    title: "Weekly Events & Egg Day",
    shortTitle: "Events & Egg Day",
    lead: "Weekly events multiply rewards or cut prices, so timing a big purchase or prestige can save days of play.",
    summary:
      "The predictable weekly event schedule — plus how to prepare for Egg Day (July 14).",
    icon: "egg_firework.png",
    keywords: [
      "events",
      "schedule",
      "calendar",
      "friday",
      "saturday",
      "sunday",
      "2x prestige",
      "70% research",
      "35% epic",
      "30% craft",
      "egg day",
      "july 14",
    ],
    tldr: [
      ["Friday", "Buy expensive Common Research at 70% off."],
      ["Saturday", "Run prestige boosts during 2× (or 3×) Prestige."],
      ["Sunday", "Spend GE on 35% Epic Research or 30% Crafting sales."],
    ],
    sections: [
      {
        id: "weekly-calendar",
        title: "The Weekly Rhythm",
        icon: "egg_of_prophecy.png",
        blocks: [
          {
            type: "weekly-strip",
            days: [
              {
                day: "Mon",
                event: "2× Earnings + New Contract",
                action: "Join the new seasonal contract early.",
                tone: "default",
              },
              {
                day: "Tue",
                event: "Rotating",
                action: "Look for drone bonuses.",
              },
              {
                day: "Wed",
                event: "Rotating",
                action: "Check for a boost sale.",
              },
              {
                day: "Thu",
                event: "Rotating",
                action: "Watch for bonus gifts.",
              },
              {
                day: "Fri",
                event: "70% Common Research",
                action: "Push EnD Wormhole Dampening or PoV Curiosity.",
                tone: "green",
              },
              {
                day: "Sat",
                event: "2× Prestige (sometimes 3×!)",
                action: "Run Preload, Multistige, or Lunarstige.",
                tone: "soul",
              },
              {
                day: "Sun",
                event: "35% ER · 30% Craft · 2× Ships",
                action: "Check which bonus is live.",
                tone: "gold",
              },
            ],
          },
          {
            type: "p",
            text: "Check the event banner and its countdown before spending. Friday’s discount applies to research bought with farm cash. Sunday’s Epic Research sale uses Golden Eggs. If both are on your list, save the GE and make your Friday purchases on every farm that needs them.",
          },
          {
            type: "callout",
            tone: "tip",
            tag: "Rotating bonuses",
            text: "Watch for 4× drones, gifts or boost sales midweek. On double capacity, send Extended Henliners. On shorter missions, launch again as soon as ships return.",
          },
        ],
      },
      {
        id: "egg-day",
        title: "Egg Day (July 14)",
        icon: "egg_firework.png",
        blocks: [
          {
            type: "p",
            text: "Every July 14, Egg, Inc.'s anniversary brings a 24-hour mega-event with a massive prestige multiplier (often 7×–9×+) and stacked bonuses.",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Stockpile boosts beforehand:",
                text: "Buy Bird Feeds, Soul Beacons, Tachyon Prisms, and Boost Beacons during Boost Sales in May–June.",
              },
              {
                lead: "Don't get trapped on Enlightenment:",
                text: "Make sure your Diamond Enlightenment run finishes BEFORE July 14 so you don't miss the best prestige day of the year!",
              },
            ],
          },
        ],
      },
    ],
  },
];
