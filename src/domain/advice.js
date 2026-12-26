import { stoneChanges } from "./plan-effort.js";
import { ENLIGHTENMENT_EGG } from "./shared.js";
import { meaningfulGain as hasGain } from "./comparison.js";
import {
  farmStats,
  read,
  FARM_FACTS,
  habitatGussets,
  farmFactors,
} from "./farm.js";
import { optimize } from "./engine.js";
// vehicle_reliablity is the upstream game identifier, including its spelling.
const FLEET_RESEARCH = {
  vehicle_reliablity: 2,
  excoskeletons: 2,
  traffic_management: 2,
  egg_loading_bots: 2,
  autonomous_vehicles: 5,
};
function productionAdvice(farm, p, available = p.items) {
  const current = farmStats(farm, p);
  if (!current) return null;
  const common = read(farm, "commonResearch", "common_research", []),
    currentLevels = new Map(
      [...common, ...p.epic].map((r) => [r.id, Number(r.level) || 0]),
    );
  const defs = [
    ...FARM_FACTS.laying,
    ...FARM_FACTS.shipping,
    ...FARM_FACTS.habResearch,
    ...FARM_FACTS.hatchery,
  ];
  const epicIds = new Set([
    "epic_egg_laying",
    ...FARM_FACTS.hatchery.filter((r) => r.epic).map((r) => r.id),
    ...p.epic.map((r) => r.id),
  ]);
  const maxCommon = new Map(common.map((r) => [r.id, { ...r }])),
    maxEpic = new Map(p.epic.map((r) => [r.id, { ...r }]));
  for (const d of defs)
    (epicIds.has(d.id) ? maxEpic : maxCommon).set(d.id, {
      id: d.id,
      level: d.maxLevel,
    });
  const researchFarm = { ...farm, commonResearch: [...maxCommon.values()] },
    researchProfile = { ...p, epic: [...maxEpic.values()] };
  const research = farmStats(researchFarm, researchProfile);
  const rateDefs = [
    ...FARM_FACTS.laying,
    ...FARM_FACTS.shipping.filter(
      (d) =>
        (!d.hoverOnly || farm.vehicles?.some((v) => v >= 9 && v <= 11)) &&
        (!d.hyperloopOnly || farm.vehicles?.includes(11)),
    ),
  ];
  const remaining = rateDefs.filter(
    (d) => (currentLevels.get(d.id) || 0) < d.maxLevel,
  );
  let artifacts = null;
  if (current.layingBare > 0 && current.shippingBare > 0) {
    const plan = optimize(available, "delivery", {
      ...p,
      enlightenment: farm.eggId === ENLIGHTENMENT_EGG,
      droneEnlightenment: farm.eggId === ENLIGHTENMENT_EGG,
      away: false,
      lay: current.layingBare,
      ship: current.shippingBare,
      resocket: true,
      equipped: farm.equipmentKnown ? current.equipped : undefined,
      required: !!p.required,
      requiredGussets: habitatGussets(farm, p, available),
    });
    const stats = farmStats(farm, p, plan.items);
    artifacts = {
      ...stats,
      items: plan.items,
      changesStones: plan.items.some((item) => {
        const original = available.find((a) => a.uid === item.uid);
        return original && stoneChanges(original.stones, item.stones) > 0;
      }),
    };
  }
  const hyperloop = !!p.hyperloop || farm.vehicles?.includes(11),
    fleetSlots = Math.max(
      (farm.vehicles || []).filter((v) => v >= 0 && v <= 11).length,
      4 +
        Object.keys(FLEET_RESEARCH).reduce(
          (n, id) =>
            n + Math.min(FLEET_RESEARCH[id], currentLevels.get(id) || 0),
          0,
        ),
    ),
    trainLength = Math.max(
      5 + Math.min(5, currentLevels.get("micro_coupling") || 0),
      ...read(farm, "trainLength", "train_length", []),
    );
  const bestFleet = {
    ...farm,
    vehicles: Array(fleetSlots).fill(11),
    trainLength: Array(fleetSlots).fill(trainLength),
  };
  const vehicles = farmStats(bestFleet, p),
    futureFleet = farmStats(
      {
        ...researchFarm,
        vehicles: Array(17).fill(11),
        trainLength: Array(17).fill(10),
      },
      researchProfile,
    );
  const fleetUnlocks = Math.max(0, 17 - fleetSlots),
    carUnlocks = Math.max(0, 10 - trainLength);
  const population = farmStats(
    { ...farm, numChickens: Math.max(current.population, current.capacity) },
    p,
  );
  const gussets = available.filter((a) => a.id === 8),
    bestGusset = gussets.sort(
      (a, b) =>
        farmFactors([b], farm.eggId === ENLIGHTENMENT_EGG).hab -
        farmFactors([a], farm.eggId === ENLIGHTENMENT_EGG).hab,
    )[0];
  let spaceGear = [...current.equipped];
  if (bestGusset) {
    const old = spaceGear.findIndex((a) => a.id === 8);
    if (old >= 0) spaceGear[old] = bestGusset;
    else if (spaceGear.length < p.slots) spaceGear.push(bestGusset);
    else {
      const replace = spaceGear.findLastIndex(
        (a) => !p.required || a.id !== 26,
      );
      if (replace >= 0) spaceGear[replace] = bestGusset;
    }
  }
  const spaceArtifacts = farmStats(farm, p, spaceGear),
    largerHabs = farmStats({ ...farm, habs: [18, 18, 18, 18] }, p);
  const maxed =
    !!artifacts &&
    !hasGain(artifacts.delivery, current.delivery) &&
    !hasGain(research.delivery, current.delivery) &&
    !hasGain(vehicles.delivery, current.delivery) &&
    !hasGain(futureFleet.delivery, current.delivery) &&
    !hasGain(population.delivery, current.delivery) &&
    !hasGain(spaceArtifacts.capacity, current.capacity) &&
    !hasGain(research.capacity, current.capacity) &&
    !hasGain(largerHabs.capacity, current.capacity);
  return {
    current,
    artifacts,
    research,
    remaining,
    vehicles,
    futureFleet,
    fleetUnlocks,
    carUnlocks,
    hyperloop,
    population,
    spaceArtifacts,
    largerHabs,
    bestGusset,
    maxed,
  };
}

// The light describes whether intervening can help delivery, not whether a
// bottleneck exists. Excess laying alone is normal on a fully optimized farm.
function productionStatus(advice, farm) {
  const unknown = {
    level: "unknown",
    label: "Status incomplete",
    action: "Refresh your farm to check for useful changes.",
  };
  if (!advice || !farm?.equipmentKnown) return unknown;
  if (
    farm.type === 3 &&
    (farm.rulesKnown === false || farm.teamKnown === false)
  )
    return {
      ...unknown,
      action:
        "Refresh contract rules and teammate bonuses to verify farm status.",
    };
  const c = advice.current;
  if (
    ![c.delivery, c.laying, c.shipping, c.capacity, c.population].every(
      Number.isFinite,
    )
  )
    return unknown;
  if (c.capacity === 0 && advice.largerHabs?.capacity > 0)
    return {
      level: "red",
      label: "Action needed",
      action: "Build habitats so your population can grow.",
    };
  const options = [
    ["artifacts", "Switch artifacts or stones", "artifacts", "Delivery set"],
    ["vehicles", "Upgrade vehicles or trains"],
    ["research", "Finish production research"],
    ["futureFleet", "Finish fleet research and upgrade trains"],
  ];
  const upgrade = options.find(([source]) =>
    hasGain(advice[source]?.delivery, c.delivery),
  );
  if (upgrade) {
    const [source, action, target, button] = upgrade;
    return {
      level: hasGain(c.laying, c.shipping) || c.full ? "red" : "yellow",
      label:
        hasGain(c.laying, c.shipping) || c.full
          ? "Action needed"
          : "Improvement available",
      action,
      source,
      delivery: advice[source].delivery,
      baseline: c.delivery,
      target,
      button,
    };
  }
  if (c.shipping === 0 && advice.vehicles?.shipping > 0)
    return {
      level: "red",
      label: "Action needed",
      action: "Add vehicles / trains so new eggs can be delivered.",
    };
  // More habitat space matters to production only if shipping has headroom.
  if (c.full && hasGain(c.shipping, c.laying)) {
    const space = [
      [
        "spaceArtifacts",
        "Equip a larger owned Gusset",
        "gusset",
        "View gusset",
      ],
      ["research", "Finish habitat research"],
      ["largerHabs", "Upgrade habitats"],
    ].find(([source]) => hasGain(advice[source]?.capacity, c.capacity));
    if (space) {
      const [source, action, target, button] = space;
      return {
        level: "red",
        label: "Action needed",
        action,
        source,
        capacity: advice[source].capacity,
        baseline: c.capacity,
        target,
        button,
      };
    }
  }
  if (!c.full && hasGain(advice.population?.delivery, c.delivery))
    return {
      level: c.growth > 0 ? "green" : "yellow",
      label: c.growth > 0 ? "Growing normally" : "Grow population",
      action:
        c.growth > 0 ? "Let your population grow" : "Grow your population",
      source: "population",
      delivery: advice.population.delivery,
      baseline: c.delivery,
      naturalGrowth: true,
      target: c.growth > 0 ? undefined : "growth",
      button: "Hatchery set",
    };
  return {
    level: "green",
    label: "Nothing to improve!",
    action: "",
  };
}

export { FLEET_RESEARCH, productionAdvice, productionStatus };
