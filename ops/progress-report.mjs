// Only aggregate counts may leave D1. A later visit can supersede a nightly check.
export async function progressReport(query, now = new Date()) {
  const close = new Date(now);
  close.setHours(23, 0, 0, 0);
  if (now < close) close.setDate(close.getDate() - 1);
  const day = close.toLocaleDateString("sv-SE");
  const end = close.getTime() / 1000;
  const [row] = await query(
    `SELECT COUNT(*) FILTER (WHERE tracking_enabled=1 AND created_at < ?3) AS total,
      COUNT(*) FILTER (WHERE tracking_enabled=1 AND created_at < ?3 AND last_collected_day = ?1) AS on_day,
      COUNT(*) FILTER (WHERE tracking_enabled=1 AND created_at < ?3 AND last_collected_day > ?1) AS later,
      COUNT(*) FILTER (WHERE tracking_enabled=1 AND created_at < ?3 AND (last_collected_day IS NULL OR last_collected_day < ?1)) AS overdue,
      COUNT(*) FILTER (WHERE tracking_enabled=1 AND created_at < ?3 AND last_collected_day IS NULL) AS never,
      COUNT(*) FILTER (WHERE tracking_enabled=1 AND created_at < ?3 AND next_attempt_at > 0 AND (last_collected_day IS NULL OR last_collected_day < ?1)) AS retries,
      COUNT(*) FILTER (WHERE tracking_enabled=1 AND created_at < ?3 AND last_collected_at >= ?2 AND last_collected_at < ?3) AS in_window,
      COUNT(*) FILTER (WHERE tracking_enabled=0 AND (last_collected_at IS NOT NULL OR EXISTS (SELECT 1 FROM progress_snapshots WHERE account_id=player_accounts.id))) AS paused
     FROM player_accounts`,
    [day, end - 7200, end],
  );
  const labels = {
    total: "Tracked before 11 pm",
    on_day: "Last collected on " + day,
    later: "Last collected on a later day",
    overdue: "Overdue",
    never: "Never collected (included in overdue)",
    retries: "Overdue with retry recorded",
    in_window: "Latest collection between 9 and 11 pm Central",
    paused: "Paused (missing in game)",
  };
  if (
    Object.keys(labels).some(
      (k) => !Number.isSafeInteger(row?.[k]) || row[k] < 0,
    ) ||
    row.on_day + row.later + row.overdue !== row.total
  )
    throw Error("Invalid collection counts");
  const status = !row.total
    ? "No tracked farms"
    : row.overdue
      ? row.overdue + " overdue"
      : "All farms current";
  const summary = [
    "## " + day + " · " + status,
    "",
    "| Progress coverage | Farms |",
    "|---|---:|",
    ...Object.entries(labels).map(([k, v]) => "| " + v + " | " + row[k] + " |"),
    "",
    "Includes farm visits. Later updates can replace nightly timestamps. Unchanged saves count as successful checks.",
    "",
    "[Check cron events and collector metrics in Cloudflare](https://dash.cloudflare.com/?to=/:account/workers-and-pages)",
    "",
  ].join("\n");
  return { status, summary, failed: !row.total || row.overdue > 0 };
}
