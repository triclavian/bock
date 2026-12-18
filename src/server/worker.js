import server from "./server.js";
import {
  clearExpiredEnrollments,
  refreshDailyProgress,
  TRACKING_TIMEZONE,
} from "./tracking.js";
import { backfillProgressCharts } from "./history.js";

const nextURL = "https://collector.invalid/next";
const backfillURL = "https://collector.invalid/backfill";

// Deployed as the default handler only on the private service. Each invocation
// decodes at most one game backup and claims its own lease.
export const collector = {
  async fetch(request, env) {
    if (request.method !== "POST") return new Response(null, { status: 405 });
    if (request.url === backfillURL) {
      await backfillProgressCharts(env.DB);
      return new Response(null, { status: 204 });
    }
    if (request.url !== nextURL) return new Response(null, { status: 404 });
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
  const deadline = Date.now() + 55000;
  try {
    await clearExpiredEnrollments(env.DB);
  } catch {
    console.error("Enrollment cleanup failed");
  }

  // Two callers share one budget. Reserve each slot before awaiting I/O.
  // A slow backup must not hold up the entire minute.
  let remaining = 30,
    failed = false,
    consecutiveErrors = 0;
  async function dispatch() {
    while (remaining > 0 && Date.now() < deadline) {
      remaining--;
      try {
        const response = await env.COLLECTOR.fetch(nextURL, { method: "POST" });
        consecutiveErrors = 0;
        if (response.status === 204) remaining = 0;
        if (!response.ok) failed = true;
      } catch {
        failed = true;
        console.error("Collector invocation failed");
        if (++consecutiveErrors >= 3) remaining = 0;
      }
    }
  }
  await Promise.all([dispatch(), dispatch()]);

  // One dispatcher + 30 attempts + one independent backfill invocation.
  if (hour === 21 && minute === 0) {
    try {
      const response = await env.COLLECTOR.fetch(backfillURL, {
        method: "POST",
      });
      if (!response.ok) throw Error("Backfill unavailable");
    } catch {
      console.error("Chart backfill failed");
    }
  }
  if (failed) throw Error("Daily collection deferred");
}
export default { ...server, scheduled };
