export const contractGuides = [
  {
    slug: "contracts-basics",
    category: "contracts",
    title: "Contracts Quickstart Playbook",
    shortTitle: "Contracts Quickstart",
    summary:
      "The 5-step recipe for every contract: free 10x prisms, Soul Mirror, max habs, Deflector, and check-in.",
    icon: "egg_chocolate.png",
    keywords: [
      "contracts",
      "co-op",
      "coop",
      "10x prism",
      "free boost",
      "soul mirror",
      "tokens",
      "check in",
      "deflector",
      "tachyon",
      "ship in a bottle",
      "silos",
    ],
    tldr: [
      "Start every contract by popping free 10x Tachyon Prisms (0 tokens!) immediately while building your farm.",
      "Once you have tokens, pop a Soul Mirror to copy the top EB player in your co-op and max out common research.",
      "Boost your population to full habs (CLOSE the app for 3x Calm!), then switch to Delivery set + Tachyon Deflector.",
      "You MUST check in to sync your offline egg production — especially before the contract finishes!",
    ],
    sections: [
      {
        id: "opening-playbook",
        title: "The 5-Step Contract Playbook",
        icon: "b_icon_tachyon_prism_blue.png",
        blocks: [
          {
            type: "steps",
            items: [
              {
                icon: "egg_pegg.png",
                title: "1. Join an active co-op & build up",
                text: "Skip public auto-join! Grab a co-op code from Discord or r/EggsIncCoOp so everyone actually plays and finishes fast. Upgrade habs, vehicles, and research as far as you can.",
              },
              {
                icon: "b_icon_tachyon_prism_blue.png",
                title: "2. Pop free 10x Tachyon Prisms (0 tokens)",
                text: "Large Tachyon Prisms (10x · 4h) cost zero boost tokens! Stack 5 (or 2 on Standard Permit) right away so your population grows while you wait for tokens.",
              },
              {
                icon: "b_icon_soul_mirror_blue.png",
                title: "3. Pop a Soul Mirror to finish research",
                text: "Soul Mirror copies the highest Earnings Bonus in your co-op (often millions of times higher!). Equip Necklace + Ankh + Puzzle Cube, pop a 10m Soul Mirror, and buy out research, habs, and Hyperloop trains.",
              },
              {
                icon: "b_icon_tachyon_prism_orange_big.png",
                title: "4. Fill your habs & close the app",
                text: "Equip Dilithium Set → pop your growth combo (e.g. 1000x Prism + 10x Beacon) → immediately swap to Chalice + Monocle + Gusset + Life Stones → CLOSE the app so Internal Hatchery Calm triples your growth!",
              },
              {
                icon: "afx_tachyon_deflector_4.png",
                title: "5. Equip Delivery set + Tachyon Deflector & check in",
                text: "Once habs are full, wear Metronome + Compass + Gusset + Tachyon Deflector. Send chicken runs to teammates and check in before silos empty and at the finish!",
              },
            ],
          },
        ],
      },
      {
        id: "contract-boost-combos",
        title: "Population Boost Combos",
        icon: "b_icon_boost_beacon_purple.png",
        blocks: [
          { type: "boost-combos", group: "contract" },
          {
            type: "callout",
            tone: "bock",
            tag: "Bock Tip",
            text: "Open Bock's Chicken Growth Planner on any active contract to find the cheapest token combo that fills your exact habs.",
          },
        ],
      },
    ],
  },
  {
    slug: "coop-etiquette",
    category: "contracts",
    title: "Finding Good Co-ops & Etiquette",
    shortTitle: "Co-op Etiquette",
    summary:
      "Where to find reliable co-ops, and the simple unwritten rules teammates love.",
    icon: "afx_ship_in_a_bottle_4.png",
    keywords: [
      "co-op",
      "coop",
      "discord",
      "reddit",
      "cluckingham",
      "auto join",
      "public",
      "etiquette",
      "chicken runs",
      "token spam",
      "kick",
    ],
    tldr: [
      "Never use public auto-join — find co-ops on the Egg, Inc. Discord, Cluckingham Palace Discord, or r/EggsIncCoOp.",
      "Always equip your best Tachyon Deflector once boosted (and Ship in a Bottle early while folks build up).",
      "Send Chicken Runs whenever the green button lights up — it's free population for teammates and boosts your Teamwork score!",
      "Don't spam unwanted tokens at teammates who already have full habs!",
    ],
    sections: [
      {
        id: "where-to-find-coops",
        title: "Where to Find Great Co-ops",
        icon: "egg_easter.png",
        blocks: [
          {
            type: "bullets",
            items: [
              {
                lead: "r/EggsIncCoOp (Reddit):",
                text: "Super easy — look for fresh co-op codes in your grade (C, B, A, AA, AAA). Read the post's rules (usually just 'boost + wear a Deflector').",
              },
              {
                lead: "Egg, Inc. Discord & Cluckingham Palace:",
                text: "Best for ultra-fast AAA finishes and high seasonal Contract Scores. Cluckingham Palace even auto-assigns balanced co-ops with a bot so you never have to hunt!",
              },
              {
                lead: "Why public auto-join hurts:",
                text: "Public co-ops are full of AFK players who never boost or check in, dragging out finish times and tanking your Contract Score.",
              },
            ],
          },
        ],
      },
      {
        id: "good-teammate-rules",
        title: "Simple Co-op Etiquette",
        icon: "b_icon_token.png",
        blocks: [
          {
            type: "bullets",
            items: [
              {
                lead: "Keep a Tachyon Deflector on:",
                text: "Even a modest Deflector boosts the ENTIRE co-op's egg laying rate — teammates check this first!",
              },
              {
                lead: "Send Chicken Runs:",
                text: "Tap the green chicken-run button in the co-op roster whenever it's available (every 3 hours per teammate). Free chickens for them + Teamwork points for you!",
              },
              {
                lead: "No token spamming:",
                text: "Sending boost tokens NO LONGER adds Teamwork score, and spamming 1 token at a time spams notifications. Only send tokens if someone hasn't boosted yet or asks for them.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "contracts-score",
    category: "contracts",
    title: "Contract Score (CS) & Climbing to AAA",
    shortTitle: "Score & AAA",
    summary:
      "Why finish time dominates Contract Score, how Teamwork works, and climbing grades.",
    icon: "afx_tachyon_deflector_4.png",
    keywords: [
      "contract score",
      "cs",
      "grades",
      "aaa",
      "aa",
      "finish time",
      "teamwork",
      "deflector",
      "ship in a bottle",
      "chicken runs",
      "seasonal",
      "replay",
    ],
    tldr: [
      "Co-op finish time is by far the #1 driver of Contract Score (CS) — finishing fast matters more than anything else.",
      "Boost Teamwork by wearing a Tachyon Deflector (and Ship in a Bottle early) + sending Chicken Runs.",
      "Sending boost tokens no longer gives Teamwork points — don't waste time token-swapping.",
      "Grades (C → B → A → AA → AAA) depend on recent Contract Scores + your Earnings Bonus.",
    ],
    sections: [
      {
        id: "cs-pillars",
        title: "The 3 Pillars of Contract Score",
        icon: "egg_of_prophecy.png",
        blocks: [
          {
            type: "icon-grid",
            items: [
              {
                icon: "b_icon_tachyon_prism_orange_big.png",
                title: "1. Finish Time",
                badge: "Biggest Weight!",
                tone: "green",
                text: "Finishing in 12 hours instead of 3 days massively boosts CS for the whole team. Join active co-ops and boost early!",
              },
              {
                icon: "afx_tachyon_deflector_4.png",
                title: "2. Teamwork",
                badge: "Deflector + Runs",
                text: "Wear your best Tachyon Deflector (and SIAB while building), plus send Chicken Runs to teammates.",
              },
              {
                icon: "afx_quantum_metronome_4.png",
                title: "3. Contribution Share",
                badge: "Pull Your Weight",
                text: "Ship at least your fair share (Goal ÷ players) so you get full credit and zero low-contribution penalty.",
              },
            ],
          },
        ],
      },
      {
        id: "grades-and-seasons",
        title: "Climbing Grades & Seasonal PE",
        icon: "icon_trophy_diamond.png",
        blocks: [
          {
            type: "bullets",
            items: [
              {
                lead: "How promotions work:",
                text: "Complete contracts quickly with solid CS and keep raising your EB via Saturday prestiges. Higher grades (AA / AAA) give far bigger GE, Artifact, and PE rewards.",
              },
              {
                lead: "Seasonal Prophecy Egg:",
                text: "New Monday contracts count toward the quarterly Seasonal CS ladder. Running Monday contracts in decent co-ops comfortably earns the Seasonal PE without needing hardcore speedruns.",
              },
              {
                lead: "Can you replay for better CS?",
                text: "Yes! If a co-op finished slowly, you can replay a completed contract 'for points only' to raise your Seasonal CS (though you only claim the 3 milestone rewards once).",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "contract-checkins",
    category: "contracts",
    title: "Check-Ins, Silos & Yellow Scrolls",
    shortTitle: "Check-Ins & Silos",
    summary:
      "Why you MUST open the farm to lock in egg production, and how the end-of-contract window works.",
    icon: "r_icon_silo_capacity.png",
    keywords: [
      "check in",
      "checkin",
      "sync",
      "silos",
      "yellow scroll",
      "green scroll",
      "offline",
      "banked eggs",
      "zzz",
      "leech",
    ],
    tldr: [
      "Your offline eggs are NOT added to the co-op total until you actually open the contract farm!",
      "Check in before your silos empty (every ~6h on Standard Permit, ~24h on Pro Permit) so production never stops.",
      "When the co-op finishes, open the app during the 12-hour yellow scroll window to lock in your final eggs and receive your Contract Score.",
    ],
    sections: [
      {
        id: "why-checkins-matter",
        title: "How Offline Syncing Works",
        icon: "r_icon_silo_capacity.png",
        blocks: [
          {
            type: "callout",
            tone: "warn",
            tag: "Crucial Rule",
            text: "Egg, Inc. calculates your offline egg production on your phone, NOT on the server. Until you open the contract farm, the server still shows your old total!",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Mid-contract check-ins:",
                text: "Open the contract at least once before your silos run out. If you stay offline past 24 hours, teammates see a 'Zzz' sleep icon and can kick you.",
              },
              {
                lead: "The Yellow Scroll (Finish Window):",
                text: "Once the co-op's synced eggs cross the final goal, a 12-hour reporting window starts so offline players can check in and upload their banked eggs. Checking in promptly ensures the exact fastest finish time locks in for everyone!",
              },
              {
                lead: "Bock shows your true finish time:",
                text: "Bock estimates the real finish time including everyone's offline banked eggs so you know exactly when to check in.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "contract-delivery",
    category: "contracts",
    title: "Deflector, SIAB & Balancing Delivery",
    shortTitle: "Delivery & Deflectors",
    summary:
      "How to balance Egg Laying vs. Shipping and why Tachyon Deflectors are mandatory in co-ops.",
    icon: "afx_interstellar_compass_4.png",
    keywords: [
      "deflector",
      "tachyon deflector",
      "siab",
      "ship in a bottle",
      "laying",
      "shipping",
      "balance",
      "tachyon stone",
      "quantum stone",
      "metronome",
      "compass",
    ],
    tldr: [
      "Always wear a Tachyon Deflector in co-ops — boosting 4–20 teammates' laying rate adds far more total eggs than a small personal artifact!",
      "Your true contract output is the LOWER of your Egg Laying Rate and your Shipping Capacity.",
      "Use Tachyon Stones when shipping > laying, and Quantum Stones when laying > shipping (Bock calculates the exact mix automatically!).",
    ],
    sections: [
      {
        id: "balancing-laying-shipping",
        title: "Laying vs. Shipping Balance",
        icon: "afx_quantum_metronome_4.png",
        blocks: [
          {
            type: "p",
            text: "In a big co-op where everyone wears Tachyon Deflectors, your egg laying rate often jumps past what 17 Hyperloop trains can haul. Once your shipping bar turns red, extra laying rate does NOTHING — you need Shipping!",
          },
          {
            type: "icon-grid",
            items: [
              {
                icon: "afx_tachyon_stone_4.png",
                title: "Shipping > Laying?",
                badge: "Need Laying",
                text: "Equip Quantum Metronome + socket Tachyon Stones until laying catches up to your trains.",
              },
              {
                icon: "afx_quantum_stone_4.png",
                title: "Laying > Shipping?",
                badge: "Need Shipping",
                text: "Equip Interstellar Compass + swap Tachyon Stones for Quantum Stones until your trains can haul every egg!",
              },
              {
                icon: "afx_tachyon_deflector_4.png",
                title: "Tachyon Deflector",
                badge: "Always On!",
                tone: "green",
                text: "Boosts every teammate's laying rate (+5% to +20%+) AND boosts your Teamwork Contract Score.",
              },
              {
                icon: "afx_ship_in_a_bottle_4.png",
                title: "Ship in a Bottle (SIAB)",
                badge: "Early Co-op",
                text: "Boosts teammates' earnings while everyone is still buying research (and adds Teamwork points early in the contract).",
              },
            ],
          },
          {
            type: "callout",
            tone: "bock",
            tag: "Bock Tip",
            text: "Load your contract in Bock with 'Require Deflector' checked — it automatically balances your exact Metronome, Compass, Gusset, Tachyon Stones, and Quantum Stones for max q/hr delivery!",
          },
        ],
      },
    ],
  },
];
