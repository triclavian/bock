import { farmItems, chosenFarm } from "../browser/selectors.js";

import { state } from "../browser/state.js";

const contractKey = (farm) => farm.contractId || "farm-" + farm.index;
function deflectorRequired(farm = chosenFarm()) {
  if (farm?.type !== 3) return false;
  const deflectors = farmItems(farm).filter((a) => a.id === 26);
  if (!deflectors.length) return false;
  const key = contractKey(farm);
  if (state.deflectorRequirements.has(key))
    return state.deflectorRequirements.get(key);
  const equipped = new Set(farm.equipmentSlots || farm.equippedIds || []);
  return deflectors.some((a) => equipped.has(a.uid));
}
export { contractKey, deflectorRequired };
