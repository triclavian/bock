import { trackingDay } from "./tracking.js";

const actions = "triclavian/bock/actions";
const files = ["contracts.json", "customeggs.json", "contractseasons.json"];

export function pollMinute(time) {
  const hour = time.getUTCHours();
  const minute = time.getUTCMinutes();
  if (hour < 16 || hour > 18) return minute === 2 || minute === 32;
  return (hour < 18 && minute <= 10) || minute % 5 === 1;
}

async function github(token, path, body) {
  const response = await fetch("https://api.github.com/repos/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "User-Agent": "triclavian-bock",
      "X-GitHub-Api-Version": "2026-03-10",
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 404 && path.startsWith(actions + "/runs/"))
    return null;
  if (!response.ok) throw Error("Wasmegg GitHub HTTP " + response.status);
  return response.json();
}

async function archiveHashes(token) {
  const entries = await github(
    token,
    "wasmegg-carpet/egg/contents/periodicals/data?ref=main",
  );
  return files
    .map((name) => {
      const file = entries.find((entry) => entry.name === name);
      if (file?.type !== "file" || !/^[a-f0-9]{40}$/.test(file.sha))
        throw Error("Missing wasmegg file " + name);
      return file.sha;
    })
    .join(",");
}

export async function pollWasmegg(
  { DB, GH_DISPATCH_TOKEN: token },
  time,
  hour,
) {
  if (!token) throw Error("Missing GH_DISPATCH_TOKEN");
  const tick = time.getTime();
  // Claim each scheduled minute once, including across overlapping deployments.
  const state = await DB.prepare(
    `INSERT INTO wasmegg_sync (id, last_tick) VALUES (1, ?)
     ON CONFLICT(id) DO UPDATE SET last_tick=excluded.last_tick
     WHERE last_tick < excluded.last_tick RETURNING *`,
  )
    .bind(tick)
    .first();
  if (!state) return;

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
  const beforeRelease = hour < 11 || (hour === 11 && time.getUTCMinutes() < 2);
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
  const { workflow_run_id: id } = await github(
    token,
    actions + "/workflows/wasmegg.yml/dispatches",
    { ref: "main", inputs: { expected_blobs: hashes } },
  );
  if (!Number.isSafeInteger(id) || id <= 0)
    throw Error("Missing wasmegg run ID");
  await DB.prepare("UPDATE wasmegg_sync SET run_id=? WHERE started_at=?")
    .bind(id, tick)
    .run();
}
