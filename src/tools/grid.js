import { esc } from "../ui/display.js";
export const number = (n) =>
  n == null || (typeof n === "number" && !Number.isFinite(n))
    ? "—"
    : n.toLocaleString(undefined, { maximumFractionDigits: 1 });
export const metric = (label, n, total, icon = "") => `<div>
  <span>${icon}${esc(label)}</span>
  <strong>${number(n)}${total != null ? `<small> / ${number(total)}</small>` : ""}</strong>
  ${total > 0 && Number.isFinite(n) ? `<progress aria-label="${esc(label)}" value="${n}" max="${total}"></progress>` : ""}
</div>`;
