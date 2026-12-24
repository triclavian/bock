import { basicInfo, field, first, nested, str, wire } from "./protocol.js";
import { gameMessage } from "./upstream.js";
import { cachedBackup } from "./profile-access.js";

// Only retrieve results that the game has already finalized. Resolve the ID
// from the farm's own save, never from a caller-supplied mission identifier.
export async function missionLoot(backup, selection, ttl) {
  const { missions, rewardIds } = backup.artifactsDb;
  const { missionIndex, ship, type, startTimeDerived, savedAt } = selection;
  if (!Number.isSafeInteger(missionIndex)) return null;
  const m = missions[missionIndex];
  const id = rewardIds[missionIndex],
    eid = backup.eiUserId;
  if (
    !m ||
    !id ||
    !eid ||
    ![20, 25].includes(m.status) ||
    m.ship !== ship ||
    m.type !== type ||
    m.startTimeDerived !== startTimeDerived ||
    (startTimeDerived == null && savedAt !== (backup.approxTime || null))
  )
    return null;
  return cachedBackup(
    "rewards:" + eid + ":" + type + ":" + id,
    async () => {
      const request = new Uint8Array([
        ...field(2, field(7, id)),
        ...field(3, eid),
        ...field(4, basicInfo(eid)),
      ]);
      const result = wire(await gameMessage("complete_mission", request));
      const info = nested(result, 2);
      if (
        (result[1] && !first(result, 1)) ||
        (result[5] && str(result, 5) !== eid) ||
        (info[7] && str(info, 7) !== id) ||
        (info[1] && first(info, 1) !== ship) ||
        (info[14] && first(info, 14) !== type) ||
        !result[3]?.length
      )
        return null;
      const stacks = new Map();
      for (const bytes of result[3]) {
        const spec = nested(wire(bytes), 1);
        if (!Object.keys(spec).length) return null;
        const key = [first(spec, 1), first(spec, 2), first(spec, 3)].join(":");
        stacks.set(key, (stacks.get(key) || 0) + 1);
      }
      return [...stacks].map(([key, quantity]) => ({ key, quantity }));
    },
    ttl,
  );
}
