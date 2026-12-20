const buildPass = [
  { icon: "egg_curiosity.png", label: "C", sub: "Curiosity · Research" },
  { icon: "egg_integrity.png", label: "I", sub: "Integrity · Habs" },
  { icon: "egg_kindness.png", label: "K", sub: "Kindness · Vehicles" },
];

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
          {
            type: "p",
            text: "A shift keeps the farm you’ve built. Buy larger habs on Integrity, then move to Kindness and the new habs keep filling while you buy trucks. To expand the habs again you’ll need another visit to Integrity, so check how much space you’ll need before leaving.",
          },
        ],
      },
      {
        id: "how-te-work",
        title: "Locking In Truth Eggs & Key Rules",
        icon: "egg_truth.png",
        blocks: [
          { type: "diagram", name: "virtue" },
          {
            type: "p",
            text: "A shift keeps your research, habs, vehicles and silos. Each move costs more Soul Eggs. A Virtue prestige resets the farm but keeps your ship unlocks and lifetime deliveries.",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "How Truth Eggs (TE) work:",
                text: "Each egg tracks its own lifetime deliveries. Passing a milestone earns a pending TE. Prestige to start receiving its bonus. Each adds 10% to PoV earnings and internal hatchery rate (IHR), and 1% to both at home.",
              },
              {
                lead: "Why prestige?",
                text: "Each 25 TE you claim multiplies PoV earnings and IHR by about 10.8×. Faster growth means fewer shifts to rebuild on later runs.",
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
      ["Budget", "Use Bock’s Shift Budget for your own Soul Egg balance."],
    ],
    sections: [
      {
        id: "shift-cost-reality",
        title: "Shift costs",
        icon: "egg_soul.png",
        blocks: [
          {
            type: "p",
            text: "If the next Truth Egg and useful upgrade are both over a day away, consider shifting. Later runs often need fewer shifts as claimed TE speed up rebuilding.",
          },
          {
            type: "p",
            text: "Judge the whole run. A shift to Integrity might earn no TE but unlock enough hab space to reach several milestones elsewhere. For example, 12 pending TE over six shifts still meets the target.",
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
    title: "PoV Quick Routes",
    shortTitle: "PoV Quick Routes",
    lead: "Shift to upgrade another part of your farm, or prestige to claim pending Truth Eggs (TE) and speed up your next run.",
    summary:
      "Fast, practical progression from 0 to 400+ TE using the CIKCIKRH loop, early Resilience silos, and the 1-Day Shift Rule.",
    icon: "egg_integrity.png",
    keywords: [
      "pov guide",
      "cikcikrh",
      "20 te",
      "50 te",
      "80 te",
      "400 te",
      "490 te",
      "early resilience",
      "silos",
      "lunar totem",
      "roadmap",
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
        "Shift when both the next useful upgrade and TE are over a day away.",
      ],
    ],
    sections: [
      {
        id: "one-day-rule",
        title: "The 1-day rule",
        blocks: [
          {
            type: "callout",
            tag: "When to shift",
            text: "If your next Truth Egg and your next useful upgrade are both over a day away, shift to an egg where you can progress sooner. If a TE is 30 hours away but a truck upgrade is just two hours away, buy the truck first and check the forecast again.",
          },
          {
            type: "callout",
            tag: "When to prestige",
            text: "If every egg is slow, prestige to claim your TE. Each adds 10% to PoV earnings and internal hatchery rate (IHR). That compounds to 10.8× both for every 25 TE claimed.",
          },
        ],
      },
      {
        id: "cikcikrh-loop",
        title: "Two passes, then finish",
        blocks: [
          {
            type: "route",
            items: [
              {
                title: "Pass 1 · Build",
                nodes: buildPass,
                text: "Buy research on Curiosity, starter habs on Integrity and trucks on Kindness.",
              },
              {
                title: "Pass 2 · Expand",
                nodes: buildPass,
                text: "Use your higher income to push research, expand habs and upgrade the fleet.",
              },
              {
                title: "Finish · Harvest",
                nodes: [
                  {
                    icon: "egg_resilience.png",
                    label: "R",
                    sub: "Resilience · Silos",
                  },
                  {
                    icon: "egg_humility.png",
                    label: "H",
                    sub: "Humility · Ships",
                  },
                ],
                text: "Add overnight silos on Resilience if needed, then launch ships on Humility. Check the fuel recipe before leaving each earlier egg.",
              },
            ],
          },
          {
            type: "p",
            text: "Each arrow costs one shift. Buy upgrades in batches before moving on. Once you can afford the upgrades in one pass, skip the second and go straight to the eggs closest to a milestone.",
          },
          {
            type: "callout",
            tag: "Offline sanity · Early R",
            text: "Every run starts with 1 silo (at most 3 hours away). On any cycle, if you don’t leave the app open, add an early R stop (for example C → R → I → K…) for overnight silos. One extra shift per ascent adds ~10 shifts across the climb to 400 TE—a small share of a large SE balance (check Shift Budget if you’re starting low).",
          },
        ],
      },
      {
        id: "milestones",
        title: "Roadmap: 0 → 400+ TE",
        icon: "egg_truth.png",
        blocks: [
          {
            type: "p",
            text: "Count across all five eggs. If Curiosity has already earned ten TE and Integrity has only four, compare the next targets. The fifth TE takes 500B lifetime deliveries, while the eleventh takes 500T. A short visit to the less developed egg can pay off sooner.",
          },
          {
            type: "table",
            headers: [
              "TE range",
              "Ascents (+TE)",
              "Shifts / loop",
              "Time / ascent",
              "Big milestone",
            ],
            rows: [
              [
                "0 → ~20",
                "1 (+20 · 4/egg)",
                "7 · CIKCIKRH",
                "1–2 days",
                "Hit 70B/egg; unlock first ships; lock in 6.7× PoV bonus.",
              ],
              [
                "20 → ~50",
                "1 (+30 · 10/egg)",
                "7 · CIKCIKRH",
                "1–2 weeks",
                "Hit 150T/egg; craft a T4C Lunar Totem from early ships.",
              ],
              [
                "50 → ~80",
                "1 (+30 · 16/egg)",
                "7 · CIKCIKRH",
                "2–3 weeks",
                "Hit 50q/egg on Friday’s sale; run Defihents for T4 earnings gear.",
              ],
              [
                "80 → ~125",
                "2 (+20–25 · 25/egg)",
                "6–7 · 1-pass + 2nd C",
                "1.5–3 mo",
                "1-pass Universes & Hyperloops; fund Henerprises & start Delivery gear.",
              ],
              [
                "125 → ~230",
                "3 (+30–40 · 46/egg)",
                "7–8 · Build → H swap",
                "3–5 mo",
                "Build in Earnings gear, swap to Delivery on H; grow stones via ships.",
              ],
              [
                "230 → ~340",
                "2 (+50–60 · 68/egg)",
                "7–8 · Build → H swap",
                "4–5 mo",
                "Max all delivery Common Research (~310–340 TE); ~250–290q/day solo.",
              ],
              [
                "340 → 400",
                "1 (+60 · 80/egg)",
                "7–8 · Final push",
                "4.5–5 mo",
                "Research maxed; pure delivery to 400 TE (22.8Q/egg).",
              ],
            ],
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Total to 400 TE:",
                text: "~11 ascents, ~75–85 shifts, and ~2.5–3 years of delivery time (reaching the 490 TE cap at 98/egg, 36.55Q takes roughly another 8–9 months at ~250–290q/day). Starting from 1s SE and zero shifts, expect ~91–94% left after 75–85 shifts, or ~86–91% after 85–95 with an early R every run. Check Shift Budget for your farm.",
              },
              {
                lead: "Mid-run gear swap & free reset:",
                text: "PoV artifacts can only be swapped on Humility. Build in Earnings gear (C → I → K → C), visit H to equip Delivery gear, then deliver on the other eggs. Between runs, ascend to H, swap back to Earnings gear, and prestige immediately (0 shifts).",
              },
              {
                lead: "Fuel tank:",
                text: "Upgrade toward 300T–500T before running Extended Henerprises (70T tank fuel/ship) or Henliners (165T/ship).",
              },
            ],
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
      "When to swap earnings and research gear for laying and shipping, plus fuel for Humility ships.",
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
      "120 te",
      "metronome",
      "compass",
      "shipping",
      "separate inventory",
    ],
    tldr: [
      ["Before ~120 TE", "Prioritize earnings and cheaper research."],
      ["From ~120 TE", "Try Metronome and Compass for faster delivery."],
      [
        "New run",
        "Ascend to Humility, equip earnings gear, and prestige immediately (0 shifts) before rebuilding.",
      ],
    ],
    sections: [
      {
        id: "best-pov-gear",
        title: "Which set should you wear?",
        blocks: [
          {
            type: "loadout-list",
            rows: [
              {
                name: "Before ~120 TE · Earnings and research",
                note: "If you’re waiting for cash, use Lunar Stones and close the app. Equip the Cube on Curiosity before buying research. Swap in a Chalice while you need more chickens.",
                items: [
                  {
                    icon: "afx_lunar_totem_4.png",
                    name: "Lunar Totem",
                    sub: "Away earnings",
                  },
                  {
                    icon: "afx_demeters_necklace_4.png",
                    name: "Necklace",
                    sub: "Egg value",
                  },
                  {
                    icon: "afx_tungsten_ankh_4.png",
                    name: "Ankh",
                    sub: "Egg value",
                  },
                  {
                    icon: "afx_puzzle_cube_4.png",
                    name: "Puzzle Cube",
                    sub: "Research discount",
                  },
                ],
              },
              {
                name: "From ~120 TE · Laying and shipping",
                note: "Once the wait is for deliveries, compare laying and shipping. If trucks are full, favor Compass and Quantum Stones. If they have room, favor Metronome and Tachyon Stones.",
                items: [
                  {
                    icon: "afx_quantum_metronome_4.png",
                    name: "Metronome",
                    sub: "Laying rate",
                  },
                  {
                    icon: "afx_interstellar_compass_4.png",
                    name: "Compass",
                    sub: "Shipping capacity",
                  },
                  {
                    icon: "afx_ornate_gusset_4.png",
                    name: "Gusset",
                    sub: "Hab space",
                  },
                  {
                    icon: "afx_the_chalice_4.png",
                    name: "Chalice",
                    sub: "Until habs fill",
                  },
                ],
              },
            ],
          },
          {
            type: "p",
            text: "Treat 120 claimed TE as a rough guide. If you can already afford your upgrades, switch sooner. Once habs fill, replace the Chalice with a piece that holds more delivery stones.",
          },
          {
            type: "callout",
            tag: "Before shifting to Humility",
            text: "Your gear carries over between runs. The first three ships use only Humility eggs. The BCR also needs Integrity eggs, so store some on the way. Check later recipes in Bock’s Fuel Tank planner.",
          },
          {
            type: "guide-link",
            slug: "ship-loot",
            text: "Check Lunar Totem and other ship drops by tier →",
          },
        ],
      },
    ],
  },
];
