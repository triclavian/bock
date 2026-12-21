import { COMPLETION_FACTS, shipStarProgress } from "./completion.js";
import { farmStats, farmFactors, read } from "./farm.js";
import { artifactClarity, applyEffect } from "./effects.js";
import { zeroGLevel } from "./mission-capacity.js";
import { earningsBonus, ENLIGHTENMENT_EGG } from "./shared.js";

import { gearCode, catalogMap } from "./catalog.js";

// For housing, plan around the strongest owned socketable Gusset. Other
// Gussets cannot be equipped alongside it, so show any required transfers.
function planGusset(normal, free) {
  const owned = normal.filter((a) => a.id === 8 && a.slots);
  const best = owned.sort(
    (a, b) =>
      b.delta * b.slots - a.delta * a.slots ||
      artifactClarity(b) - artifactClarity(a) ||
      a.stones.length - b.stones.length,
  )[0];
  if (!best) return;
  // Prefer already fitted, then loose stones on ties. No other artifact
  // family contributes, and the winning loose stones come off the pool.
  const options = [];
  for (const a of owned) {
    for (const stone of a.stones)
      if (stone.id === 40)
        options.push({ stone, source: a === best ? "fitted" : "moved" });
  }
  for (const stone of free.slice(0, best.slots))
    options.push({ stone, source: "loose" });
  const priority = { fitted: 0, loose: 1, moved: 2 };
  const selected = options
    .sort(
      (a, b) =>
        b.stone.delta - a.stone.delta ||
        priority[a.source] - priority[b.source],
    )
    .slice(0, best.slots);
  const count = (source) => selected.filter((s) => s.source === source).length;
  const added = count("loose"),
    moved = count("moved");
  free.splice(0, added);
  return {
    code: gearCode(best),
    clarity: selected.reduce((sum, s) => sum + s.stone.delta, 0),
    stones: selected.map((s) => gearCode(s.stone)),
    added,
    moved,
    replaced: Math.max(0, best.stones.length + added + moved - best.slots),
  };
}

// For the other artifacts, use only their own stones and unallocated loose Clarity.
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
  function candidate(key, id) {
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
      const added = item.stones.length - a.stones.length;
      if (value > score || (best && value === score && added < best.added)) {
        best = { key, item, clarity, added, value };
        score = value;
      }
    }
    return best;
  }
  function equip(choice) {
    if (!choice) return;
    const { key, item, clarity, added } = choice;
    free.splice(0, added);
    gear[key] = { code: gearCode(item), clarity, added };
    return item;
  }
  const gusset = planGusset(normal, free);
  if (gusset) gear.endGusset = gusset;
  let growth;
  if (p.slots === 2) {
    // Reserve stones only after choosing an earner. Re-evaluate the next
    // slot against the remaining inventory. Cube and Chalice are swaps.
    const families = [
      ["light", 5],
      ["totem", 0],
      ["necklace", 6],
    ];
    const earners = [];
    for (let slot = 0; slot < 2; slot++) {
      const best = families
        .filter(([key]) => !gear[key])
        .map(([key, id]) => candidate(key, id))
        .filter(Boolean)
        .sort((a, b) => b.value - a.value || a.added - b.added)[0];
      if (!best) break;
      earners.push(equip(best));
    }
    equip(candidate("cube", 23));
    const chalice = equip(candidate("chalice", 9));
    growth = chalice ? [chalice, ...earners.slice(0, 1)] : earners;
  } else {
    growth = [
      equip(candidate("light", 5)),
      equip(candidate("totem", 0)),
      equip(candidate("chalice", 9)),
      equip(candidate("necklace", 6)),
    ];
    equip(candidate("cube", 23));
  }
  const life = farmFactors(
    growth.filter(Boolean).map((a) => ({ ...a, delta: 0 })),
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
