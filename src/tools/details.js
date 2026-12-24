import { $, esc, displayNumber } from "../ui/display.js";
import { FARM_FACTS } from "../domain/farm.js";

export const eggName = (egg, custom) =>
  (custom
    ? FARM_FACTS.customEggs.find((e) => e.id === custom)?.name || custom
    : FARM_FACTS.eggs.find((e) => e.id === egg)?.name) ||
  (egg ? "Egg " + egg : null);

const clock = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "medium",
});
export const timestamp = (seconds) =>
  seconds > 0 && seconds <= 8.64e12 ? clock.format(seconds * 1000) : null;

export function duration(seconds) {
  if (!Number.isFinite(seconds)) return null;
  const n = Math.round(Math.abs(seconds));
  if (!n) return "0s";
  return (
    (seconds < 0 ? "−" : "") +
    [
      [Math.floor(n / 86400), "d"],
      [Math.floor(n / 3600) % 24, "h"],
      [Math.floor(n / 60) % 60, "m"],
      [n % 60, "s"],
    ]
      .filter(([x]) => x)
      .map(([x, u]) => x + u)
      .join(" ")
  );
}

export function flightTime(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return "—";
  if (Math.round(Math.abs(seconds)) === 0) return "0s";
  if (Math.abs(seconds) < 86400) return duration(seconds);
  const sign = seconds < 0 ? "−" : "";
  const hours = Math.round(Math.abs(seconds) / 3600);
  if (hours < 365 * 24) {
    const days = Math.floor(hours / 24);
    const remH = hours % 24;
    return sign + days + "d" + (remH ? " " + remH + "h" : "");
  }
  const years = Math.floor(hours / (365 * 24));
  const remDays = Math.floor((hours % (365 * 24)) / 24);
  return sign + years + "y" + (remDays ? " " + remDays + "d" : "");
}

const format = new Intl.NumberFormat(undefined, { maximumFractionDigits: 5 });
function value(v) {
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v !== "number") return v;
  return Math.abs(v) >= 1e9 ? displayNumber(v) : format.format(v);
}
export function group(title, entries) {
  const rows = Object.entries(entries).filter(([, v]) => v != null && v !== "");
  if (!rows.length) return "";
  return `<div class="detail-group"><h3>${esc(title)}</h3><dl>${rows.map(([label, v]) => `<div><dt>${esc(label)}</dt><dd>${esc(value(v))}</dd></div>`).join("")}</dl></div>`;
}

export function showDetails(title, subtitle, content) {
  const dialog = document.createElement("dialog");
  dialog.className = "detail";
  dialog.setAttribute("aria-labelledby", "detail-title");
  dialog.innerHTML = `<div class="bar"><div><h2 id="detail-title">${esc(title)}</h2><small>${esc(subtitle)}</small></div><button type="button" autofocus>Close</button></div><div class="detail-content">${content}</div>`;
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
  dialog.onclose = () => dialog.remove();
  $("report").append(dialog);
  dialog.showModal();
  return dialog;
}
