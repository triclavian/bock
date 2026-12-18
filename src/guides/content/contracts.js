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
    sequential: true,
    tldr: [
      ["Build", "Start free 10× prisms. Mirror the top earner for research."],
      ["Fill", "Boost offline, then equip delivery gear and a Deflector."],
      ["Sync", "Open the farm before the contract finishes."],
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
                text: "Get a co-op code from Discord or r/EggsIncCoOp to find teammates with similar goals.",
              },
              {
                icon: "b_icon_tachyon_prism_blue.png",
                title: "2. Pop free 10x Tachyon Prisms (0 tokens)",
                text: "Large Tachyon Prisms (10x · 4h) cost zero boost tokens! Stack 5 (or 2 on Standard Permit) right away so your population grows while you wait for tokens.",
              },
              {
                icon: "b_icon_soul_mirror_blue.png",
                title: "3. Pop a Soul Mirror to finish research",
                text: "Wear Necklace, Ankh and Cube. Use a 10-minute Soul Mirror to copy the top EB and buy research, habs and trains.",
              },
              {
                icon: "b_icon_tachyon_prism_orange_big.png",
                title: "4. Fill your habs & close the app",
                text: "Start a 1000× Prism and 10× Beacon in Dilithium gear. Swap to Chalice, Monocle, Gusset and Life Stones. Close the app for Calm.",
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
      ["Join", "Find an organized co-op before starting."],
      ["Help", "Equip a Deflector and send free Chicken Runs."],
      ["Tokens", "Ask before sending spare tokens."],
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
                text: "Tokens give no Teamwork points. Send them when requested and avoid repeated notifications.",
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
      ["Speed", "Finishing quickly matters most for score."],
      ["Teamwork", "Use a Deflector and send Chicken Runs."],
      ["Grades", "Improve recent scores and Earnings Bonus to reach AAA."],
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
                text: "Play new Monday contracts each quarter to earn the seasonal Prophecy Egg.",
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
      ["Sync", "Open the contract farm to credit offline eggs."],
      ["Refill", "Check in before silos empty to keep production going."],
      ["Finish", "Return during the 12-hour yellow scroll window."],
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
                text: "Once synced eggs meet the goal, everyone has 12 hours to report offline eggs. Check in promptly to record the fastest finish.",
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
      ["Team gear", "Equip a Tachyon Deflector to boost teammates."],
      ["Laying slower?", "Add Tachyon Stones."],
      ["Shipping slower?", "Add Quantum Stones."],
    ],
    sections: [
      {
        id: "balancing-laying-shipping",
        title: "Laying vs. Shipping Balance",
        icon: "afx_quantum_metronome_4.png",
        blocks: [
          {
            type: "p",
            text: "Teammates’ Deflectors can push laying above shipping capacity. A red shipping bar means you need more transport.",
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
            text: "Select Require Deflector in Bock to find the best stone mix for your co-op.",
          },
        ],
      },
    ],
  },
];
