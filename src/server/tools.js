import definitions from "../data/contract-facts.json" with { type: "json" };
import { contractReport, rocketReport } from "../domain/tools.js";
import { basicInfo, decodeLocalContract, wire } from "./protocol.js";
import {
  gameMessage,
  resolveContract,
  fetchDecodedBackup,
} from "./upstream.js";
import { cachedBackup } from "./profile-access.js";

// Use only the backup and the requested archive. No tracking, live co-op
// lookups or raw player identifiers in tool responses.
export async function loadTool(tool, eid, community, ttl) {
  const backup = await cachedBackup(
    tool + ":" + eid,
    () => fetchDecodedBackup(eid, tool),
    ttl,
  );
  // Free text can also contain a player identifier. Never return raw backup objects.
  const clean = (s) => s?.replace(/EI[0-9]{16}/gi, "[redacted]");
  const farm = {
    name: clean(backup.userName),
    savedAt: backup.approxTime || null,
  };
  if (tool === "rockets") {
    for (const m of backup.artifactsDb.missions)
      if (m.missionLog) m.missionLog = clean(m.missionLog);
    return { ...farm, ...rocketReport(backup) };
  }
  const { archive, contracts } = backup.contracts;
  let source = "backup";
  if (community) {
    try {
      const message = await gameMessage(
        "get_contracts_archive",
        basicInfo(eid),
        { community: true, authenticated: true },
      );
      archive.push(
        ...(wire(message)[1] || []).map((x) => decodeLocalContract(x, true)),
      );
      source = "archive";
    } catch {
      source = "unavailable";
    }
  }
  for (const local of [...archive, ...contracts]) {
    resolveContract(local, definitions);
    local.coopIdentifier = clean(local.coopIdentifier);
    if (local.evaluation)
      local.evaluation.notes = local.evaluation.notes.map(clean);
  }
  return {
    ...farm,
    source,
    rows: contractReport(definitions, archive, contracts),
  };
}
