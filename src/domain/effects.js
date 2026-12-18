import { CATALOG } from "./catalog.js";

// Family modeling is kept separate from refreshable game catalog values.
const effects = new Map(
  CATALOG.filter((a) => a.modelEffect).map((a) => [a.id, a.modelEffect]),
);
export const effectOf = (item) => item.modelEffect || effects.get(item.id);
export function applyEffect(factors, item, scale = 1) {
  const effect = effectOf(item);
  if (!effect || !Object.hasOwn(factors, effect.dimension)) return;
  const delta = item.delta * scale;
  if (effect.combine === "add") factors[effect.dimension] += delta;
  else
    factors[effect.dimension] *=
      effect.dimension === "cost" && scale > 1 && item.delta < 0
        ? (1 + item.delta) / scale
        : 1 + delta;
}
const familiesByDimension = new Map();
for (const item of CATALOG) {
  const dimension = effectOf(item)?.dimension;
  if (!dimension) continue;
  const key = item.type + ":" + dimension;
  if (!familiesByDimension.has(key)) familiesByDimension.set(key, new Set());
  familiesByDimension.get(key).add(item.id);
}
// Dimension order preserves stable optimizer tie-breaking.
export function effectFamilies(dimensions, type = 0) {
  return [
    ...new Set(
      dimensions.flatMap((dimension) => [
        ...(familiesByDimension.get(type + ":" + dimension) || []),
      ]),
    ),
  ];
}

// Clarity scales both host and stone effects. The Light is always fully active.
export function artifactClarity(artifact) {
  return artifact.id === 5
    ? 1
    : artifact.stones
        .filter((s) => s.id === 40)
        .reduce((n, s) => n + s.delta, 0);
}
