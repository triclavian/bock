import { read } from "./farm.js";
import { povIncome } from "./pov-income.js";
import { shopTargets, tierUnlocks } from "./pov-shop.js";
import facts from "../data/pov-shop-facts.json" with { type: "json" };
import farmFacts from "../data/farm-facts.json" with { type: "json" };

// Rank one legal purchase at a time by wait plus estimated payback.
export function researchPlan(
  farm,
  profile,
  model,
  { play, catchRate, video, giftRate, sale },
) {
  const steps = [];
  let elapsed = 0;
  const hour = (m) => m.income(60, play, catchRate, video, false, giftRate);
  const firstHour = play === "closed" ? Math.min(60, model.siloMinutes) : 60;
  const future = model
    .populationAt(firstHour, play)
    .reduce((sum, n) => sum + n, 0);
  const { stats } = model;
  const available = shopTargets(farm, profile, model, sale);
  const limits = [];
  if (
    Math.max(stats.population, future) * stats.layingPerChicken >
    stats.shipping
  )
    limits.push(
      (stats.laying > stats.shipping
        ? "Shipping caps sales."
        : "Shipping caps sales within 1 hr.") +
        (available.some((t) => t.effect === "Shipping capacity")
          ? " Compare shipping research or vehicles on Kindness."
          : " Vehicles on Kindness."),
    );
  if (stats.capacity && future >= stats.capacity * (1 - 1e-12))
    limits.push(
      (stats.full ? "Habs full." : "Habs fill within 1 hr.") +
        (available.some((t) => t.effect === "Habitat capacity")
          ? " Compare capacity research or habitats on Integrity."
          : " Habitats on Integrity."),
    );
  for (let step = 0; step < 5; step++) {
    const targets = step ? shopTargets(farm, profile, model, sale) : available;
    if (!targets.length) break;
    const common = read(farm, "commonResearch", "common_research", []);
    const lockedTierIndex = tierUnlocks.findIndex(
      (threshold, i) =>
        facts.research.reduce(
          (sum, r) => sum + (r.tier <= i ? model.level(r.id) : 0),
          0,
        ) < threshold,
    );
    let best, unlock;
    // Candidates affordable at the same time share the same pre-purchase farm.
    const snapshots = new Map();
    for (const target of targets) {
      const delay = model.wait(target.price, play, catchRate, video, giftRate);
      if (!Number.isFinite(delay)) continue;
      let snapshot = snapshots.get(delay);
      if (!snapshot) {
        const pops = model.populationAt(delay, play);
        let index = 0;
        const habPopulation = (farm.habs || []).map((id) =>
          Number.isInteger(id) && id >= 0 && id < farmFacts.habs.length
            ? pops[index++]
            : 0,
        );
        const funds =
          model.stats.cash +
          model.income(delay, play, catchRate, video, true, giftRate);
        const at = {
          ...farm,
          cashEarned: funds,
          cashSpent: 0,
          unclaimedCash: 0,
          numChickens: pops.reduce((a, b) => a + b, 0),
          habPopulation,
        };
        snapshot = {
          at,
          before: hour(
            delay ? povIncome(at, profile, model.runningSettings) : model,
          ),
        };
        snapshots.set(delay, snapshot);
      }
      const level = model.level(target.id) + 1;
      const after = {
        ...snapshot.at,
        cashEarned: Math.max(0, snapshot.at.cashEarned - target.price),
        commonResearch: [
          ...common.filter((r) => r.id !== target.id),
          { id: target.id, level },
        ],
      };
      const next = povIncome(after, profile, model.runningSettings);
      const gain = hour(next) - snapshot.before;
      const entry = { target, level, delay, gain, after, next };
      if (gain > Math.max(0, Math.abs(snapshot.before) * 1e-12)) {
        const score = delay + (60 * target.price) / gain;
        if (
          !best ||
          score < best.score ||
          (score === best.score && gain > best.gain)
        )
          best = { ...entry, score };
      } else if (
        lockedTierIndex > 0 &&
        target.tier <= lockedTierIndex &&
        (!unlock || target.price < unlock.target.price)
      ) {
        unlock = entry;
      }
    }
    const pick = best || unlock;
    if (!pick) break;
    elapsed += pick.delay;
    steps.push({
      name: pick.target.name,
      level: pick.level,
      price: pick.target.price,
      minutes: elapsed,
      gain: pick.gain,
      reason: best
        ? pick.target.effect
        : "Toward tier " + (lockedTierIndex + 1),
    });
    model = pick.next;
    farm = pick.after;
  }
  return { steps, limits };
}
