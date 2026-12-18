import server from "./server.js";
import { refreshDailyProgress, TRACKING_TIMEZONE } from "./tracking.js";

export async function scheduled(
  event,
  env,
  _ctx,
  collect = refreshDailyProgress,
) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TRACKING_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(event.scheduledTime);
  const hour = Number(parts.find((p) => p.type === "hour").value);
  const minute = Number(parts.find((p) => p.type === "minute").value);
  if (hour !== 21 && hour !== 22) return;
  const result = await collect(env.DB, false, undefined, 1, {
    backfill: hour === 21 && minute === 0,
    includeStatus: false,
  });
  if (result.failed) throw Error("Daily collection deferred");
}
export default { ...server, scheduled };
