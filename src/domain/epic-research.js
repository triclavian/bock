// First and last GE prices. Checked against every level in
// github.com/SticklyMan/egginc-epic-research-calc/blob/master/calc.20240427.js.
const prices = {
  hold_to_hatch: [10, 500],
  epic_hatchery: [2, 1000],
  epic_internal_incubators: [50, 10000],
  video_doubler_time: [100, 5000],
  epic_clucking: [100, 10000],
  epic_multiplier: [50, 10000],
  cheaper_contractors: [50, 4000],
  bust_unions: [50, 4000],
  cheaper_research: [100, 8000],
  silo_capacity: [5, 2000],
  int_hatch_sharing: [100, 2500],
  int_hatch_calm: [250, 10000],
  accounting_tricks: [100, 10000],
  soul_eggs: [500, 5000],
  prestige_bonus: [2000, 20000],
  drone_rewards: [50, 2000],
  epic_egg_laying: [250, 50000],
  transportation_lobbyist: [250, 5000],
  prophecy_bonus: [100000, 1000000],
  hold_to_research: [5000, 20000],
  afx_mission_time: [5000, 200000],
  afx_mission_capacity: [50000, 1000000],
};

export function researchCost({ id, level, max }, target, sale) {
  const range = prices[id];
  if (!range) return 0;
  const [first, last] = range;
  let cost = 0;
  for (let i = level; i < Math.min(target, max); i++) {
    // Each purchase rounds down its base price and then its discount.
    const price = first + Math.floor(((last - first) * i) / (max - 1));
    cost += sale ? price - Math.floor((price * 35) / 100) : price;
  }
  return cost;
}

export function researchSpent(items, sale = false) {
  return items.reduce(
    (sum, r) => sum + researchCost({ ...r, level: 0 }, r.level, sale),
    0,
  );
}
