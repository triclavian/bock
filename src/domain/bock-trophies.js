// #116 — offline preview only. Review the thresholds manually against at
// least 1,000 distinct farms before enabling Profile. No automatic unlock.
// Thresholds are cumulative Bronze, Silver and Gold, in raw game units.
export const trophyTiers = ["Bronze", "Silver", "Gold"];
export const bockTrophies = [
  {
    id: "drone-hunter",
    name: "Drone Hunter",
    metric: "Regular drones downed",
    thresholds: [25000, 75000, 150000],
  },
  {
    id: "phoenix-rising",
    name: "Phoenix Rising",
    metric: "Lifetime prestiges",
    thresholds: [250, 750, 1500],
  },
  {
    id: "soul-harvester",
    name: "Soul Harvester",
    metric: "Highest observed raw Soul Eggs",
    thresholds: [1e20, 1e21, 1e22],
  },
  {
    id: "the-full-omelette",
    name: "The Full Omelette",
    metric: "Eggs laid on each of the 19 home eggs",
    thresholds: [5e17, 2e18, 5e18],
  },
  {
    id: "four-seasons",
    name: "Four Seasons",
    metric: "Best combined CXP across four consecutive seasons",
    thresholds: [2000000, 2500000, 3000000],
  },
  {
    id: "truth-seeker",
    name: "Truth Seeker",
    metric: "Banked Truth Eggs",
    thresholds: [160, 250, 400],
  },
];

const valid = (value) => Number.isFinite(value) && value >= 0;

// seasonReport already resolves replays and credited scores. Use calendar
// slots so absent seasons cannot close gaps, even in a partial archive.
// Winter 2026 follows Fall 2025. Include the current season's earned CXP.
function bestFourSeasons(seasons) {
  const scores = new Map();
  const quarters = ["winter", "spring", "summer", "fall"];
  for (const season of seasons || []) {
    const id = season?.id;
    const score = season?.score;
    const match =
      typeof id === "string" &&
      /^(winter|spring|summer|fall)_(\d{4})$/.exec(id);
    if (!match || !valid(score)) continue;
    const slot = 4 * Number(match[2]) + quarters.indexOf(match[1]);
    scores.set(slot, Math.max(score, scores.get(slot) ?? 0));
  }
  let best = null;
  for (const slot of scores.keys()) {
    const series = [0, 1, 2, 3].map((offset) => scores.get(slot + offset));
    if (series.every((score) => score > 0))
      best = Math.max(
        best ?? 0,
        series.reduce((sum, score) => sum + score, 0),
      );
  }
  return best;
}

// Supply accountReport, profile backup.stats.eggTotals and seasonReport.
// An existing observed peak can preserve Soul Harvester after a shift.
// This function never reads history itself or remembers an award.
export function bockTrophyProgress(
  report,
  eggTotals = [],
  seasons = [],
  peakSE = null,
) {
  const { activity, se, te } = report || {};
  // The reserved slot and five Virtue eggs follow Edible through Enlightenment.
  const home = Array.from({ length: 19 }, (_, i) => eggTotals?.[i]);
  const balances = [se, peakSE].filter(valid);
  const values = {
    "drone-hunter": activity?.drones,
    "phoenix-rising": activity?.numPrestiges,
    "soul-harvester": balances.length ? Math.max(...balances) : null,
    "the-full-omelette": home.every(valid) ? Math.min(...home) : null,
    "four-seasons": bestFourSeasons(seasons),
    "truth-seeker": te,
  };
  return bockTrophies.map(({ id, thresholds }) => {
    const value = valid(values[id]) ? values[id] : null;
    // Null means unverified. Zero means verified below Bronze.
    const level =
      value == null
        ? null
        : thresholds.filter((target) => value >= target).length;
    return { id, value, level };
  });
}
