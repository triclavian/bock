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
        time: days === 1 ? "1 day" : days + " days",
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
                .map((p) => p.title.replace(" path", "") + " " + p.shifts)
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
    title: "PoV Quick Routes & Artifacts",
    shortTitle: "PoV Routes & Artifacts",
    lead: "Follow one simulated run to 490 TE for each play style. Bock’s optimizer tracks upgrades, ship returns and deliveries across every shift.",
    summary:
      "Compare General, Fast and Low-shift routes to 490 TE with goals and artifacts for every stop.",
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
            text: "Each egg lets you upgrade one part of the same farm. Build income on the first pass, then revisit each egg with more to spend. Only Humility lets you launch ships or change artifacts.",
          },
          {
            type: "callout",
            tag: "First stop · Curiosity",
            text: "At 0 TE, egg sales barely pay. Catch drones and open gift boxes for starting gems. Start Thursday to spend on Friday’s 70% research sale (starting Saturday adds ~1–2 days).",
          },
          {
            type: "route",
            items: [
              {
                title: "Pass 1 · Build",
                nodes: [research, silos, habs, trucks],
                text: "Buy egg value and hatchery research on Curiosity, then two more silos on Resilience for overnight earnings. Add habs on Integrity and trucks on Kindness.",
              },
              {
                title: "Pass 2 · Expand",
                nodes: [research, habs, trucks],
                text: "Bring your higher income back to Curiosity. Buy another round of research, then expand habs and shipping to match your new laying rate.",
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
                text: "Return to Resilience with a bigger flock to deliver eggs there. Launch ships on Humility, collect the returns and equip your first artifacts.",
              },
            ],
          },
          {
            type: "p",
            text: "Aim to be on Curiosity for Friday’s 70% Common Research sale. Look for an 80% hab sale on Integrity and a 75% vehicle sale on Kindness.",
          },
          {
            type: "p",
            text: "Bank the listed totals before shifting. On Humility, fuel directly from the farm. Run short Chicken Heavies and Corvettes early, extended Defihents at 50 TE, then extended Henerprises (ExHens) from 80 TE.",
          },
        ],
      },
      {
        id: "milestones",
        title: "Three paths to 490 TE",
        icon: "egg_truth.png",
        blocks: [
          {
            type: "p",
            text: "From Tier 10 onward, buy the listed delivery upgrades and large egg-value multipliers first. For other research, spend up to 1% of the main price ceiling, plus the cheapest levels needed to open the next tier. Prestige after reaching the lifetime delivery target on each egg.",
          },
          {
            type: "p",
            text: "Each path follows one run with the median finish time of 100 simulations. The days, Truth Eggs and equipped artifacts come from that same run. Start on Thursday with an empty Virtue inventory. Home ship stars and crafting experience carry over.",
          },
          ...workedPaths,
          {
            type: "p",
            text: "Assumes a Pro Permit, max epic research and colleggtibles, Friday research sales (plus hab and vehicle sales on longer runs) and a 500T tank from 50 TE. If your drops or event dates differ, replan with",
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
            tag: "At 50 TE",
            text: "Use a 500T tank. Short Chicken Heavies and Corvettes supply early Totems and Cubes, extended Defihents supply T3 stones and starter delivery pieces, and extended Henerprises from 80 TE bring Metronomes, Compasses, Geodes and T4 stones.",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Fill on the way to H.",
                text: "Each fill covers seven extended Henerprises. Bank 175T Curiosity, 175T Kindness and 140T Resilience. Supply Humility eggs directly.",
              },
              {
                lead: "Carry 140T Resilience through prestige.",
                text: "Bank it on the last R, then fill C and K next run. Send seven extended Henerprises while delivering on H with no extra shifts.",
              },
              {
                lead: "Time long stays for 2× Capacity.",
                text: "During a 48-hour Double Capacity event, six extended Henerprises in two waves yield 12 ships of loot for zero extra shifts.",
              },
              {
                lead: "CKRH · Four shifts per refill.",
                text: "For each listed refill, visit C, K and R, then return to H to launch again.",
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
            text: "Only Humility lets you change PoV artifacts. Its ships build a separate inventory that carries over between runs. Use the best tiers you have.",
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
                note: "Start collecting delivery artifacts on extended Defihents. Match laying to shipping so eggs don’t go to waste. Use Tachyon Stones for laying and Quantum Stones for shipping.",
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
            text: "Equip the Gusset only when you’re ready to keep it on. You can’t remove it once the flock needs that extra space. Any three-slot legendary can replace the Brooch.",
          },
          {
            type: "p",
            text: "To start the next run with your Totem, claim your TE, ascend straight to H, equip earnings artifacts and prestige again. This costs zero shifts.",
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
