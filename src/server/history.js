import { normalize } from "../domain/profile.js";
import { earningsBonus, isPov } from "../domain/shared.js";
import { read } from "../domain/farm.js";
import { ProgressData } from "../domain/progress-data.js";
// Only successful, server-fetched backups enter durable progress history.
// UI calculations never write records; only projected chart fields leave the API.
const PROGRESS_INTERVAL = 3600;

export async function trackedAscensionShifts(db, eid, profile) {
  if (!db || !profile.farms.some(isPov)) return null;
  const total = read(profile.virtue, "shiftCount", "shift_count", null);
  const resets = profile.virtue?.resets ?? 0;
  if (
    ![total, resets, profile.prestiges].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    )
  )
    return null;
  if (total === 0) return 0;
  // A save outside Virtue with the same prestige and reset counts predates
  // the current ascension. Subtract its cumulative shifts from the latest save.
  const baseline = await db
    .prepare(
      `SELECT pov_shifts FROM progress_snapshots p
    JOIN player_accounts a ON a.id=p.account_id
    WHERE a.eid=? AND a.tracking_enabled=1 AND p.saved_at<? AND p.prestiges=?
      AND p.pov_shifts BETWEEN 0 AND ? AND p.pov_resets=? AND p.is_home_only=1
    ORDER BY p.saved_at DESC LIMIT 1`,
    )
    .bind(eid, profile.synced, profile.prestiges, total, resets)
    .first();
  return baseline ? total - baseline.pov_shifts : null;
}

// Slots 0..10 use four bits each. 0xf is absent, distinct from an unlocked
// zero-star ship. Arithmetic keeps the high slots beyond JS's 32-bit bitwise range.
const SHIP_COUNT = 11;
function packShips(ships) {
  if (!ships) return null;
  const slots = Array(SHIP_COUNT).fill(null);
  for (const row of ships) {
    const id = Number(row.ship);
    // Match the backfill when multiple observations describe the same ship.
    if (Number.isInteger(id) && id >= 0 && id < SHIP_COUNT)
      slots[id] = Math.min(
        8,
        Math.max(slots[id] ?? 0, ProgressData.shipStars(row)),
      );
  }
  return slots.reduceRight((value, stars) => value * 16 + (stars ?? 15), 0);
}

function unpackShips(value) {
  if (value == null) return null;
  const ships = [];
  for (let ship = 0; ship < SHIP_COUNT; ship++) {
    const level = value % 16;
    if (level !== 15) ships.push({ ship, level });
    value = Math.floor(value / 16);
  }
  return ships;
}

function progressSnapshot(
  backup,
  eid,
  recordedAt = Math.floor(Date.now() / 1000),
  normalized = null,
) {
  if (backup.eiUserId !== eid) return null;
  const p = normalized || normalize(backup);
  if (
    !Number.isFinite(p.synced) ||
    p.synced < 1 ||
    p.synced > recordedAt + 86400
  )
    return null;
  const baseEb = earningsBonus(p);
  if (![baseEb, p.se, p.pe, p.te, p.gold, p.prestiges].every(Number.isFinite))
    return null;
  const counts = [0, 0, 0];
  const legends = {};
  for (const a of p.items) {
    if (a.domain !== "normal") continue;
    if (a.rarity === 3) {
      const key = a.key.split(":").slice(0, 2).join(":");
      legends[key] = (legends[key] || 0) + a.quantity;
    } else counts[a.rarity] += a.quantity;
  }
  const locked = read(p.virtue, "eovEarned", "eov_earned", []);
  return {
    saved_at: Math.floor(p.synced),
    base_eb: baseEb,
    soul_eggs: p.se,
    prophecy_eggs: p.pe,
    truth_eggs: p.te,
    golden_eggs: p.gold,
    prestiges: p.prestiges,
    pov_shifts: read(p.virtue, "shiftCount", "shift_count", null),
    pov_resets: p.virtue ? (p.virtue.resets ?? 0) : null,
    is_home_only: Number(
      p.farms.some((f) => f.type === 2 && f.eggId >= 1 && f.eggId <= 19) &&
        !p.farms.some(isPov),
    ),
    ge_earned: read(
      backup.game,
      "goldenEggsEarned",
      "golden_eggs_earned",
      null,
    ),
    ge_spent: read(backup.game, "goldenEggsSpent", "golden_eggs_spent", null),
    score_x10:
      p.completion.score == null ? null : Math.round(p.completion.score * 10),
    inv_common: counts[0],
    inv_rare: counts[1],
    inv_epic: counts[2],
    te_0: locked[0] ?? null,
    te_1: locked[1] ?? null,
    te_2: locked[2] ?? null,
    te_3: locked[3] ?? null,
    te_4: locked[4] ?? null,
    ship_stars: packShips(p.shipProgress),
    legendaries: JSON.stringify(legends, Object.keys(legends).sort()),
  };
}

export function restoreSnapshot(
  row,
  legendaryMap = JSON.parse(row.legendaries),
) {
  const legendary = legendaryMap
    ? Object.values(legendaryMap).reduce((sum, n) => sum + n, 0)
    : null;
  const rarities = [row.inv_common, row.inv_rare, row.inv_epic, legendary];
  const total = rarities.every(Number.isFinite)
    ? rarities.reduce((sum, n) => sum + n, 0)
    : null;
  const uniqueT4Legendary = legendaryMap
    ? Object.keys(legendaryMap).filter((key) => key.endsWith(":3")).length
    : null;
  return {
    savedAt: row.saved_at,
    baseEb: row.base_eb,
    se: row.soul_eggs,
    pe: row.prophecy_eggs,
    te: row.truth_eggs,
    gold: row.golden_eggs,
    prestiges: row.prestiges,
    geEarned: row.ge_earned,
    geSpent: row.ge_spent,
    completion: { score: row.score_x10 == null ? null : row.score_x10 / 10 },
    virtue: {
      shiftCount: row.pov_shifts,
      resets: row.pov_resets,
      lockedByEgg: [row.te_0, row.te_1, row.te_2, row.te_3, row.te_4],
    },
    ships: unpackShips(row.ship_stars),
    inventory: { normal: { total, rarities, uniqueT4Legendary } },
    legendaryMap,
  };
}

// Read one anchor even when the refresh cursor excludes the last change.
// Walk forward to hydrate each row, then return newest first.
export async function loadProgress(db, eid, before, after, limit) {
  // SQLite otherwise prefers scanning the clustered primary key across unchanged days.
  const { results } = await db
    .prepare(
      `WITH page AS (
      SELECT * FROM progress_snapshots
      WHERE account_id=(SELECT id FROM player_accounts WHERE eid=?)
        AND saved_at<? AND saved_at>?
      ORDER BY saved_at DESC LIMIT ?
    )
    SELECT page.*, CASE WHEN legendaries IS NULL AND saved_at=(SELECT min(saved_at) FROM page)
      THEN (SELECT p.legendaries FROM progress_snapshots p INDEXED BY progress_snapshots_legendaries
        WHERE p.account_id=page.account_id AND p.saved_at<=page.saved_at
          AND p.legendaries IS NOT NULL ORDER BY p.saved_at DESC LIMIT 1)
      END AS anchor
    FROM page ORDER BY saved_at ASC`,
    )
    .bind(eid, before, after, limit)
    .all();
  let legends = null;
  return results
    .map((row) => {
      const change = row.legendaries ?? row.anchor;
      if (change != null) legends = JSON.parse(change);
      return restoreSnapshot(row, legends);
    })
    .reverse();
}

async function saveProgress(
  db,
  backup,
  eid,
  normalized = null,
  leaseToken = null,
) {
  if (!db) return { status: "unavailable" };
  try {
    const recordedAt = Math.floor(Date.now() / 1000);
    const snapshot = progressSnapshot(backup, eid, recordedAt, normalized);
    // Only a valid, unchanged save can satisfy daily collection without a write.
    if (!snapshot) return { status: "unavailable" };
    // Compare and insert in one statement so simultaneous collections cannot
    // race an opt-out or write deltas against different prior snapshots.
    const { saved_at, legendaries, ...fields } = snapshot;
    const columns = Object.keys(fields);
    const qualified = (alias) =>
      columns.map((name) => alias + "." + name).join(",");
    const result = await db
      .prepare(
        `WITH candidate AS (
        SELECT id AS account_id, ? AS saved_at, ? AS legendaries,
          ${columns.map((name) => "? AS " + name).join(",")}
        FROM player_accounts WHERE eid=? AND tracking_enabled=1
          AND (? IS NULL OR lease_token=?)
      ), latest AS (
        SELECT p.*, (SELECT legendaries FROM progress_snapshots INDEXED BY progress_snapshots_legendaries
          WHERE account_id=p.account_id AND legendaries IS NOT NULL
          ORDER BY saved_at DESC LIMIT 1) AS last_legends
        FROM progress_snapshots p WHERE account_id=(SELECT account_id FROM candidate)
        ORDER BY saved_at DESC LIMIT 1
      )
      INSERT INTO progress_snapshots(account_id,saved_at,legendaries,${columns.join(",")})
      SELECT c.account_id,c.saved_at,nullif(c.legendaries,l.last_legends),${qualified("c")}
      FROM candidate c LEFT JOIN latest l ON c.account_id=l.account_id
      WHERE l.saved_at IS NULL OR (c.saved_at>l.saved_at AND (
        c.prophecy_eggs != l.prophecy_eggs OR c.truth_eggs != l.truth_eggs
        OR c.prestiges != l.prestiges OR c.pov_shifts IS NOT l.pov_shifts
        OR (c.saved_at-l.saved_at >= ${PROGRESS_INTERVAL} AND
          (${qualified("c")},c.legendaries) IS NOT (${qualified("l")},l.last_legends))
      ))`,
      )
      .bind(
        saved_at,
        legendaries,
        ...Object.values(fields),
        eid,
        leaseToken,
        leaseToken,
      )
      .run();
    return {
      status: result.meta?.changes ? "saved" : "skipped",
      savedAt: saved_at,
    };
  } catch (error) {
    console.error("Progress history write failed");
    return { status: "unavailable" };
  }
}

export { progressSnapshot, saveProgress };
