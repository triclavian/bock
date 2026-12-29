import { scoreMember } from "./contract-score.js";
import { applyEffect, artifactClarity } from "./effects.js";
import { isVirtueEgg, ENLIGHTENMENT_EGG, CUSTOM_EGG } from "./shared.js";
import shop from "../data/pov-shop-facts.json" with { type: "json" };
import FARM_FACTS from "../data/farm-facts.json" with { type: "json" };

const read = (o, a, b, d = 0) => o?.[a] ?? o?.[b] ?? d;
const numeric = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
const gradeNumber = (g) =>
  typeof g === "string"
    ? { GRADE_C: 1, GRADE_B: 2, GRADE_A: 3, GRADE_AA: 4, GRADE_AAA: 5 }[g] ||
      Number(g) ||
      0
    : Number(g) || 0;
function contractGradeSpec(contract, grade) {
  const specs = read(contract, "gradeSpecs", "grade_specs", []);
  const selected = gradeNumber(grade);
  return (
    specs.find((s) => selected > 0 && gradeNumber(s.grade) === selected) ||
    (selected > 0 && !gradeNumber(specs[selected - 1]?.grade)
      ? specs[selected - 1]
      : undefined) ||
    (specs.length === 1 && !gradeNumber(specs[0].grade) ? specs[0] : undefined)
  );
}
function customEggFacts(contracts) {
  const known = new Map(FARM_FACTS.customEggs.map((egg) => [egg.id, egg]));
  for (const egg of read(contracts, "customEggInfo", "custom_egg_info", [])) {
    if (
      !egg.identifier ||
      !egg.name ||
      known.has(egg.identifier) ||
      egg.buffs?.length !== 4 ||
      !egg.buffs.every(
        ({ dimension, value }) =>
          Number.isInteger(dimension) &&
          dimension >= 1 &&
          dimension <= 9 &&
          Number.isFinite(value) &&
          value > 0,
      )
    )
      continue;
    known.set(egg.identifier, {
      id: egg.identifier,
      name: egg.name,
      buffs: egg.buffs,
    });
  }
  return [...known.values()];
}

const COLLEGGTIBLE_THRESHOLDS = [1e7, 1e8, 1e9, 1e10];

// Only unresolved contracts that could have reached a tier can hide progress.
function unresolvedColleggtibleContract(local) {
  const spec = local.contract;
  const population = read(
    local,
    "maxFarmSizeReached",
    "max_farm_size_reached",
    null,
  );
  return (
    !read(spec, "customEggId", "custom_egg_id", "") &&
    (population == null || population >= COLLEGGTIBLE_THRESHOLDS[0]) &&
    (!spec?.egg || spec.egg === CUSTOM_EGG || spec.egg === "CUSTOM_EGG")
  );
}

function colleggtibleProgress(contracts) {
  const recorded = new Map();
  const history = new Map();
  const missingPopulations = new Set();
  let incompleteHistory = false;
  const saveMaximum = (maxima, id, population) => {
    if (id && Number.isFinite(population) && population >= 0)
      maxima.set(id, Math.max(maxima.get(id) ?? 0, population));
  };
  for (const record of read(
    contracts,
    "colleggtibleMaxFarmSizeReached",
    "colleggtible_max_farm_size_reached",
    [],
  )) {
    const population = read(
      record,
      "maxFarmSizeReached",
      "max_farm_size_reached",
      null,
    );
    if (population != null)
      saveMaximum(
        recorded,
        read(record, "eggId", "egg_id", ""),
        Number(population),
      );
  }
  for (const local of [
    ...(contracts?.contracts || []),
    ...(contracts?.archive || []),
  ]) {
    const spec = local.contract;
    const id = read(spec, "customEggId", "custom_egg_id", "");
    const population = read(
      local,
      "maxFarmSizeReached",
      "max_farm_size_reached",
      null,
    );
    if (population != null) saveMaximum(history, id, Number(population));
    else if (id) missingPopulations.add(id);
    if (unresolvedColleggtibleContract(local)) incompleteHistory = true;
  }

  return customEggFacts(contracts).map((egg) => {
    const population = Math.max(
      recorded.get(egg.id) ?? 0,
      history.get(egg.id) ?? 0,
    );
    const tier = COLLEGGTIBLE_THRESHOLDS.filter(
      (threshold) => population >= threshold,
    ).length;
    return {
      ...egg,
      tier:
        contracts &&
        (recorded.has(egg.id) ||
          tier > 0 ||
          (!incompleteHistory && !missingPopulations.has(egg.id)))
          ? tier
          : null,
    };
  });
}

function farmContext(b, items = []) {
  const game = b.game || {},
    contracts = b.contracts || {},
    all = [...(contracts.contracts || []), ...(contracts.archive || [])];
  const eggNames = new Map([
    ...FARM_FACTS.customEggs.map((e) => [e.id, e.name]),
    ...read(contracts, "customEggInfo", "custom_egg_info", [])
      .filter((e) => e.identifier && e.name)
      .map((e) => [e.identifier, e.name]),
  ]);
  const mods = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 };
  for (const { tier, buffs } of colleggtibleProgress(contracts)) {
    const buff = tier > 0 ? buffs[tier - 1] : null;
    if (buff) mods[buff.dimension] = (mods[buff.dimension] ?? 1) * buff.value;
  }
  const uid = read(b, "eiUserId", "ei_user_id", ""),
    oldid = read(b, "userId", "user_id", "");
  const sets = read(
      b.artifactsDb || b.artifacts_db,
      "activeArtifactSets",
      "active_artifact_sets",
      [],
    ),
    epic = read(game, "epicResearch", "epic_research", []);
  const farms = (b.farms || [])
    .map((f, index) => {
      const rawtype = read(f, "farmType", "farm_type", 2),
        type =
          typeof rawtype === "string"
            ? { HOME: 2, CONTRACT: 3, EMPTY: 1 }[rawtype] || 0
            : rawtype;
      if (type === 1) return null;
      const egg = read(f, "eggType", "egg_type", 0),
        eggId =
          typeof egg === "string"
            ? (egg === "CUSTOM_EGG"
                ? CUSTOM_EGG
                : FARM_FACTS.eggs.find((x) => x.enum === egg)?.id) || 0
            : egg;
      const contractId = read(f, "contractId", "contract_id", ""),
        lc = all.find(
          (c) =>
            read(
              c,
              "contractIdentifier",
              "contract_identifier",
              c.contract?.identifier,
            ) === contractId,
        ),
        contract = lc?.contract || {};
      const specEgg = read(contract, "customEggId", "custom_egg_id", "");
      const status = read(
        contracts,
        "currentCoopStatuses",
        "current_coop_statuses",
        [],
      ).find(
        (s) =>
          read(s, "contractIdentifier", "contract_identifier", "") ===
          contractId,
      );
      const contributors = status?.contributors || [],
        ownIds = [
          uid,
          oldid,
          read(lc, "coopUserId", "coop_user_id", ""),
        ].filter(Boolean);
      // The final history entry is current; timestamps in live responses may
      // be elapsed ages, not chronological Unix timestamps.
      const latestBuff = (c) =>
        read(c, "buffHistory", "buff_history", []).at(-1);
      const teamLay =
        numeric(
          read(status, "teamLayingMultiplier", "team_laying_multiplier", 0),
        ) ||
        1 +
          contributors
            .filter((c) => !ownIds.includes(read(c, "userId", "user_id", "")))
            .reduce(
              (n, c) =>
                n +
                Math.max(
                  0,
                  numeric(
                    read(latestBuff(c), "eggLayingRate", "egg_laying_rate", 1),
                  ) - 1,
                ),
              0,
            );
      const teamKnown =
        type !== 3 ||
        !!status ||
        (!!lc && read(lc, "coopIdentifier", "coop_identifier", null) === "");
      if (!eggId) return null;
      const eggName =
        eggNames.get(specEgg) ||
        FARM_FACTS.eggs.find((x) => x.id === eggId)?.name ||
        "Unknown egg";
      const contractName =
        contract.name && contract.name !== contractId
          ? contract.name
          : contractId
              .replace(/[-_]\d{4}$/, "")
              .replace(/[-_]+/g, " ")
              .replace(/\b\w/g, (c) => c.toUpperCase()) || "Contract";
      const localCoop = read(lc, "coopIdentifier", "coop_identifier", "");
      const statusCoop = read(status, "coopIdentifier", "coop_identifier", "");
      const coopIdentifier = localCoop || statusCoop;
      const grade =
          gradeNumber(read(lc, "grade", "grade", 0)) ||
          gradeNumber(status?.grade),
        specs = read(contract, "gradeSpecs", "grade_specs", []);
      const gradeSpec = contractGradeSpec(contract, grade);
      const contractMods = gradeSpec?.modifiers || [],
        rulesKnown =
          type !== 3 ||
          !!gradeSpec ||
          (!!contract.identifier && specs.length === 0);
      const isVirtue = isVirtueEgg(eggId),
        virtueDb = read(
          b.artifactsDb || b.artifacts_db,
          "virtueAfxDb",
          "virtue_afx_db",
          null,
        ),
        set = isVirtue
          ? read(virtueDb, "activeArtifacts", "active_artifacts", null)
          : sets[index];
      const equipmentSlots = (set?.slots || []).map((s) =>
          s.occupied
            ? (isVirtue ? "v:" : "") + String(read(s, "itemId", "item_id"))
            : null,
        ),
        equippedIds = equipmentSlots.filter(Boolean);
      // An anonymized public response cannot identify the player to remove
      // their outgoing Deflector. Use the equipped bonus from the same saved
      // farm as production; candidate loadouts must not change received buffs.
      const outgoing = (id) =>
        items
          .filter((a) => a.id === id && equippedIds.includes(a.uid))
          .reduce((n, a) => n + a.delta, 0);
      const outgoingDeflector = outgoing(26);
      const receivedTeamLay = Math.max(
        1,
        teamLay - (status?.ownBonusExcluded === false ? outgoingDeflector : 0),
      );
      return {
        ...f,
        index,
        type,
        eggId,
        customEggId: specEgg,
        eggName,
        contractId,
        coopIdentifier,
        label:
          type === 3
            ? [
                contractName,
                eggName !== "Unknown egg" ? eggName : "",
                coopIdentifier,
              ]
                .filter(Boolean)
                .join(" · ")
            : null,
        contractForecast: status
          ? (() => {
              const goals = (gradeSpec?.goals || contract.goals || []).map(
                (g) => ({
                  ...g,
                  targetAmount: numeric(
                    read(g, "targetAmount", "target_amount"),
                  ),
                  rewardType: read(g, "rewardType", "reward_type", null),
                  rewardSubType: read(
                    g,
                    "rewardSubType",
                    "reward_sub_type",
                    "",
                  ),
                  rewardAmount: read(g, "rewardAmount", "reward_amount", null),
                }),
              );
              const coop = {
                ...status,
                observedAt:
                  numeric(
                    status.observedAt ||
                      read(status, "clientTimestamp", "client_timestamp") ||
                      read(b, "approxTime", "approx_time"),
                  ) || Date.now() / 1000,
                secondsRemaining: read(
                  status,
                  "secondsRemaining",
                  "seconds_remaining",
                  null,
                ),
              };
              const sameAttempt =
                (contracts.contracts || []).includes(lc) &&
                (!status.grade || gradeNumber(status.grade) === grade) &&
                (!statusCoop ||
                  statusCoop.toLowerCase() === localCoop.toLowerCase());
              const officialScore = sameAttempt
                ? numeric(
                    read(
                      lc,
                      "score",
                      "score",
                      read(lc?.evaluation, "cxp", "cxp", null),
                    ),
                  ) || null
                : null;
              return {
                ...coop,
                grade,
                maxCoopSize:
                  numeric(
                    read(contract, "maxCoopSize", "max_coop_size", null),
                  ) || null,
                lengthSeconds:
                  numeric(read(gradeSpec, "lengthSeconds", "length_seconds")) ||
                  numeric(read(contract, "lengthSeconds", "length_seconds")) ||
                  null,
                officialScore,
                player: sameAttempt
                  ? scoreMember(
                      coop,
                      read(b, "userName", "user_name", ""),
                      lc.progress,
                    )
                  : null,
                savedBuffs: set
                  ? { lay: 1 + outgoingDeflector, earnings: 1 + outgoing(25) }
                  : null,
                goals,
                target: Math.max(0, ...goals.map((g) => g.targetAmount)),
              };
            })()
          : null,
        isVirtue,
        name: type === 3 ? contractName : isVirtue ? "Path of Virtue" : "Home",
        equippedIds,
        equipmentSlots,
        equipmentKnown: !!set,
        teamLay: receivedTeamLay,
        teamKnown,
        teamError:
          (contracts.coopLookupErrors || []).find(
            (e) => e.contractIdentifier === contractId,
          )?.code || "",
        teamErrorSource:
          (contracts.coopLookupErrors || []).find(
            (e) => e.contractIdentifier === contractId,
          )?.source || "",
        rulesKnown,
        modifiers: contractMods,
        savedAt: numeric(
          read(
            f,
            "lastStepTime",
            "last_step_time",
            read(b, "approxTime", "approx_time"),
          ),
        ),
      };
    })
    .filter(Boolean);
  return {
    farms,
    epic,
    hyperloop: !!read(game, "hyperloopStation", "hyperloop_station", false),
    collectibles: mods,
    currentFarm: numeric(read(game, "currentFarm", "current_farm")),
    gold: Math.max(
      0,
      numeric(read(game, "goldenEggsEarned", "golden_eggs_earned")) -
        numeric(read(game, "goldenEggsSpent", "golden_eggs_spent")),
    ),
    prestiges: numeric(read(b.stats, "numPrestiges", "num_prestiges")),
  };
}
function farmFactors(items, enlightenment = false) {
  const f = { lay: 1, ship: 1, hab: 1, hatch: 1, boost: 1 };
  for (const a of items) {
    const clarity = enlightenment ? artifactClarity(a) : 1;
    for (const x of [a, ...a.stones]) {
      applyEffect(f, x, clarity);
    }
  }
  return f;
}
const maxRunningResearch = shop.research
  .filter(({ id }) =>
    [
      "coordinated_clucking",
      "motivational_clucking",
      "enlightened_chickens",
    ].includes(id),
  )
  .map(({ id, prices }) => ({ id, level: prices.length }));
export function prestigeRCB(epic) {
  return researchRCB({ commonResearch: maxRunningResearch }, epic);
}

// Research only. The optimizer and planners add Terra from the evaluated set.
export function researchRCB(farm, epic = []) {
  const common = read(farm, "commonResearch", "common_research", []);
  const level = (id, rows = common) =>
    numeric(rows.find((r) => r.id === id)?.level);
  return (
    (50 +
      2 * level("coordinated_clucking") +
      5 * level("motivational_clucking") +
      20 * level("enlightened_chickens") +
      20 * level("epic_multiplier", epic)) /
    10
  );
}
// Round each habitat up, but don't add a chicken when multiplying
// research and gear left a whole capacity a few ulps above an integer.
function habCeiling(value) {
  const nearest = Math.round(value);
  return Math.abs(value - nearest) <= 8 * Number.EPSILON * value
    ? nearest
    : Math.ceil(value);
}
function farmStats(farm, p, override) {
  if (!farm || farm.snapshotOnly) return null;
  const isVirtue = isVirtueEgg(farm.eggId);
  const equipped =
      override || p.items.filter((a) => farm.equippedIds.includes(a.uid)),
    gear = equipped,
    m = farmFactors(gear, farm.eggId === ENLIGHTENMENT_EGG);
  const common = read(farm, "commonResearch", "common_research", []),
    er = p.epic || [],
    research = new Map([...common, ...er].map((r) => [r.id, numeric(r.level)]));
  const level = (id) => research.get(id) || 0,
    mult = (rows) =>
      rows.reduce((n, r) => n * (1 + level(r.id) * r.perLevel), 1);
  const buffs = { ...p.collectibles };
  for (const x of farm.modifiers || []) {
    const dim =
      typeof x.dimension === "string"
        ? FARM_FACTS.dimensions[x.dimension]
        : x.dimension;
    if (buffs[dim] !== undefined) buffs[dim] *= x.value || 1;
  }
  const population = numeric(read(farm, "numChickens", "num_chickens"));
  const perChickenBare =
      2 * mult(FARM_FACTS.laying) * (buffs[4] || 1) * (farm.teamLay || 1),
    layingBare = population * perChickenBare;
  const vehicles = farm.vehicles || [],
    trains = read(farm, "trainLength", "train_length", []);
  const shippingBare =
    vehicles.reduce((sum, id, i) => {
      if (!Number.isInteger(id) || id < 0 || id >= FARM_FACTS.vehicles.length)
        return sum;
      return (
        sum +
        FARM_FACTS.vehicles[id] *
          (id === 11 ? trains[i] || 1 : 1) *
          mult(
            FARM_FACTS.shipping.filter(
              (r) =>
                (!r.hoverOnly || id >= 9) && (!r.hyperloopOnly || id === 11),
            ),
          )
      );
    }, 0) * (buffs[5] || 1);
  const habEntries = (farm.habs || [])
      .map((id, index) => ({ id, index }))
      .filter(
        ({ id }) =>
          Number.isInteger(id) && id >= 0 && id < FARM_FACTS.habs.length,
      ),
    habs = habEntries.map((x) => x.id);
  const capacities = habs.map((id) =>
    habCeiling(
      FARM_FACTS.habs[id] *
        mult(
          FARM_FACTS.habResearch.filter((r) => !r.portalHabsOnly || id >= 17),
        ) *
        (buffs[6] || 1) *
        m.hab,
    ),
  );
  const capacity = capacities.reduce((a, b) => a + b, 0);
  const laying = layingBare * m.lay,
    shipping = shippingBare * m.ship,
    delivery = Math.min(laying, shipping);
  const baseHatch = FARM_FACTS.hatchery
    .filter((r) => !r.multiplicative)
    .reduce((n, r) => n + level(r.id) * r.perLevel, 0);
  const truthHatch = (isVirtue ? 1.1 : 1.01) ** (p.te || 0);
  const active =
      baseHatch *
      truthHatch *
      mult(
        FARM_FACTS.hatchery.filter((r) => r.multiplicative && !r.offlineOnly),
      ) *
      m.hatch *
      (buffs[3] || 1),
    awayHatch = active * mult(FARM_FACTS.hatchery.filter((r) => r.offlineOnly));
  const activeBoosts = read(farm, "activeBoosts", "active_boosts", []).filter(
    (b) => numeric(read(b, "timeRemaining", "time_remaining")) > 0,
  );
  const prism = activeBoosts.reduce(
      (n, b) =>
        n +
        (FARM_FACTS.boosts[read(b, "boostId", "boost_id", "")]?.type === "prism"
          ? FARM_FACTS.boosts[read(b, "boostId", "boost_id", "")].value
          : 0),
      0,
    ),
    beacon = activeBoosts.reduce(
      (n, b) =>
        n +
        (FARM_FACTS.boosts[read(b, "boostId", "boost_id", "")]?.type ===
        "beacon"
          ? FARM_FACTS.boosts[read(b, "boostId", "boost_id", "")].value
          : 0),
      0,
    );
  const canBoost = !isVirtue && farm.eggId !== ENLIGHTENMENT_EGG;
  const growthBoost = canBoost && prism ? prism * (beacon || 1) * m.boost : 1;
  const hatcheryPerHab = awayHatch * growthBoost,
    growth = capacity <= population ? 0 : hatcheryPerHab * habs.length,
    activeGrowth =
      capacity <= population ? 0 : active * growthBoost * habs.length;
  const full = capacity > 0 && population >= capacity;
  const limiting = shipping < laying ? "shipping" : full ? "habitat" : "laying";
  const utilization = shipping > 0 ? Math.min(1, delivery / shipping) : 0,
    fullness = capacity > 0 ? Math.min(1, population / capacity) : 0;
  return {
    isVirtue,
    habCapacities: capacities,
    habPopulations: habEntries.map((x) =>
      numeric(read(farm, "habPopulation", "hab_population", [])[x.index]),
    ),
    layingPerChicken: perChickenBare * m.lay,
    hatcheryBare:
      baseHatch *
      mult(
        FARM_FACTS.hatchery.filter((r) => r.multiplicative && !r.offlineOnly),
      ) *
      (buffs[3] || 1),
    population,
    capacity,
    laying,
    shipping,
    delivery,
    layingBare,
    shippingBare,
    fullness,
    utilization,
    growth,
    hatcheryPerHab,
    truthHatch,
    activeGrowth,
    activeHatch: active * habs.length,
    awayHatch: awayHatch * habs.length,
    limiting,
    full,
    blocked: Math.max(0, laying - shipping),
    cash: Math.max(
      0,
      numeric(read(farm, "cashEarned", "cash_earned")) -
        numeric(read(farm, "cashSpent", "cash_spent")) +
        numeric(read(farm, "unclaimedCash", "unclaimed_cash")),
    ),
    equipped,
  };
}
function habitatGussets(farm, p, available = p.items) {
  const bare = farmStats(farm, p, []);
  if (!bare || bare.capacity <= 0 || bare.population <= 0) return null;
  const fits = (stats) =>
    stats.capacity + 0.001 >= bare.population &&
    stats.habCapacities.every(
      (capacity, i) => capacity + 0.001 >= (bare.habPopulations[i] || 0),
    );
  if (fits(bare)) return null;
  const domain = isVirtueEgg(farm.eggId) ? "virtue" : "normal";
  return available.filter(
    (a) =>
      a.id === 8 &&
      (a.domain || "normal") === domain &&
      fits(farmStats(farm, p, [a])),
  );
}
function demoFarms() {
  const running = maxRunningResearch;
  const research = FARM_FACTS.laying
    .filter((r) => r.id !== "epic_egg_laying")
    .map((r) => ({ id: r.id, level: r.maxLevel }));
  const shipping = FARM_FACTS.shipping.map((r) => ({
    id: r.id,
    level: r.maxLevel,
  }));
  const hab = FARM_FACTS.habResearch.map((r) => ({
    id: r.id,
    level: r.maxLevel,
  }));
  const hatch = FARM_FACTS.hatchery
    .filter((r) => !r.multiplicative)
    .map((r) => ({ id: r.id, level: r.maxLevel }));
  return [
    {
      index: 0,
      type: 2,
      eggId: 18,
      eggName: "Universe",
      name: "Home",
      contractId: "",
      numChickens: 8.5e9,
      habs: [18, 18, 18, 18],
      vehicles: [11, 11, 11, 11, 11, 11, 11, 11, 11, 11],
      trainLength: Array(10).fill(10),
      commonResearch: [...running, ...research, ...shipping, ...hab, ...hatch],
      equippedIds: ["demo0", "demo1", "demo2", "demo3"],
      equipmentKnown: true,
      teamKnown: true,
      teamLay: 1,
      savedAt: 0,
      modifiers: [],
      cashEarned: 4.7e65,
      cashSpent: 1.5e65,
    },
    {
      index: 1,
      type: 3,
      eggId: 9,
      eggName: "Tachyon",
      name: "Delivery contract",
      contractId: "demo-contract",
      numChickens: 10e9,
      habs: [18, 18, 18, 18],
      vehicles: [11, 11, 11, 11],
      trainLength: [6, 6, 6, 6],
      commonResearch: [...running, ...research, ...shipping, ...hab, ...hatch],
      equippedIds: ["demo7", "demo8", "demo11", "demo12"],
      equipmentKnown: true,
      teamKnown: true,
      teamLay: 1.3,
      savedAt: 0,
      modifiers: [],
      cashEarned: 5.4e36,
      cashSpent: 2e36,
    },
    {
      index: 2,
      type: 3,
      eggId: 4,
      eggName: "Rocket Fuel",
      name: "New contract",
      contractId: "demo-growing",
      numChickens: 6e7,
      habs: [17, 17, 17, 17],
      vehicles: [10, 10, 10, 10],
      commonResearch: [...running, ...research, ...shipping, ...hab, ...hatch],
      equippedIds: ["demo9"],
      equipmentKnown: true,
      teamKnown: true,
      teamLay: 1,
      savedAt: 0,
      modifiers: [],
      cashEarned: 8e25,
      cashSpent: 3e25,
    },
  ];
}

export {
  read,
  numeric,
  gradeNumber,
  contractGradeSpec,
  colleggtibleProgress,
  unresolvedColleggtibleContract,
  farmContext,
  farmFactors,
  farmStats,
  habitatGussets,
  demoFarms,
  FARM_FACTS,
};
