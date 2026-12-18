import server from "./server.js";
import {
  clearExpiredEnrollments,
  refreshDailyProgress,
  TRACKING_TIMEZONE,
} from "./tracking.js";
import { backfillProgressCharts } from "./history.js";

// Deployed as the default handler only on the private service. Each invocation
// decodes at most one game backup and claims its own lease.
export const collector = {
  async fetch(request, env) {
    if (
      request.method !== "POST" ||
      request.url !== "https://collector.invalid/next"
    )
      return new Response(null, { status: 404 });
    const result = await refreshDailyProgress(env.DB, false, undefined, 1, {
      backfill: false,
      includeStatus: false,
      cleanup: false,
    });
    return new Response(null, {
      status: result.failed ? 503 : result.processed ? 200 : 204,
    });
  },
};

export async function scheduled(event, env) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TRACKING_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(event.scheduledTime);
  const hour = Number(parts.find((p) => p.type === "hour").value);
  const minute = Number(parts.find((p) => p.type === "minute").value);
  if (hour !== 21 && hour !== 22) return;
  await clearExpiredEnrollments(env.DB);
  // Leave room below the 32-invocation chain limit. Stop on an empty
  // queue, and avoid building up overlapping dispatchers on slow nights.
  const deadline = Date.now() + 55000;
  let failed = false;
  for (let i = 0; i < 30 && Date.now() < deadline; i++) {
    const response = await env.COLLECTOR.fetch(
      "https://collector.invalid/next",
      { method: "POST" },
    );
    if (response.status === 204) break;
    if (!response.ok) failed = true;
  }
  if (hour === 21 && minute === 0) await backfillProgressCharts(env.DB);
  if (failed) throw Error("Daily collection deferred");
}
export default { ...server, scheduled };
