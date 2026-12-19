import sample from "../data/soul-comparison.json" with { type: "json" };
import { displayNumber } from "../ui/display.js";

// TE quantiles use the same local PE weighting as SE. Zero is a measured count.
// Density cells use 10 PE bins, with zero TE separate from 5 TE groups.
const { logSE, truth, density } = sample,
  max = logSE.length - 1;
const clamp = (p) => Math.max(0, Math.min(max, Math.round(p)));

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

// Interpolate log odds on either side of the median. The odds at the
// 20th and 80th percentiles are 1:4 and 4:1 respectively.
export function estimatedRank(se, [lo, mid, hi]) {
  const delta = Math.log10(se) - mid;
  const width = delta < 0 ? mid - lo : hi - mid;
  const pct = Math.round(100 / (1 + 4 ** (-delta / width)));
  if (pct === 0) return "below 1st";
  if (pct === 100) return "above 99th";
  const suffix =
    pct >= 11 && pct <= 13
      ? "th"
      : { 1: "st", 2: "nd", 3: "rd" }[pct % 10] || "th";
  return pct + suffix;
}

function plot(width, isTruth, farm) {
  const h = width < 480 ? 240 : 288,
    left = 40,
    right = width - 12,
    bottom = h - 32;
  const x = (p) => left + ((right - left) * p) / max;
  const ceiling = isTruth
    ? Math.ceil(
        Math.max(
          100,
          farm?.te ?? 0,
          ...truth.points.map(([, j]) => j + 2),
          ...truth.curve.map((row) => row[2]),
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
  const points = isTruth ? truth.points : density,
    curve = isTruth ? truth.curve : logSE;
  for (const [i, j, n] of points) {
    const value = isTruth ? j : j / 2 + 0.25;
    body += `<circle cx="${x(Math.min(max, i * 10 + 4.5))}" cy="${y(value)}" r="${Math.min(width / 110, 2 + Math.sqrt(n) / 2)}" fill="var(--muted)" opacity="${Math.min(0.48, 0.08 + n / 150)}"/>`;
  }
  const [lower, median, upper] = [0, 1, 2].map((i) =>
    curve.map((row, p) => x(p).toFixed(1) + "," + y(row[i]).toFixed(1)),
  );
  body += `<polygon fill="var(--series)" opacity=".09" points="${lower.join(" ")} ${upper.slice().reverse().join(" ")}"/>`;
  for (const edge of [lower, upper]) {
    body += `<polyline fill="none" stroke="var(--muted)" opacity=".85" stroke-width="1.5" stroke-dasharray="4 3" points="${edge.join(" ")}"/>`;
  }
  body += `<polyline fill="none" stroke="var(--series)" stroke-width="3" points="${median.join(" ")}"/>`;
  body += "<g></g>";
  if (farm && (isTruth ? farm.te !== null : farm.se > 0 && farm.se <= 1e24)) {
    body += `<path transform="translate(${x(farm.pe)} ${y(isTruth ? farm.te : Math.log10(farm.se))})" d="M0 -7L7 0 0 7 -7 0Z" stroke="white" stroke-width="1.5" fill="var(--ink)"/>`;
  }
  return { body, x, y, left, right, bottom, h };
}

export function mountComparison(root, farm) {
  let pe = farm?.pe ?? 120,
    isTruth = false,
    graph;
  root.innerHTML = `<div class="sc-row"><input aria-label="Prophecy Eggs" type="number" min="0" max="${max}" value="${pe}"><input aria-label="Select Prophecy Eggs" type="range" min="0" max="${max}" value="${pe}"></div>
 <div class="sc-tabs"><button type="button">Soul Eggs</button><button type="button">Truth Eggs</button></div>
 <div class="sc-values" aria-live="polite"></div>
 <svg role="img"></svg>
 <div class="sc-note"></div>
 <div class="sc-key"></div>
 <div class="sc-source"><span></span> player records from contracts · <span>Collected Dec 19, 2026</span></div>`;
  const input = root.querySelector('[type="number"]'),
    range = root.querySelector('[type="range"]'),
    svg = root.querySelector("svg"),
    values = root.querySelector(".sc-values"),
    note = root.querySelector(".sc-note"),
    tabs = root.querySelectorAll("button");
  function update() {
    const row = isTruth ? truth.curve[pe] : logSE[pe];
    values.innerHTML = ["20th percentile", "Median", "80th percentile"]
      .map(
        (label, i) =>
          `<div>${label}<strong>${isTruth ? row[i] + " TE" : displayNumber(10 ** row[i])}</strong></div>`,
      )
      .join("");
    const { x, y, bottom } = graph;
    svg.querySelector("g").innerHTML =
      `<path d="M${x(pe)} 10V${bottom}" stroke="var(--ink)" stroke-dasharray="4 3"/>` +
      row
        .map(
          (v, i) =>
            `<circle cx="${x(pe)}" cy="${y(v)}" r="${i === 1 ? 4.5 : 3.5}" fill="${i === 1 ? "var(--series)" : "white"}" stroke="${i === 1 ? "white" : "var(--muted)"}" stroke-width="1.5"/>`,
        )
        .join("");
    const caption = isTruth
      ? "Estimated Truth Eggs (square-root scale) by Prophecy Eggs"
      : "Soul Eggs (log scale) by Prophecy Eggs";
    svg.setAttribute("aria-label", caption);
    note.textContent = caption;
    root.querySelector(".sc-key").textContent = isTruth
      ? "The solid line marks the median TE at each PE count. The dashed lines mark the 20th and 80th percentiles."
      : "The dashed lines enclose the middle 60% at each PE count. If your farm falls below the lower line, try a few prestige runs.";
    if (farm && (!isTruth || farm.te !== null)) {
      const back = document.createElement("button");
      back.type = "button";
      const amount = isTruth ? farm.te + " TE" : displayNumber(farm.se) + " SE";
      back.textContent =
        "◆ " + "Your farm · " + amount + " at " + farm.pe + " PE";
      back.onclick = () => select(farm.pe);
      note.replaceChildren(back);
      if (pe === farm.pe && !isTruth) {
        const rank = estimatedRank(farm.se, logSE[pe]);
        const result = document.createElement("strong");
        result.textContent = "Estimated " + rank + " percentile";
        note.append(result);
      }
    }
    if (isTruth) {
      const zeroShare = document.createElement("div");
      zeroShare.textContent = truth.zero[pe] + "% have 0 TE near " + pe + " PE";
      note.append(zeroShare);
    }
  }
  function draw() {
    root.querySelector(".sc-source span").textContent = (
      isTruth ? truth.count : sample.count
    ).toLocaleString("en-US");
    root.toggleAttribute("data-truth", isTruth);
    const width = Math.max(240, Math.round(root.clientWidth) || 600);
    graph = plot(width, isTruth, farm);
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
  range.oninput = () => select(+range.value);
  input.oninput = () => {
    if (input.value !== "") select(+input.value, true);
  };
  input.onchange = () => select(input.value === "" ? pe : +input.value);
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
        draw();
      }),
  );
  draw();
  const observer = new ResizeObserver(draw);
  observer.observe(root);
  return () => observer.disconnect();
}
