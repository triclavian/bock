export const povGuides = [
  {
    slug: "pov-basics",
    category: "pov",
    title: "Path of Virtue Basics",
    shortTitle: "PoV Basics",
    lead: "In Path of Virtue, each egg unlocks one upgrade menu, and switching menus costs Soul Eggs.",
    summary:
      "What Path of Virtue is, how each egg locks you to one upgrade type, unlocking it, and pre-Ascension prep.",
    icon: "egg_truth.png",
    keywords: [
      "pov",
      "path of virtue",
      "truth eggs",
      "te",
      "eot",
      "virtue",
      "curiosity",
      "integrity",
      "humility",
      "resilience",
      "kindness",
      "ascend",
      "unlock",
      "contracts during pov",
      "friday sale",
      "faq",
    ],
    tldr: [
      [
        "Core twist",
        "Each of the 5 Virtue Eggs only unlocks ONE part of your farm.",
      ],
      ["Unlock", "Deliver 100 trillion Enlightenment eggs, then Ascend."],
      ["Reward", "Each Truth Egg adds +1% EB & IHR at home (+10% inside PoV)."],
    ],
    sections: [
      {
        id: "the-five-eggs",
        title: "One Upgrade Per Egg (The 5 Virtue Eggs)",
        icon: "egg_curiosity.png",
        blocks: [
          {
            type: "p",
            text: "Home artifacts, boosts, Soul Egg bonuses and Prophecy Egg bonuses stay outside this mode.",
          },
          {
            type: "pov-board",
            eggs: [
              {
                code: "C",
                name: "Curiosity",
                icon: "egg_curiosity.png",
                unlocked: "Research",
                note: "Buy Common Research only.",
              },
              {
                code: "I",
                name: "Integrity",
                icon: "egg_integrity.png",
                unlocked: "Habs",
                note: "Buy Hen Houses only.",
              },
              {
                code: "K",
                name: "Kindness",
                icon: "egg_kindness.png",
                unlocked: "Vehicles",
                note: "Buy Trucks & Hyperloops only.",
              },
              {
                code: "R",
                name: "Resilience",
                icon: "egg_resilience.png",
                unlocked: "Silos",
                note: "Buy Silos for offline time only.",
              },
              {
                code: "H",
                name: "Humility",
                icon: "egg_humility.png",
                unlocked: "Ships",
                note: "Launch PoV ships & get PoV gear.",
              },
            ],
          },
        ],
      },
      {
        id: "how-te-work",
        title: "Locking In Truth Eggs & Key Rules",
        icon: "egg_truth.png",
        blocks: [
          {
            type: "bullets",
            items: [
              {
                lead: "How Truth Eggs (TE) work:",
                text: "Each Virtue Egg tracks lifetime deliveries (50M, 1B, 10B, 70B…). Crossing a milestone earns a pending TE—prestige out of PoV to activate pending TE (+1% home / +10% PoV each).",
              },
              {
                lead: "Before you Ascend:",
                text: "1) Prestige any unclaimed Home SE first (Ascending forfeits unclaimed SE). 2) Unequip Home artifacts so you can still use them in Contracts!",
              },
              {
                lead: "Contracts & Weekly Events still work:",
                text: "Contracts keep your normal EB, boosts, and gear. Friday's 70% Common Research sale and Monday's 2× Earnings also apply inside PoV—timing Curiosity on Friday is huge.",
              },
              {
                lead: "What carries over between PoV runs:",
                text: "Epic Research, Colleggtibles, Hyperloop, PoV artifacts, and lifetime egg delivery totals stay forever. Cash, buildings, vehicles, and common research reset.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "pov-shifts",
    category: "pov",
    title: "Shift Efficiency & Shift Costs",
    shortTitle: "Shift Efficiency",
    lead: "Each shift changes your Virtue Egg and takes a growing share of your remaining Soul Eggs.",
    summary:
      "Aim for 2+ TE/shift — and why you should NEVER skip PoV out of fear of shifting!",
    icon: "egg_soul.png",
    keywords: [
      "shift",
      "shifts",
      "shift cost",
      "shift efficiency",
      "soul eggs",
      "100 shifts",
      "200 shifts",
      "2 te per shift",
      "calculator",
    ],
    tldr: [
      [
        "Cost",
        "Early shifts barely touch your SE (98.7% left after 50 shifts).",
      ],
      ["Pace", "Aim for roughly 2+ Truth Eggs per shift."],
      [
        "Budget",
        "Slide below to see exact costs, then check Bock for your own SE.",
      ],
    ],
    sections: [
      {
        id: "shift-cost-reality",
        title: "The Real Math Behind Shift Costs",
        icon: "egg_soul.png",
        blocks: [
          {
            type: "p",
            text: "Move the slider to see how repeated shifts affect your Soul Egg balance:",
          },
          { type: "shift-explorer" },
          {
            type: "callout",
            tone: "truth",
            tag: "Bottom Line",
            text: "With this starting balance, you keep 98.7% after 50 shifts and 83.7% after 100. Costs accelerate later.",
          },
        ],
      },
    ],
  },
  {
    slug: "pov-routes",
    category: "pov",
    title: "PoV Quick Routes (0 → 20 → 50 → 80 TE)",
    shortTitle: "PoV Quick Routes",
    lead: "A route is the order you visit Virtue Eggs to upgrade different parts of the same farm.",
    summary:
      "Fast, practical progression guides using the simple CIKCIKRH loop and the 1-Day Shift Rule.",
    icon: "egg_integrity.png",
    keywords: [
      "pov guide",
      "cikcikrh",
      "20 te",
      "50 te",
      "80 te",
      "loop",
      "route",
      "when to shift",
      "1 day",
      "wasmegg",
      "bock",
      "quick guide",
    ],
    tldr: [
      ["Route", "Run C → I → K twice (build up), then finish with R → H."],
      ["Timing", "Check your next TE milestone ETA in Bock or Wasmegg."],
      [
        "Shift rule",
        "Move on if the next useful upgrade or TE is over 1 day away.",
      ],
    ],
    sections: [
      {
        id: "cikcikrh-loop",
        title: "The Simple CIK → CIK → RH Loop",
        icon: "egg_kindness.png",
        blocks: [
          {
            type: "route",
            nodes: [
              { icon: "egg_curiosity.png", label: "C", sub: "1. Research" },
              { icon: "egg_integrity.png", label: "I", sub: "2. Habs" },
              { icon: "egg_kindness.png", label: "K", sub: "3. Vehicles" },
              { icon: "egg_curiosity.png", label: "C", sub: "4. Research" },
              { icon: "egg_integrity.png", label: "I", sub: "5. Habs" },
              { icon: "egg_kindness.png", label: "K", sub: "6. Vehicles" },
              { icon: "egg_resilience.png", label: "R", sub: "7. Silos" },
              { icon: "egg_humility.png", label: "H", sub: "8. Ships/Gear" },
            ],
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Pass 1 (C → I → K):",
                text: "Kickstart research on Curiosity, buy starter habs on Integrity, and upgrade shipping on Kindness so cash starts flowing.",
              },
              {
                lead: "Pass 2 (C → I → K):",
                text: "With real population & shipping online, leap ahead in Curiosity research, unlock top habs on Integrity, and max your fleet on Kindness.",
              },
              {
                lead: "Finish (R → H):",
                text: "Grab overnight silos on Resilience (skip R on short runs if you have enough), then visit Humility to launch PoV ships and scoop Humility TE.",
              },
            ],
          },
        ],
      },
      {
        id: "milestones",
        title: "Quick Guides: 0 → 20 → 50 → 80 TE",
        icon: "egg_truth.png",
        blocks: [
          {
            type: "steps",
            items: [
              {
                icon: "egg_curiosity.png",
                title: "0 → ~20 TE (1–2 days)",
                text: "Hit 50M, 1B, 10B, and 70B deliveries on each egg. Prestige out to lock in 20 TE (~6.7× PoV earnings and growth).",
              },
              {
                icon: "egg_humility.png",
                title: "20 → ~50 TE (1–2 weeks)",
                text: "Repeat the loop. Launch ships on Humility for starter PoV gear and aim for ~10 TE per egg.",
              },
              {
                icon: "egg_truth.png",
                title: "50 → ~80 TE (2–3 weeks)",
                text: "At 50 TE you have ~117× PoV earnings and growth. Run 1–2 loops, hit Curiosity on Friday's 70% sale, and aim for ~16 TE per egg.",
              },
            ],
          },
          {
            type: "callout",
            tone: "truth",
            tag: "The 1-Day Rule",
            text: "Check Bock or Wasmegg for your next TE, research, hab, or vehicle. If the next useful milestone is over a day away, shift!",
          },
        ],
      },
    ],
  },
  {
    slug: "pov-artifacts",
    category: "pov",
    title: "PoV Artifacts, Humility Ships & Lunar Play",
    shortTitle: "PoV Gear & Ships",
    lead: "Path of Virtue has its own artifact inventory, built from missions you launch on Humility.",
    summary:
      "How Humility ships work, best starter PoV artifacts, and why Lunar Totem rules PoV.",
    icon: "egg_humility.png",
    keywords: [
      "pov artifacts",
      "humility",
      "pov ships",
      "lunar totem",
      "chalice",
      "cube",
      "gusset",
      "pov gear",
      "separate inventory",
    ],
    tldr: [
      ["Fuel", "PoV ships launch using Humility eggs alone."],
      ["Inventory", "Your PoV gear carries over permanently between runs."],
      ["Overnight", "Lunar Totem + Lunar Stones is the #1 PoV cash engine."],
    ],
    sections: [
      {
        id: "best-pov-gear",
        title: "Best PoV Artifacts to Hunt on Humility",
        icon: "afx_lunar_totem_4.png",
        blocks: [
          {
            type: "icon-grid",
            items: [
              {
                icon: "afx_lunar_totem_4.png",
                title: "Lunar Totem",
                badge: "MVP!",
                tone: "truth",
                text: "Massive away cash multiplier—lets you afford Curiosity research, Integrity habs, and Kindness trains offline.",
              },
              {
                icon: "afx_the_chalice_4.png",
                title: "The Chalice",
                badge: "Growth",
                text: "Multiplies population growth across every Virtue Egg (stacks with TE's +10% IHR!).",
              },
              {
                icon: "afx_puzzle_cube_4.png",
                title: "Puzzle Cube",
                badge: "Curiosity",
                text: "Slashes Common Research costs on Curiosity—always equip before buying!",
              },
              {
                icon: "afx_demeters_necklace_4.png",
                title: "Necklace & Ankh",
                badge: "Earnings",
                text: "Core egg-value boosts that work both online and offline.",
              },
              {
                icon: "afx_ornate_gusset_4.png",
                title: "Gusset",
                badge: "Extra Space",
                text: "Gives extra hab room without needing another shift to Integrity.",
              },
              {
                icon: "afx_interstellar_compass_4.png",
                title: "Compass & Metronome",
                badge: "Delivery",
                text: "Speed up TE delivery thresholds once population is built.",
              },
            ],
          },
          {
            type: "callout",
            tone: "tip",
            tag: "Ship Tip",
            text: "Send short missions on Humility to unlock stronger ships and build your permanent PoV inventory.",
          },
        ],
      },
    ],
  },
];
