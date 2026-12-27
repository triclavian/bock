import { CATALOG, gearCode } from "../../domain/catalog.js";

// Use the same catalog items (including their actual sockets) as the optimizer.
function piece(id, code, name, stone) {
  const item = CATALOG.find(
    (a) => a.id === id && gearCode(a) + (a.rarity ? "" : "C") === code,
  );
  return {
    ...item,
    code,
    short: name,
    stones: Array.from({ length: item.slots }, stone),
  };
}

function earnings(totem, necklace, ankh, cube, tier = 3) {
  const lunar = () => CATALOG.find((a) => a.id === 33 && a.tier === tier);
  return [
    piece(0, totem, "Totem", lunar),
    piece(6, necklace, "Necklace", lunar),
    piece(12, ankh, "Ankh", lunar),
    piece(23, cube, "Cube", lunar),
  ];
}

// The fourth item only supplies sockets. Keep Quantum stones together so
// players can see exactly which sockets to change as the fleet improves.
function deliverySet(metro, compass, gusset, brooch, tier, quantum) {
  const stone = () => {
    const id = quantum-- > 0 ? 36 : 1;
    return CATALOG.find((a) => a.id === id && a.tier === tier);
  };
  return [
    piece(24, metro, "Metronome", stone),
    piece(27, compass, "Compass", stone),
    piece(8, gusset, "Gusset", stone),
    piece(21, brooch, "Brooch", stone),
  ];
}

const developed = earnings("T4R", "T4R", "T4R", "T4R");
const late = earnings("T4E", "T4E", "T4R", "T4R");
// A price ceiling fixes the rest of each research snapshot for the offline
// checks. Players only need the completed tiers and the last upgrade reached.
function checkpoint(ceiling, through, last, level, trains = 17, cars = 5) {
  return {
    ceiling,
    trains,
    cars,
    research: "Tiers 1–" + through + (last ? " + " + last + " " + level : ""),
  };
}
const dark = (price, level, trains) =>
  checkpoint(price, 8, "Dark Containment", level, trains);
const neural = (price, level, cars) =>
  checkpoint(price, 9, "Neural Net Refinement", level, 17, cars);
const relativity = (price, level, cars) =>
  checkpoint(
    price,
    level === 10 ? 11 : 9,
    "Relativity Optimization",
    level,
    17,
    cars,
  );
const complete = checkpoint(57, 13, null, null, 17, 10);

const first = earnings("T3C", "T2C", "T1C", "T2C");
const starter = earnings("T4C", "T2C", "T2C", "T2E", 2);
const defihent = earnings("T4C", "T3R", "T3C", "T2E");
const initialSet = deliverySet("T2R", "T3C", "T2E", "T3E", 3, 5);
const basicSet = deliverySet("T3R", "T3C", "T2E", "T3E", 3, 5);
const commonSet = (q) => deliverySet("T3E", "T3R", "T2E", "T4E", 3, q);
const advancedSet = (q) => deliverySet("T3E", "T4R", "T2E", "T4L", 4, q);
const generalSet = (q) => deliverySet("T3E", "T4R", "T4E", "T4L", 4, q);
const fastSet = (q) => deliverySet("T4E", "T4E", "T4E", "T4L", 4, q);
const fastLate = earnings("T4E", "T4E", "T4R", "T4E", 4);

// A row ends at a prestige. The starting egg costs no shift.
function stage(to, days, next, build, gear, batches = 0, target) {
  return { to, days, next, build, gear, batches, target };
}
const general = [
  stage(20, 2, first),
  stage(50, 14, starter),
  stage(80, 45, defihent, dark(33, 5, 16), initialSet),
  stage(
    100,
    100,
    earnings("T4R", "T4R", "T3R", "T4C"),
    dark(36, 10),
    basicSet,
    1,
    "Metronomes",
  ),
  stage(125, 120, developed, neural(38, 2, 6), commonSet(6), 2, "Compasses"),
  stage(160, 210, developed, neural(40, 5, 6), commonSet(5), 3, "Gussets"),
  stage(200, 220, late, neural(42.75, 9, 7), advancedSet(3), 2, "Compasses"),
  stage(250, 285, late, neural(45.25, 13, 7), advancedSet(3), 2, "Gussets"),
  stage(330, 335, late, relativity(49.25, 4, 8), generalSet(4)),
  stage(400, 230, late, relativity(54.25, 10, 9), generalSet(1)),
  stage(490, 340, null, complete, generalSet(0)),
];
// Hold the first three runs fixed. The early five-TE ascensions move the same
// ten ExHen tanks forward. See scripts/plan-pov.mjs for the checkpoint search.
const fastStages = [
  stage(20, 1, first),
  stage(50, 8, earnings("T4R", "T2R", "T2R", "T2E", 2)),
  stage(80, 42, earnings("T4R", "T3E", "T3R", "T2E"), dark(35, 8), initialSet),
  stage(
    85,
    23,
    developed,
    checkpoint(36.25, 8, "Timeline Diversion", 1),
    commonSet(7),
    1,
    "Metronomes",
  ),
  stage(
    90,
    29,
    developed,
    neural(37.25, 1, 6),
    deliverySet("T3E", "T4C", "T2E", "T4E", 3, 5),
    2,
    "Compasses",
  ),
  stage(
    95,
    33,
    late,
    neural(37.25, 1, 6),
    deliverySet("T3E", "T4R", "T2E", "T4E", 3, 5),
    3,
    "Gussets",
  ),
  stage(110, 53, fastLate, neural(38.25, 2, 6), generalSet(6), 2, "Compasses"),
  stage(135, 89, fastLate, neural(39.75, 5, 6), fastSet(6), 2, "Metronomes"),
  stage(165, 115, fastLate, neural(41, 6, 7), fastSet(5)),
  stage(205, 165, fastLate, neural(43.75, 11, 7), fastSet(4)),
  stage(245, 169, fastLate, neural(45.75, 14, 8), fastSet(3)),
  stage(280, 130, fastLate, relativity(49, 4, 8), fastSet(5)),
  stage(320, 121, fastLate, relativity(50.75, 6, 9), fastSet(3)),
  stage(
    350,
    88,
    fastLate,
    checkpoint(52.5, 10, "Relativity Optimization", 8, 17, 9),
    fastSet(2),
  ),
  stage(
    490,
    397,
    null,
    checkpoint(55, 12, "Relativity Optimization", 10, 17, 10),
    fastSet(0),
  ),
];
const low = [
  stage(20, 14, first),
  stage(50, 28, starter),
  stage(80, 50, defihent, dark(33, 5, 16), initialSet),
  stage(125, 270, developed, dark(36, 10), basicSet, 2, "Metronomes"),
  stage(180, 365, late, neural(40, 5, 6), commonSet(5), 1, "Compasses"),
  stage(250, 435, late, neural(44, 11, 7), advancedSet(3), 2, "Gussets"),
  stage(330, 370, late, relativity(49.25, 4, 8), advancedSet(3)),
  stage(490, 600, null, relativity(54.25, 10, 9), generalSet(1)),
];

// One tank per Humility visit. The guide uses rounded bank targets, checked
// against the exact Virtue fuel recipes in test-pov-paths. H is fueled live.
const shipNames = [
  "Chicken Ones",
  "Nines",
  "Heavies",
  "BCRs",
  "Quintillion Chickens",
  "Corvettes",
  "Galeggticas",
  "Defihents",
  "Voyeggers",
  "ExHens",
];
const opening = [
  [0, 4],
  [1, 6],
  [2, 12],
];
const corvettes = [
  [3, 15],
  [4, 18],
  [5, 21],
];
const refill = { bank: { C: "175T", K: "175T", R: "140T" }, flights: [[9, 7]] };

function firstTank(from, to, batches) {
  if (to === 20) return { bank: {}, flights: opening };
  if (to === 50)
    return {
      bank: { I: "290B" },
      flights: corvettes,
    };
  // All 27 Defihents + 30 Voyeggers alone would need 504T.
  if (from === 50)
    return {
      bank: { C: "305T", I: "5T", K: "165T" },
      flights: [
        [6, 24],
        [7, 27],
        [8, 27],
      ],
    };
  if (from === 80)
    return {
      bank: { C: "180T", K: "165T", R: "120T" },
      flights: [
        [8, 3],
        [9, 6],
      ],
    };
  return batches ? refill : { bank: {}, flights: [] };
}

function stops({ from, to, build, batches }, stages) {
  const slow = stages === low;
  const skipSilos = stages === fastStages && (from <= 50 || batches > 0);
  const steps = [];
  const stop = (egg, goal, fuel) => steps.push({ egg, goal, fuel });
  const tank = firstTank(from, to, batches);
  const { bank } = tank;
  function launch({ flights }) {
    const goal = flights
      .map(([id, count]) => count + " " + shipNames[id])
      .join(" → ");
    steps.push({ egg: "H", goal: "Send " + goal, flights });
  }
  const firstPass = (research, habs, vehicles) => {
    stop("C", research);
    if (!skipSilos) stop("R", from >= 250 ? "6 silos" : "3 silos");
    stop("I", habs);
    stop("K", vehicles);
  };
  if (to === 20) {
    firstPass(
      "Tiers 1–4 + Shell Fortification 4",
      "4 Bunkers",
      "7 Double Semis",
    );
    stop("C", "Tiers 1–5 + Internal Hatchery Expansion 9");
    stop("I", "4 Eggkeas");
    if (!slow) stop("K", "10 Double Semis");
    stop("R", skipSilos ? "3 silos" : "Deliver");
    launch(tank);
  } else if (to === 50) {
    if (slow) {
      firstPass(
        "Tiers 1–5 + Internal Hatchery Expansion 5",
        "4 Hangars",
        "9 Mega Semis",
      );
      stop("C", "Tiers 1–6 + Time Compression 9");
    } else {
      firstPass("Tiers 1–5 + Egg Loading Bots 1", "4 Towers", "10 Mega Semis");
      stop("C", "Tiers 1–6 + Crystalline Shelling 1");
    }
    stop("I", "4 Eggtopias", bank.I);
    stop("K", "12 Hover Semis");
    stop("R", "5 silos");
    launch(tank);
  } else {
    if (from >= 250) {
      firstPass(
        "Tiers 1–8 + Dark Containment 2",
        "4 Chicken Universes",
        "15 trains × 5 cars",
      );
    } else {
      if (from === 50)
        firstPass(
          "Tiers 1–6 + Time Compression 9",
          "4 Monoliths",
          "4 trains × 5 cars",
        );
      else
        firstPass(
          "Tiers 1–7 + Neural Linking 5",
          "4 Planet Portals",
          "8 trains × 5 cars",
        );
      // Buy the large fleet and habs before saving for the last research pass.
      stop(
        "C",
        from === 50
          ? "Tiers 1–8 + Dark Containment 3"
          : "Tiers 1–8 + Dark Containment 5",
      );
      stop("I", "4 Chicken Universes", bank.I);
      stop("K", (from === 50 ? 15 : 16) + " trains × 5 cars");
    }
    stop("C", build.research, bank.C);
    stop("K", build.trains + " trains × " + build.cars + " cars", bank.K);
    if (from === 50 || batches) {
      stop("R", from === 50 ? "5 silos" : "6 silos", bank.R);
      launch(tank);
      for (let batch = 1; batch < batches; batch++) {
        for (const egg of "CKR") stop(egg, "", refill.bank[egg]);
        launch(refill);
      }
    } else stop("H", "Equip delivery set");
    for (const egg of "KCIR") stop(egg, "");
  }
  const route = steps.map((s) => s.egg).join("");
  for (const egg of "CIKRH") steps[route.lastIndexOf(egg)].finish = true;
  return steps;
}

function path(title, text, stages) {
  return {
    type: "pov-path",
    open: stages === general,
    title,
    text,
    rows: stages.map((run, i) => {
      const from = stages[i - 1]?.to ?? 0;
      const { days, to, batches, target, build } = run;
      const steps = stops({ ...run, from }, stages);
      const route = steps.map((s) => s.egg).join("");
      const exhens = steps.reduce(
        (total, step) =>
          total + (step.flights?.find(([id]) => id === 9)?.[1] ?? 0),
        0,
      );
      const name = batches
        ? "Send " + exhens + " ExHens for " + target
        : to <= 50
          ? "Craft a T" + (to === 20 ? 3 : 4) + " Lunar Totem"
          : from === 50
            ? "Send 27 Voyeggers"
            : "Deliver with " + build.cars + "-car trains";
      return {
        ...run,
        from,
        steps,
        route,
        name,
        shifts: steps.length - 1,
        time:
          days === 1
            ? "1 day"
            : days < 60
              ? days + " days"
              : Number((days / 30.4375).toFixed(1)) + " months",
      };
    }),
  };
}
export const povPaths = [
  path(
    "General path",
    "Buy silos early for longer breaks. Use ship drops to build your next set.",
    general,
  ),
  path(
    "Fast path",
    "Prestige at 85, 90 and 95 TE to build gear sooner. Assumes autoclicker play, high-star ships, high crafting and immediate relaunches.",
    fastStages,
  ),
  path(
    "Low-shift path",
    "Prestige at 20 TE and restart with a T3 Totem. Budget an hour a day for drones early on. Buy on sale and keep silos filled.",
    low,
  ),
];
