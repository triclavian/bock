import { EGG_SUFFIXES } from "./display.js";

// Map exact suffixes first, plus unambiguous case-insensitive aliases (e.g. K→k, m→M).
// Colliding pairs like q/Q (1e15/1e18) and s/S (1e21/1e24) only match exact case.
const suffixExact = new Map();
const lowerCounts = new Map();
for (let i = 1; i < EGG_SUFFIXES.length; i++) {
  const s = EGG_SUFFIXES[i];
  suffixExact.set(s, i);
  const lo = s.toLowerCase();
  lowerCounts.set(lo, (lowerCounts.get(lo) || 0) + 1);
}
const suffixUniqueLower = new Map();
for (let i = 1; i < EGG_SUFFIXES.length; i++) {
  const lo = EGG_SUFFIXES[i].toLowerCase();
  if (lowerCounts.get(lo) === 1) suffixUniqueLower.set(lo, i);
}

export function parseEggNumber(raw) {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const text = String(raw).trim().replace(/,/g, "");
  if (!text) return null;
  const sci = /^([0-9]*\.?[0-9]+|[0-9]+\.)(?:[eE]([+-]?\d+))?$/.exec(text);
  if (sci) {
    const val = Number(text);
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  const suf = /^([0-9]*\.?[0-9]+|[0-9]+\.)\s*([a-zA-Z]+)$/.exec(text);
  if (!suf) return null;
  const base = Number(suf[1]);
  const unit = suf[2];
  const tier = suffixExact.has(unit)
    ? suffixExact.get(unit)
    : suffixUniqueLower.get(unit.toLowerCase());
  if (tier === undefined || !Number.isFinite(base) || base <= 0) return null;
  const val = Number(`${suf[1]}e${tier * 3}`);
  return Number.isFinite(val) && val > 0 ? val : null;
}
