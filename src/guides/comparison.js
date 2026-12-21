import { farmSource } from "./farm-source.js";
import sample from "../data/soul-comparison.json" with { type: "json" };
import { displayNumber, EGG_SUFFIXES } from "../ui/display.js";

const { step, maxPE: max, percentiles: seP, logSE, density, truth } = sample;
const teP = truth.percentiles;
const clamp = (p) => Math.max(0, Math.min(max, Math.round(p)));
const logit = (p) => Math.log(p / (1 - p));
const sigmoid = (z) => 1 / (1 + Math.exp(-z));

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

function pchipSlopes(values) {
  const n = values.length;
  const d = Array.from({ length: n - 1 }, (_, k) => values[k + 1] - values[k]);
  const m = new Array(n).fill(0);
  if (n === 2) return [d[0], d[0]];
  for (let k = 1; k < n - 1; k++) {
    if (d[k - 1] * d[k] > 0) m[k] = 2 / (1 / d[k - 1] + 1 / d[k]);
  }
  const edge = (d0, d1) => {
    let val = (3 * d0 - d1) / 2;
    if (Math.sign(val) !== Math.sign(d0)) val = 0;
    else if (Math.abs(val) > 3 * Math.abs(d0)) val = 3 * d0;
    return val;
  };
  m[0] = edge(d[0], d[1]);
  m[n - 1] = edge(d[n - 2], d[n - 3]);
  return m;
}

function makeInterpolator(values) {
  const slopes = pchipSlopes(values);
  const n = values.length;
  return (pe) => {
    const x = Math.max(0, Math.min(n - 1, pe / step));
    const i = Math.min(n - 2, Math.floor(x));
    const t = x - i;
    if (t === 0) return values[i];
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * values[i] +
      (t3 - 2 * t2 + t) * slopes[i] +
      (-2 * t3 + 3 * t2) * values[i + 1] +
      (t3 - t2) * slopes[i + 1]
    );
  };
}

const seCurves = seP.map((_, j) =>
  makeInterpolator(logSE.map((row) => row[j])),
);
const zeroCurve = makeInterpolator(truth.zero);
const tePosCurves = teP.map((_, j) =>
  makeInterpolator(truth.pos.map((row) => row[j])),
);

export function seQuantilesAt(pe) {
  const qs = seCurves.map((fn) => fn(pe));
  for (let k = 1; k < qs.length; k++) {
    if (qs[k] < qs[k - 1] + 1e-6) qs[k] = qs[k - 1] + 1e-6;
  }
  return qs;
}

export function truthZeroAt(pe) {
  return Math.max(0, Math.min(1, zeroCurve(pe)));
}

export function truthPosQuantilesAt(pe) {
  const qs = tePosCurves.map((fn) => Math.max(1, fn(pe)));
  for (let k = 1; k < qs.length; k++) {
    if (qs[k] < qs[k - 1]) qs[k] = qs[k - 1];
  }
  return qs;
}

export function truthQuantileAt(pe, q) {
  const z = truthZeroAt(pe);
  if (q <= z) return 0;
  if (z >= 1) return 0;
  const u = (q - z) / (1 - z);
  const pos = truthPosQuantilesAt(pe);
  const p0 = teP[0] / 100;
  if (u <= p0) return 1 + (pos[0] - 1) * (u / p0);
  const last = teP.length - 1;
  const pLast = teP[last] / 100;
  if (u >= pLast) {
    const pPrev = teP[last - 1] / 100;
    const sLast = Math.sqrt(pos[last]);
    const sPrev = Math.sqrt(pos[last - 1]);
    const slope = (sLast - sPrev) / (pLast - pPrev);
    const s = Math.max(sLast, sLast + slope * (u - pLast));
    return s * s;
  }
  for (let k = 0; k < last; k++) {
    const lo = teP[k] / 100;
    const hi = teP[k + 1] / 100;
    if (u <= hi) {
      return pos[k] + ((u - lo) / (hi - lo)) * (pos[k + 1] - pos[k]);
    }
  }
  return pos[last];
}

export function nearbyPlayers(pe, isTruth, radius = step) {
  const bins = isTruth ? truth.binCounts : sample.binCounts;
  if (!Array.isArray(bins) || !bins.length) return null;
  const lo = Math.max(0, pe - radius);
  const hi = Math.min(max, pe + radius);
  let total = 0;
  for (let i = 0; i < bins.length; i++) {
    const bLo = i * step;
    const bHi = Math.min(max, bLo + step - 1);
    const overlap = Math.max(0, Math.min(hi, bHi) - Math.max(lo, bLo) + 1);
    if (overlap > 0) total += bins[i] * (overlap / (bHi - bLo + 1));
  }
  return { count: Math.round(total), lo, hi };
}

const seIdx20 = seP.indexOf(20);
const seIdx50 = seP.indexOf(50);
const seIdx80 = seP.indexOf(80);

export function summaryAt(pe, isTruth) {
  if (isTruth) {
    return [0.2, 0.5, 0.8].map((q) => Math.round(truthQuantileAt(pe, q)));
  }
  const qs = seQuantilesAt(pe);
  return [qs[seIdx20], qs[seIdx50], qs[seIdx80]];
}

export function formatOrdinal(pct) {
  const rounded = Math.round(pct);
  if (rounded < 1) return "below 1st";
  if (rounded > 99) return "above 99th";
  const suffix =
    rounded >= 11 && rounded <= 13
      ? "th"
      : { 1: "st", 2: "nd", 3: "rd" }[rounded % 10] || "th";
  return rounded + suffix;
}

export function estimateSePercentile(se, pe) {
  if (!Number.isFinite(se) || se <= 0) return null;
  const logVal = Math.log10(se);
  const qs = seQuantilesAt(pe);
  const last = qs.length - 1;
  if (logVal <= qs[0]) {
    const slope = (logit(seP[1] / 100) - logit(seP[0] / 100)) / (qs[1] - qs[0]);
    return 100 * sigmoid(logit(seP[0] / 100) + slope * (logVal - qs[0]));
  }
  if (logVal >= qs[last]) {
    const slope =
      (logit(seP[last] / 100) - logit(seP[last - 1] / 100)) /
      (qs[last] - qs[last - 1]);
    return 100 * sigmoid(logit(seP[last] / 100) + slope * (logVal - qs[last]));
  }
  for (let k = 0; k < last; k++) {
    if (logVal <= qs[k + 1]) {
      const f = (logVal - qs[k]) / (qs[k + 1] - qs[k]);
      return (
        100 *
        sigmoid(
          logit(seP[k] / 100) +
            f * (logit(seP[k + 1] / 100) - logit(seP[k] / 100)),
        )
      );
    }
  }
  return 50;
}

export function estimatedRank(se, pe) {
  const pct = estimateSePercentile(se, pe);
  return pct === null ? null : formatOrdinal(pct);
}

export function estimateTePercentile(te, pe) {
  if (!Number.isFinite(te) || te < 0) return null;
  const zeroShare = truthZeroAt(pe);
  if (te === 0) return { pct: null, zeroShare };
  const pos = truthPosQuantilesAt(pe);
  const ps = teP.map((p) => p / 100);
  const last = pos.length - 1;

  let u;
  // Report midpoint when te lands on a tied quantile plateau (common near 1 TE).
  let lo = -1;
  let hi = -1;
  for (let k = 0; k <= last; k++) {
    if (Math.abs(pos[k] - te) <= 1e-9) {
      if (lo === -1) lo = k;
      hi = k;
    }
  }
  if (lo !== -1) {
    u = (ps[lo] + ps[hi]) / 2;
  } else if (te < pos[0]) {
    u = ps[0] * (te / pos[0]);
  } else if (te > pos[last]) {
    let j = last - 1;
    while (j >= 0 && pos[j] >= pos[last] - 1e-9) j--;
    const slope =
      j >= 0
        ? (logit(ps[last]) - logit(ps[j])) /
          (Math.sqrt(pos[last]) - Math.sqrt(pos[j]))
        : 0.3;
    u = sigmoid(
      logit(ps[last]) + slope * (Math.sqrt(te) - Math.sqrt(pos[last])),
    );
  } else {
    u = 0.5;
    for (let k = 0; k < last; k++) {
      if (te < pos[k + 1]) {
        u =
          ps[k] + ((te - pos[k]) / (pos[k + 1] - pos[k])) * (ps[k + 1] - ps[k]);
        break;
      }
    }
  }
  u = Math.max(0, Math.min(1, u));
  return {
    pct: (zeroShare + (1 - zeroShare) * u) * 100,
    positivePct: u * 100,
    zeroShare,
  };
}

// The dashboard passes counts in a fragment so they stay out of requests and copied links.
export function readComparison() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (!params.has("pe")) return null;
  history.replaceState(history.state, "", location.pathname + location.search);
  const pe = Number(params.get("pe")),
    se = Number(params.get("se")),
    te = params.has("te") ? Number(params.get("te")) : null;
  if (
    !params.get("pe") ||
    !params.get("se") ||
    !Number.isInteger(pe) ||
    pe < 0 ||
    pe > max ||
    !Number.isFinite(se) ||
    se < 0
  )
    return null;
  return { pe, se, te: Number.isSafeInteger(te) && te >= 0 ? te : null };
}

function plot(width, isTruth, extraCeiling) {
  const h = width < 480 ? 240 : 288,
    left = 40,
    right = width - 12,
    bottom = h - 32;
  const x = (p) => left + ((right - left) * p) / max;
  const ceiling = isTruth
    ? Math.ceil(
        Math.max(
          100,
          extraCeiling,
          ...truth.points.map(([, j]) => j + 2),
          ...truth.pos.map((row) => row[teP.indexOf(80)] ?? 0),
        ) / 50,
      ) * 50
    : 24;
  // A square-root scale keeps zero visible and makes room for high-TE farms.
  const y = (v) =>
    bottom - (bottom - 14) * (isTruth ? Math.sqrt(v / ceiling) : v / ceiling);
  let body = "";
  const ticks = isTruth
    ? [0, 10, 30, 60, 100, 150, 250, 350, 500].filter((t) => t <= ceiling)
    : [0, 3, 6, 9, 12, 15, 18, 21, 24];
  for (const i of ticks) {
    const label = isTruth
      ? i
      : ["1", "1k", "1M", "1B", "1T", "1q", "1Q", "1s", "1S"][i / 3];
    body += `<path d="M${left} ${y(i)}H${right}" stroke="var(--line)"/><text x="${left - 7}" y="${y(i) + 4}" text-anchor="end">${label}</text>`;
  }
  for (let i = 0; i <= max; i += width < 500 ? 50 : 25)
    body += `<text x="${x(i)}" y="${bottom + 21}" text-anchor="middle">${i}</text>`;
  const points = isTruth ? truth.points : density;
  for (const [i, j, n] of points) {
    const value = isTruth ? j : j / 2 + 0.25;
    body += `<circle cx="${x(Math.min(max, i * step + (step - 1) / 2))}" cy="${y(value)}" r="${Math.min(width / 150, 1.5 + Math.sqrt(n) / 2.2)}" fill="var(--muted)" opacity="${Math.min(0.48, 0.08 + n / 150)}"/>`;
  }
  const curve = Array.from({ length: max + 1 }, (_, p) =>
    summaryAt(p, isTruth),
  );
  const [lower, median, upper] = [0, 1, 2].map((i) =>
    curve.map((row, p) => x(p).toFixed(1) + "," + y(row[i]).toFixed(1)),
  );
  body += `<polygon fill="var(--series)" opacity=".09" points="${lower.join(" ")} ${upper.slice().reverse().join(" ")}"/>`;
  for (const edge of [lower, upper]) {
    body += `<polyline fill="none" stroke="var(--muted)" opacity=".85" stroke-width="1.5" stroke-dasharray="4 3" points="${edge.join(" ")}"/>`;
  }
  body += `<polyline fill="none" stroke="var(--series)" stroke-width="3" points="${median.join(" ")}"/>`;
  body += "<g></g>";
  return { body, x, y, left, right, bottom, h, ceiling };
}

function parseTeInput(raw) {
  const text = String(raw).trim();
  if (!text) return null;
  const val = Number(text);
  return Number.isFinite(val) && val >= 0 && val <= 490
    ? Math.round(val)
    : null;
}

export function mountComparison(root, farm) {
  let pe = farm?.pe ?? 120,
    isTruth = false,
    seText = farm?.se > 0 ? displayNumber(farm.se) : "",
    teText = farm && farm.te !== null ? String(farm.te) : "",
    editedSe = false,
    editedTe = false,
    graph;
  root.innerHTML =
    farmSource("comparison", farm, true) +
    `<div class="sc-row"><input aria-label="Prophecy Eggs" type="number" min="0" max="${max}" step="1" value="${pe}"><input aria-label="Select Prophecy Eggs" type="range" min="0" max="${max}" value="${pe}"></div>
 <div class="sc-tabs"><button type="button">Soul Eggs</button><button type="button">Truth Eggs</button></div>
 <div class="sc-you"><label><span class="sc-you-label"></span><input class="sc-val"></label><span class="sc-rank" aria-live="polite"></span></div>
 <div class="sc-values" aria-live="polite"></div>
 <svg role="img"></svg>
 <div class="sc-note"></div>
 <div class="sc-key"></div>
 <div class="sc-source"><span></span> player records from contracts · <span>Collected ${sample.collectedAt}</span></div>`;
  const input = root.querySelector('[type="number"]'),
    range = root.querySelector('[type="range"]'),
    valLabel = root.querySelector(".sc-you-label"),
    valInput = root.querySelector(".sc-val"),
    rankEl = root.querySelector(".sc-rank"),
    svg = root.querySelector("svg"),
    values = root.querySelector(".sc-values"),
    note = root.querySelector(".sc-note"),
    tabs = root.querySelectorAll(".sc-tabs button");

  function currentValues() {
    const seVal =
      !editedSe && farm && farm.se > 0 ? farm.se : parseEggNumber(seText);
    const teVal =
      !editedTe && farm && farm.te !== null ? farm.te : parseTeInput(teText);
    return { seVal, teVal };
  }

  function syncValInput() {
    if (isTruth) {
      valLabel.textContent = "Your Truth Eggs";
      valInput.type = "number";
      valInput.inputMode = "numeric";
      valInput.removeAttribute("autocapitalize");
      valInput.removeAttribute("autocomplete");
      valInput.removeAttribute("spellcheck");
      valInput.min = "0";
      valInput.max = "490";
      valInput.placeholder = "e.g. 25";
      valInput.value = teText;
    } else {
      valLabel.textContent = "Your Soul Eggs";
      valInput.type = "text";
      valInput.inputMode = "text";
      valInput.setAttribute("autocapitalize", "off");
      valInput.setAttribute("autocomplete", "off");
      valInput.spellcheck = false;
      valInput.setAttribute("spellcheck", "false");
      valInput.removeAttribute("min");
      valInput.removeAttribute("max");
      valInput.placeholder = "e.g. 50Q";
      valInput.value = seText;
    }
  }

  function update() {
    const row = summaryAt(pe, isTruth);
    values.innerHTML = ["20th percentile", "Median", "80th percentile"]
      .map(
        (label, i) =>
          `<div>${label}<strong>${isTruth ? row[i] + " TE" : displayNumber(10 ** row[i])}</strong></div>`,
      )
      .join("");
    const { seVal, teVal } = currentValues();
    let marker = null;
    if (isTruth) {
      if (teVal !== null) {
        const res = estimateTePercentile(teVal, pe);
        if (teVal === 0) {
          rankEl.textContent =
            res.zeroShare < 0.005
              ? `Below 1st percentile at ${pe} PE`
              : `In the ${Math.round(res.zeroShare * 100)}% with 0 TE at ${pe} PE`;
        } else {
          rankEl.textContent = `Estimated ${formatOrdinal(res.pct)} percentile at ${pe} PE`;
        }
        marker = { pe, v: teVal };
      } else {
        rankEl.textContent = "";
      }
    } else {
      if (seVal !== null) {
        rankEl.textContent = `Estimated ${estimatedRank(seVal, pe)} percentile at ${pe} PE`;
        if (seVal <= 1e24) {
          marker = { pe, v: Math.log10(seVal) };
        }
      } else {
        rankEl.textContent = seText.trim() ? "Try e.g. 50Q or 1e20" : "";
      }
    }

    const { x, y, bottom } = graph;
    const diamond = marker
      ? `<path transform="translate(${x(marker.pe)} ${y(marker.v)})" d="M0 -7L7 0 0 7 -7 0Z" stroke="white" stroke-width="1.5" fill="var(--ink)"/>`
      : "";
    svg.querySelector("g").innerHTML =
      `<path d="M${x(pe)} 10V${bottom}" stroke="var(--ink)" stroke-dasharray="4 3"/>` +
      row
        .map(
          (v, i) =>
            `<circle cx="${x(pe)}" cy="${y(v)}" r="${i === 1 ? 4.5 : 3.5}" fill="${i === 1 ? "var(--series)" : "white"}" stroke="${i === 1 ? "white" : "var(--muted)"}" stroke-width="1.5"/>`,
        )
        .join("") +
      diamond;
    const caption = isTruth
      ? "Estimated Truth Eggs (square-root scale) by Prophecy Eggs"
      : "Soul Eggs (log scale) by Prophecy Eggs";
    const nearby = nearbyPlayers(pe, isTruth);
    const nearbyText = nearby
      ? `~${nearby.count.toLocaleString("en-US")} players in ${nearby.lo}–${nearby.hi} PE`
      : "";
    svg.setAttribute("aria-label", caption);
    note.textContent =
      isTruth || !nearbyText ? caption : `${caption} · ${nearbyText}`;
    root.querySelector(".sc-key").textContent = isTruth
      ? "The solid line marks the median TE at each PE count. The dashed lines mark the 20th and 80th percentiles."
      : "The dashed lines enclose the middle 60% at each PE count. If your farm falls below the lower line, try a few prestige runs.";
    const available = farm && (!isTruth || farm.te !== null);
    const matches =
      available &&
      input.value !== "" &&
      Number(input.value) === farm.pe &&
      (isTruth ? !editedTe : !editedSe);
    root.querySelector(".farm-source").outerHTML = farmSource(
      "comparison",
      available,
      matches,
    );
    if (available) {
      const amount = isTruth ? farm.te + " TE" : displayNumber(farm.se) + " SE";
      note.textContent = "Your farm · " + amount + " at " + farm.pe + " PE";
      const back = root.querySelector("[data-farm-reset]");
      if (back)
        back.onclick = () => {
          if (isTruth) {
            editedTe = false;
            teText = String(farm.te);
          } else {
            editedSe = false;
            seText = farm.se > 0 ? displayNumber(farm.se) : "";
          }
          syncValInput();
          select(farm.pe);
          input.focus({ preventScroll: true });
        };
    }
    if (isTruth) {
      const zeroShare = document.createElement("div");
      zeroShare.textContent = nearbyText
        ? `${Math.round(truthZeroAt(pe) * 100)}% have 0 TE near ${pe} PE · ${nearbyText}`
        : `${Math.round(truthZeroAt(pe) * 100)}% have 0 TE near ${pe} PE`;
      note.append(zeroShare);
    } else if (available && nearbyText) {
      const nearbyEl = document.createElement("div");
      nearbyEl.textContent = nearbyText;
      note.append(nearbyEl);
    }
  }

  function draw() {
    root.querySelector(".sc-source span").textContent = (
      isTruth ? truth.count : sample.count
    ).toLocaleString("en-US");
    root.toggleAttribute("data-truth", isTruth);
    const width = Math.max(240, Math.round(root.clientWidth) || 600);
    const { teVal } = currentValues();
    const extraCeiling = Math.max(farm?.te ?? 0, teVal ?? 0);
    graph = plot(width, isTruth, extraCeiling);
    svg.setAttribute("viewBox", `0 0 ${width} ${graph.h}`);
    svg.innerHTML = graph.body;
    tabs.forEach((b, i) =>
      b.setAttribute("aria-pressed", String(Boolean(i) === isTruth)),
    );
    update();
  }

  function select(p, typing = false) {
    pe = clamp(p);
    range.value = pe;
    if (!typing) input.value = pe;
    update();
  }

  syncValInput();
  range.oninput = () => select(+range.value);
  input.oninput = () => {
    if (input.value !== "") select(+input.value, true);
    else update();
  };
  input.onchange = () => select(input.value === "" ? pe : +input.value);
  valInput.oninput = () => {
    if (isTruth) {
      teText = valInput.value;
      editedTe = true;
      const teVal = parseTeInput(teText);
      if (teVal !== null && teVal > graph.ceiling) {
        draw();
        return;
      }
    } else {
      seText = valInput.value;
      editedSe = true;
    }
    update();
  };
  valInput.onchange = () => {
    if (isTruth && parseTeInput(teText) !== null) draw();
  };
  svg.onclick = (e) => {
    const { left, right } = graph;
    select(
      ((e.clientX - svg.getBoundingClientRect().left - left) * max) /
        (right - left),
    );
  };
  tabs.forEach(
    (b, i) =>
      (b.onclick = () => {
        isTruth = Boolean(i);
        syncValInput();
        draw();
      }),
  );
  draw();
  const observer = new ResizeObserver(draw);
  observer.observe(root);
  return () => observer.disconnect();
}
