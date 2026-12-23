import definitions from "../data/contract-facts.json" with { type: "json" };
import {
  contractReport,
  rocketReport,
  seasonReport,
  prophecySources,
  inventoryReport,
  gearSummary,
  savedRuns,
} from "../domain/tools.js";
import {
  basicInfo,
  field,
  completeArtifact,
  decodeLocalContract,
  decodePlayer,
  wire,
  first,
  nested,
  str,
} from "./protocol.js";
import { gameMessage, fetchDecodedBackup } from "./upstream.js";
import { cachedBackup } from "./profile-access.js";

const clean = (s) => s?.replace(/EI[0-9]{16}/gi, "[redacted]");

// A co-op code can be reused. Require the farm's exact final contribution,
// membership, grade and a closed roster for archived runs. Never expose IDs.
export function verifiedTeam(bytes, run, ids) {
  const c = wire(bytes),
    grade = run.evaluationGrade || run.grade;
  if (
    first(c, 19) ||
    str(c, 1) !== run.contractIdentifier ||
    str(c, 3).toLowerCase() !== run.coopIdentifier.toLowerCase() ||
    (grade && first(c, 17) !== grade)
  )
    return null;
  const members = (c[4] || []).map(wire);
  const own = members.filter(
    (m) => ids.includes(str(m, 1)) || ids.includes(str(m, 21)),
  );
  if (own.length !== 1) return null;
  if (!run.active) {
    const amount = run.progress?.coopLastUploadedContribution;
    if (
      !(amount > 0) ||
      first(own[0], 3) !== amount ||
      !first(own[0], 22) ||
      !(first(c, 15) || members.every((m) => first(m, 22)))
    )
      return null;
  }
  return members
    .map((m, i) => {
      const p = nested(m, 15),
        farm = nested(m, 18);
      const buff = m[13]?.length ? wire(m[13].at(-1)) : null;
      return {
        name: clean(str(m, 2)) || "Farmer " + (i + 1),
        own: m === own[0],
        eggs: first(m, 3, null),
        rate: first(m, 6, null),
        population: first(p, 1, null),
        capacity: first(p, 2, null),
        tokens: first(m, 12, null),
        spent: first(m, 14, null),
        pe: first(m, 25, first(farm, 2, null)),
        te: first(m, 26, null),
        se: first(farm, 1, null),
        equipment: (farm[17] || [])
          .slice(0, 4)
          .map((entry) => gearSummary(completeArtifact(entry))),
        ship: first(p, 5, null),
        lay: first(p, 3, null),
        deflector: buff ? first(buff, 1, null) : null,
        final: m[22] ? !!first(m, 22) : null,
      };
    })
    .sort((a, b) => (b.eggs ?? -1) - (a.eggs ?? -1));
}

async function lookupTeam(backup, archive, selection, community) {
  if (typeof selection.coop !== "string" || !backup.eiUserId) return null;
  const matches = savedRuns(archive, backup.contracts.contracts).filter(
    (r) =>
      r.contractIdentifier === selection.id &&
      r.coopIdentifier &&
      r.coopIdentifier.toLowerCase() === selection.coop.toLowerCase(),
  );
  const run = matches.find(
    (r) =>
      r.timeAccepted &&
      r.timeAccepted === selection.timeAccepted &&
      !!r.active === selection.active,
  );
  if (!run || matches.some((r) => r.timeAccepted !== run.timeAccepted))
    return null;
  try {
    const request = new Uint8Array([
      ...field(1, run.contractIdentifier),
      ...field(2, run.coopIdentifier.toLowerCase()),
      ...field(3, backup.eiUserId),
      32,
      72,
      ...field(5, basicInfo(backup.eiUserId)),
    ]);
    const bytes = await gameMessage("coop_status_bot", request, {
      community,
    });
    return verifiedTeam(
      bytes,
      run,
      [backup.eiUserId, backup.userId, run.coopUserId].filter(Boolean),
    );
  } catch {
    return null;
  }
}

export function eggReport(stats, rows) {
  const extras = new Map();
  for (const row of rows)
    for (const run of row.runs || []) {
      const { egg, customEggId } = run.definition;
      if (!(egg >= 100)) continue;
      const id = customEggId || egg;
      const item = extras.get(id) || {
        egg,
        custom: customEggId,
        total: null,
        peak: null,
        runs: [],
      };
      // Co-op-wide reward amounts are not personal deliveries.
      const amount = run.coopLastUploadedContribution ?? null;
      if (amount != null) item.total = (item.total ?? 0) + amount;
      if (run.maxFarmSizeReached != null)
        item.peak = Math.max(item.peak ?? 0, run.maxFarmSizeReached);
      item.runs.push({
        name: row.name,
        accepted: run.timeAccepted,
        amount,
        peak: run.maxFarmSizeReached,
      });
      extras.set(id, item);
    }
  return [
    ...Array.from({ length: 24 }, (_, i) => {
      const slot = i < 19 ? i : i + 1;
      return {
        egg: i < 19 ? i + 1 : i + 31,
        total: stats.eggTotals[slot] ?? null,
        peak: stats.peaks[slot] ?? null,
      };
    }),
    ...extras.values(),
  ];
}

export async function loadTool(tool, eid, community, ttl, team) {
  const backup = await cachedBackup(
    tool + ":" + eid,
    () => fetchDecodedBackup(eid, tool),
    ttl,
  );
  const farm = {
    name: clean(backup.userName),
    savedAt: backup.approxTime || null,
  };
  if (tool === "inventory")
    return { ...farm, items: inventoryReport(backup.artifactsDb) };
  if (tool === "rockets") {
    for (const m of backup.artifactsDb.missions)
      if (m.missionLog) m.missionLog = clean(m.missionLog);
    return { ...farm, ...rocketReport(backup) };
  }
  const { contracts, archive, player } = backup.contracts;
  const coverage = {
    backup: archive.length,
    active: contracts.length,
    archive: null,
  };
  let source = "backup";
  const read = async (path) =>
    wire(
      await gameMessage(path, basicInfo(eid), {
        community: true,
        authenticated: path === "get_contract_player_info",
      }),
    );
  const progress =
    community && tool === "contracts" && !team
      ? cachedBackup(
          "tool-player:" + eid,
          async () => decodePlayer(await read("get_contract_player_info")),
          ttl,
        ).catch(() => null)
      : null;
  if (community) {
    try {
      const extra = await cachedBackup(
        "tool-archive:" + eid,
        async () =>
          ((await read("get_contracts_archive"))[1] || []).map((x) =>
            decodeLocalContract(x, true),
          ),
        ttl,
      );
      archive.push(...extra);
      coverage.archive = extra.length;
      source = "archive";
    } catch {
      source = "unavailable";
    }
  }
  if (team && tool === "contracts")
    return { members: await lookupTeam(backup, archive, team, community) };
  const live = await progress;
  const info = live
    ? { ...player, ...live, seasons: [...player.seasons, ...live.seasons] }
    : player;
  for (const local of [...archive, ...contracts]) {
    local.coopIdentifier = clean(local.coopIdentifier);
    if (local.evaluation)
      local.evaluation.notes = local.evaluation.notes.map(clean);
  }
  const rows = contractReport(
    definitions,
    archive,
    contracts,
    undefined,
    info?.grade,
  );
  if (tool === "eggs-laid")
    return { ...farm, source, eggs: eggReport(backup.stats, rows) };
  const seasons = seasonReport(rows, info);
  return {
    ...farm,
    source,
    coverage,
    rows,
    seasons,
    prophecy: prophecySources(backup.game, seasons),
    totalScore: info?.totalScore ?? null,
  };
}
