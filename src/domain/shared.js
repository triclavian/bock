// Rules shared by backup decoding and browser calculations.
function missionPoints(duration) {
  return duration === 1 || duration === "LONG"
    ? 1.4
    : duration === 2 || duration === "EPIC"
      ? 1.8
      : 1;
}
function earningsBonus(p) {
  return (
    p.se * p.soulBase * (1 + p.prophecyBase) ** p.pe * 1.01 ** (p.te || 0) * 100
  );
}

export { missionPoints, earningsBonus };

// Game identifiers and limits shared by decoding, domain math and presentation.
export const ENLIGHTENMENT_EGG = 19;
export const CUSTOM_EGG = 200;
export const HABS_PER_FARM = 4;
export const MAX_OFFLINE_SECONDS = 108000;
export const isVirtueEgg = (id) => id >= 50 && id <= 54;
export const isPov = (farm) => !!farm && isVirtueEgg(farm.eggId);
export const validPlayerId = (id) =>
  typeof id === "string" && /^EI\d{16}$/.test(id);
export const siloDurationSeconds = (silos, level) =>
  silos > 0 ? silos * (3600 + level * 360) : MAX_OFFLINE_SECONDS;
