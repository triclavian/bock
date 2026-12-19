import farmFacts from "../data/farm-facts.json" with { type: "json" };

export const gussets = {
  t4l: ["T4L", 0.25, 3],
  t4e: ["T4E", 0.22, 2],
  t2e: ["T2E", 0.12, 2],
  t3r: ["T3R", 0.16, 1],
  none: ["None", 0, 0],
};

const egg = (id) => farmFacts.customEggs.find((e) => e.id === id).buffs;
export const peggBonuses = [1, ...egg("pegg").map((b) => b.value)];
const chocolate = egg("chocolate").at(-1).value;
const wood = egg("wood").at(-1).value;
export const awayBonuses = { none: 1, wood, chocolate, both: chocolate * wood };

export const diamondDefaults = {
  endGusset: "t4e",
  clarity: "T3",
  pegg: 0,
  away: "none",
  necklace: "T4E",
  totem: "T4E",
  cube: "T4E",
};

// EffiMess, May 2026. [minimum WD, EB without away eggs, EB with both maxed].
// All EB values are in sextillion percent (1S = 1,000s). Keep the chart's
// no-Gusset benchmarks even though they differ by more than the nominal 6×.
// Its +5% P.E.G.G. row only provides the last column.
const anchors = [
  [2, null, 1.76],
  [5, 23.4, 3.9],
  [7, null, 28],
  [9, null, 220],
  [10, 3890, 650],
  [12, 33000, 5500],
  [13, null, 16000],
  [17, 770000, 96900],
];

function targetAt(level, away) {
  const value = ([, plain, both]) =>
    away === "both"
      ? both
      : (plain ?? both * awayBonuses.both) / awayBonuses[away];
  // WD prices grow multiplicatively. Interpolate in log space between
  // benchmarks and extend the first segment by one step for WD 1.
  const i = anchors.findIndex(([n]) => n >= level);
  const hi = Math.max(1, i);
  const a = anchors[hi - 1],
    b = anchors[hi];
  if (level === b[0]) return value(b);
  return value(a) * (value(b) / value(a)) ** ((level - a[0]) / (b[0] - a[0]));
}

export function diamondEstimate({
  endGusset,
  clarity,
  pegg,
  away,
  necklace,
  totem,
  cube,
}) {
  const [, bonus, slots] = gussets[endGusset];
  const effect =
    clarity === "mixed" && slots === 2
      ? 1.5
      : slots * (clarity === "T4" ? 1 : 0.5);
  const capacity = 7.56 * (1 + effect * bonus) * peggBonuses[pegg];
  const wd = Math.max(0, Math.ceil((10 / capacity - 1) / 0.02));
  if (!wd) return { wd, capacity, eb: null };
  const factor =
    (necklace === "T4R" ? 1.75 : 1) *
    (totem === "T4L" ? 0.5 : 1) *
    (cube === "T4L" ? 0.6 : 1);
  return { wd, capacity, eb: targetAt(wd, away) * factor };
}

// A rounded planning range around the recommendation, not a confidence interval.
export function diamondRange(eb) {
  const units = ["Q", "s", "S", "o"];
  function format(n) {
    let i = 0;
    n *= 1000;
    while (Number(n.toPrecision(2)) >= 1000 && i < units.length - 1) {
      n /= 1000;
      i++;
    }
    return Number(n.toPrecision(2)) + units[i];
  }
  return format(eb / 1.25) + "–" + format(eb * 1.25) + "%";
}
