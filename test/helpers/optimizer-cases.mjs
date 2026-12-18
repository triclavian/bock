export function optimizerCases(catalog, demoProfile) {
  let seed = 0xb0c082;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const pick = (list) => list[Math.floor(random() * list.length)];
  const artifacts = catalog.filter((a) => a.type === 0),
    stones = catalog.filter((a) => a.type === 1);
  return Array.from({ length: 150 }, (_, index) => {
    const items = Array.from({ length: 10 }, (_item, i) => {
      const item = pick(artifacts);
      return {
        ...item,
        uid: `${index}:${i}`,
        quantity: 1,
        stones: Array.from(
          { length: Math.floor(random() * (item.slots + 1)) },
          () => pick(stones),
        ),
      };
    });
    const params = {
      ...demoProfile(),
      items,
      slots: index % 2 ? 4 : 2,
      resocket: index % 3 !== 0,
      virtueMode: index % 5 === 0,
      droneEnlightenment: index % 4 === 0,
      away: index % 2 === 0,
      feedBoost: index % 3 === 0,
      soulBoost: index % 4 === 0,
      lay: 50 + random() * 100,
      ship: 50 + random() * 100,
      stonePool: stones.map((stone) => ({
        ...stone,
        quantity: Math.floor(random() * 4),
      })),
    };
    return { items, params };
  });
}
export function planSignature(plan) {
  return {
    score: plan.score,
    items: plan.items.map((a) => ({
      uid: a.uid,
      stones: a.stones.map((s) => s.key),
    })),
  };
}
export const optimizerGoals = [
  "wealth",
  "research",
  "prestige",
  "growth",
  "duration",
  "delivery",
  "drones",
];
