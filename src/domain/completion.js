import COMPLETION_FACTS from "../data/completion-facts.json" with { type: "json" };
import { numeric, read, FARM_FACTS, colleggtibleProgress } from "./farm.js";
import { missionPoints } from "./shared.js";
import { CATALOG, STONE_FAMILIES } from "./catalog.js";
import { POV_FACTS, pendingTruthEggs } from "./pov.js";

// Milestone score v1. Source: wasmegg-carpet/egg planner epicResearch.ts,
// eiafx-config.json, ei.proto, and bundled PoV/Colleggtible facts (2026-10-24).

const completionClamp = (n) => Math.min(1, Math.max(0, numeric(n)));
function completionShipProgress(db, includeVirtue = false) {
  const homeSummary = read(db, "missionProgress", "mission_progress", null);
  const summary = includeVirtue
    ? read(db, "allMissionProgress", "all_mission_progress", null)
    : homeSummary;
  if (Array.isArray(summary)) return summary;
  const archive = read(db, "missionArchive", "mission_archive", null),
    active = read(db, "missionInfos", "mission_infos", null);
  if (includeVirtue && !Array.isArray(archive) && Array.isArray(homeSummary))
    return homeSummary;
  if (!Array.isArray(archive) && !Array.isArray(active)) return null;
  const map = new Map(),
    seen = new Set();
  for (const m of [...(archive || []), ...(active || [])]) {
    const type = read(m, "type", "type", 0),
      status = read(m, "status", "status", 0);
    if (
      (type !== 0 &&
        type !== "STANDARD" &&
        (!includeVirtue || (type !== 1 && type !== "VIRTUE"))) ||
      !(typeof status === "string"
        ? [
            "EXPLORING",
            "RETURNED",
            "ANALYZING",
            "COMPLETE",
            "ARCHIVED",
          ].includes(status)
        : status >= 10 && status < 30)
    )
      continue;
    const identifier = read(m, "identifier", "identifier", "");
    const uid = identifier ? type + ":" + identifier : "";
    if (uid && seen.has(uid)) continue;
    if (uid) seen.add(uid);
    const ship =
      typeof m.ship === "string"
        ? COMPLETION_FACTS.ships.find((s) => s.enum === m.ship)?.id
        : numeric(m.ship);
    if (!COMPLETION_FACTS.ships.some((s) => s.id === ship)) continue;
    const duration = read(m, "durationType", "duration_type", 0),
      points = missionPoints(duration);
    const row = map.get(ship) || { ship, points: 0, level: 0 };
    row.points += points;
    row.level = Math.max(row.level, numeric(m.level));
    map.set(ship, row);
  }
  return [...map.values()];
}
function completedMissionCount(db) {
  if (Array.isArray(db?.lootGroups))
    return db.lootGroups.reduce((n, g) => n + Math.max(0, numeric(g.count)), 0);
  const archive = read(db, "missionArchive", "mission_archive", null),
    active = read(db, "missionInfos", "mission_infos", null);
  if (!Array.isArray(archive) && !Array.isArray(active)) return null;
  const seen = new Set();
  let count = 0;
  for (const m of [...(archive || []), ...(active || [])]) {
    const type = read(m, "type", "type", 0),
      status = read(m, "status", "status", 0);
    if (
      (type !== 0 && type !== "STANDARD" && type !== 1 && type !== "VIRTUE") ||
      !(typeof status === "string"
        ? ["COMPLETE", "ARCHIVED"].includes(status)
        : status >= 20 && status < 30)
    )
      continue;
    const identifier = read(m, "identifier", "identifier", "");
    const uid = identifier ? type + ":" + identifier : "";
    if (uid && seen.has(uid)) continue;
    if (uid) seen.add(uid);
    count++;
  }
  return count;
}
function shipStarProgress(s, saved) {
  const thresholds = [0];
  for (const n of s.requirements) thresholds.push(thresholds.at(-1) + n);
  const points = Math.max(0, numeric(saved?.points)),
    observed = Math.max(
      0,
      Math.min(s.requirements.length, Math.floor(numeric(saved?.level))),
    ),
    actual = thresholds.filter((t) => points + 1e-8 >= t).length - 1,
    stars = Math.max(actual, observed),
    next =
      stars < s.requirements.length
        ? completionClamp((points - thresholds[stars]) / s.requirements[stars])
        : 0;
  return {
    id: s.id,
    name: s.name,
    stars,
    next,
    progress: stars + next,
    max: s.requirements.length,
    launched: points > 0 || observed > 0,
  };
}
function prophecyCompletionTarget(now = Date.now() / 1000) {
  const f = COMPLETION_FACTS.prophecy,
    contracts = f.contracts
      .filter((c) => c.released <= now)
      .reduce((n, c) => n + c.amount, 0),
    seasons = f.seasons
      .filter((c) => c.released <= now)
      .reduce((n, c) => n + c.amount, 0);
  return {
    contracts,
    seasons,
    trophies: f.trophies,
    calendar: f.calendar,
    total: contracts + seasons + f.trophies + f.calendar,
    verifiedAt: f.verifiedAt,
  };
}
function completionProgress(b, items, stoneInventory) {
  const game = b.game || {},
    db = b.artifactsDb || b.artifacts_db || {},
    normal = items.filter((a) => (a.domain || "normal") === "normal"),
    rows = [];
  const add = (
    key,
    name,
    weight,
    progress,
    done,
    total,
    unit,
    remaining,
    note = "",
    known = true,
  ) =>
    rows.push({
      key,
      name,
      weight,
      progress: completionClamp(progress),
      done,
      total,
      unit,
      remaining,
      note,
      known,
    });
  const targets = CATALOG.filter(
    (a) => a.type === 0 && a.tier === 4 && a.rarity === 3,
  );
  const familyProgress = targets.map((t) => {
    const owned = normal.filter((a) => a.id === t.id && a.quantity > 0),
      bestTier = Math.max(0, ...owned.map((a) => a.tier)),
      rarity = Math.max(
        0,
        ...owned.filter((a) => a.tier === 4).map((a) => a.rarity),
      );
    return {
      id: t.id,
      name: t.family,
      image: t.image || null,
      bestTier,
      rarity,
      done: owned.some((a) => a.key === t.key),
      progress: (0.4 * bestTier) / 4 + (0.6 * rarity) / 3,
    };
  });
  add(
    "artifacts",
    "Artifact collection",
    20,
    familyProgress.reduce((n, a) => n + a.progress, 0) / targets.length,
    familyProgress.filter((a) => a.done).length,
    targets.length,
    "T4 Legendaries",
    familyProgress.filter((a) => !a.done).map((a) => a.name),
    "Home collection · tier and rarity credit; copies count once.",
  );
  const virtue = b.virtue || {},
    earned = read(virtue, "eovEarned", "eov_earned", []),
    delivered = read(virtue, "eggsDelivered", "eggs_delivered", []),
    cap = POV_FACTS.thresholds.length;
  const te = POV_FACTS.eggs.map((egg, i) => ({
    id: egg.id,
    name: egg.name,
    enum: egg.enum,
    cap,
    earned: Math.min(cap, Math.max(0, Math.floor(numeric(earned[i])))),
    pending: pendingTruthEggs(
      numeric(delivered[i]),
      Math.max(0, numeric(earned[i])),
    ),
  }));
  const claimed = te.reduce((n, e) => n + e.earned, 0),
    pending = te.reduce((n, e) => n + e.pending, 0);
  add(
    "truth",
    "Path of Virtue",
    20,
    claimed / (cap * te.length),
    claimed,
    cap * te.length,
    "Truth Eggs",
    te
      .filter((e) => e.earned < cap)
      .map((e) => e.name + ": " + e.earned + " / " + cap),
    pending
      ? pending + " ready to collect on prestige."
      : "Claimed Truth Eggs.",
  );
  const peTarget = prophecyCompletionTarget(),
    savedPE = read(game, "eggsOfProphecy", "eggs_of_prophecy", null),
    pe = Math.min(peTarget.total, Math.max(0, Math.floor(numeric(savedPE))));
  add(
    "prophecy",
    "Prophecy Eggs",
    10,
    pe / peTarget.total,
    pe,
    peTarget.total,
    "PEs",
    pe < peTarget.total
      ? [
          peTarget.contracts + " from contracts",
          peTarget.trophies + " from trophies",
          peTarget.calendar + " from the gift calendar",
          peTarget.seasons + " from released seasons",
        ]
      : [],
    "Released rewards · target data " + peTarget.verifiedAt + ".",
    savedPE !== null,
  );
  const medals = read(game, "eggMedalLevel", "egg_medal_level", null),
    levels = Array.from({ length: 19 }, (_, i) =>
      Math.max(0, Math.min(5, Math.floor(numeric(medals?.[i])))),
    );
  const trophyCredit = [0, 0.05, 0.1, 0.2, 0.4, 1],
    normalTrophies =
      levels.slice(0, 18).reduce((n, l) => n + trophyCredit[l], 0) / 18;
  add(
    "trophies",
    "Trophies",
    20,
    0.6 * normalTrophies + 0.4 * trophyCredit[levels[18]],
    levels.reduce((n, l) => n + l, 0),
    95,
    "trophies",
    FARM_FACTS.eggs
      .filter((e) => e.id >= 1 && e.id <= 19 && levels[e.id - 1] < 5)
      .map((e) => e.name + ": Diamond"),
    "Enlightenment is 40% of this category; Diamond carries most credit.",
    Array.isArray(medals),
  );
  const epic = read(game, "epicResearch", "epic_research", null),
    research = COMPLETION_FACTS.epic.map((r) => ({
      ...r,
      level: Math.max(
        0,
        Math.min(r.max, numeric(epic?.find((e) => e.id === r.id)?.level)),
      ),
    }));
  add(
    "research",
    "Epic Research",
    10,
    research.reduce((n, r) => n + r.level / r.max, 0) / research.length,
    research.filter((r) => r.level === r.max).length,
    research.length,
    "maxed",
    research
      .filter((r) => r.level < r.max)
      .map((r) => r.name + ": " + r.level + " / " + r.max),
    "Equal weight per research; partial levels count.",
    Array.isArray(epic),
  );
  const missions = completionShipProgress(db),
    shipProgress = COMPLETION_FACTS.ships.map((s) => {
      return shipStarProgress(
        s,
        missions?.find((m) => numeric(m.ship) === s.id),
      );
    });
  const starTotal = shipProgress.reduce((n, s) => n + s.max, 0);
  add(
    "ships",
    "Ship stars",
    10,
    shipProgress.reduce((n, s) => n + s.progress, 0) / starTotal,
    shipProgress.reduce((n, s) => n + s.stars, 0),
    starTotal,
    "stars",
    shipProgress
      .filter((s) => s.stars < s.max)
      .map((s) => s.name + ": " + s.stars + " / " + s.max),
    "Home fleet · launch progress counts between stars.",
    Array.isArray(missions),
  );
  const stones = STONE_FAMILIES.map((f) => {
    const tiers = f.tiers.filter(
        (t) =>
          t.tier > 1 &&
          stoneInventory.some(
            (s) =>
              s.domain === "normal" &&
              s.key === t.key &&
              s.free + s.slotted > 0,
          ),
      ),
      tier = Math.max(1, ...tiers.map((t) => t.tier)),
      top = f.tiers.find((t) => t.tier === 4);
    return {
      id: f.id,
      name: f.name,
      image: top?.image || null,
      tier,
      progress: (tier - 1) / 3,
      done: tier === 4,
    };
  });
  add(
    "stones",
    "Stone collection",
    5,
    stones.reduce((n, s) => n + s.progress, 0) / stones.length,
    stones.filter((s) => s.done).length,
    stones.length,
    "T4 stones",
    stones.filter((s) => !s.done).map((s) => s.name),
    "Home collection · socketed stones count; copies count once.",
  );
  const colleggtibles = colleggtibleProgress(b.contracts);
  add(
    "colleggtibles",
    "Colleggtibles",
    5,
    colleggtibles.reduce((n, c) => n + (c.tier ?? 0) / 4, 0) /
      colleggtibles.length,
    colleggtibles.filter((c) => c.tier === 4).length,
    colleggtibles.length,
    "maxed",
    colleggtibles
      .filter((c) => c.tier !== 4)
      .map(
        ({ name, tier }) =>
          name + (tier === null ? ": tier unknown" : ": tier " + tier + " / 4"),
      ),
    "Four population tiers per special egg.",
    colleggtibles.every((c) => c.tier !== null),
  );
  const complete = rows.every((r) => r.known && r.done === r.total),
    raw = rows.reduce((n, r) => n + r.weight * r.progress, 0);
  return {
    version: COMPLETION_FACTS.version,
    score: complete ? 100 : Number(Math.min(99.9, raw).toFixed(1)),
    complete,
    rows,
    artifactFamilies: familyProgress.map(
      ({ id, name, image, bestTier, rarity, done }) => ({
        id,
        name,
        image,
        bestTier,
        rarity,
        done,
      }),
    ),
    virtueEggs: te,
    shipStars: Array.isArray(missions) ? shipProgress : null,
    stoneTiers: stones.map(({ id, name, image, tier, done }) => ({
      id,
      name,
      image,
      tier,
      done,
    })),
    trophyLevels: Array.isArray(medals)
      ? levels.map((level, i) => (medals[i] == null ? null : level))
      : null,
    colleggtibleTiers: b.contracts
      ? colleggtibles.map(({ id, name, tier }) => ({ id, name, tier }))
      : null,
  };
}

export {
  completedMissionCount,
  completionShipProgress,
  shipStarProgress,
  prophecyCompletionTarget,
  completionProgress,
  COMPLETION_FACTS,
};
