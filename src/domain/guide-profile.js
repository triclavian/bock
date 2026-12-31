import { COMPLETION_FACTS, shipStarProgress } from "./completion.js";
import { farmStats, farmFactors, read, numeric } from "./farm.js";
import { artifactClarity, applyEffect } from "./effects.js";
import { zeroGLevel } from "./mission-capacity.js";
import { earningsBonus, ENLIGHTENMENT_EGG } from "./shared.js";
import { gearCode, catalogMap } from "./catalog.js";
import { povIncome } from "./pov-income.js";
import { isPov, povGrowthSinceSave } from "./pov.js";
import { newStones } from "./stone-setting.js";

// Plan one socket layout for the whole run, including the Cube and Gusset
// swaps. Scoring depends on what the farm owns, never on where stones sit.
function guideGear(p) {
  const normal = p.items.filter((a) => a.domain === "normal");
  const stock = (p.stoneInventory ?? []).filter(
    (row) => row.domain === "normal",
  );
  function pool(id, limit) {
    return stock
      .flatMap(({ key, free, slotted }) => {
        const stone = catalogMap.get(key);
        return stone?.id === id
          ? Array(Math.min(limit, Math.floor(free + slotted))).fill(stone)
          : [];
      })
      .sort((a, b) => b.delta - a.delta);
  }
  // Five Clarity hosts and up to four growth artifacts, three sockets each.
  const clarity = pool(40, 15),
    life = pool(38, 12);
  // A T2E Gusset can beat a T3R with two stones, but loses with only one.
  const potential = (a) =>
    a.delta * clarity.slice(0, a.slots).reduce((n, s) => n + s.delta, 0);
  const plan = {};
  const variants = new Map();
  for (const [key, id] of Object.entries({
    light: 5,
    endGusset: 8,
    totem: 0,
    cube: 23,
    necklace: 6,
    chalice: 9,
  })) {
    const choices = normal
      .filter((a) => a.id === id && (id === 5 || a.slots))
      .sort(
        (a, b) =>
          (id === 8 ? potential(b) - potential(a) : 0) ||
          b.tier - a.tier ||
          b.rarity - a.rarity,
      );
    if (choices.length) {
      variants.set(id, choices);
      plan[key] = { ...choices[0], stones: [] };
    }
  }

  const { endGusset, light, totem, cube, necklace, chalice } = plan;
  if (endGusset)
    endGusset.stones = takeHousingStones(clarity, endGusset, p.collectibles[6]);

  // A lower tier can win with an extra socket (e.g. T3E vs T4R Necklace).
  // Compare only stones still available after higher-priority allocations.
  function fit(host, stones) {
    const item = variants.get(host.id).find((a) => a.slots >= stones.length);
    return item && { ...item, stones };
  }

  // Give each useful family a working socket before overclocking any of
  // them. With a Standard Permit the third earner stays on the bench.
  const strength = (a) => a.delta * artifactClarity(a);
  const rank = (a, b) => strength(b) - strength(a);
  const earners = [light, totem, necklace].filter(Boolean);
  const hosts = [totem, cube, necklace, chalice].filter(Boolean);
  for (const a of hosts) {
    if (!clarity.length) break;
    if (a === necklace && earners.length > p.slots) {
      // Only spend stones here if the Necklace can actually replace an earner.
      const weakest = Math.min(strength(light), strength(totem));
      for (let n = 1; n <= clarity.length; n++) {
        const option = fit(a, clarity.slice(0, n));
        if (!option) break;
        if (strength(option) > weakest) {
          Object.assign(a, option);
          clarity.splice(0, n);
          break;
        }
      }
    } else a.stones.push(clarity.shift());
  }
  // Allocate spare Clarity to the biggest relative improvement. A Cube
  // discount improves buying power by the reciprocal of the cost factor.
  function power(a) {
    const f = { egg: 1, away: 1, hatch: 1, cost: 1 };
    applyEffect(f, a, artifactClarity(a));
    return (f.egg * f.away * f.hatch) / f.cost;
  }
  for (const stone of clarity) {
    let best,
      gain = 1;
    for (const host of hosts) {
      if (!host.stones.length) continue;
      const option = fit(host, [...host.stones, stone]);
      if (!option) continue;
      const ratio = power(option) / power(host);
      if (ratio > gain) {
        best = { host, option };
        gain = ratio;
      }
    }
    if (!best) break;
    Object.assign(best.host, best.option);
  }
  earners.sort(rank);
  const growth = (
    chalice?.stones.length ? [chalice, ...earners] : earners
  ).slice(0, p.slots);
  for (const host of growth.sort(
    (a, b) => artifactClarity(b) - artifactClarity(a),
  )) {
    if (artifactClarity(host))
      host.stones.push(...life.splice(0, host.slots - host.stones.length));
  }
  const hatch = farmFactors(
    growth.map((a) => ({ ...a, delta: 0 })),
    true,
  ).hatch;

  return {
    gear: describeSockets(plan, normal, stock),
    lifePct: Math.round((hatch - 1) * 10000) / 100,
  };
}

// Prefer a matching duplicate, then loose stones, then transfers.
// Only projected tiers and counts go to the guides.
function describeSockets(plan, normal, stock) {
  const loose = new Map(stock.map((row) => [row.key, Math.floor(row.free)]));
  const gear = {};
  for (const [key, host] of Object.entries(plan)) {
    let missing;
    for (const original of normal) {
      if (original.key !== host.key) continue;
      const changes = newStones(original.stones, host.stones);
      if (!missing || changes.length < missing.length) missing = changes;
      if (!missing.length) break;
    }
    let added = 0,
      moved = 0,
      lifeAdded = 0,
      lifeMoved = 0;
    for (const stone of missing) {
      const left = loose.get(stone.key);
      if (left) loose.set(stone.key, left - 1);
      if (stone.id === 38) {
        if (left) lifeAdded++;
        else lifeMoved++;
      } else if (left) added++;
      else moved++;
    }
    gear[key] = {
      code: gearCode(host),
      clarity: artifactClarity(host),
      stones: host.stones.filter((s) => s.id === 40).map(gearCode),
      life: host.stones.filter((s) => s.id === 38).map(gearCode),
      added,
      moved,
      lifeAdded,
      lifeMoved,
    };
  }
  return gear;
}

// Keep rare stones available for earnings and growth when a weaker mix
// already fits 10B. At most three sockets and three tiers need comparing.
function takeHousingStones(pool, host, pegg) {
  const fits = (total) => 7.56 * (1 + host.delta * total) * pegg >= 10;
  let best = pool.slice(0, host.slots);
  const total = (stones) => stones.reduce((sum, s) => sum + s.delta, 0);
  if (fits(total(best))) {
    function search(start, chosen) {
      if (fits(total(chosen))) {
        if (
          total(chosen) < total(best) ||
          (total(chosen) === total(best) && chosen.length > best.length)
        )
          best = chosen;
        return;
      }
      if (chosen.length === host.slots) return;
      for (let i = start; i < pool.length; i++) {
        if (i > start && pool[i] === pool[i - 1]) continue;
        search(i + 1, [...chosen, pool[i]]);
      }
    }
    search(0, []);
  }
  for (const stone of best) pool.splice(pool.indexOf(stone), 1);
  return best;
}

// Whitelist the build inputs needed to price upgrades. Equipment travels as
// catalog keys, without save-specific identifiers or the full farm record.
function currentAscension(p, now) {
  const farm = p.farms.find(isPov);
  if (!farm || !p.virtue || farm.snapshotOnly) return null;
  const { creditedAge, siloMinutes, sinceSave, nowFarm } = povGrowthSinceSave(
    farm,
    p,
    now,
  );
  if (!siloMinutes) return null;
  const model = povIncome(farm, p);
  const busy = p.shipFlights.filter(
    (f) =>
      f.virtue && !f.returned && (f.returnsAt == null || f.returnsAt > now),
  );
  return {
    egg: "CIHRK"[farm.eggId - 50],
    offlineEggs: sinceSave.eggs,
    slots: Math.max(0, 3 - busy.length),
    // Unknown return times keep their slots occupied.
    slotReturns: busy
      .filter((f) => f.returnsAt != null)
      .map((f) => (f.returnsAt - now) / 86400),
    capacity:
      p.fuelTanks.virtue?.capacity ?? p.fuelTanks.normal?.capacity ?? null,
    equipment: model.stats.equipped.map((a) => [
      a.key,
      ...a.stones.map((s) => s.key),
    ]),
    build: {
      eggId: farm.eggId,
      habs: farm.habs ?? [],
      vehicles: farm.vehicles ?? [],
      trainLength: read(farm, "trainLength", "train_length", []),
      silosOwned: read(farm, "silosOwned", "silos_owned", 0),
      commonResearch: read(farm, "commonResearch", "common_research", []).map(
        ({ id, level }) => ({ id, level }),
      ),
      numChickens: nowFarm.numChickens,
      habPopulation: nowFarm.habPopulation,
      cashEarned: model.stats.cash + model.income(creditedAge, "closed"),
    },
  };
}

// Only the inputs used by interactive guides cross the wire.
export function guideProfile(p, now = Date.now() / 1000) {
  const epic = Object.fromEntries(p.epic.map((r) => [r.id, Number(r.level)]));
  const farm = p.farms.find(
    (f) => f.type === 2 && f.eggId === ENLIGHTENMENT_EGG,
  );
  const stats = farm && farmStats(farm, p, []);
  const stars = {};
  for (const saved of p.shipProgress || []) {
    const ship = COMPLETION_FACTS.ships.find((s) => s.id === saved.ship);
    if (ship) stars[ship.id] = shipStarProgress(ship, saved).stars;
    else if (saved.ship === 0) stars[0] = 0;
  }
  const ship = Math.max(-1, ...Object.keys(stars).map(Number));
  const virtueDelivered = read(p.virtue, "eggsDelivered", "eggs_delivered", []);
  const virtueEarned = read(p.virtue, "eovEarned", "eov_earned", []);
  const virtueInventory = {};
  for (const row of p.stoneInventory ?? []) {
    if (row.domain !== "virtue") continue;
    const qty = Math.floor((row.free || 0) + (row.slotted || 0));
    if (qty > 0) virtueInventory[row.key] = qty;
  }
  const craftCounts = {};
  for (const [key, count] of Object.entries(p.craftCounts || {})) {
    if (count > 0) craftCounts[key] = count;
  }
  const virtueFuels = p.fuelTanks.virtue?.fuels || [];
  const virtueFuel = (eggId) =>
    Math.max(0, numeric(virtueFuels.find((f) => f.egg === eggId)?.amount));
  return {
    name: p.name && p.name !== "Your farm" ? p.name : "",
    pe: p.pe,
    se: p.se,
    te: p.te,
    eb: earningsBonus(p),
    permit: p.slots === 2 ? "standard" : "pro",
    epicDone: COMPLETION_FACTS.epic
      .filter((r) => epic[r.id] >= r.max)
      .map((r) => r.id),
    tank: p.fuelTanks.normal?.capacity ?? null,
    loot: {
      ship: ship < 0 ? null : ship,
      stars,
      research: zeroGLevel({ epicResearch: p.epic }),
      ftl: Math.min(60, Math.max(0, Math.trunc(epic.afx_mission_time || 0))),
    },
    pov: {
      current: currentAscension(p, now),
      delivered: {
        C: Math.max(0, numeric(virtueDelivered[0])),
        I: Math.max(0, numeric(virtueDelivered[1])),
        H: Math.max(0, numeric(virtueDelivered[2])),
        R: Math.max(0, numeric(virtueDelivered[3])),
        K: Math.max(0, numeric(virtueDelivered[4])),
      },
      earned: [0, 1, 2, 3, 4].map((i) => Math.max(0, numeric(virtueEarned[i]))),
      shifts: Math.max(
        0,
        Math.floor(numeric(read(p.virtue, "shiftCount", "shift_count", 0))),
      ),
      tankFuels: {
        C: virtueFuel(50),
        I: virtueFuel(51),
        H: virtueFuel(52),
        R: virtueFuel(53),
        K: virtueFuel(54),
      },
      inventory: virtueInventory,
      epic,
      hyperloop: Boolean(p.hyperloop),
      craftLevel: p.craftingLevel ?? 1,
      craftCounts,
      gold: Math.max(0, numeric(p.gold)),
    },
    ...guideGear(p),
    buffs: p.collectibles,
    epicHatch: epic.epic_internal_incubators ?? 0,
    calm: epic.int_hatch_calm ?? 0,
    contractors: epic.cheaper_contractors ?? 0,
    lab: epic.cheaper_research ?? 0,
    layingLevel: epic.epic_egg_laying ?? 0,
    active: farm
      ? {
          population: stats.population,
          cash: stats.cash,
          universes: (farm.habs ?? []).filter((id) => id === 18).length,
          levels: Object.fromEntries(
            read(farm, "commonResearch", "common_research", []).map((r) => [
              r.id,
              r.level,
            ]),
          ),
        }
      : null,
  };
}
