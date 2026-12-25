import { trackingDay } from "./tracking.js";
import { json } from "./http.js";

const MIN_GROUP = 10;
const MIN_SAMPLE = 50;
const ranges = {
  eb: [1e21, 1e24, 1e27, 1e30, 1e33, 1e36],
  se: [1e15, 1e18, 1e20, 1e21, 1e22, 1e23],
  te: [1, 25, 50, 75, 100, 150, 200],
  ge: [1e5, 1e6, 1e7, 1e8, 5e8, 1e9],
  legendaries: [1, 5, 10, 25, 50, 100],
  prestiges: [10, 50, 100, 250, 500, 1000],
  crafts: [250, 1000, 5000, 10000, 20000, 50000],
  missions: [250, 500, 1000, 2000, 3000, 5000],
};
const rangeKeys = Object.keys(ranges);
const missingDistributionSql = rangeKeys
  .map((key) => `json_type(community_stats.report, '$.${key}') IS NULL`)
  .join(" OR ");

// Only fixed, independent totals cross the D1 boundary. Seek directly to the
// latest save and latest inventory change instead of scanning the history.
const totals = Object.entries(ranges).flatMap(([key, limits]) => [
  `count(${key}) AS ${key}`,
  ...limits.map(
    (limit, i) => `count(*) FILTER (WHERE ${key} < ${limit}) AS ${key}_${i}`,
  ),
]);
const query = `WITH farms AS MATERIALIZED (
  SELECT p.base_eb AS eb, p.soul_eggs AS se, p.truth_eggs AS te,
    p.golden_eggs AS ge, p.prophecy_eggs, p.prestiges,
    a.total_crafts AS crafts, a.total_missions AS missions,
    (SELECT CASE WHEN json_type(h.legendaries)='object'
        THEN (SELECT total(value) FROM json_each(h.legendaries)) END
      FROM progress_snapshots h INDEXED BY progress_snapshots_legendaries
      WHERE h.account_id=a.id AND h.legendaries IS NOT NULL
      ORDER BY h.saved_at DESC LIMIT 1) AS legendaries
  FROM player_accounts a LEFT JOIN progress_snapshots p ON p.account_id=a.id
    AND p.saved_at=(SELECT s.saved_at FROM progress_snapshots s
      WHERE s.account_id=a.id ORDER BY s.saved_at DESC LIMIT 1)
  WHERE a.tracking_enabled=1
)
SELECT count(*) AS tracked, count(te) AS saves,
  count(*) FILTER (WHERE te>0) AS truth,
  count(*) FILTER (WHERE prophecy_eggs>=200) AS prophecy,
  ${totals.join(", ")}
FROM farms`;

function percent(count, total) {
  if (total < MIN_SAMPLE || Math.min(count, total - count) < MIN_GROUP)
    return null;
  return Math.round((100 * count) / total);
}

// Merge sparse ranges into their neighbors, including the final tail. Never
// publish a small cell, even indirectly as the remainder of a distribution.
function distribution(row, key) {
  const total = row[key];
  if (total < MIN_SAMPLE) return [];
  const groups = [];
  let start = 0,
    previous = 0;
  for (const [i, limit] of ranges[key].entries()) {
    const below = row[`${key}_${i}`];
    if (total - below < MIN_GROUP) break;
    if (below - previous < MIN_GROUP) continue;
    groups.push({ start, percent: percent(below - previous, total) });
    previous = below;
    start = limit;
  }
  if (!groups.length) return [];
  groups.push({ start, percent: percent(total - previous, total) });
  return groups;
}

function summarize(row) {
  return {
    tracked: row.tracked < MIN_GROUP ? null : Math.round(row.tracked / 10) * 10,
    truth: percent(row.truth, row.saves),
    prophecy: percent(row.prophecy, row.saves),
    ...Object.fromEntries(
      rangeKeys.map((key) => [key, distribution(row, key)]),
    ),
  };
}

function hasCurrentDistributions(report) {
  return rangeKeys.every((key) => Array.isArray(report?.[key]));
}

// All visitors see the same daily report, even across Worker isolates.
// If two readers race, return only the report that won the conditional write.
async function dailyReport(db) {
  const day = trackingDay();
  const read = () =>
    db
      .prepare("SELECT report FROM community_stats WHERE id=1 AND day>=?")
      .bind(day)
      .first();
  const cached = await read();
  if (cached) {
    const parsed = JSON.parse(cached.report);
    if (hasCurrentDistributions(parsed)) return parsed;
  }
  const report = summarize(await db.prepare(query).first());
  const result = await db
    .prepare(
      `INSERT INTO community_stats(id,day,report) VALUES(1,?,?)
    ON CONFLICT(id) DO UPDATE SET day=excluded.day, report=excluded.report
    WHERE community_stats.day < excluded.day OR (${missingDistributionSql})`,
    )
    .bind(day, JSON.stringify(report))
    .run();
  return result.meta.changes ? report : JSON.parse((await read()).report);
}

export async function handleCommunityStats(req, env, url) {
  if (req.method !== "GET") return json({ error: "Use GET." }, 405);
  if (url.search) return json({ error: "Filters are not supported." }, 400);
  try {
    return json(await dailyReport(env.DB));
  } catch {
    return json({ error: "Community stats are temporarily unavailable." }, 503);
  }
}
