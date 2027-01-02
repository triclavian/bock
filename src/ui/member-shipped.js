import {
  checkedInAfterFinish,
  nonnegative,
  estimateBacklog,
  teamShipping,
} from "../domain/contract-shipping.js";
import { displayNumber, durationMinutes, esc } from "./display.js";

function memberShippedDetails(member, coop, now = Date.now() / 1000) {
  const team = teamShipping(coop, now);
  const backlog = team.complete ? null : estimateBacklog(member, coop, now);
  const count = (n) => (nonnegative(n) ? displayNumber(n) : "—");
  const row = (label, value) =>
    `<div class="craft-tip-row"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
  const contribution =
    nonnegative(member.shipped) && team.shipped > 0
      ? displayNumber((100 * member.shipped) / team.shipped) + "%"
      : "—";
  return `<span class="craft-tip-title">Team contribution</span><strong class="member-rate-total">${esc(contribution)}</strong>${
    row("Shipped", count(member.shipped)) +
    (team.complete
      ? row(
          "After finish",
          checkedInAfterFinish(member, coop)
            ? "Checked in"
            : "Awaiting check-in",
        )
      : row(
          "Awaiting check-in",
          nonnegative(backlog.pending)
            ? (backlog.pending > 0 ? "≈" : "") + displayNumber(backlog.pending)
            : "—",
        )) +
    (backlog && nonnegative(member.shipped) && backlog.pending > 0
      ? row("Total with check-in", count(member.shipped + backlog.pending))
      : "") +
    (backlog && nonnegative(backlog.offlineSeconds)
      ? row(
          "Offline counted",
          backlog.offlineSeconds > 0
            ? durationMinutes(backlog.offlineSeconds / 60)
            : "0s",
        )
      : "")
  }`;
}

export { memberShippedDetails };
