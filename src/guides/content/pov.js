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
      "100 te",
      "120 te",
      "fuel tank",
      "exhen",
      "henerprise",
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
            text: "If all five eggs have stalled and you have pending TE, prestige to claim their bonuses. Once the farm builds quickly, ignore the 1-day rule. Stay for your delivery targets even when they take weeks.",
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
            text: "At 0 TE, egg sales barely pay. Catch drones and open gift boxes for most of your starting gems. Start during a drone event if you can and save for Friday.",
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
            text: "Aim to be on Curiosity for Friday’s 70% Common Research sale. Look for an 80% hab sale on Integrity and a 75% vehicle sale on Kindness. Check the event timer before spending an extra shift to chase a discount.",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Early R for overnight play.",
                text: "Stop on Resilience after the first C and buy two more silos for overnight earnings. Come back later to deliver R eggs with a bigger flock.",
              },
              {
                lead: "Store fuel along the way.",
                text: "The first three ships run on Humility eggs alone. Bank Integrity eggs for BCRs and Cornish-Hen Corvettes. Add Curiosity eggs for Galeggticas. You can only fuel the ship itself on Humility.",
              },
            ],
          },
        ],
      },
      {
        id: "henerprise-fuel",
        title: "Fuel for better artifacts",
        icon: "afx_ship_henerprise.png",
        blocks: [
          {
            type: "callout",
            tag: "Before the 80 → 100 TE run",
            text: "Buy the extra Fuel Tanks up to 500T (Pro Permit, 14M Golden Eggs from 100T). That lets you launch seven Extended Henerprises (ExHens) per visit to Humility. A 100T tank only fuels one, so you get far fewer chances at good artifacts.",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Fill on the way to H.",
                text: "For seven ExHens, store just over 175T Curiosity, 175T Kindness and 140T Resilience. Supply Humility eggs directly. For smaller tanks, budget 25T C, 25T K and 20T R per ship.",
              },
              {
                lead: "Refill for four shifts.",
                text: "After a batch, follow H → C → K → R → H. Restock each fuel along the way and launch again on H. Aim for Double Capacity when it’s close.",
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
                note: "Around 100–125 claimed TE, start building this set. Match laying to shipping so eggs don’t go to waste. Use Tachyon Stones for laying and Quantum Stones for shipping.",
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
            text: "Equip the Gusset only when you’re ready to keep it on. You can’t remove it once the flock needs that extra space. At full habs, swap the Chalice on H for more delivery stone slots.",
          },
          {
            type: "p",
            text: "To start the next run with your Totem, claim your TE, ascend straight to H, equip earnings gear and prestige again. This costs zero shifts.",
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
            text: "Divide each TE goal by five for your target per egg, then prestige when all five get there. The 132 shifts include 10 refills for up to 70 extra ExHens. Times assume a Pro Permit and, from 330 TE, average deliveries of 10q/hour.",
          },
          {
            type: "table",
            headers: ["TE", "Shifts", "Time", "What to do this run"],
            rows: [
              [
                "0 → 20",
                "8",
                "2 days",
                "Follow C → R → I → K → C → I → K → R → H. Aim for four TE per egg. Craft and equip a T3 Lunar Totem on H if you can. Claiming 20 TE gives you 6.7× earnings and hatchery growth next run.",
              ],
              [
                "20 → 50",
                "8",
                "2 weeks",
                "Repeat the loop. Send short Cornish-Hen Corvettes or short Galeggticas for crafting materials. Work toward a T4C Lunar Totem. A T2E Puzzle Cube can hold two Lunar Stones for extra overnight earnings.",
              ],
              [
                "50 → 80",
                "8",
                "3 weeks",
                "Catch Friday’s sale on your second C. Send short Defihents for Necklace and Ankh materials or extended ones for stones. Skip Voyeggers. Push past 75 to 80 TE for 1.6× the starting income next run.",
              ],
              [
                "80 → 100",
                "11",
                "5 weeks",
                "Follow C → R → I → K → C → I → R → H. Buy all 17 trains on K. Save 310d gems per ExHen. Launch your first batch, then make 1 refill.",
              ],
              [
                "100 → 125",
                "15",
                "2 months",
                "Repeat the build with 2 refills. Target Metronomes, Geodes and then Compasses. When deliveries take longer than saving for research, switch to delivery gear on H.",
              ],
              [
                "125 → 160",
                "21",
                "2.5 months",
                "Build in earnings gear on C → R → I → K → C. Switch to delivery gear on H, make 3 refills, then finish K → C → I → R. Reach 32 TE on H before leaving it for the last time.",
              ],
              [
                "160 → 200",
                "17",
                "3 months",
                "Repeat the route with 2 refills. Stick with ExHens for delivery gear. Extended Henliners need 165T stored apiece, so a full tank only gets you three launches.",
              ],
              [
                "200 → 250",
                "17",
                "4 months",
                "Make 2 refills. Open Fuel Tank → Advanced Flow Control on any egg to compare laying and shipping. On H, add Quantum Stones if trucks are full or Tachyon Stones if they have room at full habs.",
              ],
              [
                "250 → 330",
                "9",
                "5.5 months",
                "Use the same route without refills from here on. Finish laying and shipping research, then balance stones at full habs. Raising deliveries from 9q to 10q/hour at 250 TE saves about 68 days by the end.",
              ],
              [
                "330 → 400",
                "9",
                "6 months",
                "Building the farm is quick now. Almost all your time goes into laying and shipping another 42.35Q eggs. On your last visit to each egg, stay until it reaches 80 TE (22.78Q lifetime).",
              ],
              [
                "400 → 490",
                "9",
                "9.5 months",
                "With your delivery set ready, skip ships and turn off fuel storage. Each egg needs another 13.77Q, about 57 days at 10q/hour. Check in before silos empty. Prestige once all five reach 98 TE (36.55Q lifetime each).",
              ],
            ],
            footer: [
              "Total · 490",
              "132",
              "2.9 years",
              "Starting with 1s Soul Eggs and zero prior shifts, you keep 58.6%. Check Shift Budget for your balance.",
            ],
          },
        ],
      },
    ],
  },
];
