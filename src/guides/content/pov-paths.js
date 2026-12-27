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
const fastStages = [
  stage(20, 1, first),
  stage(50, 8, earnings("T4R", "T2R", "T2R", "T2E", 2)),
  stage(80, 42, earnings("T4R", "T3E", "T3R", "T2E"), dark(35, 8), initialSet),
  stage(100, 70, developed, neural(37.25, 1, 6), commonSet(7), 1, "Metronomes"),
  stage(
    125,
    115,
    developed,
    neural(38.75, 3, 6),
    deliverySet("T3E", "T4C", "T2E", "T4E", 3, 5),
    2,
    "Compasses",
  ),
  stage(
    160,
    190,
    late,
    neural(40, 5, 6),
    deliverySet("T3E", "T4R", "T2E", "T4E", 3, 4),
    3,
    "Gussets",
  ),
  stage(
    200,
    190,
    fastLate,
    neural(43.25, 10, 7),
    generalSet(3),
    2,
    "Compasses",
  ),
  stage(250, 245, fastLate, neural(45.25, 13, 7), fastSet(5), 2, "Metronomes"),
  stage(285, 125, fastLate, relativity(49.25, 4, 8), fastSet(5)),
  stage(330, 145, fastLate, relativity(51.5, 7, 9), fastSet(3)),
  stage(365, 100, fastLate, relativity(54.25, 10, 9), fastSet(2)),
  stage(490, 370, null, complete, fastSet(0)),
];
const low = [
  stage(50, 42, starter),
  stage(80, 49, defihent, dark(33, 5, 16), initialSet),
  stage(125, 270, developed, dark(36, 10), basicSet, 2, "Metronomes"),
  stage(180, 365, late, neural(40, 5, 6), commonSet(5), 2, "Compasses"),
  stage(250, 435, late, neural(44, 11, 7), advancedSet(3), 2, "Gussets"),
  stage(330, 370, late, relativity(49.25, 4, 8), advancedSet(3)),
  stage(490, 600, null, relativity(54.25, 10, 9), generalSet(1)),
];

function stops({ from, to, build, batches }, skipSilos) {
  const steps = [];
  const stop = (egg, goal, fuel) => steps.push({ egg, goal, fuel });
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
    stop("I", "4 Eggkeas", "10M per short BCR");
    stop("K", "10 Double Semis");
    stop("R", skipSilos ? "3 silos" : "Deliver");
    stop("H", "Unlock BCRs · craft T3 Totem");
  } else if (to === 50) {
    firstPass("Tiers 1–5 + Egg Loading Bots 1", "4 Towers", "10 Mega Semis");
    stop("C", "Tiers 1–6 + Crystalline Shelling 1", "200B per Galeggtica");
    stop("I", "4 Eggtopias", "5B per Corvette + 200B per Galeggtica");
    stop("K", "12 Hover Semis");
    stop("R", "5 silos");
    stop("H", "Short Corvettes → Galeggticas · craft T4 Totem");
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
      stop("I", "4 Chicken Universes");
      stop("K", (from === 50 ? 15 : 16) + " trains × 5 cars");
    }
    const fuel = batches ? "175T" : null;
    stop(
      "C",
      build.research,
      from === 50 ? "1T per Defihent + 10T per Voyegger" : fuel,
    );
    stop(
      "K",
      build.trains + " trains × " + build.cars + " cars",
      from === 50 ? "1T per Defihent + 5T per Voyegger" : fuel,
    );
    if (from === 50) {
      stop("R", "5 silos");
      stop("H", "Short Defihents → short Voyeggers → Henerprise");
    } else if (batches) {
      for (let batch = 0; batch < batches; batch++) {
        if (batch) {
          stop("C", "", "175T");
          stop("K", "", "175T");
        }
        stop("R", batch ? "" : "6 silos", "140T");
        stop("H", "Send 7 ExHens");
      }
    } else stop("H", "Equip delivery set");
    for (const egg of "KCIR") stop(egg, "");
  }
  const route = steps.map((s) => s.egg).join("");
  for (const egg of "CIKRH") steps[route.lastIndexOf(egg)].finish = true;
  return steps;
}

function path(title, text, stages) {
  const fast = stages === fastStages;
  return {
    type: "pov-path",
    title,
    text,
    rows: stages.map((run, i) => {
      const from = stages[i - 1]?.to ?? 0;
      const { days, to, batches, target, build } = run;
      const steps = stops(
        { ...run, from },
        (fast && from < 250) || (stages === low && !from),
      );
      const route = steps.map((s) => s.egg).join("");
      const name = batches
        ? "Send " + 7 * batches + " ExHens for " + target
        : to <= 50
          ? "Craft a T" + (to === 20 ? 3 : 4) + " Lunar Totem"
          : from === 50
            ? "Unlock Henerprise"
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
    "Buy silos early for longer breaks. Farm gear in batches of seven ExHens.",
    general,
  ),
  path(
    "Fast path",
    "Use an autoclicker, high-star ships and a high crafting level. Relaunch immediately.",
    fastStages,
  ),
  path(
    "Low-shift path",
    "Reach 50 TE in seven shifts. Stay longer on each egg and limit refills to save Soul Eggs.",
    low,
  ),
];
