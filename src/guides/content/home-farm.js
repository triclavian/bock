export const homeFarmGuides = [
  {
    slug: "home-farm",
    category: "home",
    title: "Home Farm Basics",
    shortTitle: "Home Farm Basics",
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
    ],
    tldr: [
      "Upgrade to the next egg as soon as it unlocks — egg value jumps dramatically every tier.",
      "Prioritize Egg Value, Internal Hatchery Rate, Laying Rate, and Shipping in Common Research.",
      "Every farm is capped by one of four limits: Habitat Space, Shipping, Laying Rate, or Cash.",
      "Hold the red hatch button while actively playing to multiply earnings with Running Chicken Bonus.",
    ],
    sections: [
      {
        id: "eggs-and-value",
        title: "Eggs & Farm Value",
        icon: "egg_universe.png",
        blocks: [
          {
            type: "p",
            text: "Your Home Farm climbs through 19 eggs, from Edible ($0.25) to Universe ($100T) and Enlightenment. Moving up resets your cash, habs, and trucks, but the higher egg value pays it back within seconds.",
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
                text: "Unless you are fueling a ship or chasing a trophy, always move to your highest unlocked egg.",
              },
              {
                lead: "What unlocks the next egg:",
                text: "Farm Value (not cash in your wallet). Bigger habs, higher egg-value research, and more chickens push Farm Value up fast.",
              },
            ],
          },
        ],
      },
      {
        id: "common-research",
        title: "Common Research Priorities",
        icon: "r_icon_lab_upgrade.png",
        blocks: [
          {
            type: "p",
            text: "Common research resets on every egg upgrade or prestige. Buying cheaper early upgrades unlocks the stronger tiers (Tiers 1–13) below them.",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Egg Value (2x / 3x / 10x & +%):",
                text: "Always #1 for cash. Doublers and 10x jumps (Bigger Eggs, USDE Prime, Graviton Coating, Multiversal Layering) are massive leaps.",
              },
              {
                lead: "Internal Hatchery Rate (IHR):",
                text: "Automatically hatches chickens every minute — even offline. More chickens = more eggs = more cash.",
              },
              {
                lead: "Laying Rate & Shipping:",
                text: "Keep shipping slightly ahead of laying so eggs never get wasted at the depot.",
              },
              {
                lead: "Habitat Capacity (Wormhole Dampening, etc.):",
                text: "Upgrade before habs hit 100%, because full habs block Running Chicken Bonus!",
              },
            ],
          },
        ],
      },
      {
        id: "four-limits",
        title: "How Farms Are Limited (The 4 Bottlenecks)",
        icon: "ei_hab_icon_chicken_universe.png",
        blocks: [
          {
            type: "icon-grid",
            items: [
              {
                icon: "ei_hab_icon_chicken_universe.png",
                title: "1. Habitat Space",
                badge: "Full Habs",
                text: "Population stops growing and you can't run chickens. Upgrade habs, buy hab research, or equip a Gusset.",
              },
              {
                icon: "ei_vehicle_icon_hyperloop_engine.png",
                title: "2. Shipping Cap",
                badge: "Red Truck Bar",
                text: "Chickens lay faster than trucks haul. Buy better vehicles, fleet research, Hyperloops, or equip a Compass.",
              },
              {
                icon: "r_icon_epic_egg_laying.png",
                title: "3. Egg Laying Rate",
                badge: "Spare Trucks",
                text: "Trucks aren't full, so output is limited by chickens × laying. Grow population, buy laying tech, or equip a Metronome.",
              },
              {
                icon: "egg_universe.png",
                title: "4. Earnings / Cash",
                badge: "Slow Upgrades",
                text: "Research costs outpace income. Run chickens, equip Necklace/Ankh/Cube (or Lunar Totem offline), or prestige.",
              },
            ],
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
        id: "active-vs-away",
        title: "Active Play vs. Offline Play",
        icon: "afx_lunar_totem_4.png",
        blocks: [
          {
            type: "bullets",
            items: [
              {
                lead: "Running Chicken Bonus (RCB):",
                text: "Holding/pulsing the red hatch button multiplies cash by hundreds of times. Don't let the hatchery bar hit zero — pulse it.",
              },
              {
                lead: "Offline Silos & Calm:",
                text: "Your farm runs offline until silos empty (up to 6h on Standard Permit, 30h on Pro). With Internal Hatchery Calm, chicken growth is up to 3x faster while the app is closed!",
              },
              {
                lead: "Offline Cash (Lunar Totem):",
                text: "A high-tier Lunar Totem + Lunar Stones makes away earnings rival active play with zero tapping.",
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
      "Only buy Epic Research on the 35% Epic Research Sale (every other Sunday) — saves millions of GE.",
      "Buy Lab Upgrade, Internal Hatchery Calm, Epic Int. Hatcheries, and Hold to Hatch first.",
      "Save Prophecy Bonus until you own 20+ PE, and max FTL Drive + Zero-g once you reach Henerprise/Henliner.",
      "Unlock Hyperloop Station (50k GE) once 17 Quantum Transporters can't keep up with your farms.",
    ],
    sections: [
      {
        id: "golden-rule",
        title: "Wait for the 35% Sunday Sale",
        icon: "icon_golden_egg.png",
        blocks: [
          {
            type: "callout",
            tone: "warn",
            tag: "Save 35%",
            text: "A 35% off Epic Research sale runs every other Sunday. Waiting a few days gives you 54% more upgrades for the same Golden Eggs!",
          },
          {
            type: "p",
            text: "Epic Research is permanent across every Home Farm, Contract, Enlightenment run, and Path of Virtue run. It always beats early crafting or random boosts.",
          },
        ],
      },
      {
        id: "priority-order",
        title: "Recommended Buy Order (Checklist)",
        icon: "r_icon_internal_hatchery_calm.png",
        blocks: [
          {
            type: "p",
            text: "Spread Golden Eggs across the cheapest high-impact items in your current tier rather than forcing one expensive research to max first. Check off items as you finish them (saved locally):",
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
                text: "Buy it as soon as your contracts or late eggs start hitting the cap of 17 Quantum Transporters (usually alongside Tier 2 Epic Research).",
              },
              {
                lead: "Fuel Tank Upgrades (Pro Permit):",
                text: "Upgrade once you reach Voyegger/Henerprise so you aren't prestiging every day just to fuel ships. A 10T–100T tank makes Henliner effortless.",
              },
              {
                lead: "Hold off on crafting:",
                text: "Finish core Epic Research before spending GE on artifact crafting — ships give you tons of gear for free.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "progression-roadmap",
    category: "home",
    title: "Game Progression Roadmap",
    shortTitle: "Progression Path",
    summary:
      "Answering 'What should I do next?' from Edible Egg all the way to Path of Virtue.",
    icon: "egg_rocketfuel.png",
    keywords: [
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
      "Early: Finish all starter Challenges, prestige whenever stuck, and unlock Spaceships on Rocket Fuel egg.",
      "Mid: Rush Short ships to Atreggies Henliner, join every Monday/Friday PE contract, and reach Universe egg.",
      "Late: Run Extended Henliners, grab backwards Diamond trophies (for 19 PE) + Enlightenment 1B Platinum (11 PE), and start Path of Virtue.",
      "Endgame: Complete Diamond Enlightenment (10 PE), push 50–80+ Truth Eggs in PoV, and chase key T4L artifacts.",
    ],
    sections: [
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
                text: "Follow the top-left Challenges until Trophies unlock. Prestige whenever progress crawls — don't wait days on one egg. Spend GE on Tier 1 Epic Research during 35% sales.",
              },
              {
                icon: "afx_ship_chicken_1.png",
                title: "Stage 2 · Unlocking Ships & Climbing Eggs",
                text: "At 10k SE on Rocket Fuel egg, unlock the Launch Pad and spam Short missions up the ship ladder. Join Contracts every week (free GE, boosts, and Prophecy Eggs!).",
              },
              {
                icon: "egg_universe.png",
                title: "Stage 3 · Reaching Universe & Henliner",
                text: "Use 2x Prestige Saturdays to climb through Dark Matter → AI → Nebula → Universe egg. Keep sending Shorts until you unlock Atreggies Henliner, then switch permanently to Extended Henliners.",
              },
              {
                icon: "icon_trophy_plat.png",
                title: "Stage 4 · Trophies, Platinum EnD & Path of Virtue",
                text: "Sweep Diamond trophies backwards (Universe → Edible = 19 PE!), grab Enlightenment 1B Platinum (11 PE + unlocks Path of Virtue!), and run your first 20–50 TE in Path of Virtue.",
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
    slug: "drones-gifts",
    category: "home",
    title: "Drones, Gifts & Ads",
    shortTitle: "Drones & Gifts",
    summary:
      "Regular vs. Elite drones, 4x Drone GE farming, Video Doubler, and ad settings.",
    icon: "afx_aurelian_brooch_4.png",
    keywords: [
      "drones",
      "elite drone",
      "4x drone",
      "gifts",
      "packages",
      "video doubler",
      "ads",
      "brooch",
      "medallion",
      "beak",
      "ge farming",
    ],
    tldr: [
      "On 4x Drone Reward days, equip Aurelian Brooch + Neodymium Medallion + Beak of Midas to farm thousands of free GE.",
      "Pro trick: Drone GE farming on Enlightenment Egg with 3× T3 Clarity Stones (150% effect!) gives EVEN MORE GE than normal eggs.",
      "Always keep the free 2x Video Doubler active — it doubles both cash AND your Soul Egg earnings!",
    ],
    sections: [
      {
        id: "drone-farming",
        title: "4x Drone GE Farming",
        icon: "afx_beak_of_midas_4.png",
        blocks: [
          {
            type: "p",
            text: "Normal and fast Elite drones drop either farm cash or Golden Eggs. With the right artifacts on a 4x Drone Event, tapping drones is the best free GE farm in the game:",
          },
          {
            type: "loadout-list",
            rows: [
              {
                name: "Standard Drone GE Set",
                note: "Works on any egg; tap drones while watching TV or idling.",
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
                note: "Clarity Stones stack above 100% — 3× T3 Clarity = 150% Brooch/Medallion!",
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
            tone: "bock",
            tag: "Bock Tip",
            text: "Select the Drones goal in Bock to see your exact GE/hour estimate (including 4x event toggle and Enlightenment Clarity overclocking).",
          },
        ],
      },
      {
        id: "ads-and-gifts",
        title: "Video Doubler, Gifts & Turning Ads Off",
        icon: "r_icon_video_doubler_time.png",
        blocks: [
          {
            type: "bullets",
            items: [
              {
                lead: "2x Video Doubler:",
                text: "Works everywhere (Home Farm & Contracts) and stacks with boosts. If you disable ads in Settings → Privacy & Data, you still get a 1-hour free 2x doubler with no ad — just shorter duration (or Ultra removes ads automatically).",
              },
              {
                lead: "White delivery vans & gifts:",
                text: "In Contracts, boxes and video gifts can drop Boost Tokens and Chickens! Great way to speed up token collection early in a contract.",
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
    title: "Golden Eggs, Piggy & Ultra",
    shortTitle: "GE, Piggy & Ultra",
    summary:
      "How to earn GE, when to crack the Piggy Bank, Pro Permit value, and Ultra explained.",
    icon: "icon_golden_egg.png",
    keywords: [
      "golden eggs",
      "ge",
      "piggy",
      "piggy bank",
      "crack piggy",
      "pro permit",
      "standard permit",
      "ultra",
      "f2p",
      "money",
    ],
    tldr: [
      "If you ever spend money once on Egg, Inc., the permanent Pro Permit is by far the highest-value upgrade.",
      "Let contracts and daily calendar level up your Piggy Bank into the millions before ever considering cracking it.",
      "Demoting duplicate Rare/Epic ship drops gives steady free GE — never consume shinies before demoting them.",
      "Egg, Inc. Ultra is optional; mostly useful for catching up on old Prophecy Egg contracts faster or skipping ads.",
    ],
    sections: [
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
            text: "You can reach AAA contracts, max 8★ Henliner, finish Diamond Enlightenment, and climb Path of Virtue completely F2P — you just use 2-boost combos and check in more often.",
          },
        ],
      },
      {
        id: "piggy-and-ultra",
        title: "Piggy Bank & Ultra Subscription",
        icon: "icon_piggy.png",
        blocks: [
          {
            type: "bullets",
            items: [
              {
                lead: "How Piggy overflows work:",
                text: "Normal farm upgrades stop adding to the Piggy once it hits its cap, BUT contract Piggy Fill rewards, Daily Calendar fills, and Piggy Level-ups ignore the cap and stack infinitely!",
              },
              {
                lead: "When to crack the Piggy:",
                text: "Don't crack at 50k–200k GE. Wait until contracts & calendar push it into the multi-millions (e.g., 5M–20M+ GE) so one crack covers your Epic Research and Fuel Tank.",
              },
              {
                lead: "Is Egg, Inc. Ultra worth it?",
                text: "Totally optional. Ultra gives an extra legacy PE contract every Friday (great if you're behind on old PE contracts), +25%/+40% Piggy bonus, no ads (Pro tier), and occasional exclusive events. Skip it unless you specifically want faster PE catch-up.",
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
      "Friday = 70% Common Research Sale (huge for Enlightenment & PoV Curiosity!).",
      "Saturday = 2x Prestige Soul Eggs (occasionally 3x!). Do your boosted prestige runs here.",
      "Sunday = 35% Epic Research Sale (biweekly), alternating with 30% Crafting Sale and Ship events.",
      "Egg Day (July 14, Egg, Inc.'s anniversary) has the biggest Prestige multiplier of the entire year (8x–10x+ SE!).",
    ],
    sections: [
      {
        id: "weekly-calendar",
        title: "The Weekly Rhythm",
        icon: "egg_of_prophecy.png",
        blocks: [
          {
            type: "table",
            headers: ["Day", "Typical Event", "Best Action"],
            rows: [
              [
                "Monday",
                "2x Earnings + New Seasonal Contract",
                "Join the new Monday contract early for max CS.",
              ],
              [
                "Tue–Thu",
                "4x Drones, Boost Sale, 2x Gifts, 3x Cash",
                "Farm GE on 4x Drones; buy 5-pack boosts on Boost Sale.",
              ],
              [
                "Friday",
                "70% Common Research Sale + Legacy Contract",
                "Push Wormhole Dampening on Enlightenment or Curiosity in PoV!",
              ],
              [
                "Saturday",
                "2x Prestige (occasionally 3x!)",
                "Run Preload, Multistige, or Lunarstige boosts.",
              ],
              [
                "Sunday",
                "35% Epic Research / 30% Craft / 2x Ship Cap",
                "Spend GE on Epic Research or Crafting; never pay full price.",
              ],
            ],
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
            text: "Every July 14, Egg, Inc. celebrates its anniversary with a massive 24-hour multi-event — most famously an anniversary-sized Prestige multiplier (e.g., 9x, 10x+ Soul Eggs) alongside huge earnings, drone, and fuel boosts.",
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
