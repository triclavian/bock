import { CHART_VERSION, projectChart } from "./chart.js";
import { normalize } from "../domain/profile.js";
import { earningsBonus, isPov } from "../domain/shared.js";
import { read } from "../domain/farm.js";
import { completionShipProgress } from "../domain/completion.js";
// Only successful, server-fetched backups enter durable progress history.
// UI calculations never write records; only projected chart fields leave the API.
const HISTORY_VERSION = 4;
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
    WHERE p.eid=? AND p.saved_at<? AND p.prestiges=? AND p.pov_shifts BETWEEN 0 AND ?
      AND COALESCE(json_extract(p.data,'$.virtue.resets'),0)=?
      AND EXISTS (SELECT 1 FROM player_accounts a WHERE a.eid=p.eid AND a.tracking_enabled=1)
      AND EXISTS (SELECT 1 FROM json_each(p.data,'$.farms') f
        WHERE json_extract(f.value,'$.type')=2 AND json_extract(f.value,'$.eggId') BETWEEN 1 AND 19)
      AND NOT EXISTS (SELECT 1 FROM json_each(p.data,'$.farms') f
        WHERE json_extract(f.value,'$.eggId') BETWEEN 50 AND 54)
    ORDER BY p.saved_at DESC LIMIT 1`,
    )
    .bind(eid, profile.synced, profile.prestiges, total, resets)
    .first();
  return baseline ? total - baseline.pov_shifts : null;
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
    p.synced <= 0 ||
    p.synced > recordedAt + 86400
  )
    return null;
  const baseEb = earningsBonus(p);
  if (![baseEb, p.se, p.pe, p.te, p.gold, p.prestiges].every(Number.isFinite))
    return null;
  const rarities = [0, 0, 0, 0];
  const legendaryMap = {};
  const t4l = new Set();
  let total = 0;
  for (const a of p.items) {
    if (a.domain !== "normal") continue;
    total += a.quantity;
    rarities[a.rarity] += a.quantity;
    if (a.rarity === 3) {
      const key = a.key.split(":").slice(0, 2).join(":");
      legendaryMap[key] = (legendaryMap[key] || 0) + a.quantity;
      if (a.tier === 4) t4l.add(a.id);
    }
  }
  const virtue = p.virtue
    ? {
        shiftCount: read(p.virtue, "shiftCount", "shift_count", null),
        resets: p.virtue.resets ?? null,
        lockedByEgg: read(p.virtue, "eovEarned", "eov_earned", []),
      }
    : null;
  const farms = p.farms.map((f) => ({ type: f.type, eggId: f.eggId }));
  return {
    version: HISTORY_VERSION,
    savedAt: p.synced,
    baseEb,
    se: p.se,
    pe: p.pe,
    te: p.te,
    gold: p.gold,
    geEarned: read(backup.game, "goldenEggsEarned", "golden_eggs_earned", null),
    geSpent: read(backup.game, "goldenEggsSpent", "golden_eggs_spent", null),
    prestiges: p.prestiges,
    ships: completionShipProgress(backup.artifactsDb),
    completion: { score: p.completion.score },
    virtue,
    inventory: {
      normal: { total, rarities, uniqueT4Legendary: t4l.size },
    },
    legendaryMap,
    farms,
  };
}
// v4 stores scalar values once, in their existing SQL columns. Keep enough
// source data to regenerate a chart even when its cache is absent.
function snapshotPayload(s) {
  return {
    geEarned: s.geEarned,
    geSpent: s.geSpent,
    ships:
      s.ships?.map(({ ship, level, points }) => [ship, level, points]) ?? null,
    score: s.completion.score,
    virtue: s.virtue,
    inventory: s.inventory,
    legendaryMap: s.legendaryMap,
    farms: s.farms,
  };
}
export function restoreSnapshot(row) {
  const data = JSON.parse(row.data);
  if (row.snapshot_version !== 4) return data;
  const { score, ships, ...rest } = data;
  return {
    ...rest,
    version: 4,
    savedAt: row.saved_at,
    baseEb: Number(row.base_eb),
    se: Number(row.soul_eggs),
    pe: row.prophecy_eggs,
    te: row.truth_eggs,
    gold: Number(row.golden_eggs),
    prestiges: row.prestiges,
    completion: { score },
    ships:
      ships?.map(([ship, level, points]) => ({ ship, level, points })) ?? null,
  };
}
async function saveProgress(db, backup, eid, normalized = null) {
  if (!db) return { status: "unavailable" };
  try {
    const recordedAt = Math.floor(Date.now() / 1000);
    const snapshot = progressSnapshot(backup, eid, recordedAt, normalized);
    if (!snapshot) return { status: "skipped" };
    const result = await db
      .prepare(
        `WITH candidate(eid,saved_at,recorded_at,base_eb,soul_eggs,prophecy_eggs,truth_eggs,golden_eggs,prestiges,pov_shifts,snapshot_version,data,chart)
      AS (VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)),
      latest AS (SELECT saved_at,prophecy_eggs,truth_eggs,prestiges,pov_shifts
        FROM progress_snapshots WHERE eid=(SELECT eid FROM candidate) ORDER BY saved_at DESC LIMIT 1)
      INSERT INTO progress_snapshots
      (eid,saved_at,recorded_at,base_eb,soul_eggs,prophecy_eggs,truth_eggs,golden_eggs,prestiges,pov_shifts,snapshot_version,data,chart)
      SELECT * FROM candidate WHERE EXISTS (
        SELECT 1 FROM player_accounts WHERE player_accounts.eid=candidate.eid AND tracking_enabled=1
      ) AND (NOT EXISTS (SELECT 1 FROM latest)
      OR EXISTS (SELECT 1 FROM latest WHERE candidate.saved_at > latest.saved_at AND (
        candidate.saved_at - latest.saved_at >= ${PROGRESS_INTERVAL}
        OR candidate.prophecy_eggs != latest.prophecy_eggs
        OR candidate.truth_eggs != latest.truth_eggs
        OR candidate.prestiges != latest.prestiges
        OR candidate.pov_shifts IS NOT latest.pov_shifts)))
      ON CONFLICT(eid,saved_at) DO NOTHING`,
      )
      .bind(
        eid,
        snapshot.savedAt,
        recordedAt,
        String(snapshot.baseEb),
        String(snapshot.se),
        snapshot.pe,
        snapshot.te,
        String(snapshot.gold),
        snapshot.prestiges,
        snapshot.virtue?.shiftCount ?? null,
        HISTORY_VERSION,
        JSON.stringify(snapshotPayload(snapshot)),
        JSON.stringify(projectChart(snapshot)),
      )
      .run();
    return {
      status: result.meta?.changes ? "saved" : "skipped",
      savedAt: snapshot.savedAt,
    };
  } catch (error) {
    console.error("Progress history write failed");
    return { status: "unavailable" };
  }
}

// Bounded, repeatable migration of old snapshots to compact chart projections.
// Raw history is retained; a concurrent backfill or deletion cannot restore it.
export async function backfillProgressCharts(db, limit = 100) {
  if (!db) return 0;
  const rows =
    (
      await db
        .prepare(
          `SELECT eid,saved_at,data,snapshot_version,base_eb,soul_eggs,
      prophecy_eggs,truth_eggs,golden_eggs,prestiges FROM progress_snapshots
    WHERE json_extract(chart,'$.v') IS NOT ${CHART_VERSION} ORDER BY eid,saved_at LIMIT ?`,
        )
        .bind(limit)
        .all()
    ).results || [];
  if (!rows.length) return 0;
  const results = await db.batch(
    rows.map((row) =>
      db
        .prepare(
          `UPDATE progress_snapshots
    SET chart=? WHERE eid=? AND saved_at=? AND json_extract(chart,'$.v') IS NOT ?`,
        )
        .bind(
          JSON.stringify(projectChart(restoreSnapshot(row))),
          row.eid,
          row.saved_at,
          CHART_VERSION,
        ),
    ),
  );
  return results.reduce((n, result) => n + (result.meta?.changes || 0), 0);
}

export { progressSnapshot, saveProgress };
