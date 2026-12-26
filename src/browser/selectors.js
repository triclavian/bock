import { state } from "./state.js";
import { isPov } from "../domain/pov.js";

function forFarm(items, farm) {
  const domain = isPov(farm) ? "virtue" : "normal";
  return items.filter((item) => (item.domain || "normal") === domain);
}
function farmItems(farm = chosenFarm()) {
  return forFarm(state.profile.items, farm);
}
function farmStones(farm = chosenFarm()) {
  return forFarm(state.profile.stonePool || [], farm);
}
function chosenFarm() {
  const f = state.profile.farms?.find(
    (candidate) => candidate.index === state.selectedFarmIndex,
  );
  return withTeamOverride(f);
}
export function withTeamOverride(f) {
  if (!f) return null;
  return state.teamOverrides.has(f.index)
    ? {
        ...f,
        teamLay: 1 + state.teamOverrides.get(f.index) / 100,
        teamKnown: true,
        teamSource: "manual",
      }
    : f;
}
export { farmItems, farmStones, chosenFarm };
