import { pollMinute, pollWasmegg } from "./wasmegg-sync.js";
import server from "./server.js";
import {
  clearExpiredEnrollments,
  refreshDailyProgress,
  TRACKING_TIMEZONE,
} from "./tracking.js";

const nextURL = "https://collector.invalid/next";
// Deployed as the default handler only on the private service. Each invocation
// decodes at most one game backup and claims its own lease.
export const collector = {
  async fetch(request, env) {
    if (request.method !== "POST") return new Response(null, { status: 405 });
    if (request.url !== nextURL) return new Response(null, { status: 404 });
    const result = await refreshDailyProgress(env.DB, false, undefined, 1, {
      includeStatus: false,
      cleanup: false,
    });
    const deferred =
      result.failed > 0 &&
      (!result.failures?.length ||
        result.failures.some((failure) => failure.retryAt != null));
    return new Response(null, {
      status: deferred ? 503 : result.processed ? 200 : 204,
    });
  },
};

export async function scheduled(event, env) {
  const time = new Date(event.scheduledTime);
  const poll = pollMinute(time);
  // Only these UTC hours can include 9–11 pm Chicago.
  if (!poll && (time.getUTCHours() < 2 || time.getUTCHours() > 4)) return;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TRACKING_TIMEZONE,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(event.scheduledTime);
  const hour = Number(parts.find((p) => p.type === "hour").value);
  const tasks = [];
  if (hour === 21 || hour === 22) tasks.push(collectNightly(env));
  if (poll) tasks.push(pollWasmegg(env, time, hour));
  // A GitHub outage must never cut nightly collection short, or vice versa.
  const results = await Promise.allSettled(tasks);
  const errors = results
    .filter((result) => result.status === "rejected")
    .map((result) => result.reason);
  if (errors.length === 1) throw errors[0];
  if (errors.length > 1)
    throw new AggregateError(
      errors,
      "Nightly collection and wasmegg sync failed",
    );
}

async function collectNightly(env) {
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

  if (failed) throw Error("Daily collection deferred");
}
export default { ...server, scheduled };
