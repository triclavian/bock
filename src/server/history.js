import { CHART_VERSION, projectChart } from "./chart.js";
import { coopMemberIds, freshCoopStatuses } from "./coop-metadata.js";
import { normalize } from "../domain/profile.js";
import { earningsBonus, isPov, validPlayerId } from "../domain/shared.js";
import { RARITIES, STONE_FAMILIES } from "../domain/catalog.js";
import { read, farmStats } from "../domain/farm.js";
import { completionShipProgress } from "../domain/completion.js";
import {
  inferredTruthEggs,
  resolveMemberArtifact,
} from "../domain/member-progress.js";
import {
  contractComplete,
  completionTime,
} from "../domain/contract-shipping.js";
// Only successful, server-fetched backups enter durable progress history.
// UI calculations never write records; only projected chart fields leave the API.
const HISTORY_VERSION = 2;
const PROGRESS_INTERVAL = 3600;
const CONTRACT_INTERVAL = 900;
const CONTRACT_STATS_VERSION = 5;
// Request-local metadata: raw teammate IDs never enter responses or storage.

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
  const stoneKeys = new Set(
    STONE_FAMILIES.flatMap((f) => f.tiers.map((t) => t.key)),
  );
  const inventory = (domain) => {
    const artifacts = p.items.filter((a) => a.domain === domain);
    const byTier = {};
    const rarities = [0, 0, 0, 0];
    const t4l = new Set();
    let total = 0,
      sockets = 0,
      filled = 0;
    for (const a of artifacts) {
      total += a.quantity;
      rarities[a.rarity] += a.quantity;
      byTier[a.key] = (byTier[a.key] || 0) + a.quantity;
      sockets += a.slots * a.quantity;
      filled += a.stones.length * a.quantity;
      if (a.tier === 4 && a.rarity === 3) t4l.add(a.id);
    }
    return {
      total,
      rarities,
      byTier,
      uniqueT4Legendary: t4l.size,
      sockets,
      filled,
      stones: p.stoneInventory
        .filter((a) => a.domain === domain && stoneKeys.has(a.key))
        .map(({ key, free, slotted }) => ({ key, free, slotted })),
    };
  };
  const virtue = p.virtue
    ? {
        shiftCount: read(p.virtue, "shiftCount", "shift_count", null),
        resets: p.virtue.resets ?? null,
        lockedByEgg: read(p.virtue, "eovEarned", "eov_earned", []),
        deliveredByEgg: read(p.virtue, "eggsDelivered", "eggs_delivered", []),
        lastSync: read(p.virtue, "lastSync", "last_sync", null),
      }
    : null;
  const farms = p.farms.map((f) => {
    const equipment = p.items
      .filter((a) => f.equippedIds.includes(a.uid))
      .map((a) => ({ key: a.key, stones: a.stones.map((s) => s.key) }));
    const stats = farmStats(f, p);
    return {
      index: f.index,
      contractId: f.contractId || null,
      equipmentKnown: f.equipmentKnown,
      type: f.type,
      eggId: f.eggId,
      savedAt: f.savedAt,
      equipment,
      // Store the saved farm, without projecting additional offline growth.
      population: stats?.population,
      habitatCapacity: stats?.capacity,
      layingPerMinute: stats?.laying,
      shippingPerMinute: stats?.shipping,
      deliveryPerMinute: stats?.delivery,
      awayIhrPerMinute: stats?.awayHatch,
      cash: stats?.cash,
      limiting: stats?.limiting,
      research: f.commonResearch,
    };
  });
  return {
    version: HISTORY_VERSION,
    recordedAt,
    savedAt: p.synced,
    baseEb,
    se: p.se,
    pe: p.pe,
    te: p.te,
    gold: p.gold,
    geEarned: read(backup.game, "goldenEggsEarned", "golden_eggs_earned", null),
    geSpent: read(backup.game, "goldenEggsSpent", "golden_eggs_spent", null),
    prestiges: p.prestiges,
    currentFarm: p.currentFarm,
    permitSlots: p.slots,
    soulBase: p.soulBase,
    prophecyBase: p.prophecyBase,
    epicResearch: p.epic,
    trophies: backup.game?.eggMedalLevel ?? null,
    craftingXp: backup.artifacts?.craftingXp ?? null,
    ships: completionShipProgress(backup.artifactsDb),
    completion: {
      version: p.completion.version,
      score: p.completion.score,
      categories: p.completion.rows.map(
        ({ key, progress, done, total, known }) => ({
          key,
          progress,
          done,
          total,
          known,
        }),
      ),
    },
    virtue,
    inventory: { normal: inventory("normal"), virtue: inventory("virtue") },
    farms,
  };
}
async function saveProgress(db, backup, eid, normalized = null) {
  if (!db) return { status: "unavailable" };
  try {
    const snapshot = progressSnapshot(backup, eid, undefined, normalized);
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
        snapshot.recordedAt,
        String(snapshot.baseEb),
        String(snapshot.se),
        snapshot.pe,
        snapshot.te,
        String(snapshot.gold),
        snapshot.prestiges,
        snapshot.virtue?.shiftCount ?? null,
        HISTORY_VERSION,
        JSON.stringify(snapshot),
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

async function memberHash(parts) {
  const bytes = new TextEncoder().encode(JSON.stringify(parts));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}

// Contract observations have their own cadence: teammates can check in while
// the requesting player's cloud save is unchanged. Only fresh API results count.
async function saveContractProgress(db, backup, eid, normalized = null) {
  if (!db || backup.eiUserId !== eid) return { status: "unavailable" };
  let saved = 0;
  try {
    const profile = normalized || normalize(backup);
    for (const farm of profile.farms) {
      const c = farm.contractForecast;
      const source = backup.contracts?.currentCoopStatuses?.find(
        (s) => s.contractIdentifier === farm.contractId,
      );
      if (
        !c ||
        !source ||
        !c.coopIdentifier ||
        !c.target ||
        !Number.isFinite(c.observedAt) ||
        !c.production?.length
      )
        continue;
      const coopId = c.coopIdentifier.toLowerCase();
      const complete = contractComplete(c);
      if (!freshCoopStatuses.has(source)) continue;
      const nonnegative = (value) =>
        Number.isFinite(value) && value >= 0 ? value : null;
      const members = await Promise.all(
        c.production.map(async (m) => {
          const id = coopMemberIds.get(m);
          const artifacts = m.artifacts?.map(resolveMemberArtifact);
          const artifactTiers = artifacts ? {} : null;
          for (const artifact of artifacts || []) {
            if (artifact)
              artifactTiers[artifact.family] = Math.max(
                artifactTiers[artifact.family] || 0,
                artifact.tier,
              );
          }
          return {
            member: id
              ? await memberHash([c.contractIdentifier, coopId, id])
              : null,
            playerKey: validPlayerId(id)
              ? await memberHash(["contract-player-v1", id])
              : null,
            artifactTiers,
            observedArtifacts:
              artifacts?.filter(Boolean).map(({ family, tier, rarity }) => ({
                family,
                tier,
                rarity: RARITIES[rarity],
              })) ?? null,
            se: nonnegative(m.se),
            pe: Number.isSafeInteger(m.pe) ? nonnegative(m.pe) : null,
            eb: nonnegative(m.eb),
            inferredTe: inferredTruthEggs(m, artifacts),
            rate: m.rate,
            shipped: m.shipped ?? null,
            finalized: !!m.finalized,
            population: m.population,
            capacity: m.capacity,
            lay: m.lay,
            ship: m.ship,
            ihr: m.ihr,
            lastFarmSaveAt: m.lastFarmSaveAt,
            siloSeconds: m.siloSeconds,
            offlineSeconds: m.offlineSeconds,
          };
        }),
      );
      const data = {
        version: CONTRACT_STATS_VERSION,
        observedAt: c.observedAt,
        ...(source.historyBackfill
          ? {
              backfill: {
                retrievedAt: c.observedAt,
                timeAccepted:
                  backup.contracts.contracts.find(
                    (local) =>
                      local.contractIdentifier === c.contractIdentifier,
                  )?.timeAccepted ?? null,
              },
            }
          : {}),
        grade: c.grade,
        source: backup.contracts.apiSource,
        target: c.target,
        delivered: c.totalAmount,
        secondsRemaining: c.secondsRemaining,
        complete,
        finishedAt: completionTime(c),
        members,
      };
      if (
        ![data.target, data.delivered, data.secondsRemaining].every(
          Number.isFinite,
        )
      )
        continue;
      // Record completion immediately. Allow one fresh sample for finished runs
      // whose last snapshot predates the current teammate fields.
      const sample = JSON.stringify(data);
      const result = await db
        .prepare(
          `WITH latest AS (
          SELECT observed_at,data,COALESCE(json_extract(data,'$.complete'),0) AS complete
          FROM contract_snapshots WHERE eid=? AND contract_id=? AND coop_id=?
          ORDER BY observed_at DESC LIMIT 1
        ) INSERT INTO contract_snapshots
        (eid,contract_id,coop_id,observed_at,data)
        SELECT ?,?,?,?,? WHERE EXISTS (
          SELECT 1 FROM player_accounts WHERE eid=? AND tracking_enabled=1
        ) AND (NOT EXISTS (SELECT 1 FROM latest) OR EXISTS (
          SELECT 1 FROM latest WHERE observed_at < ? AND (
            (?=1 AND (complete=0 OR COALESCE(json_extract(data,'$.version'),0) < ?)) OR (?=0 AND (observed_at<=? OR EXISTS (
              SELECT 1 FROM json_each(?, '$.members') AS incoming
              WHERE json_extract(incoming.value, '$.playerKey') IS NOT NULL
              AND NOT EXISTS (
                SELECT 1 FROM json_each(latest.data, '$.members') AS prior
                WHERE json_extract(prior.value, '$.playerKey') =
                  json_extract(incoming.value, '$.playerKey')
              )
            )))
          )
        )) ON CONFLICT DO NOTHING`,
        )
        .bind(
          eid,
          c.contractIdentifier,
          coopId,
          eid,
          c.contractIdentifier,
          coopId,
          c.observedAt,
          sample,
          eid,
          c.observedAt,
          data.complete ? 1 : 0,
          CONTRACT_STATS_VERSION,
          data.complete ? 1 : 0,
          c.observedAt - CONTRACT_INTERVAL,
          sample,
        )
        .run();
      saved += result?.meta?.changes || 0;
    }
    return { status: saved ? "saved" : "skipped", saved };
  } catch (error) {
    console.error("Contract history write failed");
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
          `SELECT eid,saved_at,data FROM progress_snapshots
    WHERE chart IS NULL OR json_extract(chart,'$.v') IS NOT ? ORDER BY eid,saved_at LIMIT ?`,
        )
        .bind(CHART_VERSION, limit)
        .all()
    ).results || [];
  if (!rows.length) return 0;
  const results = await db.batch(
    rows.map((row) =>
      db
        .prepare(
          `UPDATE progress_snapshots
    SET chart=? WHERE eid=? AND saved_at=? AND (chart IS NULL OR json_extract(chart,'$.v') IS NOT ?)`,
        )
        .bind(
          JSON.stringify(projectChart(JSON.parse(row.data))),
          row.eid,
          row.saved_at,
          CHART_VERSION,
        ),
    ),
  );
  return results.reduce((n, result) => n + (result.meta?.changes || 0), 0);
}

export {
  coopMemberIds,
  freshCoopStatuses,
  progressSnapshot,
  saveProgress,
  saveContractProgress,
};
