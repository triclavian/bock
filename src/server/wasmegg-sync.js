import { trackingDay } from "./tracking.js";

const actions = "triclavian/bock/actions";
const files = ["contracts.json", "customeggs.json", "contractseasons.json"];

export function pollMinute(time) {
  const hour = time.getUTCHours();
  const minute = time.getUTCMinutes();
  // Off peak, D1 admits the intervening five-minute ticks only for recovery.
  if (hour < 16 || hour > 18) return minute % 5 === 2;
  return (hour < 18 && minute <= 10) || minute % 5 === 1;
}

// Only fixed diagnostic labels and status codes may be persisted.
class SyncError extends Error {}

async function github(token, path, body, fallbackToken) {
  const response = await fetch("https://api.github.com/repos/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "User-Agent": "triclavian-bock",
      "X-GitHub-Api-Version": "2026-03-10",
      Accept: "application/vnd.github+json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    // The deployed compatibility date predates redirect: "error".
    // Return any redirect to the non-2xx check without following it.
    redirect: "manual",
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 404 && path.startsWith(actions + "/runs/"))
    return null;
  if (fallbackToken && [403, 429].includes(response.status))
    return github(fallbackToken, path);
  if (!response.ok)
    throw new SyncError("Wasmegg GitHub HTTP " + response.status);
  return response.json();
}

async function archiveHashes(token) {
  const path = "wasmegg-carpet/egg/contents/periodicals/data?ref=main";
  // The archive is public. A repository-scoped token is only required for
  // Actions. Fall back to authenticated reads on shared-IP rate limits.
  const entries = await github(null, path, undefined, token);
  return files
    .map((name) => {
      const file = entries.find((entry) => entry.name === name);
      if (file?.type !== "file" || !/^[a-f0-9]{40}$/.test(file.sha))
        throw new SyncError("Missing wasmegg file " + name);
      return file.sha;
    })
    .join(",");
}

export async function pollWasmegg(
  { DB, GH_DISPATCH_TOKEN: token },
  time,
  hour,
) {
  const utcHour = time.getUTCHours();
  const recovery =
    (utcHour < 16 || utcHour > 18) && time.getUTCMinutes() % 30 !== 2;
  const tick = time.getTime();
  // Claim each scheduled minute once, including across overlapping deployments.
  const state = await DB.prepare(
    `INSERT INTO wasmegg_sync (id, last_tick) VALUES (1, ?)
     ON CONFLICT(id) DO UPDATE SET last_tick=excluded.last_tick, last_error=NULL
     WHERE last_tick < excluded.last_tick
       AND (? OR last_error IS NOT NULL OR run_id IS NOT NULL OR (succeeded=0 AND attempts<3))
     RETURNING *`,
  )
    .bind(tick, Number(!recovery))
    .first();
  if (!state) return;

  let stage = "configuration";
  try {
    token = token?.trim();
    if (!token) throw new SyncError("Missing GH_DISPATCH_TOKEN");
    stage = "run status";
    // A dispatch receipt alone doesn't mean the importer ran successfully.
    // Abandon lost runs after twice the job timeout, including deleted runs.
    if (state.run_id) {
      const run = await github(token, actions + "/runs/" + state.run_id);
      const complete = run?.status === "completed";
      if (!complete && tick - state.started_at < 30 * 60000) return;
      state.succeeded = Number(complete && run.conclusion === "success");
      await DB.prepare(
        "UPDATE wasmegg_sync SET run_id=NULL, succeeded=? WHERE last_tick=?",
      )
        .bind(state.succeeded, tick)
        .run();
    }

    // The importer ignores future starts. Advance the key at 11:02 Chicago
    // even without new files, so a missed tick is caught by the next poll.
    stage = "archive";
    const beforeRelease =
      hour < 11 || (hour === 11 && time.getUTCMinutes() < 2);
    const date = new Date(trackingDay(tick / 1000));
    if (beforeRelease) date.setUTCDate(date.getUTCDate() - 1);
    const day = date.toISOString().slice(0, 10);
    const hashes = await archiveHashes(token);
    const target = day + ":" + hashes;
    const same = target === state.target;
    if (same && (state.succeeded || state.attempts >= 3)) return;

    // Reserve before POST so a timeout cannot cause unbounded dispatches.
    const claim = await DB.prepare(
      `UPDATE wasmegg_sync SET target=?, attempts=?, started_at=?, run_id=NULL,
     succeeded=0 WHERE last_tick=?`,
    )
      .bind(target, same ? state.attempts + 1 : 1, tick, tick)
      .run();
    if (!claim.meta.changes) return;
    stage = "dispatch";
    const { workflow_run_id: id } = await github(
      token,
      actions + "/workflows/wasmegg.yml/dispatches",
      { ref: "main", inputs: { expected_blobs: hashes } },
    );
    if (!Number.isSafeInteger(id) || id <= 0)
      throw new SyncError("Missing wasmegg run ID");
    await DB.prepare("UPDATE wasmegg_sync SET run_id=? WHERE started_at=?")
      .bind(id, tick)
      .run();
  } catch (error) {
    const detail =
      error instanceof SyncError ? error.message : "request failed";
    await DB.prepare("UPDATE wasmegg_sync SET last_error=? WHERE last_tick=?")
      .bind(stage + ": " + detail, tick)
      .run();
    throw error;
  }
}
