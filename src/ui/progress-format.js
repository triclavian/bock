import { displayNumber } from "./display.js";

const egg = (n) => (n == null ? "—" : displayNumber(n));
const int = egg;
const pct1 = (n) => (+n.toFixed(1)).toString() + "%";
const signed = (n, f) => (n > 0 ? "+" : n < 0 ? "−" : "±") + f(Math.abs(n));
const multiplier = (before, after) => {
  const ratio = after / before;
  return "×" + +ratio.toPrecision(Math.abs(ratio - 1) < 0.01 ? 5 : 3);
};
const DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});
const DATEY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const TIME = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});
const WDAY = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const fmtDate = (t) => DATE.format(t * 1000);
const fmtDateTime = (t) => DATE.format(t * 1000) + ", " + TIME.format(t * 1000);

export {
  egg,
  int,
  pct1,
  signed,
  multiplier,
  DATE,
  DATEY,
  TIME,
  WDAY,
  fmtDate,
  fmtDateTime,
};
