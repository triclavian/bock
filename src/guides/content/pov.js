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

// Each row describes one ascension. Fast runs skip the early silo stop until 125 TE.
const opening = "CRIKCIKRH";
const delivery = "CRIKCHKCIRH";
const ascensions = [
  {
    to: 20,
    route: opening,
    time: [2, "day"],
    fastTime: [1, "day"],
    focus: "Buy two extra silos and craft a T3 Lunar Totem.",
    detail: [
      "On C, spend drone and gift gems on Nutritional Supplements, Comfortable Nests and Internal Hatcheries. On your return, buy Improved Genetics and Depot Worker Exoskeletons.",
      "Buy silos 2 and 3 on R for nine hours away. On the second pass, aim for four Eggkeas on I and seven Double Semis on K.",
      "Bank 10M Integrity per short BCR. On H, launch Chicken Ones, Nines and Heavies until BCRs unlock. Combine six T2 Lunar Totems into a T3 and equip it before prestige.",
    ],
    fastFocus: "Drone income and manual hatch rate",
    fastDetail: [
      "Skip the first R. Buy Better Incubators and Rooster Booster for faster refills, then Coordinated Clucking for the running bonus.",
      "Bank 10M Integrity per short BCR. Craft and equip a T3 Lunar Totem on H for the next build.",
    ],
  },
  {
    to: 50,
    route: opening,
    time: [2, "week"],
    fastTime: [8, "day"],
    focus: "Send short Corvettes or Galeggticas for a T4C Lunar Totem.",
    detail: [
      "On C, buy Improved Genetics, Even Bigger Eggs and Egg Loading Bots. On I, upgrade HAB 10,000s to Eggtopias. On K, replace Mega Semis with Hover Semis.",
      "Bank 5B Integrity per short Cornish-Hen Corvette or 200B each of Integrity and Curiosity per short Galeggtica.",
      "Craft a T4C Lunar Totem with six T3 Totems and one T2 Solar Titanium. Combine ten T1 Solar Titanium for one T2. Socket two Lunar Stones in a T2E Puzzle Cube.",
    ],
    fastFocus: "Ship turnaround and T4 Lunar Totem materials",
    fastDetail: [
      "With max FTL, send short Corvettes every 96 minutes with 5B Integrity each, or short Galeggticas every 144 minutes with 200B each of Integrity and Curiosity.",
      "Combine six T2 Lunar Totems per T3. Save six T3s and one T2 Solar Titanium per attempt at a T4R or better. Put two Lunar Stones in a T2E Cube.",
    ],
  },
  {
    to: 80,
    route: opening,
    time: [5, "week"],
    fastTime: [12, "day"],
    focus: "Buy Hyperloops and target Necklaces and Ankhs on short Defihents.",
    detail: [
      "Time the second C for Friday’s 70% sale. Buy Time Compression for laying, Hover Upgrades for shipping and Autonomous Vehicles for more train slots.",
      "Replace Planet Portals with Chicken Universes on I. On K, add cars to the shortest Hyperloops first, up to five per train.",
      "Bank 1T each of C and K per short Defihent, or 3T each for extended flights targeting Lunar or Shell Stones. Equip Demeter’s Necklace and Tungsten Ankh alongside the Totem and Cube.",
    ],
    fastFocus: "Friday research sale and Defihent flight times",
    fastDetail: [
      "Buy Time Compression and Hover Upgrades on the second C. Reserve 1T each of C and K per short Defihent.",
      "At max FTL, run 3h 12m shorts for Demeter’s Necklaces and Tungsten Ankhs. Reserve 19h 12m extended flights for Lunar or Shell Stones.",
    ],
  },
  {
    to: 100,
    route: "CRIKCIRH CKRH",
    time: [2.5, "month"],
    fastTime: [24, "day"],
    focus: "Unlock ExHens and finish all 17 Hyperloops on the refill K.",
    detail: [
      "On the first K, buy five-car Hyperloops in the slots you’ve unlocked. On the second C, max Autonomous Vehicles and buy Graviton Coupling 1 for six-car trains. Finish four Chicken Universes on I.",
      "Bank 175T C, 175T K and 140T R per seven ExHens. Supply 25T H directly per launch and budget 310d gems each.",
      "Target Quantum Metronomes if laying lags. If trucks fill first, target Interstellar Compasses and socket Quantum Stones.",
    ],
    fastFocus: "Delivery and three ExHen waves per tank",
    fastDetail: [
      "Finish Autonomous Vehicles on C and buy the remaining Hyperloops on the refill K. Buy Graviton Coupling 1 to unlock the sixth car.",
      "Reserve 310d gems per ExHen. Launch 3 + 3 + 1 while delivering on H. At max FTL the seventh returns after 4.8 days.",
    ],
  },
  {
    to: 125,
    route: "CRIKCIRH (CKRH ×2)",
    time: [4, "month"],
    fastTime: [42, "day"],
    focus: "Use two refills to craft T3 Metronomes and upgrade Compasses.",
    detail: [
      "Buy Dark Containment and Neural Net Refinement for shipping. Finish 17 six-car trains on the first refill K.",
      "Use up to 14 ExHens to target Quantum Metronomes or Mercury’s Lenses. Each T3 attempt costs seven T2 Metronomes and four T3 Lenses. Keep a T3E for its two sockets.",
      "For a T4 Interstellar Compass, save ten T3 Compasses and four T3 Tau Ceti Geodes. Target Geodes once you have the Compasses.",
    ],
    fastFocus: "Fleet capacity and Compass materials",
    fastDetail: [
      "Buy Graviton Coupling 1 and fill all 17 trains to six cars. Add Neural Net Refinement if the fleet still caps sales.",
      "Split 14 ExHens between Quantum Metronomes and Interstellar Compasses. Reserve four T3 Tau Ceti Geodes per T4 craft of either artifact.",
    ],
  },
  {
    to: 160,
    route: "CRIKCH (CKRH ×3) KCIR",
    time: [4.5, "month"],
    fastTime: [2.2, "month"],
    focus:
      "Extend trains to seven cars. Target Gussets on three ExHen refills.",
    detail: [
      "Run up to 21 ExHens on three refills. For an opening batch, reserve 20T Resilience per launch on the previous run’s last R, before spending it on ships.",
      "Buy Graviton Coupling 2 and Wormhole Dampening on C. Add the seventh car to each train on K.",
      "On the last H, equip a T3E Metronome, T3R Compass, T2E Gusset and T4E Brooch. Start with five T3 Tachyon and two T3 Quantum Stones.",
    ],
    fastFocus: "Delivery during three 500T refills",
    fastDetail: [
      "Restore the first R for overnight silos. For seven opening launches, carry 140T R into the run.",
      "Buy Graviton Coupling 2 before the last refill K. Equip delivery gear on the last H so the entire H → K → C → I → R stretch uses it.",
    ],
  },
  {
    to: 200,
    route: "CRIKCH (CKRH ×2) KCIR",
    time: [5, "month"],
    fastTime: [3.7, "month"],
    focus: "Craft a T4R Compass and swap the Chalice for three stone slots.",
    detail: [
      "Max Dark Containment. Buy Neural Net Refinement for shipping and Timeline Diversion for laying.",
      "Use the two ExHen refills for Interstellar Compasses and Tau Ceti Geodes. Save ten T3 Compasses and four T3 Geodes per T4 attempt.",
      "On the last H, replace the Chalice with a T4L Brooch, Necklace or Totem. Try five T4 Tachyon and three T4 Quantum Stones across eight slots.",
    ],
    fastFocus: "Full-hab laying versus seven-car shipping",
    fastDetail: [
      "With full habs, buy Timeline Diversion if trains have spare capacity. Buy Neural Net Refinement if shipping is capped.",
      "Replace the Chalice on the last H with a three-slot legendary. Use Tachyon Stones for laying or Quantum Stones for shipping.",
    ],
  },
  {
    to: 250,
    route: "CRIKCH (CKRH ×2) KCIR",
    time: [6, "month"],
    fastTime: [4.2, "month"],
    focus: "Extend trains to eight cars and craft for a T4E Gusset.",
    detail: [
      "Buy Graviton Coupling 3, then add one car to each seven-car train. Buy Hyper Portalling if shipping still limits deliveries.",
      "Each T4 Gusset attempt costs eight T3 Gussets and three T3 Gold Meteorites. Target the missing ingredient on ExHens. Keep the two-slot T2E until you get a T4E.",
      "On H, start with four T4 Tachyon and four T4 Quantum Stones. Swap one T4 Quantum for a T4 Tachyon only when shipping exceeds laying by more than 5%.",
    ],
    fastFocus: "Eight-car shipping and the 11-slot delivery set",
    fastDetail: [
      "Buy Graviton Coupling 3 and Hyper Portalling. Fit the eighth cars on K before the final H gear swap.",
      "Reserve three sockets each on the T4L Metronome, Gusset and fourth legendary, plus two on the T4L Compass. Add Quantum Stones while shipping trails laying.",
    ],
  },
  {
    to: 330,
    route: delivery,
    time: [7.5, "month"],
    fastTime: [5.2, "month"],
    focus: "Skip refills. Buy Graviton Coupling 4 for nine-car trains.",
    detail: [
      "Time your second C for Friday’s 70% sale. Aim for Neural Net Refinement 23, Hyper Portalling 12 and Relativity Optimization 7.",
      "On H, equip the T3E Metronome, T4R Compass, T4E Gusset and a three-slot legendary. Fit six T4 Tachyon and two T4 Quantum Stones, then buy the ninth cars on K.",
    ],
    fastFocus: "Tier 13 research costs and train length",
    fastDetail: [
      "Use Friday’s 70% discount on the second C. Prioritize Graviton Coupling and Hyper Portalling if shipping lags, Relativity Optimization if laying lags.",
      "If Tier 13 stalls near 300 TE, an extra prestige banks about 117× earnings from 50 new TE. Budget another rebuild and its shifts.",
    ],
  },
  {
    to: 400,
    route: delivery,
    time: [6.5, "month"],
    fastTime: [4.9, "month"],
    focus: "Max Graviton Coupling and extend every Hyperloop to ten cars.",
    detail: [
      "Finish Wormhole Dampening 25, Hyper Portalling 25 and Relativity Optimization 10 on C.",
      "On H, replace both Quantum Stones with T4 Tachyon Stones. Buy the tenth cars on K before the long delivery stops. At 9.45q/hour, allow 37.4 days per egg.",
    ],
    fastFocus: "12q/hour cap · 147 days of delivery",
    fastDetail: [
      "Max Graviton Coupling, Hyper Portalling and Relativity Optimization. Leave H with ten T4 Tachyon Stones and one T4 Quantum Stone, then extend all 17 trains to ten cars.",
      "Eleven Tachyon Stones cap shipping at 11.82q/hour. The Quantum Stone saves about 2.3 days across the five eggs.",
    ],
  },
  {
    to: 490,
    route: delivery,
    time: [10.5, "month"],
    fastTime: [7.9, "month"],
    focus: "Disable fuel storage and skip all ship launches.",
    detail: [
      "Buy four Chicken Universes and max Wormhole Dampening. Finish all 17 ten-car trains before settling on K.",
      "Run eight T4 Tachyon Stones for 60.7 days per egg. With the full 11-slot legendary set, switch to ten T4 Tachyon Stones and one T4 Quantum Stone.",
    ],
    fastFocus: "12q/hour cap · 239 days of delivery",
    fastDetail: [
      "Turn off fuel storage. For 30 hours away, buy all ten silos on R. Extend all 17 trains to ten cars on K.",
      "Budget 47.8 days per egg. Setup and empty silos together can cost at most 34 hours.",
    ],
  },
];

function samplePath(fast) {
  return {
    type: "pov-path",
    fast,
    title: fast ? "Fast path" : "General path",
    text: fast
      ? "Skip the early silo stop through 125 TE. Assumes autoclicker play, immediate relaunches, high ship stars and a high crafting level."
      : "Equip the Lunar Totem and Puzzle Cube before each research build. Switch to this delivery set on H by 330 TE.",
    caption: fast
      ? "T4L Metronome, Compass and Gusset + a three-slot T4L. Ten T4 Tachyon Stones and one T4 Quantum Stone."
      : "T3E Metronome, T4R Compass, T4E Gusset and a three-slot T4L. Eight T4 Tachyon Stones.",
    rows: ascensions.map((run, i) => {
      const route =
        fast && run.to <= 125 ? run.route.replace(/^CR/, "C") : run.route;
      const shifts =
        route
          .replace(/\(CKRH ×(\d)\)/, (_, n) => "CKRH".repeat(Number(n)))
          .replaceAll(" ", "").length - 1;
      const [count, unit] = fast ? run.fastTime : run.time;
      return {
        from: ascensions[i - 1]?.to ?? 0,
        to: run.to,
        route,
        shifts,
        time: count + " " + unit + (count === 1 ? "" : "s"),
        days: count * { day: 1, week: 7, month: 365.25 / 12 }[unit],
        name: fast ? run.fastFocus : run.focus,
        steps: fast ? run.fastDetail : run.detail,
      };
    }),
  };
}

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
    lead: "Start on Curiosity for research. Add silos on Resilience, habs on Integrity and vehicles on Kindness. Only Humility lets you change artifacts or launch ships.",
    summary:
      "Plan your first Curiosity stop, choose gear on Humility and follow a sample route to 490 TE.",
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
            text: "The first three ships run on Humility eggs alone. Bank Integrity eggs for BCRs and Cornish-Hen Corvettes. Add Curiosity eggs for Galeggticas. You can only fuel the ship itself on Humility.",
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
            tag: "Before 80 → 100 TE",
            text: "Upgrade your home Fuel Tank to 500T (Pro Permit, 14M Golden Eggs from 100T). A full refill supports seven Extended Henerprises (ExHens) on Humility. A 100T tank only fuels one, so you get far fewer chances at good artifacts.",
          },
          {
            type: "bullets",
            items: [
              {
                lead: "Fill on the way to H.",
                text: "For seven ExHens, store at least 175T Curiosity, 175T Kindness and 140T Resilience. Leave a little extra where possible and check the actual amounts before shifting. Supply Humility eggs directly. For smaller tanks, budget 25T C, 25T K and 20T R per ship.",
              },
              {
                lead: "CKRH · Four shifts per refill.",
                text: "From Humility, refill on Curiosity, Kindness and Resilience, then return to Humility to launch again. Aim for Double Capacity when it’s close.",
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
            text: "Pro Permit, max epic research and max colleggtibles. Upgrade the Fuel Tank from 100T to 500T before 80 TE (14M Golden Eggs).",
          },
          samplePath(false),
          samplePath(true),
        ],
      },
    ],
  },
];
