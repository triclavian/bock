import { catalogMap } from "./catalog.js";
import { applyEffect } from "./effects.js";
import { earningsBonus } from "./shared.js";
import POV_FACTS from "../data/pov-facts.json" with { type: "json" };

export function inferredTruthEggs(member, items) {
  if (
    !Number.isFinite(member.eb) ||
    member.eb <= 0 ||
    !Number.isFinite(member.se) ||
    member.se <= 0 ||
    !Number.isSafeInteger(member.pe) ||
    member.pe < 0 ||
    !Array.isArray(member.rateDetails?.research) ||
    !Array.isArray(member.artifacts) ||
    !Array.isArray(items) ||
    items.length !== member.artifacts.length
  )
    return null;
  const levels = new Map(
    member.rateDetails.research.map((r) => [r.id, r.level]),
  );
  const soulFood = levels.get("soul_eggs"),
    prophecy = levels.get("prophecy_bonus");
  if (
    !Number.isInteger(soulFood) ||
    soulFood < 0 ||
    soulFood > 140 ||
    !Number.isInteger(prophecy) ||
    prophecy < 0 ||
    prophecy > 5
  )
    return null;
  const bonuses = { soul: 0, prop: 0 };
  for (const [i, a] of items.entries()) {
    if (
      !a ||
      a.type !== 0 ||
      a.stones.length !== (member.artifacts[i].stones || []).length
    )
      return null;
    for (const effect of [a, ...a.stones]) applyEffect(bonuses, effect);
  }
  const base = earningsBonus({
    se: member.se,
    pe: member.pe,
    te: 0,
    soulBase: 0.1 + 0.01 * soulFood + bonuses.soul,
    prophecyBase: 0.05 + 0.01 * prophecy + bonuses.prop,
  });
  if (!Number.isFinite(base) || base <= 0) return null;
  const inferred = (Math.log(member.eb) - Math.log(base)) / Math.log1p(0.01);
  const rounded = Math.round(inferred);
  // Each TE changes EB by 1%. Only accept a whole count within 0.005 TE
  // (about 0.005% EB), accommodating wire precision without rounding bad inputs.
  return rounded >= 0 &&
    rounded <= POV_FACTS.thresholds.length * POV_FACTS.eggs.length &&
    Math.abs(inferred - rounded) <= 0.005
    ? Math.max(0, rounded)
    : null;
}

export function resolveMemberArtifact(raw) {
  if (!raw?.spec) return null;
  const key = (s) => [s.name ?? 0, s.level ?? 0, s.rarity ?? 0].join(":");
  const a = catalogMap.get(key(raw.spec));
  return a
    ? {
        ...a,
        stones: (raw.stones || [])
          .map((s) => catalogMap.get(key(s)))
          .filter(Boolean),
      }
    : null;
}
