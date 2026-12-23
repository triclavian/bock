import { assetUrl } from "./asset-url.js";

const $ = (id) => document.getElementById(id),
  esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );

const sigDigits = (n) => (Math.abs(n) >= 100 && Math.abs(n) < 1000 ? 4 : 3);
const numberFormats = new Map();
const wholeNumberFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});
function numberFormat(digits, useGrouping) {
  const key = `${digits}:${useGrouping}`;
  if (!numberFormats.has(key))
    numberFormats.set(
      key,
      new Intl.NumberFormat("en", {
        maximumSignificantDigits: digits,
        useGrouping,
      }),
    );
  return numberFormats.get(key);
}
const roundDisplay = (n) => Number(numberFormat(sigDigits(n), false).format(n));
function fmt(n) {
  if (!Number.isFinite(n)) return "—";
  if (Math.abs(n) >= 1000 && Math.abs(n) < 1e6)
    return wholeNumberFormat.format(n);
  const rounded = roundDisplay(n);
  return numberFormat(sigDigits(rounded), true).format(rounded);
}

const clockOptions = { hour: "numeric", minute: "2-digit" };
const clockFormat = new Intl.DateTimeFormat(undefined, clockOptions);
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: "long" });
const dateClockFormat = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  ...clockOptions,
});
const datedYearClockFormat = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
  ...clockOptions,
});

// Compare local calendar dates so crossing midnight or a DST change
// does not make an upcoming event look like it falls on another day.
const localDay = (date) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());

export function eventTime(timestamp, now = Date.now() / 1000) {
  const date = new Date(timestamp * 1000);
  const today = new Date(now * 1000);
  const days = (localDay(date) - localDay(today)) / 86_400_000;
  if (days === 0) return clockFormat.format(date);
  if (days > 0 && days < 7)
    return weekdayFormat.format(date) + " " + clockFormat.format(date);
  return (
    date.getFullYear() === today.getFullYear()
      ? dateClockFormat
      : datedYearClockFormat
  ).format(date);
}

export function metricPair(label, value, title) {
  return `<div${title ? ` title="${esc(title)}"` : ""}><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`;
}

const ART_CODES = {
  0: "LT",
  3: "NM",
  4: "BM",
  5: "LE",
  6: "DN",
  7: "MD",
  8: "OG",
  9: "CH",
  10: "BB",
  11: "PF",
  12: "AN",
  21: "AB",
  22: "CR",
  23: "PC",
  24: "QM",
  25: "SB",
  26: "TD",
  27: "IC",
  28: "DM",
  29: "TA",
  30: "ML",
};
const STONE_CODES = {
  17: "GM",
  18: "TG",
  43: "ST",
  1: "TAC",
  31: "DI",
  32: "SH",
  33: "LU",
  34: "SO",
  39: "PR",
  36: "QU",
  37: "TE",
  38: "LI",
  40: "CL",
};
function image(x, stone = false) {
  const glow = !stone && x.image && [1, 2, 3].includes(x.rarity);
  const code = (stone ? STONE_CODES : ART_CODES)[x.id] || "AF";
  return (
    '<span class="' +
    (stone ? "stone-code" : "art-icon") +
    '">' +
    (x.image
      ? '<img src="' +
        esc(assetUrl(x.image)) +
        '" alt="" loading="lazy"><span class="image-fallback ' +
        (stone ? "" : "initials") +
        '">' +
        code +
        "</span>"
      : '<span class="' + (stone ? "" : "initials") + '">' + code + "</span>") +
    (glow
      ? `<artifact-glow aria-hidden="true" data-rarity="${x.rarity}"></artifact-glow>`
      : "") +
    "</span>"
  );
}
const EGG_SUFFIXES = [
  "",
  "k",
  "M",
  "B",
  "T",
  "q",
  "Q",
  "s",
  "S",
  "o",
  "N",
  "d",
  "U",
  "D",
  "Td",
  "qd",
  "Qd",
  "sd",
  "Sd",
  "Od",
  "Nd",
  "V",
  "uV",
  "dV",
  "tV",
  "qV",
  "QV",
  "sV",
  "SV",
  "OV",
  "NV",
  "tT",
];
function displayNumber(n) {
  if (!Number.isFinite(n)) return "—";
  if (n === 0) return "0";
  const sign = n < 0 ? "-" : "",
    v = Math.abs(n);
  if (v < 1e6) return fmt(n);
  let tier = Math.max(0, Math.floor(Math.log10(v) / 3));
  let mantissa = roundDisplay(v / 10 ** (tier * 3));
  if (mantissa >= 1000) {
    tier++;
    mantissa /= 1000;
  }
  if (tier >= EGG_SUFFIXES.length)
    return (
      sign +
      v
        .toExponential(2)
        .replace(/\.?0+e/, "e")
        .replace("e+", "e")
    );
  return sign + fmt(mantissa) + (tier ? " " + EGG_SUFFIXES[tier] : "");
}

function numberMarkup(value) {
  const parts = String(value).match(/^(-?[0-9,.]+) (.+)$/);
  return parts
    ? esc(parts[1]) + ' <span class="suffix">' + esc(parts[2]) + "</span>"
    : esc(value);
}

function relativeAge(timestamp, now = Date.now() / 1000) {
  if (!timestamp) return "Unknown age";
  const seconds = Math.max(0, now - timestamp);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return Math.floor(seconds / 60) + " min ago";
  if (seconds < 86400) return Math.floor(seconds / 3600) + " hr ago";
  return Math.floor(seconds / 86400) + " d ago";
}

function statIcon(name) {
  const paths = {
    soul: '<path d="M12 3c-4 4-6 7-6 10a6 6 0 0 0 12 0c0-3-2-6-6-10Z"/><path d="m10 13 2-4 2 4-2 3Z"/>',
    truth:
      '<path d="M12 3c-4 4-6 7-6 10a6 6 0 0 0 12 0c0-3-2-6-6-10Z"/><path d="m9 13 2 2 4-5"/>',
    prophecy:
      '<path d="M12 3c-4 4-6 7-6 10a6 6 0 0 0 12 0c0-3-2-6-6-10Z"/><path d="m12 8 1.2 2.5 2.8.4-2 2 .5 2.8-2.5-1.3-2.5 1.3.5-2.8-2-2 2.8-.4Z"/>',
    earnings: '<path d="M4 18V6m0 12h16M7 14l4-4 4 2 5-7m-5 0h5v5"/>',
    gold: '<circle cx="12" cy="12" r="8"/><path d="M14.5 8.5h-3.8a2 2 0 0 0 0 4h2.6a2 2 0 0 1 0 4H9.5M12 6v12"/>',
    prestige:
      '<path d="M5 9a8 8 0 1 1 0 7M5 4v5h5"/><path d="m10 12 2-3 2 3-2 4Z"/>',
    artifacts:
      '<path d="m12 3 8 5v9l-8 4-8-4V8Z"/><path d="m4 8 8 5 8-5m-8 5v8m-4-15 8 5"/>',
    farm: '<path d="m3 11 9-7 9 7M5 10v10h14V10M9 20v-6h6v6"/>',
    shipping:
      '<path d="M5 17H3V6h12v11H9m6-7h3l3 3v4h-1m-5 0h1"/><circle cx="7" cy="17" r="2"/><circle cx="18" cy="17" r="2"/>',
    rocket:
      '<path d="M8 15c1-6 5-10 12-11-1 7-5 11-11 12l-1-1Zm0-5-4 3v3l4-1m6 1-3 4H8l1-4m-6 5 3-3"/><circle cx="15" cy="9" r="1.4"/>',
    research:
      '<path d="M9 3h6m-5 0v7l-5 8a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-8V3m-6 12h8"/>',
    silo: '<path d="M6 21V8l6-5 6 5v13M4 21h16M6 8h12m-9 5h6m-6 4h6"/>',
    current:
      '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  };
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (paths[name] || paths.farm) +
    "</svg>"
  );
}

export {
  $,
  esc,
  fmt,
  image,
  EGG_SUFFIXES,
  displayNumber,
  numberMarkup,
  relativeAge,
  statIcon,
};

const MINUTES_PER_DAY = 24 * 60;
const MINUTES_PER_MONTH = 30 * MINUTES_PER_DAY;
const MINUTES_PER_YEAR = 365 * MINUTES_PER_DAY;

function approximateDurationMinutes(minutes) {
  if (!Number.isFinite(minutes) || minutes < MINUTES_PER_MONTH) return null;
  const years = minutes >= MINUTES_PER_YEAR;
  const unit = years ? "year" : "month";
  const count = Math.round(
    minutes / (years ? MINUTES_PER_YEAR : MINUTES_PER_MONTH),
  );
  return (
    wholeNumberFormat.format(count) + " " + unit + (count === 1 ? "" : "s")
  );
}

function durationMinutes(minutes) {
  if (!Number.isFinite(minutes)) return "No progress";
  if (minutes <= 0) return "Ready";
  const approximate = approximateDurationMinutes(minutes);
  if (approximate) return approximate;
  if (minutes < 1) return Math.ceil(minutes * 60) + " sec";
  const m = Math.ceil(minutes);
  if (m < 60) return m + " min";
  if (m < MINUTES_PER_DAY)
    return Math.floor(m / 60) + " hr" + (m % 60 ? " " + (m % 60) + " min" : "");
  return (
    Math.floor(m / MINUTES_PER_DAY) +
    " d" +
    (Math.floor((m % MINUTES_PER_DAY) / 60)
      ? " " + Math.floor((m % MINUTES_PER_DAY) / 60) + " hr"
      : "")
  );
}
const bonusPercent = (factor) => {
  const percent = (factor - 1) * 100;
  return (percent >= 0 ? "+" : "") + displayNumber(percent) + "%";
};
export { approximateDurationMinutes, durationMinutes, bonusPercent };
