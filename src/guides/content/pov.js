import { povPaths } from "./pov-paths.js";
import { ascension } from "./reading.js";

import examples from "../../data/pov-worked-routes.json" with { type: "json" };
import { catalogMap, gearCode } from "../../domain/catalog.js";

function unpackSet(set) {
  return set?.map(([key, ...stones]) => {
    const item = catalogMap.get(key);
    const noun = item.family.split(" ").at(-1);
    return {
      ...item,
      code: gearCode(item) + (item.rarity ? "" : "C"),
      short: noun[0].toUpperCase() + noun.slice(1),
      stones: stones.map((id) => catalogMap.get(id)),
    };
  });
}

function formatApproxDuration(days) {
  if (days < 5) return days <= 1 ? "~1 day" : `~${days} days`;
  if (days < 30) {
    const weeks = Math.round(days / 7);
    return weeks === 1 ? "~1 week" : `~${weeks} weeks`;
  }
  const months = Math.max(1, Math.round(days / 30.4375));
  return months === 1 ? "~1 month" : `~${months} months`;
}

const workedPaths = povPaths.map((path, index) => {
  const example = examples[index];
  return {
    ...path,
    rows: path.rows.map((plan, i) => {
      const row = example.rows[i];
      const previous = example.rows[i - 1];
      const day = Math.round(row.day);
      const days = day - Math.round(previous?.day ?? 0);
      const equip = unpackSet(row.equip);
      return {
        ...plan,
        from: previous?.te ?? 0,
        to: row.te,
        day,
        days,
        time: formatApproxDuration(days),
        equip,
        gear: unpackSet(row.gear),
        next: unpackSet(row.next),
        launches: row.launches,
        steps: equip
          ? plan.steps.map((step) =>
              step.equip
                ? {
                    ...step,
                    equip,
                    goal:
                      step.goal.split(" · Equip ")[0] +
                      " · Equip " +
                      equip.map((a) => a.code + " " + a.short).join(", "),
                  }
                : step,
            )
          : plan.steps,
      };
    }),
  };
});

const silos = {
  icon: "egg_resilience.png",
  label: "R",
  sub: "Resilience · Silos",
};
const research = {
  icon: "egg_curiosity.png",
  label: "C",
  sub: "Curiosity · Research",
};
const habs = { icon: "egg_integrity.png", label: "I", sub: "Integrity · Habs" };
const trucks = {
  icon: "egg_kindness.png",
  label: "K",
  sub: "Kindness · Vehicles",
};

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
                note: "Launch PoV ships & get PoV artifacts.",
              },
            ],
          },
          {
            type: "p",
            text: "Buy enough hab space before leaving Integrity. Shifting resets your flock and gems to zero, and expanding habs again takes another shift back to Integrity.",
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
            text: "Shifts keep research, habs, vehicles and silos. Each costs more Soul Eggs. A Virtue prestige resets the farm but preserves ship unlocks and lifetime deliveries.",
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
                text: "Prestige first to claim pending Home SE or lose them on ascension. Unequip Home artifacts so they’re available for contracts.",
              },
              {
                lead: "Contracts & Weekly Events still work:",
                text: "Contracts keep your normal EB, boosts, and artifacts. Friday's 70% Common Research sale and Monday's 2× Earnings also apply inside PoV—timing Curiosity on Friday is huge.",
              },
              {
                lead: "What carries over between PoV runs:",
                text: "Epic Research, Colleggtibles, Hyperloop, PoV artifacts, stored fuel and lifetime egg delivery totals stay forever. Gems, buildings, vehicles, and common research reset.",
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
            text: "Judge the whole run. A shift to Integrity can unlock several milestones elsewhere. Even 12 TE over six shifts meets the 2 TE/shift target.",
          },
          {
            type: "guide-link",
            slug: "pov-routes",
            sectionId: "milestones",
            text:
              "Shifts to 490 TE · " +
              [...povPaths]
                .sort((a, b) => a.shifts - b.shifts)
                .map((p) => p.title.replace(" route", "") + " " + p.shifts)
                .join(" · ") +
              " →",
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
    title: "PoV Sample Routes & Artifacts",
    shortTitle: "PoV Routes & Artifacts",
    lead: "Three simulated routes to 490 TE—General, Fast, and Low-shift—with upgrades, ships, and artifacts for every run.",
    summary:
      "General, Fast, and Low-shift routes to 490 TE with shift goals, fuel targets, and artifacts.",
    icon: "egg_integrity.png",
    keywords: [
      "pov guide",
      "cikcikrh",
      "crikcikrh",
      "ckrh",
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
      "wasmegg",
      "bock",
      "quick guide",
      "sample routes",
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
        id: "cikcikrh-loop",
        title: "Your first loop",
        blocks: [
          {
            type: "p",
            text: "Build income on the first pass, then loop back with more to spend. Only Humility lets you launch ships or swap artifacts.",
          },
          {
            type: "callout",
            tag: "First stop · Curiosity",
            text: "At 0 TE, egg sales barely pay—catch drones and open gift boxes for starting gems. Start Thursday to spend on Friday’s 70% research sale (Saturday adds ~1–2 days).",
          },
          {
            type: "route",
            items: [
              {
                title: "Pass 1 · Build",
                nodes: [research, silos, habs, trucks],
                text: "Buy research on Curiosity, two extra silos on Resilience for overnight earnings, habs on Integrity, and trucks on Kindness.",
              },
              {
                title: "Pass 2 · Expand",
                nodes: [research, habs, trucks],
                text: "Revisit Curiosity with higher income, then expand habs and shipping to match your new laying rate.",
              },
              {
                title: "Finish · Harvest",
                nodes: [
                  silos,
                  {
                    icon: "egg_humility.png",
                    label: "H",
                    sub: "Humility · Ships",
                  },
                ],
                text: "Deliver eggs on Resilience, then launch ships on Humility and equip your first artifacts.",
              },
            ],
          },
          {
            type: "p",
            text: "Time Curiosity for Friday’s 70% research sale, Integrity for 80% off habs, and Kindness for 75% off vehicles. Bank listed fuel totals before shifting; Humility fuels directly from the farm.",
          },
        ],
      },
      {
        id: "milestones",
        title: "Sample routes to 490 TE",
        icon: "egg_truth.png",
        blocks: [
          {
            type: "p",
            text: "Your first run takes about a week (~20 TE), and 80 TE takes ~2 months—you don’t need to plan all 490 TE upfront.",
          },
          {
            type: "p",
            text: "Of 100 simulated runs from 0 to 490 TE per route, the guide shows the median finisher. Prestige once all five eggs hit their lifetime delivery target. For the assumptions and finish-time ranges, see the",
            link: [
              "simulation report (PDF)",
              "/guide-data/pov-route-methods.pdf",
            ],
          },
          {
            type: "pov-path-picker",
            paths: workedPaths,
          },
          ...workedPaths,
          {
            type: "p",
            text: "From Tier 10 onward, buy the listed delivery upgrades and big egg-value multipliers first; keep other research under 1% of that price ceiling plus the cheapest tier unlocks.",
          },
          {
            type: "p",
            text: "Assumes Pro Permit, max epic research and colleggtibles, GE for crafting, Friday research sales (plus hab/vehicle sales on longer runs), and a 500T tank from 50 TE. If your drops or events differ, replan with",
            link: ascension,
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
            tag: "Ships · 500T tank at 50 TE",
            text: "Short Chicken Heavies and Corvettes for early Totems and Cubes; extended Defihents at 50 TE for T3 stones and starter delivery pieces; extended Henerprises (ExHens) from 80 TE for Metronomes, Compasses, Geodes, and T4 stones.",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Fill on the way to H.",
                text: "One 500T tank launches 7 extended Henerprises: bank 175T Curiosity, 175T Kindness, and 140T Resilience, and fuel Humility live.",
              },
              {
                lead: "Carry 140T Resilience through prestige.",
                text: "Bank it on your last R, then fill C and K next run to launch 7 extended Henerprises on H with zero extra shifts.",
              },
              {
                lead: "Time long stays for 2× Capacity.",
                text: "Two waves (6 ships) during a 48-hour Double Capacity event yield 12 ships of loot for zero extra shifts.",
              },
              {
                lead: "CKRH · Four shifts per refill.",
                text: "Visit C, K, and R to refill, then return to H.",
              },
            ],
          },
          {
            type: "p",
            text: "Craft your target items at home to improve your odds on the Path.",
          },
        ],
      },
      {
        id: "best-pov-gear",
        title: "When to swap sets",
        icon: "egg_humility.png",
        blocks: [
          {
            type: "p",
            text: "Only Humility lets you swap PoV artifacts, which carry over between runs. Use the best tiers you have.",
          },
          {
            type: "loadout-list",
            rows: [
              {
                name: "Earnings set · While you still need research",
                note: "Equip the Cube before leaving Humility so research costs less on Curiosity. Slot Lunar Stones to boost away earnings and close the app while saving up.",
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
                note: "Start collecting delivery artifacts on extended Defihents. Match laying to shipping with Tachyon Stones (laying) and Quantum Stones (shipping).",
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
                    icon: "afx_aurelian_brooch_4.png",
                    name: "Brooch / Chalice",
                    sub: "Stone holder",
                  },
                ],
              },
            ],
          },
          {
            type: "p",
            text: "Only equip a Gusset once you plan to keep it on—it locks once your flock needs the space. Any three-slot legendary can replace the Brooch.",
          },
          {
            type: "p",
            text: "To start the next run in your earnings set for zero shifts: prestige, ascend straight to H, equip it, and prestige again.",
          },
          {
            type: "guide-link",
            slug: "ship-loot",
            text: "Check which ships drop each artifact →",
          },
        ],
      },
    ],
  },
];
