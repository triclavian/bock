import { voyageSeconds } from "./fuel-planner.js";
import { normalMissionCapacity } from "./mission-capacity.js";

export const DEFAULT_CONSTANTS = {
  c0: 0.145,
  fp: 0.805,
  mT1: 1.94,
  arQ: 0.045,
  r2b: 0.94,
  r3b: 0.92,
  tMT1: 2.02,
  tArQ: 0.02,
  tR2b: 0.97,
  tR3b: 0.95,
};

export function qualityKernel(q, minQ, qEff, maxQ, c0, fp, beta) {
  if (q < minQ || q >= maxQ) return [0, 0];
  if (q <= qEff) {
    const left = qEff - minQ;
    if (left <= 1e-6) return [1, 0];
    const u = (q - minQ) / (fp * left);
    return [u >= 1 ? 1 : c0 + (1 - c0) * u, 0];
  }
  const right = maxQ - qEff;
  if (right <= 1e-6) return [0, 1];
  const u = Math.max(0, (maxQ - q) / right);
  return [u ** Math.max(0.5, beta), 1 - u];
}

export function untargetedItemRate(
  constants,
  voyage,
  stars,
  artifact,
  tier,
  rarity,
) {
  const item = artifact.tiers[tier - 1];
  if (!item?.drops || !voyage.u) return 0;
  const rIdx = item.rarities.indexOf(rarity);
  if (rIdx < 0) return 0;
  const maxQ =
    Math.round(100 * (voyage.maxQuality + stars * voyage.levelQualityBump)) /
    100;
  const q = item.quality;
  if (q < voyage.minQuality || q > maxQ) return 0;
  const qEff = voyage.quality + 0.2 * stars * voyage.levelQualityBump;
  const [s0, s1, b0, b1, ac0, ac1, ar0, ar1, wIng, wStone = 1, wFrag = 1] =
    voyage.u;
  const [k, ur] = qualityKernel(
    q,
    voyage.minQuality,
    qEff,
    maxQ,
    constants.c0,
    constants.fp,
    b0 + b1 * stars,
  );
  if (k <= 0) return 0;
  const om0 = item.odds[0];
  const omr = item.odds[rIdx];
  const ac = ac0 + ac1 * stars;
  const ar = ar0 + ar1 * stars + constants.arQ * ur;
  let w = Math.exp(s0 + s1 * stars) * k * om0 ** ac * (omr / om0) ** ar;
  if (rarity === 2) w *= constants.r2b;
  else if (rarity === 3) w *= constants.r3b;
  if (artifact.material) w *= wIng;
  else if (artifact.stone) w *= tier === 1 ? wFrag : wStone;
  else if (tier === 1 && q < qEff) w *= constants.mT1;
  return Math.min(1, w / voyage.z[stars]);
}

export function targetedItemRate(
  constants,
  voyage,
  stars,
  artifact,
  tier,
  rarity,
) {
  const item = artifact.tiers[tier - 1];
  if (!item?.drops || !voyage.t) return 0;
  if (!item.rarities.includes(rarity)) return 0;
  const maxQ =
    Math.round(100 * (voyage.maxQuality + stars * voyage.levelQualityBump)) /
    100;
  if (item.quality > maxQ) return 0;
  const [
    z0,
    z1,
    dq,
    dmaxFrac,
    delta,
    b0,
    b1,
    ac0,
    ac1,
    ar0,
    ar1,
    wIng,
    wStone = 1,
    wFrag = 1,
  ] = voyage.t;
  const qEffT = voyage.quality + 0.2 * stars * voyage.levelQualityBump - dq;
  const maxQT = Math.max(qEffT + 0.3, maxQ * (1 - dmaxFrac));
  // Fragments (T1) and stones (T2-T4) have separate in-game target pools.
  const startTi = artifact.stone && tier > 1 ? 1 : 0;
  const endTi = artifact.stone && tier === 1 ? 1 : artifact.tiers.length;
  const minQT = artifact.tiers[startTi].quality - delta;
  const beta = b0 + b1 * stars;
  const ac = ac0 + ac1 * stars;
  let famSum = 0;
  let selfW = 0;
  for (let ti = startTi; ti < endTi; ti++) {
    const t = artifact.tiers[ti];
    if (!t.drops || t.quality > maxQ) continue;
    const [k, ur] = qualityKernel(
      t.quality,
      minQT,
      qEffT,
      maxQT,
      constants.c0,
      constants.fp,
      beta,
    );
    if (k <= 0) continue;
    const om0 = t.odds[0];
    const ar = ar0 + ar1 * stars + constants.tArQ * ur;
    let mult = 1;
    if (artifact.material) mult = wIng;
    else if (artifact.stone) mult = ti === 0 ? wFrag : wStone;
    else if (ti === 0 && t.quality < qEffT) mult = constants.tMT1;
    const base = k * om0 ** ac * mult;
    for (let j = 0; j < t.rarities.length; j++) {
      const r = t.rarities[j];
      let w = base * (t.odds[j] / om0) ** ar;
      if (r === 2) w *= constants.tR2b;
      else if (r === 3) w *= constants.tR3b;
      famSum += w;
      if (ti === tier - 1 && r === rarity) selfW = w;
    }
  }
  if (selfW <= 0) return 0;
  return Math.min(1, selfW / (Math.exp(z0 + z1 * stars) + famSum));
}

export function tierDropRate(constants, voyage, stars, artifact, tier, target) {
  const item = artifact.tiers[tier - 1];
  if (!item?.drops) return 0;
  const fn = target ? targetedItemRate : untargetedItemRate;
  let sum = 0;
  for (const r of item.rarities) {
    sum += fn(constants, voyage, stars, artifact, tier, r);
  }
  return Math.min(1, sum);
}

// Reserve slots for the selected family first. The base rates already
// reserve some slots for the target, so scale by the ratio of remaining shares.
export function offTargetScale(model, voyage, stars, target) {
  if (target == null || !voyage.t) return null;
  const family = model.artifacts.find(
    (a) => a.id === target || a.fragId === target,
  );
  if (!family) return null;
  const constants = model.constants ?? DEFAULT_CONSTANTS;
  let base = 0,
    focused = 0;
  for (let i = 0; i < family.tiers.length; i++) {
    // Fragment and whole stone targets have separate loot pools.
    if (family.stone && (i === 0) !== (target === family.fragId)) continue;
    base += tierDropRate(constants, voyage, stars, family, i + 1, false);
    focused += tierDropRate(constants, voyage, stars, family, i + 1, true);
  }
  return focused > base && base < 1 ? Math.max(0, 1 - focused) / (1 - base) : 1;
}

export function missionAt(data, state) {
  const { stars } = state;
  const ship = data.ships[state.ship];
  const voyage = ship.voyages[state.duration];
  const capacity = normalMissionCapacity(
    ship.key,
    state.duration,
    stars,
    state.research,
  );
  return {
    constants: data.constants || DEFAULT_CONSTANTS,
    voyage,
    stars,
    capacity,
    launches: state.launches,
    target: ship.canTarget && state.target,
    maxQuality:
      Math.round(100 * (voyage.maxQuality + stars * voyage.levelQualityBump)) /
      100,
  };
}

export function lootOdds(mission, artifact, _row, tier, rarity) {
  const { constants, voyage, stars, capacity, target, launches } = mission;
  const item = artifact.tiers[tier - 1];
  if (!item) return { reason: `No T${tier}` };
  if (!item.rarities.includes(rarity)) return { reason: "No such rarity" };
  if (!item.drops) return { reason: "Craft only" };
  if (!target && item.quality < voyage.minQuality)
    return { reason: "Below mission range" };
  const rateFn = target ? targetedItemRate : untargetedItemRate;
  const rate = rateFn(constants, voyage, stars, artifact, tier, rarity);
  if (!(rate > 0)) {
    for (let s = stars + 1; s <= voyage.maxStars; s++) {
      if (rateFn(constants, voyage, s, artifact, tier, rarity) > 0)
        return { reason: `Needs ${s}★` };
    }
    return { reason: target ? "Above target range" : "Above mission range" };
  }
  const logMiss = capacity * Math.log1p(-rate);
  return {
    rate,
    chance: -Math.expm1(launches * logMiss),
    single: -Math.expm1(logMiss),
    expected: launches * capacity * rate,
    median: Math.max(1, Math.ceil(-Math.LN2 / logMiss)),
  };
}

const DURATION_KEYS = ["short", "long", "epic"];
export const MISSION_SLOTS = 3;

export function targetCandidates(
  data,
  {
    artifactIndex,
    tier,
    rarity = 0,
    starsByShip = [],
    research = 10,
    ftl = 60,
    maxShip = data.ships.length - 1,
    slots = MISSION_SLOTS,
    limit = 5,
    minShare = 0.05,
  },
) {
  const artifact = data.artifacts[artifactIndex];
  const item = artifact?.tiers[tier - 1];
  if (!item || !item.rarities.includes(rarity))
    return { status: "invalid", rows: [] };
  if (!item.drops) return { status: "craft-only", rows: [] };

  const lastShip = Math.min(maxShip, data.ships.length - 1);
  const candidates = [];
  for (let s = 0; s <= lastShip; s++) {
    const ship = data.ships[s];
    for (let d = 0; d < ship.voyages.length; d++) {
      const maxStars = ship.voyages[d].maxStars;
      const stars = Math.max(
        0,
        Math.min(maxStars, Math.trunc(starsByShip?.[s] ?? 0)),
      );
      const seconds = voyageSeconds(s, DURATION_KEYS[d], ftl);
      if (!(seconds > 0)) continue;
      const launchesPerDay = (slots * 86400) / seconds;
      for (const target of ship.canTarget ? [false, true] : [false]) {
        const mission = missionAt(data, {
          ship: s,
          duration: d,
          stars,
          research,
          launches: 1,
          target,
        });
        const odds = lootOdds(mission, artifact, artifactIndex, tier, rarity);
        if (odds.reason) continue;
        const perLaunch = mission.capacity * odds.rate;
        const perDay = perLaunch * launchesPerDay;
        if (!(perDay > 0)) continue;
        candidates.push({
          ship: s,
          shipName: ship.name,
          shipKey: ship.key,
          duration: d,
          stars,
          maxStars,
          target,
          capacity: mission.capacity,
          seconds,
          launchesPerDay,
          rate: odds.rate,
          single: odds.single,
          perLaunch,
          perDay,
          daysPerItem: 1 / perDay,
          medianLaunches: odds.median,
          medianDays: (Math.ceil(odds.median / slots) * seconds) / 86400,
        });
      }
    }
  }

  candidates.sort(
    (a, b) =>
      b.perDay - a.perDay ||
      a.seconds - b.seconds ||
      b.ship - a.ship ||
      Number(a.target) - Number(b.target),
  );

  if (!candidates.length) {
    let unlock = null;
    for (let s = lastShip; s >= 0; s--) {
      const ship = data.ships[s];
      for (let d = ship.voyages.length - 1; d >= 0; d--) {
        const maxStars = ship.voyages[d].maxStars;
        const current = Math.max(
          0,
          Math.min(maxStars, Math.trunc(starsByShip?.[s] ?? 0)),
        );
        for (let stars = current + 1; stars <= maxStars; stars++) {
          for (const target of ship.canTarget ? [false, true] : [false]) {
            const mission = missionAt(data, {
              ship: s,
              duration: d,
              stars,
              research,
              launches: 1,
              target,
            });
            const odds = lootOdds(
              mission,
              artifact,
              artifactIndex,
              tier,
              rarity,
            );
            if (odds.reason) continue;
            const delta = stars - current;
            if (
              !unlock ||
              delta < unlock.delta ||
              (delta === unlock.delta && stars < unlock.stars) ||
              (delta === unlock.delta &&
                stars === unlock.stars &&
                s > unlock.ship)
            ) {
              unlock = {
                ship: s,
                shipName: ship.name,
                duration: d,
                stars,
                delta,
                target,
              };
            }
            break;
          }
        }
      }
    }
    if (!unlock && lastShip < data.ships.length - 1)
      return { status: "unflown", rows: [] };
    return { status: "needs-stars", rows: [], unlock };
  }

  const bestPerDay = candidates[0].perDay;
  const mode =
    bestPerDay >= 1 ? "per-day" : bestPerDay >= 1 / 7 ? "per-week" : "per-item";
  const rows = candidates
    .filter((c, i) => i === 0 || c.perDay >= bestPerDay * minShare)
    .slice(0, limit)
    .map((c) => ({ ...c, share: c.perDay / bestPerDay }));

  return { status: "ok", mode, bestPerDay, rows };
}
