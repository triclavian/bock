import { CATALOG } from "./catalog.js";
import { COMPLETION_FACTS, shipStarProgress } from "./completion.js";
import { FUEL_SHIPS } from "./fuel-planner.js";
import { savedShipFlights } from "./ship-flights.js";

function contractRow(def, run) {
  const grade = run?.evaluationGrade || run?.grade;
  const goals =
    def.gradeSpecs?.find((s) => s.grade === grade)?.goals ??
    def.gradeSpecs?.at(-1)?.goals ??
    def.goalSets?.[run?.league ?? 0] ??
    def.goals;
  const total = goals?.length || null;
  const achieved = run?.goalsAchieved ?? null;
  let pe = total ? 0 : null,
    earned = achieved == null && run ? null : 0;
  const rewards = [];
  for (const [i, g] of (goals || []).entries()) {
    if (!g.prophecy) continue;
    rewards.push(i + 1);
    pe += g.prophecy;
    if (achieved > i) earned += g.prophecy;
  }
  return {
    id: run?.contractIdentifier || def.identifier,
    name: def.name || run?.contractIdentifier || def.identifier,
    ...(!run && { definition: def }),
    egg: def.egg,
    custom: def.customEggId,
    date: run?.timeAccepted || def.startTime || null,
    grade:
      [null, "C", "B", "A", "AA", "AAA"][grade] ??
      (def.goalSets && run ? ["Elite", "Std"][run.league] : null),
    score: run?.score ?? null,
    achieved,
    total,
    pe,
    earned,
    rewards,
    status: !run
      ? "Unplayed"
      : total && achieved >= total
        ? "Complete"
        : run.active
          ? "Active"
          : achieved == null || !total
            ? "Unknown"
            : "Partial",
  };
}

// A replay can overlap the original archived run. Count each reward once,
// retaining the best saved result even while another run is in progress.
export function contractReport(
  definitions,
  archive,
  active,
  now = Date.now() / 1000,
) {
  const rows = new Map();
  for (const def of definitions) {
    if (def.startTime > now || rows.get(def.identifier)?.date > def.startTime)
      continue;
    rows.set(def.identifier, contractRow(def));
  }
  const runs = new Map();
  for (const run of [
    ...archive,
    ...active.map((r) => ({ ...r, active: true })),
  ]) {
    if (!run.contractIdentifier) continue;
    const row = contractRow(run.contract || {}, run);
    const old = rows.get(row.id);
    // Only expose the whitelisted fields. The same saved attempt can be in
    // both archives, while a replay has its own acceptance time or result.
    const detail = {
      active: !!run.active,
      timeAccepted: run.timeAccepted || null,
      coop: run.coopIdentifier || null,
      grade: run.grade || null,
      league: run.league,
      goalsAchieved: row.achieved,
      maxFarmSizeReached: run.maxFarmSizeReached,
      ...run.progress,
      evaluation: run.evaluation,
      definition: run.contract,
    };
    if (!runs.has(row.id)) runs.set(row.id, []);
    const attempts = runs.get(row.id);
    if (attempts.some((r) => JSON.stringify(r) === JSON.stringify(detail)))
      continue;
    attempts.push(detail);
    if (
      old &&
      old.status !== "Unplayed" &&
      ((old.earned ?? 0) > (row.earned ?? 0) ||
        ((old.earned ?? 0) === (row.earned ?? 0) &&
          (old.achieved ?? -1) > (row.achieved ?? -1)))
    )
      continue;
    row.runs = attempts;
    row.selectedRun = attempts.length - 1;
    rows.set(row.id, row);
  }
  return [...rows.values()].sort((a, b) => (b.date ?? 0) - (a.date ?? 0));
}

function collection(db) {
  const tiers = new Map();
  for (const a of CATALOG) {
    if (a.type !== 0 || a.rarity !== 0) continue;
    tiers.set(a.id + ":" + a.level, {
      family: a.family,
      tier: a.tier,
      image: a.image,
      quantity: 0,
      rarity: null,
      found: false,
    });
  }
  const lookup = (spec) => tiers.get(spec.name + ":" + spec.level);
  for (const { spec, discovered } of db.artifactStatus) {
    const tier = lookup(spec);
    if (tier && discovered) tier.found = true;
  }
  for (const {
    artifact: { spec },
    quantity,
  } of db.inventoryItems) {
    const tier = lookup(spec);
    if (!tier || !(quantity > 0)) continue;
    tier.quantity += quantity;
    tier.found = true;
    tier.rarity = Math.max(tier.rarity ?? 0, spec.rarity);
  }
  return [...tiers.values()];
}

export function rocketReport({ artifactsDb: db, approxTime, game }) {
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
      counts[group.durationType] += group.count;
      capacity =
        capacity == null || group.capacity == null
          ? null
          : capacity + group.capacity * group.count;
    }
    return {
      id,
      name,
      stars,
      counts,
      completed,
      capacity,
      points: saved?.points ?? 0,
    };
  });
  return {
    missions: db.missions || [],
    flights: savedShipFlights(db, approxTime, game),
    ships,
    tiers: collection(db),
  };
}
