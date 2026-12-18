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
      "Path of Virtue unlocks after delivering 100 trillion Enlightenment eggs (usually right around Enlightenment 1B Platinum).",
      "Each Egg of Truth (TE) permanently adds +1% compounding EB & IHR on Home/Contracts AND +10% compounding EB & IHR inside PoV!",
      "Each of the 5 Virtue Eggs only lets you upgrade ONE part of your farm (Research, Habs, Vehicles, Silos, or Artifacts/Ships).",
      "Before Ascending: Prestige any unclaimed SE and UNEQUIP your Home Farm artifacts so they stay free for Contracts!",
    ],
    sections: [
      {
        id: "the-five-eggs",
        title: "The 5 Virtue Eggs",
        icon: "egg_curiosity.png",
        blocks: [
          {
            type: "p",
            text: "Inside Path of Virtue, your Soul Eggs, Prophecy Eggs, boosts, and normal artifacts don't apply. Instead, you grow across five specialized eggs — each unlocking a single farm system:",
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
                text: "Each Virtue Egg tracks its own lifetime eggs delivered. Crossing milestones (50M, 1B, 10B, 70B, 500B, 2T, 7T…) earns pending TE. Prestiging out of PoV locks in all pending TE permanently!",
              },
              {
                lead: "What stays vs. resets:",
                text: "Your Epic Research, Colleggtibles, Hyperloop Station, PoV Artifacts, and lifetime eggs delivered per Virtue Egg stay forever! Cash, habs, vehicles, silos, and common research reset on each PoV Prestige.",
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
      "Switching between Virtue Eggs ('shifting') spends a tiny percentage of your Soul Eggs that slowly grows with total lifetime shifts.",
      "Comfortable goal: aim for roughly 2+ TE per shift so you climb briskly without dragging runs out.",
      "Don't beat yourself up or avoid PoV! Costs are barely noticeable until ~100 shifts (you still keep 83.7% of your SE at shift #100!).",
      "Even 150–200 shifts is completely fine — Saturday prestiges earn SE back easily, while Truth Eggs compound forever!",
    ],
    sections: [
      {
        id: "shift-cost-reality",
        title: "The Real Math Behind Shift Costs",
        icon: "egg_soul.png",
        blocks: [
          {
            type: "p",
            text: "A lot of players read hardcore shift-minimizing guides and feel terrified to shift. Drag the slider below to see the EXACT percentage of Soul Eggs spent using Bock's real shift formula:",
          },
          { type: "shift-explorer" },
          {
            type: "callout",
            tone: "truth",
            tag: "Bottom Line",
            text: "Your first 50 shifts leave 98.7% of your Soul Eggs untouched, and even 100 shifts leave 83.7%! Don't stall your PoV progress over pennies of SE — grab your Truth Eggs and enjoy permanent compounding EB & IHR!",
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
      "A simple CIKCIKRH loop (Curiosity → Integrity → Kindness → Curiosity → Integrity → Kindness → Resilience → Humility) is all you need!",
      "Realistic casual pace: ~20 TE in 1–2 days, 20 → 50 TE in 1–2 weeks, 50 → 80 TE in 2–3 weeks.",
      "Always use Bock or Wasmegg to check the exact ETA to your next TE, research, hab, or vehicle.",
      "Golden Rule: if the next meaningful milestone is more than ~1 day away, SHIFT! Waiting days slows you down unless you are intentionally shift-minimizing.",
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
                text: "Fast warm-up run! Do one quick CIKCIKRH loop, grab the first four thresholds (50M, 1B, 10B, 70B — 4 TE per egg across all 5 eggs), and Prestige to lock in 20 TE. That instantly multiplies your PoV EB & IHR by ~6.7x!",
              },
              {
                icon: "egg_humility.png",
                title: "20 → ~50 TE (1–2 weeks)",
                text: "Run CIKCIKRH with your new 6.7x PoV bonus. Park on Humility long enough to send PoV ships for starter gear (Lunar Totem, Chalice, Necklace, Ankh, Cube, Gusset). Push each egg into the 10s–100s of trillions (~10 TE per egg) and Prestige!",
              },
              {
                icon: "egg_truth.png",
                title: "50 → ~80 TE (2–3 weeks)",
                text: "At 50 TE your PoV EB & IHR are boosted by ~117x! Run another CIKCIKRH cycle (or two), leverage Friday's 70% Research Sale on Curiosity if convenient, push into the quadrillions shipped (~16 TE per egg), and Prestige to lock in ~80 TE (+121% permanent Home EB & IHR!).",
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
            text: "Don't guess! Check Bock or Wasmegg to see the exact ETA to your next TE, research tier, hab, or vehicle. If the next meaningful upgrade takes more than ~1 day, SHIFT — otherwise you're slowing down your whole run for little reason (unless you are intentionally shift-minimizing).",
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
      "Path of Virtue has its own permanent artifact inventory — anything you find on Humility stays with you across future PoV runs!",
      "PoV ships only need ONE fuel egg (Humility!), making launches super simple while you're on Humility.",
      "A Lunar Totem (plus Lunar Stones if you get shiny gear) is huge in PoV because away earnings crush active tapping while you sleep.",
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
            text: "Send Short missions on early PoV ships while parked on Humility to unlock stronger ships fast, then cycle Extended missions once you've unlocked higher PoV ships and want better gear.",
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
      "YES — you can still play Contracts normally while inside Path of Virtue (using your normal EB and artifacts!).",
      "YES — Friday's 70% Common Research Sale works on Curiosity and is awesome for big research jumps!",
      "You don't need to visit Resilience on every loop — skip it whenever your existing silos cover your sleep window.",
      "Remember to prestige out of PoV whenever pending TE slows down so your new TE actually activate!",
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
                text: "YES! Contracts run separately with your full normal EB, Prophecy Eggs, boosts, and normal artifacts — just remember to unequip your Home Farm artifacts BEFORE ascending into PoV so they aren't stuck on your paused Home Farm!",
              },
              {
                lead: "Do weekly events apply in PoV?",
                text: "70% Common Research Sale (Friday), 2x Earnings (Monday), and Ship Capacity/Duration events work in PoV! Planning a Curiosity visit on a Friday is a huge free boost.",
              },
              {
                lead: "Do my pending TE help while I'm still in the same run?",
                text: "NO! Pending TE only activate AFTER you Prestige out of PoV. That's why doing a quick 1–2 day first run for ~20 TE and prestiging right away speeds up your next run by ~6.7x!",
              },
              {
                lead: "Do Colleggtibles and Epic Research work in PoV?",
                text: "YES! Both Epic Research (like Lab Upgrade, Calm, Comfy Nests, Silo Capacity) and your permanent Colleggtible buffs (Chocolate/Wood away earnings, Ice/Waterballoon research discounts, P.E.G.G. hab space) all work inside PoV!",
              },
            ],
          },
        ],
      },
    ],
  },
];
