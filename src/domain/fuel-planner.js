import facts from "../data/mission-fuel-facts.json" with { type: "json" };

export const FUEL_SHIPS = facts.ships;
export function fuelMission(ship, duration) {
  return (
    FUEL_SHIPS.find((s) => s.id === ship)?.durations.find(
      (d) => d.id === duration,
    ) || null
  );
}

export function tankLaunchCounts(tank, virtue, activeEgg = null) {
  const amounts = new Map((tank?.fuels || []).map((f) => [f.egg, f.amount]));
  const domain = virtue ? "virtue" : "normal";
  return FUEL_SHIPS.map((ship) => ({
    id: ship.id,
    name: ship.name,
    voyages: ship.durations.map((voyage) => {
      const fuels = voyage[domain];
      const direct = fuels.find((fuel) => fuel.egg === activeEgg)?.amount || 0;
      const stored = fuels.filter((fuel) => fuel.egg !== activeEgg);
      return {
        id: voyage.id,
        name: voyage.name,
        direct,
        count: stored.length
          ? Math.min(
              ...stored.map((fuel) =>
                Math.floor((amounts.get(fuel.egg) || 0) / fuel.amount),
              ),
            )
          : Infinity,
      };
    }),
  }));
}

// Aim for the mathematical maximum, then add buffer where the sliders and spare
// capacity allow. Integer arithmetic avoids rounding our own percentage steps.
export function planFuelTank({
  capacity,
  ship = 10,
  duration = "epic",
  activeEgg = null,
  virtue = false,
}) {
  const mission = fuelMission(ship, duration);
  if (!mission) return null;
  const fuels = mission[virtue ? "virtue" : "normal"];
  const stored = fuels.filter((f) => f.egg !== activeEgg);
  const perMission = stored.reduce((n, f) => n + f.amount, 0);
  if (!stored.length)
    return {
      unlimited: true,
      count: null,
      exactMax: null,
      capacity,
      total: 0,
      free: capacity,
      buffer: 0,
      fuels: fuels.map((f) => ({
        ...f,
        fromFarm: true,
        required: 0,
        limit: 0,
        percent: 0,
        buffer: 0,
      })),
    };
  if (!Number.isSafeInteger(capacity) || capacity <= 0) return null;
  const cap = BigInt(capacity);
  const exactMax = Number(cap / BigInt(perMission));
  const count = exactMax;
  const percentFor = (amount) =>
    Number((BigInt(amount) * 100n + cap - 1n) / cap);
  const rows = fuels.map((f) => {
    const fromFarm = f.egg === activeEgg;
    const required = fromFarm ? 0 : count * f.amount;
    const percent = percentFor(required);
    const limit = (capacity * percent) / 100;
    return {
      ...f,
      fromFarm,
      required,
      limit,
      target: limit,
      percent,
      buffer: limit - required,
    };
  });
  let sparePercent = 100 - rows.reduce((n, f) => n + f.percent, 0);
  const manualFill = count > 0 && sparePercent < 0;
  if (manualFill) {
    // Some exact splits fall between slider steps. Caps may overlap, but the
    // actual fill targets always fit together. Show those targets explicitly.
    const padding = Math.min(
      capacity / 100,
      Math.floor((capacity - count * perMission) / stored.length),
    );
    for (const row of rows)
      if (!row.fromFarm) {
        row.target = row.required + padding;
        row.percent = percentFor(row.target);
        row.limit = (capacity * row.percent) / 100;
        row.buffer = padding;
      }
  } else if (count > 0) {
    // Protect exact-boundary fuels first. When space runs out, leave the target
    // mission count intact and report the unbuffered fuels as a risk.
    for (const row of [...rows].sort((a, b) => b.required - a.required)) {
      if (
        row.fromFarm ||
        row.buffer > 0 ||
        sparePercent < facts.limitStepPercent
      )
        continue;
      row.percent += facts.limitStepPercent;
      row.target = row.limit = (capacity * row.percent) / 100;
      row.buffer = row.target - row.required;
      sparePercent -= facts.limitStepPercent;
    }
  }
  const total = rows.reduce((n, f) => n + f.target, 0);
  return {
    unlimited: false,
    count,
    exactMax,
    capacity,
    total,
    free: capacity - total,
    buffer: rows.reduce((n, f) => n + f.buffer, 0),
    manualFill,
    roundingRisk: count > 0 && rows.some((f) => !f.fromFarm && f.buffer === 0),
    fuels: rows,
  };
}

export function voyageSeconds(ship, duration, ftlLevel = 0) {
  const mission = fuelMission(ship, duration);
  if (!mission) return null;
  return (
    mission.seconds *
    (ship >= 4 ? 1 - Math.max(0, Math.min(60, ftlLevel)) * 0.01 : 1)
  );
}
