import { state } from "./state.js";
import { isPov } from "../domain/pov.js";

function farmItems(farm = chosenFarm()) {
  return state.profile.items.filter(
    (a) => (a.domain || "normal") === (isPov(farm) ? "virtue" : "normal"),
  );
}
function farmStones(farm = chosenFarm()) {
  return (state.profile.stonePool || []).filter(
    (a) => (a.domain || "normal") === (isPov(farm) ? "virtue" : "normal"),
  );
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
