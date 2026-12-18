// Export the chart projection already in memory. Never fetch or expose raw backups.
const number = (value) => (Number.isFinite(value) ? String(value) : "");
const columns = [
  ["saved_at_utc", (s) => new Date(s.t * 1000).toISOString()],
  ["earnings_bonus_percent", (s) => s.eb],
  ["soul_eggs", (s) => s.se],
  ["prophecy_eggs", (s) => s.pe],
  ["truth_eggs", (s) => s.teTotal],
  ["golden_eggs", (s) => s.ge],
  ["prestiges", (s) => s.prestiges],
  ["pov_shifts", (s) => s.povShifts],
  ["artifacts", (s) => s.artifacts],
  ["common_artifacts", (s) => s.common],
  ["rare_artifacts", (s) => s.rare],
  ["epic_artifacts", (s) => s.epic],
  ["legendary_artifacts", (s) => s.legendary],
  ["completion_percent", (s) => s.completion],
  ["unique_t4_legendaries", (s) => s.t4l],
  ...["curiosity", "integrity", "humility", "resilience", "kindness"].map(
    (name, i) => ["truth_eggs_" + name, (s) => s.te?.[i]],
  ),
  ["lifetime_golden_eggs_earned", (s) => s.geEarned],
  ["lifetime_golden_eggs_spent", (s) => s.geSpent],
];
const cell = (value) => '"' + String(value).replaceAll('"', '""') + '"';
export function progressCsv(snapshots) {
  const rows = [columns.map(([name]) => name)];
  for (const snapshot of snapshots) {
    if (!Number.isFinite(snapshot.t) || snapshot.t <= 0) continue;
    rows.push(
      columns.map(([, get], i) =>
        i === 0 ? get(snapshot) : number(get(snapshot)),
      ),
    );
  }
  // BOM helps spreadsheet apps recognize UTF-8; raw numbers retain precision.
  return (
    "\ufeff" + rows.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n"
  );
}
export function downloadProgressCsv(snapshots, name) {
  const url = URL.createObjectURL(
    new Blob([progressCsv(snapshots)], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
