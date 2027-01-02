import { esc, displayNumber } from "../ui/display.js";
export const number = (n) =>
  n == null || (typeof n === "number" && !Number.isFinite(n))
    ? "—"
    : n.toLocaleString(undefined, { maximumFractionDigits: 1 });
export const metric = (label, n, total, icon = "") => `<div>
  <span>${icon}${esc(label)}</span>
  <strong>${number(n)}${total != null ? `<small> / ${number(total)}</small>` : ""}</strong>
  ${total > 0 && Number.isFinite(n) ? `<progress aria-label="${esc(label)}" value="${n}" max="${total}"></progress>` : ""}
</div>`;

const LIGHT_YEAR_M = 9.4607304725808e15;
export const formatMass = (kg) => {
  if (kg >= 1000) {
    const tons = kg / 1000;
    const label = displayNumber(tons);
    return label + (label === "1" ? " ton" : " tons");
  }
  return displayNumber(kg) + " kg";
};
export const formatLength = (m) =>
  m >= LIGHT_YEAR_M * 0.1
    ? displayNumber(m / LIGHT_YEAR_M) + " ly"
    : m >= 1000
      ? displayNumber(m / 1000) + " km"
      : displayNumber(m) + " m";
export const formatRatio = (comp) =>
  comp ? `${displayNumber(comp.ratio)}× ${comp.label}` : "";
