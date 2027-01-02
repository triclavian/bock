import { CUSTOM_EGG } from "../domain/shared.js";
import { cachedBackup, createBackupCache } from "./profile-access.js";
import { readLimited } from "./http.js";
import CONTRACT_FACTS from "../data/contract-facts.json" with { type: "json" };
import {
  FARM_FACTS,
  colleggtibleProgress,
  unresolvedColleggtibleContract,
  contractGradeSpec,
  gradeNumber,
} from "../domain/farm.js";
import {
  wire,
  first,
  nested,
  decodeContract,
  decodeCustomEgg,
  decodeContractPlayerColleggtibles,
  decodeCoop,
  decodeBackup,
  field,
  varint,
  requestBytes,
  basicInfo,
} from "./protocol.js";
function hasContractGoals(c) {
  return (
    (c?.goals || []).some((g) => g.targetAmount > 0) ||
    (c?.gradeSpecs || []).some((s) =>
      (s.goals || []).some((g) => g.targetAmount > 0),
    )
  );
}
const contractIndexes = new WeakMap();
function resolveContract(local, facts, refresh = false) {
  let index = contractIndexes.get(facts);
  if (!index) {
    index = new Map();
    for (const fact of facts) {
      if (!index.has(fact.identifier)) index.set(fact.identifier, []);
      index.get(fact.identifier).push(fact);
    }
    for (const versions of index.values())
      versions.sort((a, b) => (b.startTime || 0) - (a.startTime || 0));
    contractIndexes.set(facts, index);
  }
  const accepted = local.timeAccepted || Infinity;
  const match = index
    .get(local.contractIdentifier)
    ?.find((c) => !c.startTime || c.startTime <= accepted);
  if (
    local.contract?.identifier &&
    hasContractGoals(local.contract) &&
    !refresh
  ) {
    // A save may include goals/name while omitting this grade's rules.
    // Fill them from the accepted release without replacing saved goals.
    if (
      match &&
      (!local.contract.startTime ||
        !match.startTime ||
        local.contract.startTime === match.startTime) &&
      !contractGradeSpec(local.contract, local.grade) &&
      contractGradeSpec(match, local.grade)
    )
      local.contract.gradeSpecs = match.gradeSpecs;
    if (match)
      for (const key of ["name", "customEggId", "egg"])
        if (
          !local.contract[key] ||
          (key === "name" && local.contract[key] === local.contractIdentifier)
        )
          local.contract[key] = match[key] || local.contract[key];
    return;
  }
  if (
    match &&
    (!local.contract?.identifier ||
      (match.startTime || 0) >= (local.contract.startTime || 0))
  )
    local.contract = match;
}
const PUBLIC_COOP_READER_ID = "EI6291940968235008";
export function publicCoopRequest(local) {
  return new Uint8Array([
    ...field(1, local.contractIdentifier),
    ...field(2, local.coopIdentifier.toLowerCase()),
    ...field(3, PUBLIC_COOP_READER_ID),
    ...varint(32),
    72,
    ...field(5, basicInfo(PUBLIC_COOP_READER_ID)),
  ]);
}

export function periodicals(eid) {
  return gameMessage(
    "get_periodicals",
    new Uint8Array([
      ...field(12, basicInfo(eid)),
      ...field(1, eid),
      ...varint(80),
      72,
      ...varint(120),
      1,
    ]),
  );
}
function decodeBase64(text) {
  const raw = atob(text);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
async function gameMessage(
  path,
  bytes,
  { community = false, authenticated = false } = {},
) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  const apiPath = [
    "get_contracts_archive",
    "get_contract_player_info",
  ].includes(path)
    ? "ei_ctx/"
    : path === "complete_mission"
      ? "ei_afx/"
      : "ei/";
  const target = community
    ? authenticated
      ? "https://egg-auth-worker.carpet.workers.dev/ei_ctx/" + path
      : "https://egg-forwarder.carpet.workers.dev/?url=https://www.auxbrain.com/" +
        apiPath +
        path
    : "https://www.auxbrain.com/" + apiPath + path;
  const res = await fetch(target, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ data: btoa(bin) }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    const error = Error("Game data unavailable (HTTP " + res.status + ")");
    error.status = res.status;
    throw error;
  }
  const text = new TextDecoder()
    .decode(
      await readLimited(res.body, 8_000_000, res.headers.get("content-length")),
    )
    .trim();
  const wrapper = wire(decodeBase64(text));
  let message = first(wrapper, 1);
  if (!(message instanceof Uint8Array)) throw Error("No game response");
  if (first(wrapper, 4))
    message = new Uint8Array(
      await readLimited(
        new Blob([message])
          .stream()
          .pipeThrough(new DecompressionStream("deflate")),
        16_000_000,
      ),
    );
  return message;
}
const cachedCoop = createBackupCache({
  maxEntries: 64,
  maxBytes: 2 * 1024 * 1024,
});
const cachedArchive = createBackupCache({ maxEntries: 2, maxBytes: 8_000_000 });
function publicArchive(name, decode) {
  return cachedArchive(
    name,
    async () => {
      const response = await fetch(
        "https://raw.githubusercontent.com/wasmegg-carpet/egg/main/periodicals/data/" +
          name,
        { signal: AbortSignal.timeout(5000) },
      );
      if (!response.ok) throw Error("Public contract archive unavailable");
      const bytes = await readLimited(
        response.body,
        4_000_000,
        response.headers.get("content-length"),
      );
      return JSON.parse(new TextDecoder().decode(bytes)).map((row) =>
        decode(decodeBase64(row.proto ?? row)),
      );
    },
    5 * 60_000,
  );
}
async function enrichBackup(
  backup,
  eid,
  { community = false, cacheTtlMs = 30_000, includeCoops = true } = {},
) {
  backup.contracts.apiSource = community ? "community" : "direct";
  backup.contracts.customEggInfo ||= [];
  const active = backup.contracts.contracts,
    all = [...active, ...backup.contracts.archive];
  const needsDetails = (c) => {
    const customId = c.contract?.customEggId;
    const customFarm = backup.farms.some(
      (f) => f.contractId === c.contractIdentifier && f.eggType === CUSTOM_EGG,
    );
    const unknownCustomEgg =
      customId &&
      !FARM_FACTS.customEggs.some((e) => e.id === customId) &&
      !backup.contracts.customEggInfo.some(
        (e) => e.identifier === customId && e.name,
      );
    return (
      !hasContractGoals(c.contract) ||
      (gradeNumber(c.grade) > 0 && !contractGradeSpec(c.contract, c.grade)) ||
      !c.contract?.name ||
      c.contract.name === c.contractIdentifier ||
      (customFarm && !customId) ||
      unknownCustomEgg
    );
  };
  const missing = new Set(active.filter(needsDetails));
  // Resolve archived collectibles too, using the run accepted by the player.
  for (const local of all) resolveContract(local, CONTRACT_FACTS);
  for (const local of active) if (!needsDetails(local)) missing.delete(local);
  const live = includeCoops
    ? active.filter((c) =>
        backup.farms.some(
          (f) => f.farmType === 3 && f.contractId === c.contractIdentifier,
        ),
      )
    : [];
  const ownIds = [eid, backup.eiUserId, backup.userId].filter(Boolean);
  backup.contracts.coopLookupErrors = [];
  const tasks = live
    .filter((c) => c.coopIdentifier)
    .map(async (local) => {
      try {
        const request = publicCoopRequest(local);
        const cached = await cachedCoop(
          JSON.stringify([
            community,
            local.contractIdentifier,
            local.coopIdentifier.toLowerCase(),
          ]),
          async () => {
            const bytes = await gameMessage("coop_status_bot", request, {
              community,
            });
            const check = decodeCoop(bytes, []);
            if (
              (check.contractIdentifier &&
                check.contractIdentifier !== local.contractIdentifier) ||
              (check.coopIdentifier &&
                check.coopIdentifier.toLowerCase() !==
                  local.coopIdentifier.toLowerCase())
            )
              throw Error("Co-op mismatch");
            return { bytes: Array.from(bytes), observedAt: check.observedAt };
          },
          cacheTtlMs,
        );
        // Decode per caller so own-player exclusions never leak across accounts.
        const status = decodeCoop(
          Uint8Array.from(cached.bytes),
          [...ownIds, local.coopUserId].filter(Boolean),
          cached.observedAt,
        );
        status.observedAt = cached.observedAt;
        status.contractIdentifier = local.contractIdentifier;
        status.coopIdentifier = local.coopIdentifier;
        backup.contracts.currentCoopStatuses =
          backup.contracts.currentCoopStatuses.filter(
            (s) => s.contractIdentifier !== local.contractIdentifier,
          );
        backup.contracts.currentCoopStatuses.push(status);
      } catch (error) {
        const code = error.status
          ? "HTTP_" + error.status
          : error.name === "TimeoutError"
            ? "TIMEOUT"
            : "UNAVAILABLE";
        backup.contracts.coopLookupErrors.push({
          contractIdentifier: local.contractIdentifier,
          code,
          source: community ? "community" : "direct",
        });
        console.warn(
          "Team bonus lookup failed: " +
            (community ? "community " : "direct ") +
            code,
        );
      }
    });
  const incompleteColleggtibles =
    backup.contracts.archive.length > 0 &&
    colleggtibleProgress({ ...backup.contracts, contracts: [] }).some(
      (e) => e.tier === null,
    );
  const needsColleggtibles = !community && incompleteColleggtibles;
  const unresolvedArchive = incompleteColleggtibles
    ? backup.contracts.archive.filter(
        (local) =>
          local.contractIdentifier && unresolvedColleggtibleContract(local),
      )
    : [];
  const needsLiveDetails = live.some((c) => missing.has(c));
  if (needsColleggtibles || needsLiveDetails || unresolvedArchive.length)
    tasks.push(
      (async () => {
        let facts = [];
        try {
          if (community && needsLiveDetails) {
            const ids = [
              ...new Set(
                live
                  .filter((c) => missing.has(c))
                  .map((c) => c.contractIdentifier),
              ),
            ];
            const request = new Uint8Array([
              ...field(1, basicInfo(eid)),
              ...ids.flatMap((id) => field(2, id)),
              ...varint(24),
              72,
            ]);
            const response = wire(
              await gameMessage("get_contracts_info", request, {
                community: true,
                authenticated: true,
              }),
            );
            facts = (response[1] || []).map(decodeContract);
            backup.contracts.customEggInfo.push(
              ...(response[2] || []).map(decodeCustomEgg),
            );
          } else if (!community && (needsColleggtibles || needsLiveDetails)) {
            const response = wire(await periodicals(eid));
            const contractsResponse = nested(response, 3);
            facts = (contractsResponse[1] || []).map(decodeContract);
            backup.contracts.customEggInfo.push(
              ...(contractsResponse[6] || []).map(decodeCustomEgg),
            );
            backup.contracts.colleggtibleMaxFarmSizeReached ??= [];
            backup.contracts.colleggtibleMaxFarmSizeReached.push(
              ...decodeContractPlayerColleggtibles(nested(response, 7)),
            );
          }
          for (const local of live)
            if (missing.has(local)) resolveContract(local, facts, true);
          for (const local of unresolvedArchive) resolveContract(local, facts);
        } catch {
          // A denied or incomplete game response can still use public metadata.
        }
        const unresolved = live.filter(
          (local) => missing.has(local) && needsDetails(local),
        );
        const archived = unresolvedArchive.filter(
          unresolvedColleggtibleContract,
        );
        if (!unresolved.length && !archived.length) return;
        const [definitions, eggs] = await Promise.allSettled([
          publicArchive("contracts.json", decodeContract),
          unresolved.length
            ? publicArchive("customeggs.json", decodeCustomEgg)
            : [],
        ]);
        if (definitions.status === "fulfilled") {
          const released = definitions.value.filter(
            (c) =>
              c.identifier &&
              (!c.startTime || c.startTime <= Date.now() / 1000),
          );
          for (const local of [...unresolved, ...archived])
            resolveContract(local, released);
        }
        if (eggs.status === "fulfilled") {
          const needed = new Set(
            unresolved.map((local) => local.contract?.customEggId),
          );
          backup.contracts.customEggInfo.push(
            ...eggs.value.filter((egg) => needed.has(egg.identifier)),
          );
        }
      })(),
    );
  // Keep the backup usable if the live game service is temporarily unavailable.
  await Promise.allSettled(tasks);
  return backup;
}
async function fetchProfileBackup(
  eid,
  community = false,
  { cacheTtlMs = 30_000, includeCoops = true } = {},
) {
  const backup = await cachedBackup(
    eid,
    () => fetchDecodedBackup(eid),
    cacheTtlMs,
  );
  return enrichBackup(backup, eid, { community, cacheTtlMs, includeCoops });
}
export async function fetchDecodedBackup(eid, tool) {
  const bytes = requestBytes(eid);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  const response = await fetch(
    "https://www.auxbrain.com/ei/bot_first_contact",
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ data: btoa(bin) }),
      signal: AbortSignal.timeout(25000),
    },
  );
  if (!response.ok)
    throw Error(
      "Egg, Inc. returned HTTP " + response.status + ". Try again shortly.",
    );
  const payload = new TextDecoder()
    .decode(
      await readLimited(
        response.body,
        16_000_000,
        response.headers.get("content-length"),
      ),
    )
    .trim();
  let data;
  try {
    data = decodeBase64(payload);
  } catch {
    throw Error(
      "Egg, Inc. did not return a cloud backup. Check your ID and sync in the game.",
    );
  }
  const backup = decodeBackup(data, tool);
  if (backup.eiUserId !== eid) throw Error("Game backup ID mismatch.");
  return backup;
}
export {
  hasContractGoals,
  resolveContract,
  gameMessage,
  enrichBackup,
  fetchProfileBackup,
};
