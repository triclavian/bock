import {
  missionPoints,
  siloDurationSeconds,
  MAX_OFFLINE_SECONDS,
} from "../domain/shared.js";
import GAME_CONFIG from "../data/game-config.json" with { type: "json" };
const GAME_VERSION = GAME_CONFIG.version;
const GAME_BUILD = GAME_CONFIG.build;
const textDecoder = new TextDecoder();
function wire(buf) {
  if (!(buf instanceof Uint8Array)) throw Error("Invalid protobuf message");
  let pos = 0;
  const out = {};
  function vi() {
    let n = 0n,
      shift = 0n,
      c = 0;
    while (pos < buf.length && c++ < 10) {
      const b = buf[pos++];
      if (c === 10 && b > 1) throw Error("Invalid protobuf integer");
      n |= BigInt(b & 127) << shift;
      if (!(b & 128))
        return n <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(n) : n;
      shift += 7n;
    }
    throw Error("Invalid protobuf integer");
  }
  while (pos < buf.length) {
    const tag = vi();
    if (typeof tag !== "number" || tag < 8 || tag > 0xffffffff)
      throw Error("Invalid protobuf tag");
    const fieldNumber = Math.floor(tag / 8),
      type = tag & 7;
    let v;
    if (type === 0) v = vi();
    else if (type === 1) {
      if (pos + 8 > buf.length) throw Error("Truncated message");
      v = new DataView(buf.buffer, buf.byteOffset + pos, 8).getFloat64(0, true);
      pos += 8;
    } else if (type === 2) {
      const len = vi();
      if (typeof len !== "number" || len > buf.length - pos)
        throw Error("Truncated message");
      v = buf.subarray(pos, pos + len);
      pos += len;
    } else if (type === 5) {
      if (pos + 4 > buf.length) throw Error("Truncated message");
      v = buf.subarray(pos, pos + 4);
      pos += 4;
    } else throw Error("Unsupported protobuf field");
    (out[fieldNumber] ??= []).push(v);
  }
  return out;
}
// Metrics are JS doubles; identifiers must use integerId to preserve uint64 bits.
const first = (m, k, d = 0) => {
  const value = m[k]?.[0] ?? d;
  return typeof value === "bigint" ? Number(value) : value;
};
const integerId = (m, k) => String(m[k]?.[0] ?? 0);
const bytesField = (m, k) => {
  const value = m[k]?.[0] ?? new Uint8Array();
  if (!(value instanceof Uint8Array))
    throw Error("Invalid protobuf field type");
  return value;
};
const str = (m, k) => textDecoder.decode(bytesField(m, k));
const nested = (m, k) => wire(bytesField(m, k));
function decodeContract(bytes) {
  const v = wire(bytes);
  return {
    goals: (v[3] || []).map((x) => {
      const g = wire(x);
      return { targetAmount: first(g, 2) };
    }),
    identifier: str(v, 1),
    egg: first(v, 2),
    name: str(v, 9),
    customEggId: str(v, 25),
    startTime: first(v, 17),
    gradeSpecs: (v[20] || []).map((x) => {
      const z = wire(x);
      return {
        grade: first(z, 1),
        goals: (z[2] || []).map((entry) => {
          const g = wire(entry);
          return { targetAmount: first(g, 2) };
        }),
        modifiers: (z[3] || []).map((entry) => {
          const m = wire(entry);
          return { dimension: first(m, 1), value: first(m, 2, 1) };
        }),
      };
    }),
  };
}
function decodeCustomEgg(bytes) {
  const v = wire(bytes);
  return {
    identifier: str(v, 1),
    name: str(v, 2),
    value: first(v, 4),
    buffs: (v[8] || []).map((entry) => {
      const buff = wire(entry);
      return { dimension: first(buff, 1), value: first(buff, 2, 1) };
    }),
  };
}
function decodeColleggtiblePopulation(bytes) {
  const info = wire(bytes);
  return {
    eggId: str(info, 1),
    maxFarmSizeReached: first(info, 2, null),
  };
}
function decodeContractPlayerColleggtibles(info) {
  return (info[17] || []).map(decodeColleggtiblePopulation);
}
function artifactSpec(bytes) {
  const s = wire(bytes);
  return { name: first(s, 1), level: first(s, 2), rarity: first(s, 3) };
}
function completeArtifact(bytes) {
  const a = wire(bytes);
  return {
    spec: artifactSpec(first(a, 1, new Uint8Array())),
    stones: (a[2] || []).map(artifactSpec),
  };
}
const numbers = (m, k) =>
  (m[k] || []).flatMap((x) => {
    if (typeof x === "number") return [x];
    let n = 0,
      mul = 1,
      out = [];
    for (const byte of x) {
      n += (byte & 127) * mul;
      if (byte < 128) {
        out.push(n);
        n = 0;
        mul = 1;
      } else mul *= 128;
    }
    return out;
  });
function decodeCoop(bytes, ownIds, observedAt = Date.now() / 1000) {
  const c = wire(bytes);
  if (first(c, 19) !== 0) throw Error("Co-op unavailable");
  const members = (c[4] || []).map((x) => wire(x));
  const isOwn = (m) =>
    ownIds.includes(str(m, 1)) || ownIds.includes(str(m, 21));
  const buffs = (m) =>
    (m[13] || []).map((x) => {
      const v = wire(x);
      return { eggLayingRate: first(v, 1, 1), serverTimestamp: first(v, 3) };
    });
  // Histories are ordered oldest to current. server_timestamp can be an
  // elapsed-age counter in live replies, so the largest value can be oldest.
  const latest = (m) => buffs(m).at(-1);
  const teamBonus = members.reduce(
    (n, m) => n + Math.max(0, (latest(m)?.eggLayingRate ?? 1) - 1),
    0,
  );
  return {
    contractIdentifier: str(c, 1),
    coopIdentifier: str(c, 3),
    grade: first(c, 17),
    totalAmount: first(c, 2),
    secondsRemaining: first(c, 5),
    allGoalsAchieved: !!first(c, 14),
    secondsSinceAllGoalsAchieved: first(c, 16, null),
    observedAt,
    production: members.map((m) => {
      const p = nested(m, 15),
        farm = nested(m, 18),
        stamp = first(farm, 22),
        offlineSeconds =
          stamp < 0
            ? -stamp
            : stamp > 1e9
              ? Math.max(0, observedAt - stamp)
              : 0,
        silos = first(farm, 13),
        epic = (farm[6] || []).map((x) => {
          const r = wire(x);
          return { id: str(r, 1), level: first(r, 2) };
        }),
        siloLevel = epic.find((r) => r.id === "silo_capacity")?.level || 0,
        siloSeconds = siloDurationSeconds(silos, siloLevel);
      const soulPower = first(m, 11, null);
      const member = {
        name: str(m, 2),
        isOwn: isOwn(m),
        shipped: first(m, 3, null),
        finalized: !!first(m, 22),
        eb: soulPower === null ? null : 10 ** soulPower * 100,
        se: first(farm, 1, null),
        pe: first(m, 25, first(farm, 2, null)),
        artifacts: m[18]
          ? (farm[17] || []).slice(0, 4).map(completeArtifact)
          : null,
        artifactSlots: first(farm, 3) > 0 ? 4 : 2,
        lastFarmSaveAt:
          stamp > 1e9 ? stamp : stamp < 0 ? observedAt + stamp : null,
        siloSeconds,
        offlineSeconds: Math.min(
          MAX_OFFLINE_SECONDS,
          siloSeconds,
          offlineSeconds,
        ),
        hasProductionParams: !!m[15],
        rate: first(m, 6),
        population: first(p, 1),
        capacity: first(p, 2),
        lay: first(p, 3),
        ihr: first(p, 4, null),
        ship: first(p, 5),
        rateDetails: {
          teamLay:
            1 + teamBonus - Math.max(0, (latest(m)?.eggLayingRate ?? 1) - 1),
          research: m[18]
            ? [
                ...epic,
                ...(farm[14] || []).map((x) => {
                  const r = wire(x);
                  return { id: str(r, 1), level: first(r, 2) };
                }),
              ]
            : null,
          vehicles: m[18] ? numbers(farm, 11) : null,
          trains: m[18] ? numbers(farm, 12) : null,
          collectibles: m[27]
            ? (nested(m, 27)[1] || []).map((x) => {
                const b = wire(x);
                return { dimension: first(b, 1), value: first(b, 2, 1) };
              })
            : null,
        },
      };
      return member;
    }),
    teamLayingMultiplier:
      1 +
      members
        .filter((m) => !isOwn(m))
        .reduce(
          (n, m) => n + Math.max(0, (latest(m)?.eggLayingRate ?? 1) - 1),
          0,
        ),
    // Public lookups can anonymize both identifiers. Tell the farm calculation
    // whether this is a received bonus or still includes the player's output.
    ownBonusExcluded: members.some(isOwn),
    contributors: members
      .filter(isOwn)
      .map((m) => ({ userId: str(m, 1), buffHistory: buffs(m) })),
  };
}
function decodeBackup(bytes) {
  const res = wire(bytes);
  if (!res[1]) {
    const error = Error(
        str(res, 5) ||
          "No cloud backup found. Check your ID and sync the game.",
      ),
      missing = /^user does not exist with user id (EI\d{16})$/.exec(
        error.message,
      );
    if (missing) {
      error.code = "PLAYER_NOT_FOUND";
      error.playerId = missing[1];
      error.status = 404;
    }
    throw error;
  }
  const b = nested(res, 1),
    g = nested(b, 7),
    db = nested(b, 15),
    contracts = nested(b, 13),
    stats = nested(b, 6),
    virtue = nested(b, 29);
  const research = (x) => {
    const r = wire(x);
    return { id: str(r, 1), level: first(r, 2) };
  };
  const localContract = (x) => {
    const c = wire(x);
    return {
      contractIdentifier: str(c, 24) || str(nested(c, 1), 1),
      coopIdentifier: str(c, 2),
      coopUserId: str(c, 13),
      timeAccepted: first(c, 3),
      maxFarmSizeReached: first(c, 23, null),
      grade: first(c, 18),
      contract: decodeContract(first(c, 1, new Uint8Array())),
    };
  };
  const uid = str(b, 18) || str(res, 2),
    oldid = str(b, 1),
    localContracts = (contracts[1] || []).map(localContract);
  const inventory = (x) => {
    const i = wire(x);
    return {
      itemId: integerId(i, 1),
      quantity: first(i, 3),
      artifact: completeArtifact(first(i, 2, new Uint8Array())),
    };
  };
  const artifactStatus = (x) => {
    const s = wire(x);
    return {
      spec: artifactSpec(first(s, 1, new Uint8Array())),
      count: first(s, 3),
      craftable: !!first(s, 4),
      recipeDiscovered: !!first(s, 5),
      discovered: !!first(s, 6),
    };
  };
  const artifactSet = (x) => {
    const a = wire(x);
    return {
      slots: (a[1] || []).map((entry) => {
        const v = wire(entry);
        return { occupied: !!first(v, 1), itemId: integerId(v, 2) };
      }),
    };
  };
  const doubles = (m, k) =>
    (m[k] || []).flatMap((x) => {
      if (typeof x === "number") return [x];
      if (x.length % 8) throw Error("Invalid packed doubles");
      const d = new DataView(x.buffer, x.byteOffset, x.length);
      return Array.from({ length: x.length / 8 }, (_, i) =>
        d.getFloat64(i * 8, true),
      );
    });
  const virtueDb = nested(db, 15),
    activeMissions = db[4] || [],
    missionInfos = [],
    flightIds = new Set(),
    lootGroups = new Map(),
    missionMap = new Map(),
    allMissionMap = new Map(),
    missionIds = new Set();
  const artifacts = (m) => ({
    craftingXp: first(m, 17, null),
    tankLevel: first(m, 15, null),
    tankFuels: doubles(m, 16),
    tankLimits: doubles(m, 18),
  });
  for (const [i, x] of [...activeMissions, ...(db[5] || [])].entries()) {
    const m = wire(x),
      ship = first(m, 1),
      status = first(m, 2),
      type = first(m, 14),
      durationType = first(m, 3),
      missionUid = str(m, 7);
    if (
      i < activeMissions.length &&
      (status === 10 || status === 15) &&
      !flightIds.has(missionUid)
    ) {
      if (missionUid) flightIds.add(missionUid);
      missionInfos.push({
        ship,
        status,
        type,
        durationType,
        durationSeconds: first(m, 5, null),
        secondsRemaining: first(m, 6, null),
        startTimeDerived: first(m, 8, null),
        capacity: first(m, 9, null),
        level: first(m, 12, null),
        targetArtifact: first(m, 13, null),
      });
    }
    const key = missionUid ? type + ":" + missionUid : null;
    if (
      (type !== 0 && type !== 1) ||
      status < 10 ||
      status >= 30 ||
      (key && missionIds.has(key))
    )
      continue;
    if (key) missionIds.add(key);
    // Retain grouped loot opportunities only, without identifiers or times.
    if (status >= 20) {
      const level = first(m, 12),
        capacity = first(m, 9, null),
        rawTarget = first(m, 13, null),
        target = rawTarget === 10000 ? null : rawTarget;
      const group = [ship, durationType, level, capacity, target].join(":");
      const row = lootGroups.get(group) ?? {
        ship,
        durationType,
        level,
        capacity,
        target,
        count: 0,
      };
      row.count++;
      lootGroups.set(group, row);
    }
    const points = missionPoints(durationType);
    const level = first(m, 12);
    for (const map of type === 0
      ? [missionMap, allMissionMap]
      : [allMissionMap]) {
      const row = map.get(ship) || { ship, points: 0, level: 0 };
      row.points += points;
      row.level = Math.max(row.level, level);
      map.set(ship, row);
    }
  }
  return {
    artifacts: b[14] ? artifacts(nested(b, 14)) : null,
    eiUserId: uid,
    userId: oldid,
    userName: str(b, 2),
    approxTime: first(b, 3),
    stats: { numPrestiges: first(stats, 9) },
    virtue: b[29]
      ? {
          shiftCount: first(virtue, 1),
          resets: first(virtue, 2),
          eovEarned: numbers(virtue, 3),
          eggsDelivered: doubles(virtue, 4),
          lastSync: first(virtue, 7),
          afx: virtue[5] ? artifacts(nested(virtue, 5)) : null,
        }
      : null,
    game: {
      eggMedalLevel: numbers(g, 19),
      hyperloopStation: !!first(g, 29),
      currentFarm: first(g, 22),
      goldenEggsEarned: first(g, 2),
      goldenEggsSpent: first(g, 3),
      eggsOfProphecy: first(g, 23),
      soulEggsD: first(g, 34, first(g, 4)),
      permitLevel: first(g, 8),
      epicResearch: (g[9] || []).map(research),
    },
    farms: (b[12] || []).map((x) => {
      const f = wire(x);
      return {
        eggType: first(f, 1),
        farmType: first(f, 19),
        contractId: str(f, 20),
        cashEarned: first(f, 2),
        cashSpent: first(f, 3),
        unclaimedCash: first(f, 4),
        lastStepTime: first(f, 5),
        numChickens: first(f, 6),
        silosOwned: first(f, 11),
        habs: numbers(f, 12),
        habPopulation: numbers(f, 13),
        vehicles: numbers(f, 17),
        trainLength: numbers(f, 21),
        commonResearch: (f[18] || []).map(research),
        activeBoosts: (f[22] || []).map((entry) => {
          const v = wire(entry);
          return { boostId: str(v, 1), timeRemaining: first(v, 2) };
        }),
      };
    }),
    contracts: {
      customEggInfo: (contracts[9] || []).map(decodeCustomEgg),
      colleggtibleMaxFarmSizeReached: [
        ...(contracts[10] || []).map(decodeColleggtiblePopulation),
        ...decodeContractPlayerColleggtibles(nested(contracts, 5)),
      ],
      contracts: localContracts,
      archive: (contracts[2] || []).map(localContract),
      currentCoopStatuses: (contracts[4] || []).flatMap((x) => {
        try {
          const local = localContracts.find(
            (c) => c.contractIdentifier === str(wire(x), 1),
          );
          return [
            decodeCoop(x, [uid, oldid, local?.coopUserId].filter(Boolean)),
          ];
        } catch {
          return [];
        }
      }),
    },
    artifactsDb: {
      artifactStatus: (db[12] || []).map(artifactStatus),
      lootGroups: [...lootGroups.values()],
      missionProgress: [...missionMap.values()],
      allMissionProgress: [...allMissionMap.values()],
      missionInfos,
      activeArtifactSets: (db[11] || []).map(artifactSet),
      inventoryItems: (db[1] || []).map(inventory),
      virtueAfxDb: db[15]
        ? {
            artifactStatus: (virtueDb[2] || []).map(artifactStatus),
            inventoryItems: (virtueDb[1] || []).map(inventory),
            activeArtifacts: virtueDb[13]
              ? artifactSet(first(virtueDb, 13))
              : null,
          }
        : null,
    },
  };
}
function varint(n) {
  const a = [];
  do {
    let b = n & 127;
    n = Math.floor(n / 128);
    if (n) b |= 128;
    a.push(b);
  } while (n);
  return a;
}
const enc = new TextEncoder();
function field(n, value) {
  const b = typeof value === "string" ? enc.encode(value) : value;
  return [...varint(n * 8 + 2), ...varint(b.length), ...b];
}
function requestBytes(eid) {
  return new Uint8Array([
    ...field(4, eid),
    ...field(5, "egg-forge"),
    ...varint(2 * 8),
    72,
    ...varint(3 * 8),
    1,
    ...field(
      8,
      new Uint8Array([
        ...field(3, GAME_VERSION),
        ...field(4, GAME_BUILD),
        ...field(5, "IOS"),
        ...varint(16),
        72,
      ]),
    ),
  ]);
}
function basicInfo(eid) {
  return new Uint8Array([
    ...field(1, eid),
    ...varint(16),
    72,
    ...field(3, GAME_VERSION),
    ...field(4, GAME_BUILD),
    ...field(5, "IOS"),
  ]);
}
export {
  textDecoder,
  wire,
  first,
  integerId,
  str,
  nested,
  decodeContract,
  decodeCustomEgg,
  decodeContractPlayerColleggtibles,
  decodeCoop,
  decodeBackup,
  varint,
  field,
  requestBytes,
  basicInfo,
};
