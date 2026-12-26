import { nonnegative } from "../domain/contract-shipping.js";
import { displayNumber, esc, statIcon } from "./display.js";
import { inferredTruthEggs } from "../domain/member-progress.js";

function memberEarningsDetails(member, items = null) {
  const count = (n) => (nonnegative(n) ? esc(displayNumber(n)) : "—");
  const truth = inferredTruthEggs(member, items);
  return `<span class="craft-tip-title">Earnings bonus</span><strong class="member-rate-total">${count(member.eb)}${Number.isFinite(member.eb) ? "%" : ""}</strong>${[
    ["soul", "Soul eggs", member.se],
    ["prophecy", "Prophecy eggs", member.pe],
    ...(truth === null ? [] : [["truth", "Truth eggs (calc.)", truth]]),
  ]
    .map(
      ([key, label, value]) =>
        `<div class="craft-tip-row"><span class="member-egg-label"><span class="member-egg-icon member-egg-${key}" aria-hidden="true">${statIcon(key)}</span>${label}</span><b>${count(value)}</b></div>`,
    )
    .join("")}`;
}

export { memberEarningsDetails, inferredTruthEggs };
