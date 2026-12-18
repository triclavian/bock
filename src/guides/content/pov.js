export const povGuides = [
  {
    slug: "pov-basics",
    category: "pov",
    title: "Path of Virtue Basics",
    shortTitle: "PoV Basics",
    summary:
      "What Path of Virtue is, how to unlock it, the 5 Virtue Eggs, and pre-Ascension checklist.",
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
    ],
    tldr: [
      ["Unlock", "Deliver 100 trillion Enlightenment eggs."],
      ["Before ascending", "Claim pending Soul Eggs and remove home gear."],
      ["Reward", "Each Truth Egg boosts earnings and growth by 1% at home."],
    ],
    sections: [
      {
        id: "the-five-eggs",
        title: "The 5 Virtue Eggs",
        icon: "egg_curiosity.png",
        blocks: [
          {
            type: "p",
            text: "Normal Soul Eggs, Prophecy Eggs, boosts and artifacts stay outside PoV. Each Virtue Egg lets you upgrade one part of the farm.",
          },
          {
            type: "icon-grid",
            items: [
              {
                icon: "egg_curiosity.png",
                title: "Curiosity (C)",
                badge: "Research",
                tone: "truth",
                text: "Buy Common Research (egg value, laying, IHR, shipping, hab space).",
              },
              {
                icon: "egg_integrity.png",
                title: "Integrity (I)",
                badge: "Habitats",
                tone: "truth",
                text: "Buy and upgrade Hen Houses so population can climb.",
              },
              {
                icon: "egg_kindness.png",
                title: "Kindness (K)",
                badge: "Vehicles",
                tone: "truth",
                text: "Buy trucks and Hyperloop trains so eggs actually ship.",
              },
              {
                icon: "egg_resilience.png",
                title: "Resilience (R)",
                badge: "Silos",
                tone: "truth",
                text: "Buy Silos for longer offline away time.",
              },
              {
                icon: "egg_humility.png",
                title: "Humility (H)",
                badge: "Artifacts & Ships",
                tone: "truth",
                text: "Launch PoV ships (fueled only by Humility!) and collect separate PoV artifacts.",
              },
            ],
          },
        ],
      },
      {
        id: "how-te-work",
        title: "How You Lock In Truth Eggs & Pre-Ascension Prep",
        icon: "egg_truth.png",
        blocks: [
          {
            type: "bullets",
            items: [
              {
                lead: "Earning TE:",
                text: "Each egg tracks lifetime deliveries. Reach its milestones (50M, 1B, 10B, 70B…) to earn pending Truth Eggs.",
              },
              {
                lead: "What stays vs. resets:",
                text: "Keep Epic Research, Colleggtibles, Hyperloop, PoV gear and delivery totals. Cash, buildings, vehicles and common research reset.",
              },
              {
                lead: "Pre-Ascension checklist:",
                text: "1) Prestige any unclaimed Home SE (Ascending forfeits unclaimed SE). 2) Unequip Home Farm artifacts so you can still equip them on Contracts while you're in PoV!",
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
      ["Cost", "Each shift takes a growing share of your Soul Eggs."],
      ["Pace", "Aim for about two Truth Eggs per shift."],
      ["Budget", "Check the projected balance before adding more shifts."],
    ],
    sections: [
      {
        id: "shift-cost-reality",
        title: "The Real Math Behind Shift Costs",
        icon: "egg_soul.png",
        blocks: [
          {
            type: "p",
            text: "Move the slider to see how repeated shifts affect your Soul Egg balance.",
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
      ["Route", "Repeat C → I → K twice, then R → H."],
      ["Timing", "Check the next milestone in Bock or Wasmegg."],
      ["Shift?", "Move on if the next useful upgrade is over a day away."],
    ],
    sections: [
      {
        id: "cikcikrh-loop",
        title: "The Simple CIKCIKRH Loop",
        icon: "egg_kindness.png",
        blocks: [
          {
            type: "p",
            text: "Skip complex custom routes — this one clean 8-step loop carries you effortlessly from 0 all the way to 80+ TE:",
          },
          {
            type: "flow",
            nodes: [
              { icon: "egg_curiosity.png", label: "C", sub: "Research" },
              { icon: "egg_integrity.png", label: "I", sub: "Habs" },
              { icon: "egg_kindness.png", label: "K", sub: "Vehicles" },
              { icon: "egg_curiosity.png", label: "C", sub: "Research" },
              { icon: "egg_integrity.png", label: "I", sub: "Habs" },
              { icon: "egg_kindness.png", label: "K", sub: "Vehicles" },
              { icon: "egg_resilience.png", label: "R", sub: "Silos" },
              { icon: "egg_humility.png", label: "H", sub: "Ships/Gear" },
            ],
          },
          {
            type: "bullets",
            items: [
              {
                lead: "First C → I → K:",
                text: "Kickstart research on Curiosity, buy bigger habs on Integrity, and upgrade shipping on Kindness so cash starts flowing.",
              },
              {
                lead: "Second C → I → K:",
                text: "With real population & shipping online, leap ahead in Curiosity research, unlock top habs on Integrity, and upgrade your fleet on Kindness.",
              },
              {
                lead: "Finish with R → H:",
                text: "Grab comfortable overnight silos on Resilience (skip R on short runs if you already have enough silos), then visit Humility to run PoV ships and scoop Humility TE.",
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
                text: "Reach 50M, 1B, 10B and 70B deliveries on each egg. Prestige for 20 TE and about 6.7× PoV earnings and growth.",
              },
              {
                icon: "egg_humility.png",
                title: "20 → ~50 TE (1–2 weeks)",
                text: "Repeat the loop. Launch ships on Humility for starter gear and aim for ten TE per egg (tens to hundreds of trillions delivered).",
              },
              {
                icon: "egg_truth.png",
                title: "50 → ~80 TE (2–3 weeks)",
                text: "At 50 TE you have about 117× earnings and growth. Run one or two loops, buy Friday research and aim for 16 TE per egg.",
              },
            ],
          },
        ],
      },
      {
        id: "one-day-rule",
        title: "When to Shift: The 1-Day Rule",
        icon: "egg_resilience.png",
        blocks: [
          {
            type: "callout",
            tone: "truth",
            tag: "Use Bock / Wasmegg",
            text: "Check Bock or Wasmegg for your next TE, research, hab or vehicle. Shift if the next useful milestone is over a day away.",
          },
          {
            type: "callout",
            tone: "bock",
            tag: "Bock Tip",
            text: "Load your Egg ID in Bock while on PoV to see live ETAs to every TE milestone, your best PoV artifact loadouts, next shop upgrades, and your personal Shift Budget.",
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
      ["Fuel", "Launch ships with Humility eggs alone."],
      ["Inventory", "Your PoV gear carries over between runs."],
      ["Overnight", "Use a Lunar Totem and Lunar Stones for away earnings."],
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
                text: "Massive away cash multiplier — lets you afford Curiosity research, Integrity habs, and Kindness trains offline.",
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
                text: "Slashes Common Research costs on Curiosity — always equip before buying!",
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
  {
    slug: "pov-faq",
    category: "pov",
    title: "Path of Virtue FAQ & Tips",
    shortTitle: "PoV FAQ",
    summary:
      "Quick answers to the most common Reddit questions about Path of Virtue.",
    icon: "egg_resilience.png",
    keywords: [
      "pov faq",
      "contracts during pov",
      "friday sale",
      "research sale",
      "resilience",
      "prestige",
      "ascend",
      "silos",
      "questions",
    ],
    tldr: [
      ["Contracts", "Use your normal gear and EB during PoV."],
      ["Curiosity", "Friday’s research discount applies here too."],
      ["Prestige", "Leave PoV to activate pending Truth Eggs."],
    ],
    sections: [
      {
        id: "quick-qa",
        title: "Frequently Asked PoV Questions",
        icon: "egg_truth.png",
        blocks: [
          {
            type: "bullets",
            items: [
              {
                lead: "Can I still do Contracts while in PoV?",
                text: "Yes. Contracts keep normal EB, Prophecy Eggs, boosts and gear. Remove home gear before ascending so it stays available.",
              },
              {
                lead: "Do weekly events apply in PoV?",
                text: "70% Common Research Sale (Friday), 2x Earnings (Monday), and Ship Capacity/Duration events work in PoV! Planning a Curiosity visit on a Friday is a huge free boost.",
              },
              {
                lead: "Do my pending TE help while I'm still in the same run?",
                text: "Pending TE activate when you prestige out of PoV. Claim the first 20 early for a 6.7× multiplier.",
              },
              {
                lead: "Do Colleggtibles and Epic Research work in PoV?",
                text: "Yes. Epic Research and Colleggtibles still apply, including away earnings, research discounts and hab space.",
              },
            ],
          },
        ],
      },
    ],
  },
];
