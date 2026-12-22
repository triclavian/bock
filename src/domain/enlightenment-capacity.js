import { catalogMap } from "./catalog.js";
import { FARM_FACTS, farmFactors, farmStats, read } from "./farm.js";
import { tierUnlocks } from "./pov-shop.js";
import { HABS_PER_FARM } from "./shared.js";
import { newStones } from "./stone-setting.js";
import prices from "../data/enlightenment-prices.json" with { type: "json" };
import shop from "../data/pov-shop-facts.json" with { type: "json" };

const researchById = new Map(shop.research.map((row) => [row.id, row]));
const upgrades = FARM_FACTS.habResearch
  .map((r) => ({
    ...r,
    tier: researchById.get(r.id).tier,
  }))
  .sort((a, b) => a.tier - b.tier);
const habBonus = (gusset) => farmFactors(gusset ? [gusset] : [], true).hab;
const largestHab = prices.habs.length - 1;

function forecastGusset(profile, model, scenario) {
  if (scenario === "legendary") {
    const clarity = catalogMap.get("40:1:0");
    return {
      item: { ...catalogMap.get("8:3:3"), stones: [clarity, clarity, clarity] },
      hypothetical: true,
      added: [],
    };
  }
  const items = profile.items.filter(
    (a) => a.domain !== "virtue" && a.id === 8,
  );
  const equipped = items.find((a) => model.farm.equippedIds?.includes(a.uid));
  if (scenario === "equipped") return { item: equipped, added: [] };
  const reserved = model.totemSetting?.clarity.key;
  const free = (profile.stoneInventory || []).flatMap(
    ({ domain, key, free: count }) => {
      const stone = catalogMap.get(key);
      return domain === "normal" && stone?.id === 40
        ? Array(
            Math.min(
              3,
              Math.max(0, Math.floor(count) - Number(reserved === key)),
            ),
          ).fill(stone)
        : [];
    },
  );
  let best = { item: equipped, added: [] };
  for (const saved of items) {
    const clarity = [...saved.stones.filter((s) => s.id === 40), ...free]
      .sort((a, b) => b.delta - a.delta)
      .slice(0, saved.slots);
    const stones = [
      ...clarity,
      ...saved.stones.filter((s) => s.id !== 40),
    ].slice(0, saved.slots);
    const item = { ...saved, stones };
    const added = newStones(saved.stones, stones);
    if (
      habBonus(item) > habBonus(best.item) ||
      (best.item &&
        habBonus(item) === habBonus(best.item) &&
        added.length < best.added.length)
    )
      best = { item, added };
  }
  return best;
}

function habitatPaths(farm, quote) {
  const current = Array.from({ length: HABS_PER_FARM }, (_, i) => {
    const id = farm.habs?.[i];
    return Number.isInteger(id) && id >= 0 && id <= largestHab ? id : -1;
  }).sort((a, b) => a - b);
  const paths = [];
  function collect(next, index) {
    if (index === HABS_PER_FARM) {
      const slots = current.slice();
      const purchases = new Map();
      let price = 0;
      // Replace the largest habitats first to free up copies of smaller types.
      for (let i = slots.length - 1; i >= 0; i--) {
        const id = next[i];
        if (id === slots[i]) continue;
        price += quote(id, slots.filter((slot) => slot === id).length);
        slots[i] = id;
        purchases.set(id, (purchases.get(id) || 0) + 1);
      }
      paths.push({ habs: next, price, purchases });
      return;
    }
    const start = Math.max(current[index], next.at(-1) ?? -1);
    for (let id = start; id <= largestHab; id++)
      collect([...next, id], index + 1);
  }
  collect([], 0);
  return paths.sort((a, b) => a.price - b.price);
}

function researchBuyer(common, quote) {
  const initial = new Map(
    common.map(({ id, level }) => [id, Number(level) || 0]),
  );
  const cache = new Map();
  return function buyResearch(needs) {
    const key = needs.map(([r, n]) => r.id + ":" + n).join("|");
    if (cache.has(key)) return cache.get(key);
    const levels = new Map(initial);
    const bought = tierUnlocks.map(() => 0);
    const before = (tier) =>
      bought.slice(0, tier - 1).reduce((sum, n) => sum + n, 0);
    const get = (r) => levels.get(r.id) || 0;
    for (const r of shop.research) bought[r.tier - 1] += get(r);
    let price = 0,
      prerequisites = 0;
    function buy(r) {
      const from = get(r);
      price += quote(r.id, from);
      levels.set(r.id, from + 1);
      bought[r.tier - 1]++;
    }
    for (const [r, finish] of needs) {
      while (before(r.tier) < tierUnlocks[r.tier - 1]) {
        let lowest = null;
        let least = Infinity;
        for (const option of shop.research) {
          if (
            option.tier >= r.tier ||
            get(option) >= prices.research[option.id].length ||
            before(option.tier) < tierUnlocks[option.tier - 1]
          )
            continue;
          const next = quote(option.id, get(option));
          if (next < least) {
            lowest = option;
            least = next;
          }
        }
        if (!lowest) return { price: Infinity, prerequisites };
        buy(lowest);
        prerequisites++;
      }
      while (get(r) < finish) buy(r);
    }
    const result = { price, prerequisites };
    cache.set(key, result);
    return result;
  };
}

export function enlightenmentCapacity(
  model,
  profile,
  trophies,
  scenario = "owned",
) {
  const farm = model.farm;
  const gusset = forecastGusset(profile, model, scenario);
  const gear = gusset.item ? [gusset.item] : [];
  const common = read(farm, "commonResearch", "common_research", []);
  const level = (id) => Number(common.find((r) => r.id === id)?.level) || 0;
  const remaining = upgrades.filter((r) => r.maxLevel > level(r.id));
  const quoteResearch = researchBuyer(common, model.researchPrice);
  const paths = habitatPaths(farm, model.habPrice);
  const cap = farmStats(farm, profile, gear).capacity;
  const capacities = new Map();
  function capacity(habs, changes) {
    const key = changes.map(([r, n]) => r.id + ":" + n).join("|");
    if (!capacities.has(key)) {
      const levels = new Map(common.map((r) => [r.id, r.level]));
      for (const [r, n] of changes) levels.set(r.id, n);
      const commonResearch = [...levels].map(([id, n]) => ({ id, level: n }));
      const each = prices.habs.map(
        (_, id) =>
          farmStats({ ...farm, habs: [id], commonResearch }, profile, gear)
            .capacity,
      );
      capacities.set(key, each);
    }
    const each = capacities.get(key);
    return habs.reduce((sum, id) => sum + (each[id] || 0), 0);
  }
  const allResearch = remaining.map((r) => [r, r.maxLevel]);
  const plans = trophies.map(({ name, target }) => {
    if (cap >= target) return { name, target, room: true };
    let best = null;
    for (const path of paths) {
      if (best && path.price >= best.price) break;
      const { habs } = path;
      if (capacity(habs, allResearch) < target) continue;
      const accept = (needs) => {
        const research = quoteResearch(needs);
        const price = path.price + research.price;
        if (!Number.isFinite(price) || (best && price >= best.price)) return;
        best = {
          name,
          target,
          price,
          habPrice: path.price,
          researchPrice: research.price,
          prerequisites: research.prerequisites,
          habs: [...path.purchases].map(
            ([id, n]) => n + " × " + prices.habs[id].name,
          ),
          research: needs.map(([r, n]) => r.name + " " + n),
        };
      };
      if (capacity(habs, []) >= target) {
        accept([]);
        continue;
      }
      for (const [index, r] of remaining.entries()) {
        const sets = index ? [[], allResearch.slice(0, index)] : [[]];
        for (const prefix of sets) {
          const changes = (n) => [...prefix, [r, n]];
          if (capacity(habs, changes(r.maxLevel)) < target) continue;
          let low = level(r.id) + 1,
            high = r.maxLevel;
          while (low < high) {
            const mid = (low + high) >> 1;
            if (capacity(habs, changes(mid)) >= target) high = mid;
            else low = mid + 1;
          }
          accept(changes(low));
        }
      }
    }
    return best
      ? { ...best, minutes: model.wait(best.price) }
      : { name, target };
  });
  return {
    gusset,
    bonus: habBonus(gusset.item),
    capacity: cap,
    plans,
  };
}

// NAH requires the maximum possible capacity with this farm's PEGG bonus.
export function nahPlan(profile) {
  const gusset = catalogMap.get("8:3:3");
  const clarity = catalogMap.get("40:2:0");
  const maxResearch = FARM_FACTS.habResearch.reduce(
    (factor, r) => factor * (1 + r.maxLevel * r.perLevel),
    1,
  );
  const target = Math.round(
    HABS_PER_FARM *
      FARM_FACTS.habs[largestHab] *
      maxResearch *
      (profile.collectibles[6] || 1) *
      habBonus({ ...gusset, stones: Array(gusset.slots).fill(clarity) }),
  );
  const missing = [];
  if (!profile.items.some((a) => a.domain === "normal" && a.key === gusset.key))
    missing.push("T4L Gusset");
  const stock = profile.stoneInventory?.find(
    (s) => s.domain === "normal" && s.key === clarity.key,
  );
  const owned = stock ? stock.free + stock.slotted : 0;
  const need = gusset.slots - owned;
  if (need > 0)
    missing.push(
      need +
        (owned ? " more" : "") +
        " T4 Clarity " +
        (need === 1 ? "stone" : "stones"),
    );
  return { target, missing };
}
