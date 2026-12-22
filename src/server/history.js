import { normalize } from "../domain/profile.js";
import { earningsBonus, isPov } from "../domain/shared.js";
import { read } from "../domain/farm.js";
import { completionShipProgress } from "../domain/completion.js";
// Only successful, server-fetched backups enter durable progress history.
// UI calculations never write records; only projected chart fields leave the API.
const HISTORY_VERSION = 5;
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
      AND COALESCE(json_extract(p.data,'$.virtue[1]'),json_extract(p.data,'$.virtue.resets'),0)=?
      AND EXISTS (SELECT 1 FROM player_accounts a WHERE a.eid=p.eid AND a.tracking_enabled=1)
      AND EXISTS (SELECT 1 FROM json_each(p.data,'$.farms') f
        WHERE COALESCE(json_extract(f.value,'$[0]'),json_extract(f.value,'$.type'))=2 AND COALESCE(json_extract(f.value,'$[1]'),json_extract(f.value,'$.eggId')) BETWEEN 1 AND 19)
      AND NOT EXISTS (SELECT 1 FROM json_each(p.data,'$.farms') f
        WHERE COALESCE(json_extract(f.value,'$[1]'),json_extract(f.value,'$.eggId')) BETWEEN 50 AND 54)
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
// Missions award 1, 1.4 or 1.8 points. Preserve off-grid values from
// upstream summaries if scoring changes.
function storedPoints(points) {
  const rounded = Math.round(points * 10) / 10;
  return Number.isFinite(points) && Math.abs(points - rounded) < 1e-8
    ? rounded
    : points;
}

// An absent virtue means unknown. An empty tuple means known initial state.
function packVirtue(virtue) {
  if (!virtue) return undefined;
  const { shiftCount, resets, lockedByEgg } = virtue;
  if (
    shiftCount === 0 &&
    resets === 0 &&
    lockedByEgg?.length === 5 &&
    lockedByEgg.every((n) => n === 0)
  )
    return [];
  return [shiftCount, resets, lockedByEgg];
}

function snapshotPayload(s) {
  const { total, rarities, uniqueT4Legendary } = s.inventory.normal;
  return {
    geEarned: s.geEarned ?? undefined,
    geSpent: s.geSpent ?? undefined,
    ships: s.ships?.map(({ ship, level, points }) => [
      ship,
      level,
      storedPoints(points),
    ]),
    score: s.completion.score,
    virtue: packVirtue(s.virtue),
    inventory: [total, rarities, uniqueT4Legendary],
    legendaryMap: Object.keys(s.legendaryMap).length
      ? s.legendaryMap
      : undefined,
    farms: s.farms.length
      ? s.farms.map(({ type, eggId }) => [type, eggId])
      : undefined,
  };
}

function unpackPayload(data) {
  const [total, rarities, uniqueT4Legendary] = data.inventory;
  const [shiftCount = 0, resets = 0, lockedByEgg = [0, 0, 0, 0, 0]] =
    data.virtue ?? [];
  return {
    ...data,
    geEarned: data.geEarned ?? null,
    geSpent: data.geSpent ?? null,
    virtue: data.virtue ? { shiftCount, resets, lockedByEgg } : null,
    inventory: { normal: { total, rarities, uniqueT4Legendary } },
    legendaryMap: data.legendaryMap ?? {},
    farms: (data.farms ?? []).map(([type, eggId]) => ({ type, eggId })),
  };
}

export function restoreSnapshot(row) {
  const data = JSON.parse(row.data);
  const version = row.snapshot_version;
  if (version !== 4 && version !== 5) return data;
  const {
    score,
    ships,
    geEarned,
    geSpent,
    virtue,
    inventory,
    legendaryMap,
    farms,
  } = version === 5 ? unpackPayload(data) : data;
  return {
    geEarned,
    geSpent,
    virtue,
    inventory,
    legendaryMap,
    farms,
    version,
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
        `WITH candidate(eid,saved_at,recorded_at,base_eb,soul_eggs,prophecy_eggs,truth_eggs,golden_eggs,prestiges,pov_shifts,snapshot_version,data)
      AS (VALUES (?,?,?,?,?,?,?,?,?,?,?,?)),
      latest AS (SELECT saved_at,prophecy_eggs,truth_eggs,prestiges,pov_shifts
        FROM progress_snapshots WHERE eid=(SELECT eid FROM candidate) ORDER BY saved_at DESC LIMIT 1)
      INSERT INTO progress_snapshots
      (eid,saved_at,recorded_at,base_eb,soul_eggs,prophecy_eggs,truth_eggs,golden_eggs,prestiges,pov_shifts,snapshot_version,data)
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

export { progressSnapshot, saveProgress };
