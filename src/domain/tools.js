import { specKey } from "./profile.js";
import {
  CRAFTING_FACTS,
  craftingExperienceLevel,
  craftingRarityOdds,
  nextCraftCost,
} from "./crafting.js";
import { CATALOG } from "./catalog.js";
import { COMPLETION_FACTS, shipStarProgress } from "./completion.js";
import { FUEL_SHIPS } from "./fuel-planner.js";
import { savedFuelTanks } from "./fuel-tank.js";
import { missionPoints } from "./shared.js";
import { savedShipFlights } from "./ship-flights.js";

import seasonFacts from "../data/season-facts.json" with { type: "json" };

// Required total launches on each ship to unlock the next ship (wasmegg lib/missions.ts).
export const SHIP_UNLOCK_LAUNCHES = {
  0: 4,
  1: 6,
  2: 12,
  3: 15,
  4: 18,
  5: 21,
  6: 24,
  7: 27,
  8: 30,
  9: 40,
};

function hasGoals(def) {
  return (
    def?.goals?.length ||
    def?.gradeSpecs?.some((s) => s.goals.length) ||
    def?.goalSets?.some((s) => s.length)
  );
}

// Older releases have an expiration but no start. Never borrow a newer reissue.
export function resolveRelease(run, versions) {
  const saved = run.contract || {};
  const matches = versions.filter((v) =>
    saved.startTime
      ? v.startTime === saved.startTime
      : saved.expirationTime
        ? v.expirationTime === saved.expirationTime
        : run.timeAccepted
          ? (v.startTime
              ? v.startTime <= run.timeAccepted
              : !v.expirationTime ||
                run.timeAccepted >= v.expirationTime - 21 * 86400) &&
            (!v.expirationTime || run.timeAccepted <= v.expirationTime)
          : true,
  );
  const match = matches.length === 1 ? matches[0] : null;
  if (!hasGoals(saved) && match) return match;
  const fallback = match || versions.at(-1);
  if (!fallback) return saved;
  const result = {
    ...saved,
    name: saved.name || fallback.name,
    egg: saved.egg || match?.egg,
    customEggId: saved.customEggId || match?.customEggId,
    seasonId: saved.seasonId || match?.seasonId,
  };
  if (match?.gradeSpecs?.length && saved.gradeSpecs?.length) {
    const byGrade = new Map(match.gradeSpecs.map((s) => [s.grade, s]));
    for (const s of saved.gradeSpecs)
      if (s.goals.length) byGrade.set(s.grade, s);
    result.gradeSpecs = [...byGrade.values()];
  }
  return result;
}

function contractRow(def, run, playerGrade) {
  const grade =
    run?.evaluationGrade ||
    run?.evaluation?.grade ||
    run?.grade ||
    (!run && playerGrade);
  const league = run?.league ?? run?.evaluation?.oldLeague;
  const graded = !!def.gradeSpecs?.length;
  const sets = graded
    ? def.gradeSpecs.map((s) => s.goals)
    : def.goalSets?.length
      ? def.goalSets
      : [def.goals || []];
  const selected = graded
    ? def.gradeSpecs.findIndex((s) => s.grade === grade)
    : def.goalSets?.length
      ? league
      : 0;
  const known = !!sets[selected]?.length;
  const goals = known ? sets[selected] : sets.at(-1) || [];
  // Unknown grade can still establish a PE when every tier agrees.
  const signature = (set) => set.map((g) => g.prophecy || 0).join(",");
  const comparable =
    known ||
    !run ||
    (sets.length > 1 && sets.every((s) => signature(s) === signature(goals)));
  const total = comparable && goals.length ? goals.length : null;
  const rewards = [];
  let pe = total ? 0 : null;
  if (total)
    goals.forEach((g, i) => {
      if (g.prophecy) {
        pe += g.prophecy;
        rewards.push(i + 1);
      }
    });
  let achieved = run?.goalsAchieved ?? null;
  let evidence = achieved == null ? "No goal count" : "Saved goal count";
  const amount = run?.progress?.lastAmountWhenRewardGiven;
  if (
    known &&
    amount > 0 &&
    !run?.progress?.pointsReplay &&
    !run?.evaluation?.replay &&
    !run?.evaluation?.oldGoals &&
    goals.every(
      (g, i) =>
        g.targetAmount > 0 &&
        (!i || g.targetAmount > goals[i - 1].targetAmount),
    )
  ) {
    const reached = goals.filter((g) => amount >= g.targetAmount).length;
    if (reached > (achieved ?? 0)) {
      achieved = reached;
      evidence = "Amount at last reward";
    }
  }
  const e = run?.evaluation;
  const uncertain =
    run &&
    (run.progress?.pointsReplay ||
      e?.replay ||
      e?.oldGoals ||
      e?.completionPercent >= 1 ||
      e?.status === 1 ||
      e?.status === 2 ||
      run.active);
  // A score, evaluation, or replay is not a receipt. A zero with no
  // corroborating progress can be a placeholder on a compact archive row.
  let earned = null;
  if (total && achieved != null) {
    const credit = goals
      .slice(0, achieved)
      .reduce((sum, g) => sum + (g.prophecy || 0), 0);
    if (
      credit === pe ||
      (!uncertain &&
        (achieved > 0 ||
          run.progress?.cancelled ||
          (e?.status === 3 && e.completionPercent === 0)))
    )
      earned = credit;
  }
  return {
    id: run?.contractIdentifier || def.identifier,
    name: def.name || run?.contractIdentifier || def.identifier,
    ...(!run && { definition: def }),
    egg: def.egg,
    custom: def.customEggId,
    date: run?.timeAccepted || def.startTime || def.expirationTime || null,
    grade:
      [null, "C", "B", "A", "AA", "AAA"][grade] ??
      (def.goalSets && run ? ["Elite", "Std"][league] : null),
    score: run?.score ?? null,
    achieved,
    total,
    pe,
    earned,
    rewards,
    evidence,
    status: !run
      ? "Unplayed"
      : total && achieved >= total
        ? "Complete"
        : run.active
          ? "Active"
          : achieved == null || !total || (!achieved && earned == null)
            ? "Unknown"
            : "Partial",
  };
}

// Merge complementary backup and archive fields before judging a reward.
// A score may be present in one record and the goal count in the other.
export function savedRuns(archive, active) {
  const unique = [];
  const dated = new Map();
  for (const run of [
    ...archive,
    ...active.map((r) => ({ ...r, active: true })),
  ]) {
    if (!run.timeAccepted) {
      unique.push(run);
      continue;
    }
    const key = JSON.stringify([run.contractIdentifier, run.timeAccepted]);
    const candidates = dated.get(key) || [];
    const coop = run.coopIdentifier?.toLowerCase();
    // A timestamp can have several co-ops. Merge duplicates of each one,
    // and only use a missing code when it identifies one unambiguous run.
    const prior =
      (coop &&
        candidates.find((r) => r.coopIdentifier?.toLowerCase() === coop)) ||
      (candidates.length === 1 && (!coop || !candidates[0].coopIdentifier)
        ? candidates[0]
        : null);
    if (!prior) {
      const entry = { ...run };
      candidates.push(entry);
      dated.set(key, candidates);
      unique.push(entry);
      continue;
    }
    prior.active ||= run.active;
    prior.coopIdentifier ||= run.coopIdentifier;
    prior.coopUserId ||= run.coopUserId;
    prior.grade ||= run.grade;
    prior.league ??= run.league;
    prior.evaluationGrade ??= run.evaluationGrade;
    prior.score ??= run.score;
    if (run.goalsAchieved != null)
      prior.goalsAchieved = Math.max(
        prior.goalsAchieved ?? 0,
        run.goalsAchieved,
      );
    if (run.maxFarmSizeReached != null)
      prior.maxFarmSizeReached = Math.max(
        prior.maxFarmSizeReached ?? 0,
        run.maxFarmSizeReached,
      );
    if (run.evaluation)
      prior.evaluation = { ...prior.evaluation, ...run.evaluation };
    if (run.progress) prior.progress = { ...prior.progress, ...run.progress };
    if (!hasGoals(prior.contract) && run.contract?.identifier)
      prior.contract = run.contract;
  }
  return unique;
}

export function originalReleaseDate(def) {
  return (
    def?.startTime ||
    (def?.expirationTime ? def.expirationTime - 21 * 86400 : null)
  );
}

export function contractHeatmap(rows) {
  const dated = rows.filter(
    (r) => Number.isFinite(r.originalDate) && r.originalDate > 0,
  );
  if (!dated.length) return { years: [], total: 0, completed: 0 };
  const byMonth = new Map();
  let minYear = Infinity,
    maxYear = -Infinity,
    total = 0,
    completed = 0;
  for (const r of dated) {
    const dt = new Date(r.originalDate * 1000);
    const year = dt.getUTCFullYear();
    const month = dt.getUTCMonth();
    minYear = Math.min(minYear, year);
    maxYear = Math.max(maxYear, year);
    const key = `${year}-${String(month + 1).padStart(2, "0")}`;
    const cell = byMonth.get(key) || {
      key,
      year,
      month,
      total: 0,
      completed: 0,
      partial: 0,
      active: 0,
    };
    cell.total++;
    total++;
    if (r.status === "Complete") {
      cell.completed++;
      completed++;
    } else if (r.status === "Partial") cell.partial++;
    else if (r.status === "Active") cell.active++;
    byMonth.set(key, cell);
  }
  const years = [];
  for (let year = minYear; year <= maxYear; year++) {
    const months = Array.from({ length: 12 }, (_, month) => {
      const key = `${year}-${String(month + 1).padStart(2, "0")}`;
      return byMonth.get(key) || null;
    });
    const yearTotal = months.reduce((n, m) => n + (m?.total ?? 0), 0);
    const yearCompleted = months.reduce((n, m) => n + (m?.completed ?? 0), 0);
    years.push({ year, completed: yearCompleted, total: yearTotal, months });
  }
  return { years, total, completed };
}

export function contractReport(
  definitions,
  archive,
  active,
  now = Date.now() / 1000,
  playerGrade = null,
) {
  const rows = new Map(),
    versions = new Map();
  for (const def of definitions) {
    if (def.startTime > now) continue;
    if (!versions.has(def.identifier)) versions.set(def.identifier, []);
    versions.get(def.identifier).push(def);
  }
  for (const [id, list] of versions) {
    list.sort(
      (a, b) =>
        (a.startTime || a.expirationTime || 0) -
        (b.startTime || b.expirationTime || 0),
    );
    rows.set(id, {
      ...contractRow(list.at(-1), null, playerGrade),
      originalDate: originalReleaseDate(list[0]),
    });
  }
  for (const run of savedRuns(archive, active)) {
    const id = run.contractIdentifier;
    if (!id) continue;
    const list = versions.get(id) || [];
    const def = resolveRelease(run, list);
    const row = contractRow(def, run);
    const old = rows.get(id),
      attempts = old?.runs || [];
    row.originalDate =
      originalReleaseDate(list[0]) ??
      originalReleaseDate(def) ??
      row.date ??
      null;
    const detail = {
      active: !!run.active,
      timeAccepted: run.timeAccepted || null,
      coop: run.coopIdentifier || null,
      grade: run.evaluationGrade || run.evaluation?.grade || run.grade || null,
      league: run.league ?? run.evaluation?.oldLeague,
      goalsAchieved: row.achieved,
      status: row.status,
      score: row.score,
      gradeLabel: row.grade,
      rewards: row.rewards,
      evidence: row.evidence,
      earned: row.earned,
      pe: row.pe,
      total: row.total,
      maxFarmSizeReached: run.maxFarmSizeReached,
      ...run.progress,
      evaluation: run.evaluation,
      definition: def,
    };
    if (
      !detail.timeAccepted &&
      attempts.some((r) => JSON.stringify(r) === JSON.stringify(detail))
    )
      continue;
    attempts.push(detail);
    const rank = (r) => [
      r.earned > 0 ? 3 : r.pe > 0 ? 2 : r.total ? 1 : 0,
      r.earned ?? 0,
      r.achieved ?? -1,
      r.score ?? -1,
    ];
    if (old?.runs) {
      const a = rank(old),
        b = rank(row),
        diff = a.findIndex((v, i) => v !== b[i]);
      if (diff >= 0 && a[diff] > b[diff]) {
        old.originalDate ??= row.originalDate;
        continue;
      }
    }
    row.runs = attempts;
    row.selectedRun = attempts.length - 1;
    rows.set(id, row);
  }
  return [...rows.values()].sort((a, b) => (b.date ?? 0) - (a.date ?? 0));
}

export function seasonReport(rows, player, now = Date.now() / 1000) {
  const byId = new Map(
    seasonFacts
      .filter((s) => s.start <= now)
      .map((s) => [
        s.id,
        { id: s.id, name: s.name, start: s.start, entries: [] },
      ]),
  );
  function get(id) {
    if (!byId.has(id))
      byId.set(id, { id, name: id.replaceAll("_", " "), entries: [] });
    return byId.get(id);
  }
  for (const s of player?.seasons || []) if (s.id) Object.assign(get(s.id), s);
  rows.forEach((row, index) => {
    if (!row.runs && row.definition?.seasonId) {
      get(row.definition.seasonId).entries.push({
        index,
        attempt: null,
        score: null,
        credited: null,
      });
    }
    row.runs?.forEach((run, attempt) => {
      const e = run.evaluation,
        id = e?.seasonId || run.definition.seasonId;
      if (!id) return;
      const entries = get(id).entries;
      entries.push({
        index,
        attempt,
        score: e?.cxp ?? null,
        credited: e?.countedInSeason ?? null,
      });
    });
  });
  const list = [...byId.values()].sort(
    (a, b) => (b.start || 0) - (a.start || 0),
  );
  return list.map((s, i) => {
    const fact = seasonFacts.find((x) => x.id === s.id);
    // A replay can replace the local acceptance time. Order by evaluation
    // where available and credit at most one scored attempt per contract.
    const credited = new Map();
    let earliest = Infinity,
      firstGrade = null;
    for (const entry of s.entries) {
      if (!entry.credited || entry.score == null) continue;
      const run = rows[entry.index].runs[entry.attempt];
      const time = run.evaluation.evaluationStartTime || run.timeAccepted;
      const grade = run.evaluation.grade || run.grade;
      if (time > 0 && time < earliest && grade) {
        earliest = time;
        firstGrade = grade;
      }
      credited.set(
        entry.index,
        Math.max(credited.get(entry.index) ?? 0, entry.score),
      );
    }
    const grade = s.grade || firstGrade;
    const score = s.score ?? (i === 0 ? player?.seasonScore : null);
    const reconstructed = score == null && credited.size > 0;
    return {
      ...s,
      grade,
      estimatedGrade: !s.grade && !!grade,
      reconstructed,
      current: i === 0,
      goals: fact?.grades[grade] || [],
      ...(!grade &&
        fact &&
        Object.values(fact.grades).some((g) => g.length) && {
          previews: fact.grades,
        }),
      score: reconstructed
        ? [...credited.values()].reduce((a, b) => a + b, 0)
        : (score ?? null),
    };
  });
}

export function gearSummary(artifact) {
  return { key: specKey(artifact.spec), stones: artifact.stones.map(specKey) };
}

export function inventoryReport(db) {
  function items(farm, source) {
    if (!source) return [];
    const equipped = new Set(
      (source.activeArtifactSets || [source.activeArtifacts]).flatMap(
        (s) => s?.slots.filter((x) => x.occupied).map((x) => x.itemId) || [],
      ),
    );
    const groups = new Map();
    function add(item, quantity) {
      const id = JSON.stringify(item);
      if (!groups.has(id)) groups.set(id, { ...item, quantity: 0 });
      groups.get(id).quantity += quantity;
    }
    for (const { itemId, quantity, artifact } of source.inventoryItems) {
      if (!(quantity > 0)) continue;
      const item = {
        farm,
        ...gearSummary(artifact),
        equipped: equipped.has(itemId),
      };
      item.stones.sort();
      // A slot references one copy of a stack.
      if (item.equipped && quantity > 1) {
        add(item, 1);
        add({ ...item, equipped: false }, quantity - 1);
      } else add(item, quantity);
    }
    return [...groups.values()];
  }
  return [...items("Home", db), ...items("Virtue", db.virtueAfxDb)];
}
function collection(db, xp, lifetime) {
  const tiers = new Map();
  for (const a of CATALOG) {
    if (a.type !== 0 || a.rarity !== 0) continue;
    tiers.set(a.id + ":" + a.level, {
      key: a.key,
      family: a.family,
      tier: a.tier,
      image: a.image,
      quantity: 0,
      rarity: null,
      found: false,
    });
  }
  const lookup = (spec) => tiers.get(spec.name + ":" + spec.level);
  for (const { spec, discovered, recipeDiscovered } of db.artifactStatus) {
    const tier = lookup(spec);
    if (!tier) continue;
    if (discovered) tier.found = true;
    tier.recipeDiscovered = recipeDiscovered;
  }
  // Unlocks are farm-specific. Both farms use the same lifetime craft
  // counter and XP when calculating the next craft's rarity odds.
  const craftMap = new Map();
  for (const { spec, count } of lifetime) {
    const tier = lookup(spec);
    if (!tier) continue;
    tier.crafts = count;
    craftMap.set(tier.key, count);
    const recipe = CRAFTING_FACTS.tiers.find((r) => r.key === tier.key);
    if (recipe && count != null)
      tier.odds = craftingRarityOdds(recipe, xp, count)?.outcomes;
  }
  const equipped = new Set(
    (db.activeArtifactSets || [db.activeArtifacts]).flatMap(
      (s) => s?.slots.filter((x) => x.occupied).map((x) => x.itemId) || [],
    ),
  );
  const commonPool = new Map();
  for (const {
    itemId,
    artifact: { spec, stones },
    quantity,
  } of db.inventoryItems) {
    if (!(quantity > 0)) continue;
    const tier = lookup(spec);
    if (tier) {
      tier.quantity += quantity;
      tier.found = true;
      tier.rarity = Math.max(tier.rarity ?? 0, spec.rarity);
    }
    if (spec.rarity === 0 && !(stones || []).length) {
      const k = specKey(spec);
      const avail = Math.max(0, quantity - (equipped.has(itemId) ? 1 : 0));
      if (avail > 0) commonPool.set(k, (commonPool.get(k) || 0) + avail);
    }
  }
  for (const recipe of CRAFTING_FACTS.tiers) {
    const [name, level] = recipe.key.split(":");
    const tier = tiers.get(name + ":" + level);
    if (!tier) continue;
    const cost = nextCraftCost(
      recipe.key,
      craftMap.get(recipe.key) ?? 0,
      false,
    );
    if (cost) tier.nextCost = cost.item;
    if (recipe.ingredients?.length) {
      tier.ingredients = recipe.ingredients.map((i) => ({
        key: i.key,
        count: i.count,
        have: commonPool.get(i.key) || 0,
      }));
      tier.directCraftable = Math.floor(
        Math.min(...tier.ingredients.map((i) => i.have / i.count)),
      );
    }
  }
  return [...tiers.values()];
}

export function filterShipHistory(ships, missions = [], scope = "both") {
  if (scope === "both") return ships;
  const targetType = scope === "virtue" ? 1 : 0;
  return ships.map((s) => {
    const counts = [0, 0, 0, 0];
    let completed = 0,
      capacity = 0,
      points = 0,
      flightSeconds = 0,
      flightComplete = true;
    for (const m of missions) {
      if (m.ship !== s.id || m.type !== targetType) continue;
      if (m.status >= 10 && m.status < 30) {
        points += missionPoints(m.durationType);
      }
      if (m.status === 20 || m.status === 25) {
        completed++;
        if (counts[m.durationType] != null) counts[m.durationType]++;
        capacity =
          capacity == null || m.capacity == null ? null : capacity + m.capacity;
        if (m.durationSeconds > 0) flightSeconds += m.durationSeconds;
        else flightComplete = false;
      }
    }
    return {
      ...s,
      counts,
      completed,
      capacity,
      points,
      flightSeconds:
        completed === 0 ? 0 : flightComplete ? flightSeconds : null,
    };
  });
}

export function rocketReport(backup) {
  const { artifactsDb: db, approxTime, game } = backup;
  const missions = db.missions || [];
  const epic = game?.epicResearch || [];
  const epicLevel = (id, max) =>
    Math.max(0, Math.min(max, epic.find((r) => r.id === id)?.level ?? 0));
  const ships = FUEL_SHIPS.map(({ id, name }) => {
    const facts = COMPLETION_FACTS.ships.find((s) => s.id === id);
    const saved = db.allMissionProgress.find((s) => s.ship === id);
    const stars = facts ? shipStarProgress(facts, saved) : null;
    const counts = [0, 0, 0, 0];
    let completed = 0,
      capacity = 0;
    for (const group of db.lootGroups) {
      if (group.ship !== id) continue;
      completed += group.count;
      if (counts[group.durationType] != null)
        counts[group.durationType] += group.count;
      capacity =
        capacity == null || group.capacity == null
          ? null
          : capacity + group.capacity * group.count;
    }
    const flightSeconds =
      db.flightSeconds && Object.hasOwn(db.flightSeconds, id)
        ? db.flightSeconds[id]
        : completed === 0
          ? 0
          : Array.isArray(db.missions)
            ? (() => {
                const list = db.missions.filter(
                  (m) =>
                    m.ship === id &&
                    (m.status === 20 || m.status === 25) &&
                    (m.type === 0 || m.type === 1),
                );
                return list.length === completed &&
                  list.every((m) => m.durationSeconds > 0)
                  ? list.reduce((n, m) => n + m.durationSeconds, 0)
                  : null;
              })()
            : null;
    return {
      id,
      name,
      stars,
      counts,
      completed,
      capacity,
      points: saved?.points ?? 0,
      flightSeconds,
    };
  });
  const launchedCount = (id) => {
    const activeAndDone = missions.filter(
      (m) =>
        m.ship === id &&
        m.status >= 10 &&
        m.status < 30 &&
        (m.type === 0 || m.type === 1),
    ).length;
    const ship = ships.find((s) => s.id === id);
    return Math.max(activeAndDone, ship?.completed ?? 0);
  };
  const highest = ships.findLast(
    (s) => s.completed > 0 || s.points > 0 || s.stars?.launched,
  );
  const nextShip =
    highest && highest.id < 10
      ? (() => {
          const required = SHIP_UNLOCK_LAUNCHES[highest.id];
          const done = launchedCount(highest.id);
          const next = FUEL_SHIPS.find((s) => s.id === highest.id + 1);
          return next && required
            ? {
                from: highest.name,
                to: next.name,
                done,
                required,
                remaining: Math.max(0, required - done),
              }
            : null;
        })()
      : null;
  return {
    missions,
    flights: savedShipFlights(db, approxTime, game),
    ships,
    research: {
      ftl: epicLevel("afx_mission_time", 60),
      zeroG: epicLevel("afx_mission_capacity", 10),
    },
    tanks: savedFuelTanks(backup),
    nextShip,
  };
}

export function inventoryTool(backup) {
  const db = backup.artifactsDb;
  return {
    items: inventoryReport(db),
    craftingLevel:
      craftingExperienceLevel(backup.artifacts?.craftingXp)?.level ?? null,
    craftingXp: backup.artifacts?.craftingXp ?? null,
    tiers: collection(db, backup.artifacts?.craftingXp, db.artifactStatus),
    virtueTiers: db.virtueAfxDb
      ? collection(
          db.virtueAfxDb,
          backup.artifacts?.craftingXp,
          db.artifactStatus,
        )
      : [],
  };
}

export function seasonPE({ goals, lastReward, score }) {
  const threshold = lastReward ?? score;
  if (threshold == null) return 0;
  return goals
    .filter((g) => g.rewardType === 4 && threshold >= g.score)
    .reduce((sum, g) => sum + g.rewardAmount, 0);
}

export function prophecySources(game, seasons) {
  const medals = game.eggMedalLevel;
  const trophies =
    medals?.length >= 19 && medals.slice(0, 19).every((n) => n >= 0 && n <= 5)
      ? [5, 4, 3, 2, 1, 1, 1, 1, 1].reduce(
          (sum, n, i) => sum + (medals[i] === 5 ? n : 0),
          0,
        ) + [0, 1, 3, 6, 11, 21][medals[18]]
      : null;
  const calendar =
    game.dailyGifts == null
      ? null
      : Math.min(24, Math.floor(game.dailyGifts / 28));
  const awarded = seasons.reduce((sum, s) => sum + seasonPE(s), 0);
  return { total: game.eggsOfProphecy ?? null, calendar, trophies, awarded };
}
