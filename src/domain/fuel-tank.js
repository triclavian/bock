import { FARM_FACTS, read } from "./farm.js";

// wasmegg-carpet/egg lib/missions.ts, blob c297f6742942100590d90f79d64de9962458593a.
const TANK_CAPACITIES = [
  2e9, 200e9, 10e12, 100e12, 200e12, 300e12, 400e12, 500e12,
];
const eggs = new Map(FARM_FACTS.eggs.map((e) => [e.id, e]));
function savedFuelTank(artifacts, virtue = false, sharedLevel = null) {
  if (virtue && !artifacts) return null;
  const amounts = read(artifacts, "tankFuels", "tank_fuels", []);
  const limits = read(artifacts, "tankLimits", "tank_limits", []);
  // PoV has separate fuel balances but shares the home tank's upgrade level.
  const level = virtue
    ? sharedLevel
    : read(artifacts, "tankLevel", "tank_level", null);
  if (
    !Array.isArray(amounts) ||
    (level === null && !amounts.some((n) => Number.isFinite(n) && n > 0))
  )
    return null;
  const fuels = amounts.flatMap((amount, index) => {
    // Virtue uses slots 20–24 for eggs 50–54; slot 19 is reserved.
    const egg = virtue ? index + 30 : index + 1;
    if (virtue && (egg < 50 || egg > 54)) return [];
    if (!Number.isFinite(amount) || amount <= 0) return [];
    const limit = limits[index];
    return [
      {
        egg,
        name: eggs.get(egg)?.name || "Egg " + egg,
        amount,
        limit: Number.isFinite(limit) && limit > 0 ? limit : null,
      },
    ];
  });
  const validLevel =
    Number.isInteger(level) && level >= 0 && level < TANK_CAPACITIES.length
      ? level
      : null;
  return {
    level: validLevel,
    fuels,
    total: fuels.reduce((n, f) => n + f.amount, 0),
    capacity: validLevel !== null ? TANK_CAPACITIES[validLevel] : null,
  };
}
function savedFuelTanks(backup) {
  const level = read(backup.artifacts, "tankLevel", "tank_level", null);
  return {
    normal: savedFuelTank(backup.artifacts),
    virtue: savedFuelTank(backup.virtue?.afx, true, level),
  };
}

export { savedFuelTank, savedFuelTanks, TANK_CAPACITIES };
