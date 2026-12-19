export const contractGuides = [
  {
    slug: "contracts-basics",
    category: "contracts",
    title: "Contracts Quickstart Playbook",
    shortTitle: "Contracts Quickstart",
    lead: "A contract gives your co-op a deadline to deliver enough eggs for shared rewards.",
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
      [
        "Build",
        "Start 10× Prisms for zero tokens. Mirror a higher EB for research.",
      ],
      [
        "Fill",
        "Boost habs offline, then equip Delivery gear + a Tachyon Deflector.",
      ],
      ["Sync", "Open the contract farm before silos empty and at the finish."],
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
                text: "Grab a co-op code from Discord or r/EggsIncCoOp to find teammates who boost and wear Deflectors.",
              },
              {
                icon: "b_icon_tachyon_prism_blue.png",
                title: "2. Pop free 10x Tachyon Prisms (0 tokens)",
                text: "Large Tachyon Prisms (10× for 4h) cost zero tokens but still use a Prism from your inventory. Stack 5 (or 2 on Standard Permit) right away so population grows while you collect tokens.",
              },
              {
                icon: "b_icon_soul_mirror_blue.png",
                title: "3. Pop a Soul Mirror to finish research",
                text: "Wear Necklace, Ankh, and Cube. A 10-minute Soul Mirror copies the highest EB in your co-op (note: Boost Beacons don't multiply Soul Mirrors) so you can max research, habs, and trains.",
              },
              {
                icon: "b_icon_tachyon_prism_orange_big.png",
                title: "4. Fill your habs & close the app",
                text: "Start a 1000× Prism + 10× Beacon in Dilithium gear → swap to Chalice, Monocle, Gusset, and Life Stones → CLOSE the app so Internal Hatchery Calm runs 3×!",
              },
              {
                icon: "afx_tachyon_deflector_4.png",
                title: "5. Equip Delivery set + Tachyon Deflector & check in",
                text: "Once habs are full, wear Metronome + Compass + Gusset + Tachyon Deflector. Send chicken runs to teammates and check in before silos empty and at the finish!",
              },
            ],
          },
          {
            type: "p",
            text: "Check the Soul Mirror multiplier before you spend a token. At 1× you already match the highest EB in the co-op. If a stronger player joins later, check again. For a big multiplier, build some population first so ten minutes of higher egg value buys more research.",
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
    title: "Co-ops & Check-ins",
    shortTitle: "Co-ops & Check-ins",
    lead: "Your co-op sees your offline deliveries when you reopen the contract farm and sync.",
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
      ["Join", "Find an organized co-op on Discord or Reddit before starting."],
      ["Help", "Keep a Tachyon Deflector on and send free Chicken Runs."],
      [
        "Tokens",
        "Ask before sending spare tokens—token spam annoys teammates.",
      ],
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
                text: "Super easy—look for fresh co-op codes in your grade (C, B, A, AA, AAA) and follow the post's rules.",
              },
              {
                lead: "Egg, Inc. Discord & Cluckingham Palace:",
                text: "Best for ultra-fast AAA finishes and high seasonal Contract Scores. Cluckingham Palace auto-assigns balanced co-ops with a bot.",
              },
              {
                lead: "Why public auto-join hurts:",
                text: "Public groups vary. If you’re aiming for a fast finish, look for a group that agrees on a boost time and check-in schedule before you join.",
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
                text: "Even a modest Deflector boosts the ENTIRE co-op's egg laying rate—teammates check this first!",
              },
              {
                lead: "Send Chicken Runs:",
                text: "Tap the green chicken-run button in the co-op roster every 3 hours per teammate. Pick teammates with open hab space so the new chickens have room.",
              },
              {
                lead: "No token spamming:",
                text: "Unrequested tokens don't help your Teamwork score—only send tokens when someone asks.",
              },
            ],
          },
          {
            type: "p",
            text: "If you need tokens, say how many and what you’ll use them for. “Two more for my Prism” tells teammates when a gift would help. Let them know once you’re set so the next player gets a turn.",
          },
        ],
      },
      {
        id: "why-checkins-matter",
        title: "How Offline Syncing Works",
        icon: "r_icon_silo_capacity.png",
        blocks: [
          { type: "diagram", name: "sync" },
          {
            type: "callout",
            tone: "warn",
            tag: "Crucial Rule",
            text: "Your offline eggs stay on your device until you open the contract farm. Checking in uploads them to the co-op total!",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Mid-contract check-ins:",
                text: "Check your silo timer separately from the 24-hour inactivity limit. With maxed Silo Capacity, two silos last 6 hours and ten last 30 hours. Staying offline past 24 hours puts a 'Zzz' sleep icon next to your name and lets teammates kick you.",
              },
              {
                lead: "The Yellow Scroll (Finish Window):",
                text: "Once synced eggs cross the final goal, everyone gets 12 hours to check in and lock in their banked eggs. Check in quickly to secure the fastest finish time.",
              },
              {
                lead: "How to read Bock’s estimate:",
                text: "Bock projects offline deliveries. If the estimate says you’ve finished but the game still shows a gap, open the contract farm and ask teammates to check in. A projection can be high if someone ran out of silo time.",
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
    lead: "Your Contract Score (CS) reflects completion time, egg deliveries and teamwork, and helps determine your grade.",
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
      [
        "Speed",
        "Finishing quickly is by far the biggest part of Contract Score.",
      ],
      ["Teamwork", "Wear a Deflector (and early SIAB) and send Chicken Runs."],
      ["Grades", "Raise recent CS and Earnings Bonus to promote to AAA."],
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
                text: "Use the goal divided by team size as a rough target. Start shipping early to keep up.",
              },
            ],
          },
          {
            type: "p",
            text: "In a five-player co-op with a 100q goal, an even split is 20q each. Use that as a pace check. If a teammate boosts early and ships half the goal, keep helping the team finish quickly. Waiting to even out the totals costs everyone time.",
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
                text: "Complete contracts quickly with solid CS and keep raising your EB via Saturday prestiges. Higher grades (AA / AAA) pay much bigger rewards.",
              },
              {
                lead: "Seasonal Prophecy Egg:",
                text: "Play new Monday contracts each quarter to earn enough Seasonal CS for the seasonal Prophecy Egg.",
              },
              {
                lead: "Can you replay for better CS?",
                text: "Yes! Replay a completed contract 'for points only' to raise your Seasonal CS (milestone rewards are still one-time).",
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
    lead: "Your delivery rate is whichever is lower, the eggs your chickens lay or the eggs your trucks can carry.",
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
      ["Team gear", "Always equip a Tachyon Deflector to boost teammates."],
      [
        "Green truck bar?",
        "Shipping > Laying → add Metronome + Tachyon Stones.",
      ],
      ["Red truck bar?", "Laying > Shipping → add Compass + Quantum Stones."],
    ],
    sections: [
      {
        id: "balancing-laying-shipping",
        title: "Laying vs. Shipping Balance",
        blocks: [
          { type: "delivery-balance" },
          {
            type: "p",
            text: "Check again when teammates equip Deflectors. Their bonuses raise your laying rate without adding truck space, so the same farm can need a Compass by the end of the contract.",
          },
          {
            type: "icon-grid",
            items: [
              {
                icon: "afx_tachyon_deflector_4.png",
                title: "Tachyon Deflector",
                badge: "Always On!",
                tone: "green",
                text: "Boosts every teammate's laying rate (+5% to +20%) AND boosts your Teamwork Contract Score.",
              },
              {
                icon: "afx_ship_in_a_bottle_4.png",
                title: "Ship in a Bottle (SIAB)",
                badge: "Early Co-op",
                text: "Boosts teammates' earnings while everyone is still buying research (and adds Teamwork points early).",
              },
            ],
          },
          {
            type: "callout",
            tone: "bock",
            tag: "Bock Tip",
            text: "Select Require Deflector in Bock to automatically compute the exact Tachyon vs. Quantum stone split for your co-op.",
          },
        ],
      },
    ],
  },
];
