import facts from "../data/pov-shop-facts.json" with { type: "json" };
import { FLEET_RESEARCH } from "./advice.js";
import { farmStats, read } from "./farm.js";
import { FUEL_SHIPS, voyageSeconds } from "./fuel-planner.js";

export const POV_ACTIONS = {
  50: {
    shop: "Common research",
    sale: "70% research sale",
    saleLabel: "Research sale",
    discount: 0.3,
  },
  51: {
    shop: "Habitats",
    sale: "80% habitat sale",
    saleLabel: "Hab sale",
    discount: 0.2,
  },
  52: {
    shop: "Ship launch budgets",
  },
  53: { shop: "Silos" },
  54: {
    shop: "Vehicles and train cars",
    sale: "75% vehicle sale",
    saleLabel: "Vehicle sale",
    discount: 0.25,
  },
};
export const tierUnlocks = [
  0, 30, 80, 160, 280, 400, 520, 650, 800, 980, 1185, 1390, 1655,
];
const carPrices = [
  0, 1.13231e26, 6.86482e26, 2.518e27, 6.96e27, 1.6056e28, 3.2636e28, 6.0422e28,
  1.042e29, 1.69709e29,
];

export function shopTargets(farm, p, model, sale = false, quantity = 1) {
  const { level, stats } = model;
  const discount = sale ? POV_ACTIONS[farm.eggId].discount || 1 : 1;
  const priceFactor = (epic, dim) =>
    (1 - 0.05 * level(epic)) * (p.collectibles?.[dim] || 1) * discount;
  switch (farm.eggId) {
    case 50: {
      const bought = tierUnlocks.map(() => 0);
      for (const r of facts.research) bought[r.tier - 1] += level(r.id);
      const mult = priceFactor("cheaper_research", 9) * model.gear.cost;
      return facts.research
        .filter(
          (r) =>
            level(r.id) < r.prices.length &&
            bought.slice(0, r.tier - 1).reduce((n, x) => n + x, 0) >=
              tierUnlocks[r.tier - 1],
        )
        .map((r) => {
          const start = level(r.id);
          const prices = r.prices.slice(start, start + quantity);
          return {
            id: r.id,
            effect: r.effect,
            tier: r.tier,
            name: r.name,
            count: prices.length,
            detail:
              "Tier " +
              r.tier +
              " · to level " +
              (start + prices.length) +
              " of " +
              r.prices.length +
              " · " +
              r.effect,
            price: prices.reduce(
              (sum, price) => sum + Math.ceil(price * mult),
              0,
            ),
          };
        });
    }
    case 51: {
      const slots = Array.from(
        { length: 4 },
        (_, i) => farm.habs?.[i] ?? -1,
      ).map((h) => (Number.isInteger(h) && h >= 0 && h < 19 ? h : -1));
      const lowest = Math.min(...slots);
      return facts.habs.flatMap((h, id) => {
        if (id <= lowest) return [];
        const next = slots.slice();
        const order = slots
          .map((value, index) => ({ value, index }))
          .filter((x) => x.value < id)
          .sort((a, b) => a.value - b.value)
          .slice(0, quantity);
        const owned = slots.filter((x) => x === id).length;
        let price = 0;
        order.forEach(({ index }, i) => {
          next[index] = id;
          price += Math.floor(
            h.prices[owned + i] * priceFactor("cheaper_contractors", 8),
          );
        });
        return [
          {
            name: h.name,
            slot: order[0].index + 1,
            habs: next,
            count: order.length,
            capacity:
              farmStats({ ...farm, habs: next }, p).capacity - stats.capacity,
            price,
          },
        ];
      });
    }
    case 52:
      return FUEL_SHIPS.map((ship) => {
        const mission =
          ship.durations.find((d) => d.id === "short") || ship.durations[0];
        const tank = p.fuelTanks?.virtue;
        const missing = mission.virtue
          .map((f) => ({
            egg: f.egg,
            amount: Math.max(
              0,
              f.amount -
                (tank?.fuels.find((x) => x.egg === f.egg)?.amount || 0),
            ),
          }))
          .filter((f) => f.amount > 0);
        return {
          name: ship.name,
          fuelNeeded: tank ? missing : [],
          price: facts.shipPrices[ship.id],
          voyage:
            voyageSeconds(ship.id, mission.id, level("afx_mission_time")) / 60,
          detail:
            mission.name +
            " voyage · " +
            (!tank
              ? "Check fuel"
              : missing.length
                ? "Needs fuel"
                : "Fuel in tank"),
        };
      });
    case 53: {
      const owned = read(farm, "silosOwned", "silos_owned", 0),
        limit = p.slots === 2 ? 2 : 10;
      let price = 0;
      return Array.from({ length: Math.max(0, limit - owned) }, (_, i) => {
        const n = owned + i;
        price += n === 0 ? 0 : 1e8 * n ** (3 * n + 15);
        return {
          name: "Silo " + (n + 1),
          silosOwned: n + 1,
          minutes: (n + 1) * (60 + 6 * level("silo_capacity")),
          price,
        };
      });
    }
    case 54: {
      const fleet = (farm.vehicles || []).filter(
        (v) => Number.isInteger(v) && v >= 0 && v <= 11,
      );
      const slots = Math.max(
        fleet.length,
        4 +
          Object.entries(FLEET_RESEARCH).reduce(
            (n, [id, max]) => n + Math.min(max, level(id)),
            0,
          ),
      );
      const lowest = fleet.length < slots ? -1 : Math.min(...fleet);
      const mult = priceFactor("bust_unions", 7);
      const trains = read(farm, "trainLength", "train_length", []);
      const ids = Array.from(
        { length: slots },
        (_, i) => farm.vehicles?.[i] ?? -1,
      );
      const lengths = Array.from({ length: slots }, (_, i) => trains[i] || 1);
      function shippingGain(idList, carList) {
        return (
          (farmStats({ ...farm, vehicles: idList, trainLength: carList }, p)
            .shipping -
            stats.shipping) *
          60
        );
      }
      const vehicles = facts.vehicles.flatMap((v, id) => {
        if (id <= lowest || (id === 11 && !p.hyperloop && !fleet.includes(11)))
          return [];
        const next = ids.slice(),
          cars = lengths.slice();
        const eligible = ids
          .map((value, index) => ({
            value: value >= 0 && value <= 11 ? value : -1,
            index,
          }))
          .filter((x) => x.value < id)
          .sort((a, b) => a.value - b.value)
          .slice(0, quantity);
        const owned = fleet.filter((x) => x === id).length;
        let price = 0;
        eligible.forEach(({ index }, i) => {
          next[index] = id;
          cars[index] = 1;
          price += Math.floor(v.prices[owned + i] * mult);
        });
        return [
          {
            vehicleId: id,
            fleet: next,
            lengths: cars,
            name: v.name,
            count: eligible.length,
            detail: "",
            shipping: shippingGain(next, cars),
            price,
          },
        ];
      });
      const limit = 5 + Math.min(5, level("micro_coupling"));
      const cars = lengths.slice();
      let carCost = 0,
        added = 0;
      while (added < quantity) {
        const smallest = Math.min(
          ...cars.filter((n, i) => ids[i] === 11 && n < limit),
        );
        if (!Number.isFinite(smallest)) break;
        const i = cars.findIndex(
          (n, slot) => ids[slot] === 11 && n === smallest,
        );
        carCost += Math.floor(carPrices[smallest] * mult);
        cars[i]++;
        added++;
      }
      if (added)
        vehicles.push({
          name: "Hyperloop train cars",
          lengths: cars,
          count: added,
          detail: "Add cars to your shortest trains first",
          shipping: shippingGain(ids, cars),
          price: carCost,
        });
      return vehicles;
    }
    default:
      return [];
  }
}

// Price the smallest qualifying batch of each vehicle, including cars on new trains.
function fleetForTarget(farm, profile, model, needed, sale) {
  const options = [];
  const atCount = new Map();
  const rows = (n) => {
    if (!atCount.has(n))
      atCount.set(n, shopTargets(farm, profile, model, sale, n));
    return atCount.get(n);
  };
  for (const item of rows(Infinity)) {
    if (item.shipping < needed) continue;
    let low = 1,
      high = item.count;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      const row = rows(mid).find((r) => r.name === item.name);
      if (row.shipping >= needed) high = mid;
      else low = mid + 1;
    }
    const row = rows(low).find((r) => r.name === item.name);
    options.push({
      price: row.price,
      gain: row.shipping,
      items: [{ name: row.name, count: row.count }],
    });
  }
  // Buy the higher tier for the weakest n slots first. The difference
  // between two lower-tier batches gives its gain on the next k slots.
  const tiers = rows(Infinity).filter((t) => t.vehicleId != null);
  const batch = (id, n) => rows(n).find((t) => t.vehicleId === id);
  for (const high of tiers) {
    if (high.shipping < needed) continue;
    for (let n = 1; n < high.count; n++) {
      const first = batch(high.vehicleId, n);
      if (first.shipping >= needed) break;
      for (const low of tiers) {
        if (low.vehicleId >= high.vehicleId || low.count <= n) continue;
        const skipped = batch(low.vehicleId, n).shipping;
        const gain = (k) =>
          first.shipping + (batch(low.vehicleId, n + k).shipping - skipped);
        let left = 1,
          right = low.count - n;
        if (gain(right) < needed) continue;
        while (left < right) {
          const mid = Math.floor((left + right) / 2);
          if (gain(mid) >= needed) right = mid;
          else left = mid + 1;
        }
        const second = batch(low.vehicleId, left);
        options.push({
          price: first.price + second.price,
          gain: gain(left),
          items: [
            { name: first.name, count: n },
            { name: second.name, count: left },
          ],
        });
      }
    }
  }
  const train = rows(Infinity).find((t) => t.vehicleId === 11);
  for (let n = 1; n <= (train?.count || 0); n++) {
    const t = rows(n).find((r) => r.vehicleId === 11);
    if (t.shipping >= needed) break;
    const updated = { ...farm, vehicles: t.fleet, trainLength: t.lengths };
    const stats = farmStats(updated, profile);
    const carRow = (qty) =>
      shopTargets(updated, profile, { ...model, stats }, sale, qty).find(
        (r) => r.vehicleId == null,
      );
    const max = carRow(Infinity);
    if (!max || t.shipping + max.shipping < needed) continue;
    const cars = carRow(
      Math.max(
        1,
        Math.ceil(((needed - t.shipping) * max.count) / max.shipping - 1e-10),
      ),
    );
    if (t.shipping + cars.shipping >= needed)
      options.push({
        price: t.price + cars.price,
        gain: t.shipping + cars.shipping,
        items: [
          { name: t.name, count: n },
          { name: "cars", count: cars.count },
        ],
      });
  }
  return options.sort((a, b) => a.price - b.price)[0];
}

function researchForTarget(farm, profile, model, target, sale) {
  const levels = new Map(
    read(farm, "commonResearch", "common_research", []).map((r) => [
      r.id,
      Number(r.level),
    ]),
  );
  const items = new Map();
  let price = 0;
  let shipping = model.stats.shipping;
  while (shipping < target) {
    const level = (id) => levels.get(id) ?? model.level(id);
    const choices = shopTargets(
      farm,
      profile,
      { ...model, level },
      sale,
    ).filter((t) => t.effect === "Shipping capacity");
    let best;
    for (const t of choices) {
      const commonResearch = [...levels]
        .filter(([id]) => id !== t.id)
        .map(([id, value]) => ({ id, level: value }));
      commonResearch.push({ id: t.id, level: level(t.id) + 1 });
      const next = farmStats({ ...farm, commonResearch }, profile).shipping;
      if (next <= shipping) continue;
      const cost = t.price / Math.min(next - shipping, target - shipping);
      if (!best || cost < best.cost) best = { ...t, cost, next };
    }
    if (!best) return null;
    const value = level(best.id) + 1;
    levels.set(best.id, value);
    items.set(best.id, { name: best.name, level: value });
    price += best.price;
    shipping = best.next;
  }
  return { price, items: [...items.values()] };
}

export function shippingGoal(farm, profile, model, sale = false) {
  const { capacity, layingPerChicken, shipping } = model.stats;
  const target = capacity * layingPerChicken;
  const gap = Math.max(0, target - shipping);
  if (!gap) return { target, gap };
  if (farm.eggId === 54)
    return {
      target,
      gap,
      fleet: fleetForTarget(farm, profile, model, gap * 60, sale),
    };
  if (farm.eggId === 50)
    return {
      target,
      gap,
      research: researchForTarget(farm, profile, model, target, sale),
    };
  return { target, gap };
}
