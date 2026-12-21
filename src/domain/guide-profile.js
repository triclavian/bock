import { COMPLETION_FACTS, shipStarProgress } from "./completion.js";
import { farmStats, farmFactors, read } from "./farm.js";
import { artifactClarity, applyEffect } from "./effects.js";
import { zeroGLevel } from "./mission-capacity.js";
import { earningsBonus, ENLIGHTENMENT_EGG } from "./shared.js";

import { gearCode, catalogMap } from "./catalog.js";

// Prefer ready-to-use gear. Fill empty sockets with loose Clarity only, never
// borrowing stones from another item or from the separate Virtue inventory.
function guideGear(p) {
  const free = p.stoneInventory
    .flatMap(({ key, domain, free: count }) => {
      const stone = catalogMap.get(key);
      return domain === "normal" && stone?.id === 40
        ? Array(Math.min(12, Math.floor(count))).fill(stone)
        : [];
    })
    .sort((a, b) => b.delta - a.delta);
  const normal = p.items.filter((a) => a.domain === "normal");
  const gear = {};
  const selected = [];
  for (const [key, id] of [
    ["light", 5],
    ["endGusset", 8],
    ["totem", 0],
    ["chalice", 9],
    ["necklace", 6],
    ["cube", 23],
  ]) {
    let best = null,
      score = 0;
    for (const a of normal) {
      if (a.id !== id) continue;
      const item =
        id === 5
          ? a
          : {
              ...a,
              stones: [
                ...a.stones,
                ...free.slice(0, Math.max(0, a.slots - a.stones.length)),
              ],
            };
      const clarity = artifactClarity(item);
      const effects = { egg: 1, away: 1, hab: 1, hatch: 1, cost: 1 };
      applyEffect(effects, item, clarity);
      const value =
        id === 5
          ? a.delta
          : (effects.egg * effects.away * effects.hab * effects.hatch) /
              effects.cost -
            1;
      if (value > score) {
        best = { item, clarity, added: item.stones.length - a.stones.length };
        score = value;
      }
    }
    if (best) {
      free.splice(0, best.added);
      selected.push(best.item);
      gear[key] = {
        code: gearCode(best.item),
        clarity: best.clarity,
        added: best.added,
      };
    }
  }
  // Light, Totem, Necklace and Chalice are the planned away set. For Standard
  // use the two strongest earners and account for the smaller offline payout.
  const earners = selected.filter((a) => [0, 5, 6, 9].includes(a.id));
  if (p.slots === 2) {
    earners.sort(
      (a, b) => b.delta * artifactClarity(b) - a.delta * artifactClarity(a),
    );
    for (const a of earners.splice(2))
      delete gear[
        { 0: "totem", 5: "light", 6: "necklace", 9: "chalice" }[a.id]
      ];
  }
  const life = farmFactors(
    earners.map((a) => ({ ...a, delta: 0 })),
    true,
  ).hatch;
  return { gear, lifePct: Math.round((life - 1) * 10000) / 100 };
}

// Only the inputs used by interactive guides cross the wire.
export function guideProfile(p) {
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
  return {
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
    },
    ...guideGear(p),
    buffs: p.collectibles,
    epicHatch: epic.epic_internal_incubators ?? 0,
    calm: epic.int_hatch_calm ?? 0,
    lab: epic.cheaper_research ?? 0,
    layingLevel: epic.epic_egg_laying ?? 0,
    active: farm
      ? {
          population: stats.population,
          cash: stats.cash,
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
