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

export function earnings(totem, necklace, ankh, cube, tier = 3) {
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
export function deliverySet(metro, compass, gusset, brooch, tier, quantum) {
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
const tenCars = checkpoint(54.5, 12, "Relativity Optimization", 10, 17, 10);
const towerResearch = checkpoint(19, 5, "Genetic Purification", 12);
const diversion = checkpoint(36.5, 9, "Timeline Diversion", 2);
const sixCars = neural(37.25, 1, 6);
const sevenCars = neural(41, 6, 7);
const eightCars = neural(45.5, 13, 8);
const nineCars = relativity(50, 5, 9);
const earlyFleet = new Map([
  [110, sixCars],
  [135, sevenCars],
  [165, sevenCars],
  [200, eightCars],
  [240, eightCars],
  [275, nineCars],
  [315, nineCars],
]);

const first = earnings("T3C", "T2C", "T1C", "T2C");
const starter = earnings("T4C", "T2C", "T2C", "T2E", 2);
const defihent = earnings("T4C", "T3R", "T3C", "T2E");
const initialSet = deliverySet("T2R", "T3C", "T2E", "T3E", 3, 5);
const basicSet = deliverySet("T3R", "T3C", "T2E", "T3E", 3, 5);
const commonSet = (q) => deliverySet("T3E", "T3R", "T2E", "T4E", 3, q);
const advancedSet = (q) => deliverySet("T3E", "T4R", "T2E", "T4L", 4, q);
const generalSet = (q) => deliverySet("T3E", "T4R", "T4E", "T4L", 4, q);
const epicMetro = deliverySet("T4E", "T4R", "T4E", "T4L", 4, 3);
const epicSet = (q) => deliverySet("T4E", "T4E", "T4E", "T4L", 4, q);
const mixedSet = (q) => deliverySet("T4E", "T4L", "T4L", "T4L", 4, q);
const maxSet = (q) => deliverySet("T4L", "T4L", "T4L", "T4L", 4, q);

const epicTotem = earnings("T4E", "T4L", "T3L", "T4E", 4);
const legendaryTotem = earnings("T4L", "T4L", "T3L", "T4L", 4);
const legendary = earnings("T4L", "T4L", "T4L", "T4L", 4);

// A row ends at a prestige. The starting egg costs no shift.
function stage(to, days, next, build, gear, batches = 0, target) {
  return { to, days, next, build, gear, batches, target };
}
const refill = { bank: { C: "175T", K: "175T", R: "140T" }, flights: [[9, 7]] };

// Use the previous run’s final R instead of adding an R stop before H.
function carryFuel(run, target) {
  return { ...run, batches: 1, carry: refill.bank.R, target };
}
const general = [
  stage(20, 4, first),
  stage(50, 14, starter),
  stage(80, 50, defihent, dark(33, 5, 16), initialSet),
  stage(
    85,
    80,
    developed,
    diversion,
    commonSet(7),
    3,
    "Metronomes and Compasses",
  ),
  stage(120, 125, developed, neural(37.75, 2, 6), commonSet(6), 3, "Gussets"),
  stage(170, 255, late, neural(39.75, 5, 6), advancedSet(4), 2, "Compasses"),
  stage(210, 205, late, neural(43.75, 11, 7), generalSet(3), 2, "Gussets"),
  carryFuel(
    stage(265, 270, late, neural(45.75, 14, 8), epicMetro),
    "Metronomes",
  ),
  carryFuel(stage(340, 270, late, nineCars, epicSet(3)), "Compasses"),
  stage(490, 465, null, tenCars, epicSet(0)),
];
// Eight tank visits at 80 TE, two at 85. Buy trains during the research
// phase of each subsequent run. Skip a return to K if the fleet is complete.
const fastStages = [
  stage(20, 1, first),
  stage(50, 8, earnings("T4R", "T2R", "T2R", "T2E", 2)),
  stage(
    80,
    28,
    earnings("T4R", "T3E", "T3R", "T2E"),
    dark(33.5, 6, 16),
    initialSet,
  ),
  stage(85, 63, epicTotem, diversion, generalSet(8), 8, "delivery gear"),
  stage(110, 55, epicTotem, neural(39, 3, 6), epicSet(7), 2, "Metronomes"),
  carryFuel(
    stage(135, 76, legendaryTotem, neural(40.5, 6, 6), epicSet(6)),
    "Totems",
  ),
  carryFuel(
    stage(165, 94, legendaryTotem, neural(43.25, 10, 7), mixedSet(4)),
    "Gussets",
  ),
  carryFuel(
    stage(200, 117, legendary, neural(45, 13, 7), mixedSet(4)),
    "Ankhs",
  ),
  carryFuel(
    stage(240, 137, legendary, relativity(47, 2, 8), maxSet(7)),
    "Metronomes",
  ),
  stage(275, 87, legendary, nineCars, maxSet(4)),
  stage(315, 93, legendary, relativity(51.5, 7, 9), maxSet(4)),
  stage(
    490,
    426,
    null,
    checkpoint(55, 12, "Relativity Optimization", 10, 17, 10),
    maxSet(1),
  ),
];
const low = [
  stage(20, 14, first),
  stage(50, 28, starter),
  stage(80, 55, defihent, dark(33, 5, 16), initialSet),
  stage(125, 270, developed, dark(36, 10), basicSet, 2, "Metronomes"),
  stage(180, 365, late, neural(40, 5, 6), commonSet(5), 1, "Compasses"),
  stage(250, 435, late, neural(44, 11, 7), advancedSet(3), 2, "Gussets"),
  carryFuel(
    stage(330, 380, late, relativity(49.25, 4, 8), advancedSet(3)),
    "Gussets",
  ),
  stage(490, 590, null, tenCars, generalSet(0)),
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

function stops({ from, to, build, batches, carry }, stages, nextRun) {
  const slow = stages === low;
  const fast = stages === fastStages;
  const direct = from >= (fast ? 250 : 170);
  const skipSilos = fast && (from <= 50 || (batches && !carry));
  const steps = [];
  const stop = (egg, goal, fuel) => {
    if (egg === "C" && goal)
      steps.push({ egg, goal: goal.research, ceiling: goal.ceiling, fuel });
    else steps.push({ egg, goal, fuel });
  };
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
    if (!skipSilos) stop("R", direct ? "6 silos" : "3 silos");
    stop("I", habs);
    stop("K", vehicles);
  };
  if (to === 20) {
    firstPass(
      checkpoint(15, 4, "Shell Fortification", 4),
      "4 Bunkers",
      "7 Double Semis",
    );
    stop("C", checkpoint(18, 5, "Internal Hatchery Expansion", 9));
    stop("I", "4 Eggkeas");
    if (!slow) stop("K", "10 Double Semis");
    stop("R", skipSilos ? "3 silos" : "Deliver");
    launch(tank);
  } else if (to === 50) {
    if (slow) {
      firstPass(
        checkpoint(17, 5, "Internal Hatchery Expansion", 5),
        "4 Hangars",
        "9 Mega Semis",
      );
      stop("C", checkpoint(23, 6, "Time Compression", 9));
    } else {
      firstPass(
        checkpoint(18, 5, "Internal Hatchery Expansion", 9),
        "4 Towers",
        "10 Mega Semis",
      );
      stop("C", checkpoint(24, 6, "Hover Upgrades", 3));
    }
    stop("I", "4 Eggtopias", bank.I);
    stop("K", "12 Hover Semis");
    stop("R", "5 silos");
    launch(tank);
  } else {
    const fleet = ({ trains, cars }, fuel) =>
      stop("K", trains + " trains × " + cars + " cars", fuel);
    // Buy the same six-car fleet on the preceding K when income allows.
    const earlySix = !fast && from >= 120 && !direct;
    if (from === 50) {
      firstPass(towerResearch, "4 Towers", "10 Mega Semis");
      stop("C", checkpoint(27, 7, "Neural Linking", 5));
      stop("I", "4 Planet Portals");
      stop("K", "8 trains × 5 cars");
      stop("C", fast ? dark(32, 3, 15) : build, fast ? undefined : bank.C);
      stop("I", "4 Chicken Universes", bank.I);
      if (fast) {
        stop("K", "15 trains × 5 cars");
        stop("C", build, bank.C);
      }
      fleet(build, bank.K);
    } else {
      if (direct) {
        firstPass(dark(31, 2, 15), "4 Chicken Universes", "15 trains × 5 cars");
      } else {
        firstPass(
          checkpoint(22, 5, "Time Compression", 6),
          "4 Eggtopias",
          "10 Hover Semis",
        );
        stop("C", earlySix ? sixCars : dark(33, 5, 16));
        stop("I", "4 Chicken Universes");
        if (earlySix) fleet(sixCars, bank.K);
        else stop("K", "16 trains × 5 cars");
      }
      const via = fast && earlyFleet.get(from);
      if (via) {
        stop("C", via);
        fleet(via, via.cars === build.cars ? bank.K : undefined);
      }
      stop("C", build, bank.C);
      if (!earlySix && via?.cars !== build.cars) fleet(build, bank.K);
    }
    if (from === 50 || batches) {
      if (!carry)
        stop("R", from === 50 ? "5 silos" : direct ? "" : "6 silos", bank.R);
      launch(tank);
      for (let batch = 1; batch < batches; batch++) {
        for (const egg of "CKR") stop(egg, "", refill.bank[egg]);
        launch(refill);
      }
    } else stop("H", "Equip delivery set");
    for (const egg of "KCI") stop(egg, "");
    stop("R", "", nextRun?.carry);
  }
  const route = steps.map((s) => s.egg).join("");
  for (const egg of "CIKRH") steps[route.lastIndexOf(egg)].finish = true;
  return steps;
}

function path(title, text, stages) {
  const rows = stages.map((run, i) => {
    const from = stages[i - 1]?.to ?? 0;
    const { days, to, batches, target, build } = run;
    const steps = stops({ ...run, from }, stages, stages[i + 1]);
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
  });
  const shifts = rows.reduce((sum, row) => sum + row.shifts, 0);
  return {
    type: "pov-path",
    open: stages === general,
    title,
    text,
    rows,
    shifts,
  };
}
export const povPaths = [
  path(
    "General path",
    "Buy silos early. Aim for epic delivery gear with level 20–25 crafting and 83 ExHens.",
    general,
  ),
  path(
    "Fast path",
    "Assumes an autoclicker, high-star ships, immediate relaunches and level 30 crafting with high craft counts. T4L earnings at 200 TE and T4L delivery by 240 TE.",
    fastStages,
  ),
  path(
    "Low-shift path",
    "Prestige at 20 TE and restart with a T3 Totem. Budget an hour a day for drones early on. Send 41 ExHens across four runs.",
    low,
  ),
];
