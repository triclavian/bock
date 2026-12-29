import { ascension } from "./reading.js";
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
// checks. Above 10^33, Curiosity buys delivery research and big multipliers
// up to the ceiling and caps non-delivery research at 1% (plus prerequisites).
function checkpoint(ceiling, through, last, level, trains = 17, cars = 5) {
  return {
    ceiling,
    trains,
    cars,
    research: "Tiers 1–" + through + (last ? " + " + last + " " + level : ""),
  };
}
function selective(ceiling, through, targets, cars, trains = 17) {
  return {
    ceiling,
    trains,
    cars,
    research: "Tiers 1–" + through + " + " + targets,
  };
}
const dark = (price, level, trains) =>
  checkpoint(price, 8, "Dark Containment", level, trains);
const fullFleet = selective(
  55,
  12,
  "Hyper Portalling 24, Relativity Optimization max",
  10,
);
const towerResearch = checkpoint(19, 5, "Genetic Purification", 12);
const sixCars = selective(
  37.25,
  9,
  "Dark Containment 12, Timeline Diversion 6, Graviton Coupling 1",
  6,
);
const sevenCars = selective(
  41.25,
  9,
  "Dark Containment 18, Timeline Diversion 23, Wormhole Dampening 1, Graviton Coupling 2",
  7,
);
const eightCars = selective(
  45.5,
  9,
  "Dark Containment max, Timeline Diversion 41, Wormhole Dampening 11, Graviton Coupling 3",
  8,
);
const nineCars = selective(
  50,
  9,
  "Dark Containment max, Timeline Diversion max, Wormhole Dampening 21, Graviton Coupling 4, Hyper Portalling 8, Relativity Optimization 5",
  9,
);
const earlyFleet = new Map([
  [80, sixCars],
  [103, sixCars],
  [127, sevenCars],
  [146, sevenCars],
  [180, eightCars],
  [220, eightCars],
  [265, nineCars],
  [305, nineCars],
  [335, nineCars],
]);

const first = earnings("T3C", "T2C", "T1C", "T2C");
const starter = earnings("T4C", "T2C", "T2C", "T2E", 2);
const fastStarter = earnings("T4C", "T2R", "T2R", "T2E", 2);
const defihent = earnings("T4R", "T3E", "T3R", "T3R");
const fastDefihent = earnings("T4E", "T4E", "T3R", "T3R");
const initialSet = deliverySet("T2R", "T3C", "T2E", "T3E", 3, 5);
const commonSet = (q) => deliverySet("T3E", "T3R", "T2E", "T4E", 3, q);
const midSet = (q) => deliverySet("T3E", "T4R", "T4E", "T4E", 4, q);
const generalSet = (q) => deliverySet("T3E", "T4R", "T4E", "T4L", 4, q);
const epicMetro = (q) => deliverySet("T4E", "T4R", "T4E", "T4L", 4, q);
const epicSet = (q) => deliverySet("T4E", "T4E", "T4E", "T4L", 4, q);
const fastMidSet = (q) => deliverySet("T4E", "T4L", "T4E", "T4L", 4, q);
const mixedSet = (q) => deliverySet("T4E", "T4L", "T4L", "T4L", 4, q);
const maxSet = (q) => deliverySet("T4L", "T4L", "T4L", "T4L", 4, q);

const fastEarlyEpic = earnings("T4E", "T4L", "T3L", "T4E", 3);
const epicTotem = earnings("T4E", "T4L", "T3L", "T4E", 4);
const legendaryTotem = earnings("T4L", "T4L", "T3L", "T4E", 4);
const legendary = earnings("T4L", "T4L", "T3L", "T4L", 4);

// A row ends at a prestige. The starting egg costs no shift.
function stage(to, days, next, build, gear, batches = 0, target) {
  return {
    to,
    perEgg: Math.floor(to / 5),
    days,
    next,
    build,
    gear,
    batches,
    target,
  };
}
const refill = { bank: { C: "175T", K: "175T", R: "140T" }, flights: [[9, 7]] };

// Use the previous run’s final R instead of adding an R stop before H.
function carryFuel(run, target) {
  return { ...run, batches: run.batches || 1, carry: refill.bank.R, target };
}
const general = [
  stage(21, 6, first),
  stage(51, 17, starter),
  stage(80, 72, defihent, dark(33, 5, 16), initialSet),
  carryFuel(
    stage(104, 80, developed, sixCars, commonSet(7), 3),
    "Geodes and Metronomes",
  ),
  carryFuel(
    stage(
      121,
      74,
      late,
      selective(
        38.5,
        9,
        "Dark Containment 14, Timeline Diversion 11, Graviton Coupling 1",
        6,
      ),
      commonSet(6),
      3,
    ),
    "Metronomes",
  ),
  carryFuel(
    stage(
      170,
      222,
      late,
      selective(
        40.25,
        9,
        "Dark Containment 17, Timeline Diversion 18, Graviton Coupling 1",
        6,
      ),
      generalSet(5),
      2,
    ),
    "Gussets",
  ),
  carryFuel(
    stage(
      220,
      249,
      epicTotem,
      selective(
        43.75,
        9,
        "Dark Containment 23, Timeline Diversion 33, Wormhole Dampening 7, Graviton Coupling 2",
        7,
      ),
      epicMetro(4),
      2,
    ),
    "Compasses",
  ),
  carryFuel(
    stage(
      260,
      145,
      epicTotem,
      selective(
        49,
        9,
        "Dark Containment max, Timeline Diversion max, Wormhole Dampening 19, Graviton Coupling 3, Hyper Portalling 5, Relativity Optimization 4",
        8,
      ),
      epicSet(6),
    ),
    "Metronomes",
  ),
  carryFuel(
    stage(
      330,
      205,
      epicTotem,
      selective(
        51.75,
        9,
        "Dark Containment max, Timeline Diversion max, Wormhole Dampening max, Graviton Coupling 4, Hyper Portalling 14, Relativity Optimization 7",
        9,
      ),
      epicSet(3),
    ),
    "Compasses",
  ),
  carryFuel(
    stage(490, 449, null, fullFleet, epicSet(0)),
    "Compasses and Metronomes",
  ),
];
// Spread launches across runs to overlap more H deliveries and carry free R
// fuel into every ExHen run. Buy trains during research and skip silo-only R stops.
const fastStages = [
  stage(20, 2, first),
  stage(51, 11, fastStarter),
  stage(80, 50, fastDefihent, dark(33, 5, 16), initialSet),
  carryFuel(
    stage(103, 63, fastEarlyEpic, sixCars, midSet(6), 4),
    "Geodes and delivery sets",
  ),
  carryFuel(
    stage(
      127,
      72,
      epicTotem,
      selective(
        39.75,
        9,
        "Dark Containment 16, Timeline Diversion 16, Graviton Coupling 1",
        6,
      ),
      epicSet(6),
      3,
    ),
    "Metronomes",
  ),
  carryFuel(
    stage(146, 67, legendaryTotem, sevenCars, fastMidSet(4), 2),
    "Compasses",
  ),
  carryFuel(
    stage(
      180,
      115,
      legendaryTotem,
      selective(
        43.75,
        9,
        "Dark Containment 23, Timeline Diversion 33, Wormhole Dampening 7, Graviton Coupling 2",
        7,
      ),
      mixedSet(4),
      2,
    ),
    "Gussets",
  ),
  carryFuel(
    stage(
      220,
      143,
      legendary,
      selective(
        45.75,
        9,
        "Dark Containment max, Timeline Diversion 42, Wormhole Dampening 12, Graviton Coupling 3",
        8,
      ),
      mixedSet(3),
    ),
    "Geodes",
  ),
  carryFuel(stage(265, 114, legendary, nineCars, mixedSet(4)), "Metronomes"),
  carryFuel(
    stage(
      305,
      92,
      legendary,
      selective(
        51.75,
        9,
        "Dark Containment max, Timeline Diversion max, Wormhole Dampening max, Graviton Coupling 4, Hyper Portalling 14, Relativity Optimization 7",
        9,
      ),
      maxSet(4),
    ),
    "Geodes",
  ),
  carryFuel(
    stage(
      335,
      62,
      legendary,
      selective(
        54.5,
        11,
        "Wormhole Dampening max, Graviton Coupling max, Hyper Portalling 22, Relativity Optimization max",
        10,
      ),
      maxSet(2),
    ),
    "Metronomes",
  ),
  carryFuel(
    stage(490, 378, null, fullFleet, maxSet(1)),
    "Compasses and Metronomes",
  ),
];
const lowEarnings = earnings("T4E", "T4E", "T3L", "T4E", 4);
const low = [
  stage(54, 93, starter),
  stage(80, 58, defihent, dark(33, 5, 16), initialSet),
  carryFuel(stage(125, 172, developed, sixCars, commonSet(7), 2), "Geodes"),
  carryFuel(
    stage(
      180,
      299,
      late,
      selective(
        40.25,
        9,
        "Dark Containment 17, Timeline Diversion 18, Graviton Coupling 1",
        6,
      ),
      midSet(5),
      1,
    ),
    "Gussets",
  ),
  carryFuel(
    stage(
      250,
      375,
      lowEarnings,
      selective(
        44.5,
        9,
        "Dark Containment 24, Timeline Diversion 37, Wormhole Dampening 9, Graviton Coupling 2",
        7,
      ),
      epicMetro(4),
      2,
    ),
    "Metronomes",
  ),
  carryFuel(
    stage(
      330,
      276,
      lowEarnings,
      selective(
        51,
        9,
        "Dark Containment max, Timeline Diversion max, Wormhole Dampening 24, Graviton Coupling 4, Hyper Portalling 11, Relativity Optimization 6",
        9,
      ),
      epicMetro(4),
    ),
    "Compasses",
  ),
  carryFuel(stage(490, 475, null, fullFleet, epicSet(0)), "Compasses"),
];

// One tank per Humility visit. The guide uses rounded bank targets, checked
// against the exact Virtue fuel recipes in test-pov-paths. H is fueled live.
const shipNames = {
  2: "short Chicken Heavies",
  5: "short Corvettes (target Cubes)",
  7: "extended Defihents",
  9: "extended Henerprises",
};

// Home unlocks let us pick ingredient runs by fuel and gem budget.
function firstTank(prevPerEgg, batches) {
  if (prevPerEgg === 0) return { bank: {}, flights: [[2, 24]] };
  if (prevPerEgg === 4) return { bank: { I: "225B" }, flights: [[5, 45]] };
  if (prevPerEgg === 10)
    return {
      bank: { C: "90T", K: "90T" },
      flights: [[7, 30]],
    };
  return batches ? refill : { bank: {}, flights: [] };
}

function stops({ from, perEgg, build, batches, carry }, stages, nextRun) {
  const slow = stages === low;
  const fast = stages === fastStages;
  const prevPerEgg = Math.floor(from / 5);
  const direct = from >= (fast ? 250 : 170);
  const skipSilos = fast;
  const steps = [];
  const stop = (egg, goal, fuel) => {
    if (egg === "C" && goal)
      steps.push({ egg, goal: goal.research, ceiling: goal.ceiling, fuel });
    else steps.push({ egg, goal, fuel });
  };
  const tank = firstTank(prevPerEgg, batches);
  const { bank } = tank;
  function launch({ flights }, equip) {
    const note = equip
      ? " · Equip " + equip.map((a) => "T" + a.tier + " " + a.short).join(", ")
      : "";
    const goal =
      "Send " +
      flights.map(([id, count]) => count + " " + shipNames[id]).join(" → ") +
      note;
    steps.push(
      equip ? { egg: "H", goal, flights, equip } : { egg: "H", goal, flights },
    );
  }
  const firstPass = (research, habs, vehicles) => {
    stop("C", research);
    if (!skipSilos) stop("R", direct ? "6 silos" : "3 silos");
    stop("I", habs);
    stop("K", vehicles);
  };
  if (from === 0 && perEgg === 10) {
    firstPass(
      checkpoint(15, 4, "Shell Fortification", 4),
      "4 Bunkers",
      "7 Double Semis",
    );
    launch(tank, first);
    stop("C", checkpoint(22, 5, "Time Compression", 6));
    stop("I", "4 Eggtopias");
    stop("K", "11 Hover Semis");
    stop("C", checkpoint(25, 6, "Crystalline Shelling", 1));
    stop("I", "", "225B");
    stop("R", "5 silos");
    launch(firstTank(4, 0));
  } else if (perEgg === 4) {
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
  } else if (perEgg === 10) {
    firstPass(
      checkpoint(18, 5, "Internal Hatchery Expansion", 9),
      "4 Towers",
      "10 Mega Semis",
    );
    stop("C", checkpoint(24, 6, "Hover Upgrades", 3));
    stop("I", "4 Eggtopias", bank.I);
    stop("K", "12 Hover Semis");
    stop("R", "5 silos");
    launch(tank);
  } else {
    const fleet = ({ trains, cars }, fuel) =>
      stop("K", trains + " trains × " + cars + " cars", fuel);
    // Buy the same six-car fleet on the preceding K when income allows.
    const earlySix = !fast && from >= 120 && !direct;
    if (prevPerEgg === 10) {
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
      const detour = via && via.ceiling < build.ceiling;
      if (detour) {
        stop("C", via);
        fleet(via, via.cars === build.cars ? bank.K : undefined);
      }
      stop("C", build, bank.C);
      if (!earlySix && !(detour && via.cars === build.cars))
        fleet(build, bank.K);
    }
    if (prevPerEgg === 10 || batches) {
      if (!carry && !((slow || fast) && prevPerEgg === 10))
        stop(
          "R",
          prevPerEgg === 10 ? "5 silos" : direct ? "" : "6 silos",
          bank.R,
        );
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

function path(title, text, stages, planner) {
  const rows = stages.map((run, i) => {
    const from = stages[i - 1]?.to ?? 0;
    const prevPerEgg = Math.floor(from / 5);
    const { days, perEgg, batches, target, build } = run;
    const steps = stops({ ...run, from }, stages, stages[i + 1]);
    const route = steps.map((s) => s.egg).join("");
    const exhens = steps.reduce(
      (total, step) =>
        total + (step.flights?.find(([id]) => id === 9)?.[1] ?? 0),
      0,
    );
    const name = batches
      ? "Send " + exhens + " extended Henerprises for " + target
      : from === 0 && perEgg === 10
        ? "Craft T3 & T4 Lunar Totems"
        : perEgg <= 10
          ? "Craft a T" + (perEgg === 4 ? 3 : 4) + " Lunar Totem"
          : prevPerEgg === 10
            ? "Farm crafting ingredients"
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
    planner,
    title,
    text,
    rows,
    shifts,
  };
}
export const povPaths = [
  path(
    "General path",
    "Start Thursday for Friday’s research sale (otherwise 0→21 TE takes ~7 days). Buy silos early and carry 140T R into each Henerprise run. With level 20–25 crafting and 91 extended Henerprises (time late batches for 2× capacity events), aim for a legendary Necklace and Ankh by 220 TE and epic delivery artifacts by 260 TE.",
    general,
  ),
  path(
    "Fast path",
    "Assumes all ship stars maxed, level 30 crafting, high craft counts, an autoclicker and immediate relaunches (skipping silo-only R stops). Send 112 extended Henerprises (carrying 140T R into every Henerprise run) for T4L earnings by 220 TE and delivery by 305 TE.",
    fastStages,
    ascension,
  ),
  path(
    "Low-shift path",
    "Push to 54 TE on the first ascent by equipping a T3 Totem mid-run. Budget an hour a day for drones early on. Carry 140T R into every Henerprise run and send 49 extended Henerprises across five runs, launching six per tank during 2× capacity events.",
    low,
  ),
];
