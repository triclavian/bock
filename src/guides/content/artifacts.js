export const artifactsGuides = [
  {
    slug: "artifacts",
    category: "artifacts",
    title: "Sets & Legendaries",
    shortTitle: "Sets & Legendaries",
    lead: "Artifacts give your farm bonuses while equipped, and rare, epic and legendary versions have sockets for stones.",
    summary:
      "Tiers, rarities, and the five core artifact loadouts every player uses.",
    icon: "afx_quantum_metronome_4.png",
    keywords: [
      "artifacts",
      "loadouts",
      "sets",
      "tier",
      "rarity",
      "shiny",
      "rare",
      "epic",
      "legendary",
      "chalice",
      "gusset",
      "metronome",
      "compass",
      "deflector",
      "feather",
      "cube",
      "necklace",
      "ankh",
      "legendary",
      "legendaries",
      "t4l",
      "best artifacts",
      "tier list",
      "gusset",
      "chalice",
      "necklace",
      "ankh",
      "totem",
      "cube",
      "deflector",
    ],
    tldr: [
      ["Read the code", "T4L means Tier 4 Legendary. Check its sockets."],
      [
        "Sockets",
        "Common = 0 slots; Rare / Epic / Legendary add 1–3 stone slots.",
      ],
      ["Loadouts", "Swap sets by goal—never leave one static set equipped."],
    ],
    sections: [
      {
        id: "core-loadouts",
        title: "The 5 Core Loadouts",
        icon: "afx_book_of_basan_4.png",
        blocks: [
          {
            type: "p",
            text: "Think of a contract as three jobs. Earn cash to buy research, grow chickens while your Prism runs, then ship eggs until the finish. With two slots, take the two pieces that help most right now. A Chalice can come off as soon as the habs fill.",
          },
          {
            type: "loadout-list",
            rows: [
              {
                name: "Earnings & Research",
                note: "Equip the Puzzle Cube just before buying Common Research. It won’t discount habs or vehicles.",
                items: [
                  {
                    icon: "afx_demeters_necklace_4.png",
                    name: "Necklace",
                    sub: "Egg Value",
                  },
                  {
                    icon: "afx_tungsten_ankh_4.png",
                    name: "Ankh",
                    sub: "Egg Value",
                  },
                  {
                    icon: "afx_puzzle_cube_4.png",
                    name: "Puzzle Cube",
                    sub: "-Research Cost",
                  },
                  {
                    icon: "afx_vial_martian_dust_4.png",
                    name: "Vial / Totem",
                    sub: "Active / Away",
                  },
                ],
              },
              {
                name: "Population Growth (IHR)",
                note: "Equip during Tachyon Prisms and close the app for 3x Calm.",
                items: [
                  {
                    icon: "afx_the_chalice_4.png",
                    name: "The Chalice",
                    sub: "+IHR",
                  },
                  {
                    icon: "afx_dilithium_monocle_4.png",
                    name: "Monocle",
                    sub: "+Boost Power",
                  },
                  {
                    icon: "afx_ornate_gusset_4.png",
                    name: "Gusset",
                    sub: "+Hab Space",
                  },
                  {
                    icon: "afx_life_stone_4.png",
                    name: "Life Stones",
                    sub: "In open slots",
                  },
                ],
              },
              {
                name: "Contract Delivery",
                note: "Always include a Tachyon Deflector in co-ops!",
                items: [
                  {
                    icon: "afx_quantum_metronome_4.png",
                    name: "Metronome",
                    sub: "+Laying",
                  },
                  {
                    icon: "afx_interstellar_compass_4.png",
                    name: "Compass",
                    sub: "+Shipping",
                  },
                  {
                    icon: "afx_ornate_gusset_4.png",
                    name: "Gusset",
                    sub: "+Chickens",
                  },
                  {
                    icon: "afx_tachyon_deflector_4.png",
                    name: "Deflector",
                    sub: "+Team Laying",
                  },
                ],
              },
              {
                name: "Prestige (Soul Eggs)",
                note: "Swap Vial/Book for Lunar Totem + Lunar Stones if Lunarstiging.",
                items: [
                  {
                    icon: "afx_phoenix_feather_4.png",
                    name: "Feather",
                    sub: "+SE Gain",
                  },
                  {
                    icon: "afx_demeters_necklace_4.png",
                    name: "Necklace",
                    sub: "+Earnings",
                  },
                  {
                    icon: "afx_tungsten_ankh_4.png",
                    name: "Ankh",
                    sub: "+Earnings",
                  },
                  {
                    icon: "afx_book_of_basan_4.png",
                    name: "Book / Vial",
                    sub: "+PE / RCB",
                  },
                ],
              },
              {
                name: "4x Drone GE Farming",
                note: "Use Clarity Stones on Enlightenment for >100% overclock!",
                items: [
                  {
                    icon: "afx_aurelian_brooch_4.png",
                    name: "Brooch",
                    sub: "+Drone Value",
                  },
                  {
                    icon: "afx_neo_medallion_4.png",
                    name: "Medallion",
                    sub: "+Frequency",
                  },
                  {
                    icon: "afx_beak_of_midas_4.png",
                    name: "Beak of Midas",
                    sub: "+GE Chance",
                  },
                ],
              },
            ],
          },
          {
            type: "callout",
            tone: "bock",
            tag: "Bock Tip",
            text: "Select your farm and goal in Bock to compare the gear you own. Check the gain before paying to move stones. A lower-tier shiny with useful sockets can beat a higher-tier common.",
          },
        ],
      },
      {
        id: "legendary-tiers",
        title: "Most Impactful Legendaries",
        icon: "afx_the_chalice_4.png",
        blocks: [
          {
            type: "icon-grid",
            items: [
              {
                icon: "afx_ornate_gusset_4.png",
                title: "T4L Gusset (+25%, 3 slots)",
                badge: "S-Tier",
                tone: "gold",
                text: "With three T3 Clarity Stones and other hab research maxed, you can fit 10B on Enlightenment without Wormhole Dampening.",
              },
              {
                icon: "afx_quantum_metronome_4.png",
                title: "T4L Metronome & Compass",
                badge: "S-Tier",
                tone: "gold",
                text: "The contract delivery power couple—huge laying/shipping plus stone slots.",
              },
              {
                icon: "afx_the_chalice_4.png",
                title: "T4L Chalice (+40%, 3 slots)",
                badge: "S-Tier",
                tone: "gold",
                text: "Cuts Diamond Enlightenment time way down and rockets contract hab-fill speed.",
              },
              {
                icon: "afx_lunar_totem_4.png",
                title: "T4L Lunar Totem (200x, 3 slots)",
                badge: "A-Tier",
                tone: "green",
                text: "Drops fairly often from ExLiners—unlocks effortless Lunarstige and easy EnD cash.",
              },
              {
                icon: "afx_demeters_necklace_4.png",
                title: "T4L Necklace & T3L/T4L Ankh",
                badge: "A-Tier",
                tone: "green",
                text: "Frequent ship Legendaries that anchor Prestige, Earnings, Dilithium, and IHR sets.",
              },
              {
                icon: "afx_tachyon_deflector_4.png",
                title: "T4L Tachyon Deflector",
                badge: "Unicorn!",
                text: "The rarest dream craft in Egg, Inc.—huge co-op team buff + 2 stone slots.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "stones",
    category: "artifacts",
    title: "Stones & Socketing Guide",
    shortTitle: "Stones Guide",
    lead: "Stones add bonuses to socketed artifacts, letting you tune a set for a specific job.",
    summary:
      "Every stone explained in one line, how stacking works, and saving GE on stone swaps.",
    icon: "afx_tachyon_stone_4.png",
    keywords: [
      "stones",
      "socketing",
      "tachyon stone",
      "quantum stone",
      "life stone",
      "dilithium stone",
      "clarity stone",
      "lunar stone",
      "prophecy stone",
      "soul stone",
      "terra stone",
      "shell stone",
    ],
    tldr: [
      ["Boosts", "Use Dilithium for longer timers and Life for faster growth."],
      ["Contracts", "Balance Tachyon (laying) with Quantum (shipping)."],
      [
        "Save GE",
        "Keep separate stone sets on spare shiny gear instead of re-socketing.",
      ],
    ],
    sections: [
      {
        id: "all-stones",
        title: "Every Stone in One Glance",
        icon: "afx_prophecy_stone_4.png",
        blocks: [
          {
            type: "p",
            text: "Dilithium sets the timer when you start a boost. Life Stones work while you wear them. For a hatchery run, start the Prism in Dilithium gear, then switch to Life Stones before going offline. Putting Dilithium on halfway through won’t extend a running boost.",
          },
          {
            type: "icon-grid",
            items: [
              {
                icon: "afx_tachyon_stone_4.png",
                title: "Tachyon Stone",
                badge: "Contracts",
                text: "+2%/4%/5% egg laying rate. Use when shipping exceeds laying.",
              },
              {
                icon: "afx_quantum_stone_4.png",
                title: "Quantum Stone",
                badge: "Contracts",
                text: "+2%/4%/5% shipping rate. Use when your trucks are maxed out.",
              },
              {
                icon: "afx_life_stone_4.png",
                title: "Life Stone",
                badge: "Growth",
                text: "+2%/3%/4% Internal Hatchery Rate. Put in your IHR/Chalice set.",
              },
              {
                icon: "afx_dilithium_stone_4.png",
                title: "Dilithium Stone",
                badge: "Boost Timer",
                text: "+3%/6%/8% boost duration. Put in 4 spare shinies and swap after activating!",
              },
              {
                icon: "afx_clarity_stone_4.png",
                title: "Clarity Stone",
                badge: "Enlightenment",
                text: "25%/50%/100% artifact effectiveness on Enlightenment (adds past 100%!).",
              },
              {
                icon: "afx_lunar_stone_4.png",
                title: "Lunar Stone",
                badge: "Offline / AFK",
                text: "+20%/30%/40% away earnings. Essential for Lunarstige & PoV.",
              },
              {
                icon: "afx_prophecy_stone_4.png",
                title: "Prophecy Stone",
                badge: "Late Prestige",
                tone: "gold",
                text: "+0.05%/0.1%/0.15% PE bonus. Best prestige stone once you have high PE!",
              },
              {
                icon: "afx_soul_stone_4.png",
                title: "Soul Stone",
                badge: "Mid Prestige",
                text: "+10%/15%/25% SE bonus. Good prestige stone before high PE.",
              },
              {
                icon: "afx_terra_stone_4.png",
                title: "Terra & Shell",
                badge: "Early Prestige",
                text: "Terra boosts max RCB (+100x at T4); Shell boosts egg value (+10% at T4).",
              },
            ],
          },
          {
            type: "callout",
            tone: "tip",
            tag: "Save Socketing GE",
            text: "Keep spare shiny gear for Dilithium, Life, Lunar, and contract sets so you aren't paying GE to swap stones every week.",
          },
        ],
      },
    ],
  },
  {
    slug: "crafting",
    category: "artifacts",
    title: "Crafting & Cleanup",
    shortTitle: "Crafting & Cleanup",
    lead: "Crafting combines lower-tier artifacts and ingredients into stronger gear for Golden Eggs.",
    summary:
      "Wait for 2–3★ Henliners, craft on 30% Sales, and focus on crafts that don't drop easily.",
    icon: "afx_gold_meteorite_3.png",
    keywords: [
      "crafting",
      "craft",
      "when to craft",
      "what to craft",
      "30% sale",
      "crafting sale",
      "crafting level",
      "henliner",
      "gusset",
      "metronome",
      "compass",
      "book",
      "feather",
      "deflector",
      "demote",
      "consume",
      "scrap",
      "salvage",
      "cleanup",
      "ingredients",
      "meteorite",
      "geode",
      "titanium",
      "piggy",
      "fragments",
    ],
    sequential: true,
    tldr: [
      ["Wait", "Reach 2–3★ Henliner before doing major crafts."],
      [
        "Check drops",
        "Extended missions supply most T3s and common T4s for free.",
      ],
      ["Craft", "Only craft during the Sunday 30% Crafting Sale."],
    ],
    sections: [
      {
        id: "when-to-craft",
        title: "Why Waiting Saves Millions of GE",
        icon: "afx_ship_atreggies.png",
        blocks: [
          {
            type: "p",
            text: "Spend GE on Epic Research, Hyperloop, and fuel storage first. Extended Henliners supply most T3s and common T4s for free.",
          },
          {
            type: "p",
            text: "Count what the recipe will leave you. If a craft takes your only good Gusset or the last ingredient for a more important upgrade, wait for a spare. Check whether the common result would improve your set even if you never roll a shiny.",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Crafting Level & Shiny Odds:",
                text: "Crafting XP raises your odds of shiny gear. Cheap T3 and T4 stones help you level up early.",
              },
              {
                lead: "Never craft off-sale:",
                text: "Waiting for the Sunday 30% Crafting Sale stretches your Golden Eggs by 43%.",
              },
            ],
          },
        ],
      },
      {
        id: "first-crafts",
        title: "Best Items to Craft Once Ready",
        icon: "afx_ornate_gusset_4.png",
        blocks: [
          {
            type: "icon-grid",
            items: [
              {
                icon: "afx_ornate_gusset_4.png",
                title: "T4 Gusset (T4E / T4L)",
                badge: "Top Priority",
                tone: "green",
                text: "Huge for both Contracts and Diamond Enlightenment—rarely drops shiny from ships.",
              },
              {
                icon: "afx_quantum_metronome_4.png",
                title: "T4 Metronome & Compass",
                badge: "Contracts",
                text: "Shiny T4 Metronomes and Compasses dramatically raise contract delivery.",
              },
              {
                icon: "afx_phoenix_feather_4.png",
                title: "T4 Feather (Rare/Leg)",
                badge: "Prestige",
                text: "Craft T4 Feather once you have spare T3 Books; shiny Feather is huge for SE.",
              },
              {
                icon: "afx_book_of_basan_4.png",
                title: "T4 Book & T4 Deflector",
                badge: "Late Game",
                tone: "gold",
                text: "Expensive Book-hungry crafts—save these for after your core contract/EnD gear is solid.",
              },
            ],
          },
          {
            type: "callout",
            tone: "bock",
            tag: "Bock Tip",
            text: "Toggle 'Crafting Sale (-30%)' in Bock's Inventory panel to see exact craft prices and how many copies your current ingredients can build.",
          },
        ],
      },
      {
        id: "never-consume",
        title: "Keep vs. Safe to Scrap",
        icon: "afx_gold_meteorite_3.png",
        blocks: [
          {
            type: "p",
            text: "Demoting removes rarity and leaves a common copy you can still craft with. Consuming breaks the item down. Set aside the pieces you use in other loadouts before doing either.",
          },
          {
            type: "table",
            headers: ["Item", "Action", "Why"],
            rows: [
              [
                "Gold Meteorites, Geodes, Solar Titanium",
                "NEVER consume!",
                "Your real crafting bottleneck forever.",
              ],
              [
                "T3 Books of Basan & T3 Deflectors",
                "Keep all",
                "Needed in huge stacks to craft T4 Book, Feather, and Deflector.",
              ],
              [
                "Duplicate Rares / Epics (unused)",
                "DEMOTE first",
                "Pays direct Golden Eggs into your wallet (keep 4–8 for stone sets!).",
              ],
              [
                "Low-tier Common clutter (T1–T2)",
                "Consume if lagging",
                "Consuming stone fragments & junk adds GE to your Piggy Bank.",
              ],
            ],
          },
          {
            type: "callout",
            tone: "warn",
            tag: "Hold to Mass-Demote",
            text: "When you have 4+ identical Rare or Epic artifacts, tap the recycle icon and HOLD the red '−' button to mass-demote half or all of them in one click!",
          },
        ],
      },
    ],
  },
  {
    slug: "colleggtibles",
    category: "artifacts",
    title: "Colleggtibles (Custom Eggs)",
    shortTitle: "Colleggtibles",
    lead: "Colleggtibles are permanent bonuses earned by reaching population milestones on special contract eggs.",
    summary:
      "Permanent global farm buffs earned by reaching 10B population on special contract eggs.",
    icon: "egg_carbonfiber.png",
    keywords: [
      "colleggtibles",
      "custom eggs",
      "chocolate",
      "wood",
      "carbon fiber",
      "silicon",
      "pegg",
      "copper",
      "waterballoon",
      "ice",
      "easter",
      "pumpkin",
      "firework",
      "gatoregg",
      "lithium",
      "flame retardant",
    ],
    tldr: [
      ["Where", "Look for custom seasonal eggs in weekly contracts."],
      ["Milestones", "Buffs step up at 10M, 100M, 1B, and 10B chickens."],
      ["Goal", "Push to 10B chickens once to lock in the max permanent bonus."],
    ],
    sections: [
      {
        id: "key-colleggtibles",
        title: "High-Value Permanent Buffs to Watch For",
        icon: "egg_pegg.png",
        blocks: [
          {
            type: "p",
            text: "These bonuses apply permanently on Home Farms, Contracts, Enlightenment, and Path of Virtue:",
          },
          {
            type: "icon-grid",
            items: [
              {
                icon: "egg_chocolate.png",
                title: "Chocolate & Wood",
                badge: "3x & 2x Away!",
                tone: "gold",
                text: "Up to 6x combined permanent Away Earnings—massive for Lunarstige & PoV!",
              },
              {
                icon: "egg_pegg.png",
                title: "P.E.G.G.",
                badge: "+5% Hab Space",
                tone: "green",
                text: "Permanent extra habitat capacity everywhere (including EnD & Contracts!).",
              },
              {
                icon: "egg_carbonfiber.png",
                title: "Carbon Fiber & Pumpkin",
                badge: "+5% Shipping each",
                text: "Permanent extra shipping capacity for contracts and PoV.",
              },
              {
                icon: "egg_silicon.png",
                title: "Silicon & Gatoregg",
                badge: "+5% Laying each",
                text: "Permanent extra egg laying rate everywhere.",
              },
              {
                icon: "egg_easter.png",
                title: "Easter",
                badge: "+5% IHR",
                text: "Permanent extra Internal Hatchery Rate.",
              },
              {
                icon: "egg_ice.png",
                title: "Ice & Waterballoon",
                badge: "-5% Research Cost each",
                text: "Permanent research discounts—huge in PoV and Enlightenment.",
              },
            ],
          },
          {
            type: "callout",
            tone: "tip",
            tag: "Don't Miss 10B!",
            text: "Check your own population early, especially in a fast co-op. A teammate reaching 10B won’t earn your bonus. If you only reach 1B, you keep that tier and can try for 10B when the egg returns. Two separate 5B farms won’t add up to 10B.",
          },
        ],
      },
    ],
  },
];
