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
                text: "Epic Research, Colleggtibles, Hyperloop, PoV artifacts, and lifetime egg delivery totals stay forever. Gems, buildings, vehicles, and common research reset.",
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
    title: "PoV Quick Routes & Gear",
    shortTitle: "PoV Routes & Gear",
    lead: "Keep Bock or Wasmegg open as you play. Compare the time to your next Truth Egg (TE) with the time to your next upgrade before spending a shift.",
    summary:
      "Plan your first Curiosity stop, choose gear on Humility and follow a sample route to 490 TE.",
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
      "roadmap",
      "loop",
      "route",
      "when to shift",
      "1 day",
      "wasmegg",
      "bock",
      "quick guide",
      "pov gear",
      "pov artifacts",
      "pov ships",
      "friday sale",
      "120 te",
    ],
    tldr: [],
    sections: [
      {
        id: "one-day-rule",
        title: "The 1-day rule",
        blocks: [
          {
            type: "callout",
            tag: "When to shift",
            text: "If the next useful upgrade and the next TE are both over a day away, move to an egg where you can progress sooner. If a TE is 30 hours away but you can buy a truck in two hours, buy it first and check the new delivery time.",
          },
          {
            type: "callout",
            tag: "When to prestige",
            text: "If all five eggs have stalled and you have pending TE, prestige to claim their bonuses. Later, once upgrades are finished, stay for your delivery targets even when they take several days.",
          },
        ],
      },
      {
        id: "cikcikrh-loop",
        title: "Your first loop",
        blocks: [
          {
            type: "callout",
            tag: "First stop · Curiosity",
            text: "At 0 TE, egg sales won’t pay for much. You’ll need to catch drones and open gift boxes for most of your first gems. Start during a drone event if you can, then bank gems for Friday.",
          },
          {
            type: "route",
            items: [
              {
                title: "Pass 1 · Build",
                nodes: buildPass,
                text: "Buy egg value and internal hatchery research on Curiosity. Give the new chickens room on Integrity, then add trucks on Kindness.",
              },
              {
                title: "Pass 2 · Expand",
                nodes: buildPass,
                text: "Bring your higher income back to Curiosity. Buy another round of research, then expand habs and shipping to match your new laying rate.",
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
                text: "Top up silos on Resilience, then launch ships on Humility. Stay long enough to collect the returns and equip your first artifacts.",
              },
            ],
          },
          {
            type: "p",
            text: "Aim to be on Curiosity for Friday’s 70% Common Research sale. If a hab sale lines up with Integrity or a vehicle sale with Kindness, buy in bulk. Check the event timer before spending an extra shift to chase a discount.",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Early R for overnight play.",
                text: "You start with one silo, good for at most three hours. Insert Resilience after the first Curiosity stop to buy more silos. The sample below counts that extra shift.",
              },
              {
                lead: "Store fuel along the way.",
                text: "The first three ships run on Humility eggs alone. For the BCR, bank Integrity eggs before leaving. Check Bock’s Fuel Tank planner for later recipes.",
              },
            ],
          },
        ],
      },
      {
        id: "best-pov-gear",
        title: "Two sets for the sample path",
        icon: "egg_humility.png",
        blocks: [
          {
            type: "p",
            text: "Only Humility lets you change PoV gear. Its ships build a separate inventory that carries over between runs. Use the best tiers you have. These examples show four Pro Permit slots.",
          },
          {
            type: "loadout-list",
            rows: [
              {
                name: "Earnings set · While you still need research",
                note: "Equip the Cube before leaving Humility so research costs less on Curiosity. Add Lunar Stones to boost the Totem’s away earnings and close the app while saving up.",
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
                name: "Delivery set · When upgrades are affordable",
                note: "Around 120 claimed TE, deliveries often take longer than saving for upgrades. If trucks are full, favor Compass and Quantum Stones. If trucks have room, favor Metronome and Tachyon Stones.",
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
                    sub: "Faster hatching",
                  },
                ],
              },
            ],
          },
          {
            type: "p",
            text: "If habs are full on Humility, trade the Chalice for extra delivery stone slots. After a delivery run, ascend to Humility, equip earnings gear and prestige immediately. You’re ready to rebuild without spending a shift.",
          },
          {
            type: "guide-link",
            slug: "ship-loot",
            text: "Check which ships drop each artifact →",
          },
        ],
      },
      {
        id: "milestones",
        title: "Sample path to 490 TE",
        icon: "egg_truth.png",
        blocks: [
          {
            type: "p",
            text: "Each row shows one run, from your starting TE to the total you claim at prestige. Each arrow costs one shift. Times are estimates for a Pro Permit farm, with the last two runs assuming 280q/day.",
          },
          {
            type: "table",
            headers: ["TE", "Shifts", "Time", "What to do this run"],
            rows: [
              [
                "0 → 20",
                "8",
                "2 days",
                "Follow C → R → I → K → C → I → K → R → H. Aim for four TE per egg. Claiming 20 gives you 6.7× earnings and hatchery growth on the next run.",
              ],
              [
                "20 → 50",
                "8",
                "2 weeks",
                "Collect early ship returns on Humility. Work toward crafting a T4C Lunar Totem so you can save up for research overnight.",
              ],
              [
                "50 → 80",
                "8",
                "3 weeks",
                "Time your second Curiosity visit for Friday. Send Extended Defihents for a chance at a T4 Necklace to improve earnings on every egg.",
              ],
              [
                "80 → 100",
                "7",
                "6 weeks",
                "Once you can buy four Chicken Universes and 17 Hyperloop trains on the first pass, skip the second Kindness stop. Save for Henerprise launches.",
              ],
              [
                "100 → 125",
                "7",
                "3 months",
                "Start collecting pieces for the delivery set. For each Extended Henerprise, store 25T Curiosity, 25T Kindness and 20T Resilience eggs. Supply Humility eggs directly.",
              ],
              [
                "125 → 160",
                "9",
                "4 months",
                "Build with earnings gear on C → R → I → K → C. Switch to delivery gear on H, then visit K → C → I → R to reach the remaining targets.",
              ],
              [
                "160 → 200",
                "9",
                "5 months",
                "Repeat that route. Send Henerprises or Henliners for better delivery gear. An Extended Henliner needs 165T stored if you supply Humility eggs directly.",
              ],
              [
                "200 → 250",
                "9",
                "5 months",
                "Check which limit you hit first. Buy more laying research if trucks have room, or expand shipping if the fleet is full.",
              ],
              [
                "250 → 330",
                "9",
                "6 months",
                "Finish the laying and shipping upgrades in the last research tiers. Check your delivery rate with the new gear before estimating the next run.",
              ],
              [
                "330 → 400",
                "9",
                "5 months",
                "Aim for 80 TE per egg, about 22.8Q lifetime deliveries each. Check lifetime totals before shifting so you don’t leave an egg just short.",
              ],
              [
                "400 → 490",
                "9",
                "8 months",
                "Finish each egg at 98 TE (36.55Q lifetime deliveries). Once all five reach that mark, prestige to claim the final TE.",
              ],
            ],
            footer: [
              "Total · 490",
              "92",
              "3.2 years",
              "Across 11 runs, you keep 87.9% of 1s Soul Eggs if you start at zero shifts. Check Shift Budget for your farm.",
            ],
          },
        ],
      },
    ],
  },
];
