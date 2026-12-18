import {
  droneStats,
  HOME_DRONE_RULES,
  POV_DRONE_RULES,
  povDroneEstimate,
} from "../domain/drones.js";
import { displayNumber, fmt, esc } from "./display.js";
export function droneSummaryHtml(state, selectedPov, rules = POV_DRONE_RULES) {
  if (state.goal !== "drones") return "";
  if (selectedPov) {
    const estimate = povDroneEstimate(state.result.items, state.params, rules);
    if (!estimate) return "";
    return [
      ["Rewards / hour", estimate.perHour],
      ["Regular drop", estimate.regularDrop],
      ["Typical elite drop", estimate.eliteDrop],
    ]
      .map(
        ([label, value]) =>
          `<div><span>${label}</span><b>${displayNumber(value)} ${esc(estimate.unit)}</b></div>`,
      )
      .join("");
  }
  const d = droneStats(state.result.items, state.params),
    base = state.droneBase * state.droneEvent,
    drop = base * d.rewards;
  return (
    [
      [
        "GE / hour · all drones",
        displayNumber(
          (HOME_DRONE_RULES.regularPerHour +
            HOME_DRONE_RULES.elitePerHour *
              HOME_DRONE_RULES.eliteRewardMultiplier) *
            d.frequency *
            d.goldChance *
            drop,
        ) + " GE",
      ],
      ["Regular gold drop", displayNumber(drop) + " GE"],
      [
        "Typical elite drop",
        displayNumber(drop * HOME_DRONE_RULES.eliteRewardMultiplier) + " GE",
      ],
      [
        "Drone arrivals · average",
        "Every " +
          fmt(
            3600 /
              ((HOME_DRONE_RULES.regularPerHour +
                HOME_DRONE_RULES.elitePerHour) *
                d.frequency),
          ) +
          " s",
      ],
      ["Gold drop chance", fmt(d.goldChance * 100) + "%"],
    ]
      .map(
        ([name, value]) =>
          "<div><span>" + name + "</span><b>" + value + "</b></div>",
      )
      .join("") +
    '<div class="drone-inputs"><label>Base GE / regular drop <select aria-label="Base drone gold" title="Base drop before artifacts and events" data-drone-base>' +
    [3, 6, 12, 24]
      .map(
        (n) =>
          '<option value="' +
          n +
          '"' +
          (n === state.droneBase ? " selected" : "") +
          ">" +
          n +
          " GE</option>",
      )
      .join("") +
    '</select></label><label>Reward event <select aria-label="Drone reward event" data-drone-event>' +
    [1, 2, 3, 4]
      .map(
        (n) =>
          '<option value="' +
          n +
          '"' +
          (n === state.droneEvent ? " selected" : "") +
          ">" +
          n +
          "×</option>",
      )
      .join("") +
    "</select></label></div>"
  );
}
