import { productionAdvice } from "../domain/advice.js";
import { povAnalysis } from "../domain/pov.js";
let caches = new WeakMap();
// Profile replacement owns invalidation. Overrides are explicit scalar inputs;
// no inventory serialization or large strings on a render/cache hit.
export function cachedAnalysis(profile, key, compute) {
  let cache = caches.get(profile);
  if (!cache) caches.set(profile, (cache = new Map()));
  if (!cache.has(key)) {
    if (cache.size >= 8) cache.delete(cache.keys().next().value);
    cache.set(key, compute());
  }
  return cache.get(key);
}
export function cachedProductionAdvice(farm, profile, items, source = profile) {
  const key = [
    "production",
    farm.index,
    farm.teamLay,
    farm.teamKnown,
    profile.required,
    profile.slots,
    profile.virtueMode,
  ].join(":");
  return cachedAnalysis(source, key, () =>
    productionAdvice(farm, profile, items),
  );
}
export function cachedPovAnalysis(farm, profile, options, timeBucket) {
  const key = [
    "pov",
    farm.index,
    farm.teamLay,
    profile.slots,
    timeBucket,
    options?.away ?? true,
  ].join(":");
  return cachedAnalysis(profile, key, () =>
    povAnalysis(farm, profile, options),
  );
}
export const analysisCache = Object.freeze({
  clear() {
    caches = new WeakMap();
  },
});
