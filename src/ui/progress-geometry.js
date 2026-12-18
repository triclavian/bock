import { DATE } from "./progress-format.js";

function linScale(d0, d1, r0, r1) {
  const f = (v) => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0);
  f.inv = (p) => d0 + ((p - r0) / (r1 - r0 || 1)) * (d1 - d0);
  return f;
}
function logScale(d0, d1, r0, r1) {
  const a = Math.log10(Math.max(d0, 1e-12)),
    b = Math.log10(Math.max(d1, 1e-12));
  return (v) =>
    r0 + ((Math.log10(Math.max(v, d0, 1e-12)) - a) / (b - a || 1)) * (r1 - r0);
}
function niceStep(span, count) {
  const raw = span / count,
    mag = 10 ** Math.floor(Math.log10(raw)),
    n = raw / mag;
  return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * mag;
}
function linTicks(min, max, count, integer) {
  let step = niceStep(max - min || 1, count);
  if (integer) step = Math.max(1, Math.round(step));
  const out = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step)
    out.push(+v.toPrecision(12));
  return out;
}
// Zero-based count axes use round 1/2/5 steps and include a ceiling tick.
function countTicks(max) {
  const raw = Math.max(1, max) / 2;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].find((n) => n * power >= raw) * power);
  const top = Math.ceil(Math.max(1, max) / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
}
function logTicks(min, max) {
  const out = [],
    a = Math.ceil(Math.log10(min)),
    b = Math.floor(Math.log10(max));
  for (let p = a; p <= b; p++) out.push(10 ** p);
  if (out.length < 3)
    for (let p = a - 1; p <= b; p++)
      for (const k of [2, 5]) {
        const v = k * 10 ** p;
        if (v >= min && v <= max) out.push(v);
      }
  return out.sort((x, y) => x - y);
}
function timeTicks(from, to, width) {
  const span = (to - from) / 86400,
    out = [];
  const d = new Date(from * 1000);
  if (span <= 40) {
    const c = new Date(d);
    c.setHours(0, 0, 0, 0);
    c.setDate(c.getDate() + ((8 - c.getDay()) % 7 || 7));
    for (; c.getTime() / 1000 <= to; c.setDate(c.getDate() + 7))
      out.push({ t: c.getTime() / 1000, label: DATE.format(c) });
  } else {
    const c = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    const every = width < 420 && span > 120 ? 2 : 1;
    for (let i = 0; c.getTime() / 1000 <= to; c.setMonth(c.getMonth() + 1), i++)
      if (i % every === 0)
        out.push({
          t: c.getTime() / 1000,
          label: new Intl.DateTimeFormat("en-US", { month: "short" }).format(c),
        });
  }
  return out;
}
function stepPath(pts, xEnd) {
  let d = "";
  pts.forEach(([x, y], i) => {
    d += i
      ? "H" + x.toFixed(1) + "V" + y.toFixed(1)
      : "M" + x.toFixed(1) + " " + y.toFixed(1);
  });
  if (pts.length && xEnd != null) d += "H" + xEnd.toFixed(1);
  return d;
}
function nearest(list, t) {
  let lo = 0,
    hi = list.length - 1;
  if (!list.length) return null;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (list[mid].t <= t) lo = mid;
    else hi = mid - 1;
  }
  return list[lo].t <= t ? list[lo] : list[0];
}

export {
  linScale,
  logScale,
  linTicks,
  countTicks,
  logTicks,
  timeTicks,
  stepPath,
  nearest,
};
