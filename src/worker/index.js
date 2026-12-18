import server from "../server.js";
import { refreshDailyProgress, TRACKING_TIMEZONE } from "../tracking.js";

export async function scheduled(
  event,
  env,
  _ctx,
  collect = refreshDailyProgress,
) {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: TRACKING_TIMEZONE,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(event.scheduledTime),
  );
  if (hour !== 21 && hour !== 22) return;
  const result = await collect(env.DB, false, undefined, 1);
  if (result.failed) throw Error("Daily collection deferred");
}
export default { ...server, scheduled };
