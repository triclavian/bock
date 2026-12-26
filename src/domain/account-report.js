import prices from "../data/enlightenment-prices.json" with { type: "json" };
import { earningsBonus, ENLIGHTENMENT_EGG } from "./shared.js";
import { shiftCost } from "./pov.js";
import { savedFuelTanks } from "./fuel-tank.js";
import { colleggtibleProgress } from "./farm.js";
import {
  savedCraftCounts,
  singleCraftCost,
  craftingExperienceLevel,
  CRAFTING_FACTS,
} from "./crafting.js";
import costs from "../data/crafting-costs.json" with { type: "json" };
import { COMPLETION_FACTS } from "./completion.js";
import { inventoryReport } from "./inventory-report.js";
import { rocketReport } from "./rocket-report.js";
import { seasonPE } from "./contract-report.js";

const sum = (values) => values.reduce((a, b) => a + b, 0);
const balance = (earned, spent) =>
  earned != null && spent != null ? earned - spent : null;
const level30Xp = sum(
  CRAFTING_FACTS.levels.slice(0, 29).map((l) => l.xpRequired),
);
function crafting(backup) {
  const xp = backup.artifacts?.craftingXp ?? null;
  const level = craftingExperienceLevel(xp);
  const levels = CRAFTING_FACTS.levels;
  const start = level
    ? sum(levels.slice(0, level.level - 1).map((l) => l.xpRequired))
    : null;
  const next =
    level && level.level < levels.length
      ? start + levels[level.level - 1].xpRequired
      : null;
  const counts = savedCraftCounts(backup);
  const rows = [];
  for (const [key, count] of counts) {
    if (!count) continue;
    const params = costs.prices[key];
    let cost = null;
    if (params) {
      const varying = Math.min(count, Math.ceil(params.domain));
      cost = (count - varying) * singleCraftCost(params, varying);
      for (let i = 0; i < varying; i++) cost += singleCraftCost(params, i);
    }
    rows.push({ key, count, cost });
  }
  return {
    xp,
    ...level,
    start,
    next,
    maxXp: level30Xp,
    rows: rows.sort((a, b) => b.count - a.count),
    total: counts.size ? sum(rows.map((r) => r.count)) : null,
    cost:
      counts.size && rows.every((r) => r.cost != null)
        ? sum(rows.map((r) => r.cost))
        : null,
  };
}

// Only the current home farm records common research. Check each cap
// separately so duplicate or extra levels cannot replace missing purchases.
function acreProgress(farms) {
  const home = farms?.find(
    (f) => f.farmType === 2 && !f.contractId && f.eggType === ENLIGHTENMENT_EGG,
  );
  const levels = new Map(home?.commonResearch?.map((r) => [r.id, r.level]));
  let total = 0,
    purchased = 0;
  for (const [id, curve] of Object.entries(prices.research)) {
    const level = levels.get(id);
    total += curve.length;
    if (Number.isInteger(level) && level > 0)
      purchased += Math.min(level, curve.length);
  }
  return { total, purchased: home?.commonResearch ? purchased : null };
}

// Return only player-facing counters. No raw save, identifiers, or team details.
export function accountReport(backup, rows, player, seasons, prophecy) {
  const { game: g, stats, virtue: v, artifactsDb: db } = backup;
  const { eggTotals, peaks, ...activity } = stats;
  // The save lists purchases. An omitted research in that list is unowned.
  const level = (id) => g.epicResearch.find((r) => r.id === id)?.level ?? 0;
  const research = COMPLETION_FACTS.epic.map(({ id, name, max }) => ({
    id,
    name,
    max,
    level: Math.max(0, Math.min(max, level(id))),
  }));
  const se = g.soulEggsD,
    pe = g.eggsOfProphecy,
    te = v?.eovEarned.length ? sum(v.eovEarned) : null;
  const eb =
    se != null && pe != null
      ? earningsBonus({
          se,
          pe,
          te,
          soulBase: 0.1 + 0.01 * level("soul_eggs"),
          prophecyBase: 0.05 + 0.01 * level("prophecy_bonus"),
        })
      : null;
  const piggyLevel = stats.piggyBreaks != null ? stats.piggyBreaks + 1 : null;
  const bonus =
    piggyLevel === 1 ? 2 : piggyLevel === 2 ? 25 : 10 * (piggyLevel + 1);
  const medals = g.eggMedalLevel;
  const ships = rocketReport(backup).ships;
  const runs = rows.flatMap((r) => r.runs || []);
  const evaluated = runs.filter((r) => r.evaluation?.cxp != null);
  const best = evaluated.toSorted(
    (a, b) => b.evaluation.cxp - a.evaluation.cxp,
  )[0];
  const bestRow = best ? rows.find((r) => r.runs?.includes(best)) : null;
  const current = seasons.find((s) => s.current);
  const recorded = (values) =>
    values.filter((n, i) => n != null && i !== 19 && i < 25);
  const known = recorded(eggTotals);
  const populations = recorded(peaks);
  const trophiesMax = COMPLETION_FACTS.prophecy.trophies;
  const calendarMax = COMPLETION_FACTS.prophecy.calendar;
  const contractMax = rows.length ? sum(rows.map((r) => r.pe ?? 0)) : null;
  const seasonGoals = (s) =>
    s.goals?.length ? s.goals : s.previews?.[5] || [];
  const seasonMax = seasons.length
    ? sum(
        seasons.map((s) =>
          seasonGoals(s)
            .filter((goal) => goal.rewardType === 4)
            .reduce((n, goal) => n + goal.rewardAmount, 0),
        ),
      )
    : null;
  const totalMax =
    contractMax != null && seasonMax != null
      ? contractMax + seasonMax + trophiesMax + calendarMax
      : null;
  const colleggtibles = colleggtibleProgress(backup.contracts).map(
    ({ id, name, tier, buffs }) => ({
      id,
      name,
      tier,
      dimension: buffs[0]?.dimension ?? null,
      value: tier > 0 ? (buffs[tier - 1]?.value ?? null) : null,
      maxValue: buffs.at(-1)?.value ?? null,
    }),
  );
  return {
    se,
    pe,
    te,
    eb,
    activity,
    research,
    colleggtibles,
    economy: {
      ge: balance(g.goldenEggsEarned, g.goldenEggsSpent),
      earned: g.goldenEggsEarned,
      spent: g.goldenEggsSpent,
      unclaimed: g.unclaimedGE,
      piggyLevel,
      bank: g.piggyBank,
      piggy:
        g.piggyBank != null && piggyLevel != null
          ? Math.floor((g.piggyBank * (100 + bonus)) / 100)
          : null,
      tickets: balance(g.shellsEarned, g.shellsSpent),
      ticketsEarned: g.shellsEarned,
      ticketsSpent: g.shellsSpent,
      ticketsPending: g.unclaimedShells,
      lifetime: g.lifetimeCash,
      prestige: g.prestigeCash,
      boostCash: g.prestigeBoostCash,
    },
    progress: {
      permit: g.permitLevel,
      maxEgg: g.maxEgg,
      hyperloop: g.hyperloopStation,
      pendingSE: g.unclaimedSE,
      pendingPE: g.unclaimedPE,
      gifts: g.dailyGifts,
      nextGift: g.nextGift,
      medals,
      acre: acreProgress(backup.farms),
      eggPeaks: peaks.slice(0, 19),
      trophies: prophecy.trophies != null ? sum(medals.slice(0, 19)) : null,
      peak: populations.length ? Math.max(...populations) : null,
      laid: known.length ? sum(known) : null,
    },
    virtue: v && {
      shifts: v.shiftCount,
      resets: v.resets,
      earned: v.eovEarned,
      delivered: v.eggsDelivered,
      cost:
        se != null && v.shiftCount != null ? shiftCost(se, v.shiftCount) : null,
    },
    crafting: crafting(backup),
    artifactsRecorded: db.recorded,
    inventory: inventoryReport(db).map(({ farm, key, quantity, stones }) => ({
      farm,
      key,
      quantity,
      sockets: stones.length,
    })),
    inventoryScore: backup.artifacts?.inventoryScore ?? null,
    boosts: g.boosts,
    rockets: {
      ...db.launches,
      shipStars: ships.flatMap(({ stars }) => (stars ? [stars] : [])),
      extendedHenerprises: ships.find((s) => s.id === 9).counts[2],
      tanks: savedFuelTanks(backup),
      completed: sum(ships.map((s) => s.completed)),
      points: sum(ships.map((s) => s.points)),
      stars: sum(ships.map((s) => s.stars?.stars ?? 0)),
      max: sum(ships.map((s) => s.stars?.max ?? 0)),
      slots: ships.every((s) => s.capacity != null)
        ? sum(ships.map((s) => s.capacity))
        : null,
      flightSeconds: ships.every((s) => s.flightSeconds != null)
        ? sum(ships.map((s) => s.flightSeconds))
        : null,
    },
    contracts: {
      grade: player.grade ?? null,
      score: player.totalScore ?? null,
      season: current?.score ?? null,
      seasonName: current?.name,
      played: rows.filter((r) => r.runs).length,
      completed: rows.filter((r) => r.status === "Complete").length,
      best: best?.evaluation.cxp,
      bestName: best?.definition?.name || bestRow?.name || null,
      recorded: evaluated.length
        ? sum(evaluated.map((r) => r.evaluation.cxp))
        : null,
      ...prophecy,
      trophiesMax,
      calendarMax,
      contractMax,
      seasonMax,
      totalMax,
      contractPE: sum(rows.map((r) => r.earned ?? 0)),
      seasonAwards: seasons.flatMap((s) => {
        const count = seasonPE(s);
        return count
          ? [{ id: s.id, name: s.name, count, byScore: s.lastReward == null }]
          : [];
      }),
      seasonEvidence: seasons.some(
        (s) => s.grade && (s.score != null || s.lastReward != null),
      ),
    },
  };
}
