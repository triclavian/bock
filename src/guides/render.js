import { gearIcon } from "../ui/artifact-glow.js";
import { farmSource } from "./farm-source.js";
import {
  gussets,
  diamondEstimate,
  housingDelay,
  purchaseLabel,
  runEstimate,
  planEB,
  plannedGear,
  maxColleggtibleIHR,
  peggBonuses,
  gearOptions,
  awayMultiplier,
  formatDiamondEB,
} from "./diamond.js";
import { esc, displayNumber, durationMinutes } from "../ui/display.js";
import { reading } from "./content/reading.js";
import { diagrams } from "./diagrams.js";
import { assetUrl } from "../ui/asset-url.js";
import { nextJoke } from "../ui/tooltip-jokes.js";
import { POV_FACTS, shiftBudget } from "../domain/pov.js";
import { formatApproxDuration, unpackGearSet } from "./content/pov-paths.js";
import {
  CATEGORIES,
  GUIDES,
  epicChecklist,
  BOOST_COMBOS,
} from "./content/index.js";

const iconImg = (file, cls = "") =>
  `<img src="${esc(assetUrl("/assets/" + file))}" alt="" loading="lazy"${cls ? ` class="${cls}"` : ""}>`;

const categoryMap = new Map(CATEGORIES.map((c) => [c.id, c]));

// Precompute shift curve on a large reference SE balance (1 s = 1e21) so percentages match real mid/late accounts.
const SHIFT_REF_SE = 1e21;
const SHIFT_CURVE = shiftBudget(SHIFT_REF_SE, 0);

export function shiftMetrics(count) {
  const n = Math.max(1, Math.min(250, Math.round(Number(count) || 1)));
  const point = SHIFT_CURVE.points[n - 1];
  const stepPct = point ? point.percent : 0;
  const remainPct = point ? (point.after / SHIFT_REF_SE) * 100 : 0;
  const advice =
    remainPct >= 95
      ? "Batch upgrades, but don’t wait a day to save one shift."
      : remainPct >= 80
        ? "Aim for a Truth Egg milestone on each stop."
        : remainPct >= 40
          ? "Skip repeat stops unless they unlock a major upgrade."
          : "Check your farm’s shift budget before another loop.";
  const verdict = `After ${n} ${n === 1 ? "shift" : "shifts"}, you’ve spent ${remainPct > 99.9 ? "less than 0.1" : (100 - remainPct).toFixed(1)}% of your starting SE. ${advice}`;
  return { count: n, stepPct, remainPct, verdict };
}

const FUEL_TANK_SIZES = [0.002, 0.2, 10, 100, 200, 300, 400, 500];

function fuelTankPlan(capacityT, parkDarkMatter) {
  const cap = FUEL_TANK_SIZES.includes(Number(capacityT))
    ? Number(capacityT)
    : 100;
  const perLaunchInTank = parkDarkMatter ? 14 : 20;
  const launches = Math.floor(cap / perLaunchInTank);
  const fuels = [
    ["Tachyon", "tachyon", 2],
    ["Dilithium", "dilithium", 6],
    ["Antimatter", "antimatter", 6],
    ["Dark Matter", "darkmatter", 6],
  ];
  const slices = fuels
    .slice(0, parkDarkMatter ? 3 : 4)
    .map(([name, cls, amount]) => ({
      name,
      cls,
      icon: "egg_" + cls + ".png",
      amountT: launches * amount,
      pct: (100 * launches * amount) / cap,
    }));
  return {
    cap,
    parkDarkMatter,
    launches,
    slices,
    free: cap - launches * perLaunchInTank,
  };
}

const POV_MENUS = ["Research", "Habs", "Vehicles", "Silos", "Ships"];

export function renderSidebar(activeSlug) {
  const groups = CATEGORIES.map((cat) => {
    const catGuides = GUIDES.filter((g) => g.category === cat.id);
    const items = catGuides
      .map(
        (g) =>
          `<li><a class="g-nav-link${activeSlug === g.slug ? " active" : ""}" href="/guides/${esc(g.slug)}" data-guide-slug="${esc(g.slug)}"${activeSlug === g.slug ? ' aria-current="page"' : ""}>${iconImg(g.icon)}<span>${esc(g.shortTitle)}</span></a></li>`,
      )
      .join("");
    return `<div class="g-nav-group">
      <h2 class="g-nav-heading">${esc(cat.title)}</h2>
      <ul class="g-nav-list">${items}</ul>
    </div>`;
  }).join("");

  return (
    `<a class="g-nav-home${!activeSlug ? " active" : ""}" href="/guides" data-guide-slug=""${!activeSlug ? ' aria-current="page"' : ""}>All guides <span class="g-nav-count">${GUIDES.length}</span></a>` +
    groups
  );
}

export function renderOverview(activeCategory = "all") {
  const heroIcons = [
    "egg_edible.png",
    "egg_soul.png",
    "egg_of_prophecy.png",
    "afx_ship_atreggies.png",
    "afx_tachyon_deflector_4.png",
    "egg_truth.png",
  ]
    .map((f) => `<div class="g-hero-tile">${iconImg(f)}</div>`)
    .join("");

  const category = categoryMap.get(activeCategory);
  if (category) {
    const links = GUIDES.filter((g) => g.category === category.id)
      .map(
        (g) =>
          `<li><a href="/guides/${esc(g.slug)}" data-guide-slug="${esc(g.slug)}">${iconImg(g.icon)}<span class="g-link-title">${esc(g.title)}</span><span class="g-arrow" aria-hidden="true">→</span></a></li>`,
      )
      .join("");
    return `<button class="g-back" type="button" data-cat-filter="all">← All topics</button>
      <section class="g-cat-card"><h1>${esc(category.title)}</h1><ul class="g-cat-links">${links}</ul></section>`;
  }

  const topics = CATEGORIES.map(
    (cat) =>
      `<button class="g-cat-card" type="button" data-cat-filter="${esc(cat.id)}">
        ${iconImg(cat.icon)}
        <span><strong>${esc(cat.title)}</strong><small>${esc(cat.hint)}</small></span>
        <span aria-hidden="true">→</span>
      </button>`,
  ).join("");

  return `
    <section class="g-hero">
      <div>
        <h1>Simple Egg, Inc. Guides</h1>
        <p>Straight answers for absurdly big chicken numbers.</p>
      </div>
      <div class="g-hero-icons" aria-hidden="true">${heroIcons}</div>
    </section>
    <div class="g-cat-grid">${topics}</div>
  `;
}

export function renderSearchResults(query, matches) {
  const header = `<div class="g-search-head"><h1>Search: “${esc(query)}” <span class="g-result-count">(${matches.length})</span></h1><button type="button" class="g-clear-btn" id="clear-search">Clear search</button></div>`;
  if (!matches.length) {
    return (
      header +
      `<div class="g-empty"><p>No guides matched “${esc(query)}”. Try terms like <strong>lunarstige</strong>, <strong>ships</strong>, <strong>epic research</strong>, <strong>soul mirror</strong>, <strong>PoV</strong>, or <strong>enlightenment</strong>.</p><em class="tooltip-joke">${esc(nextJoke("emptySearch"))}</em></div>`
    );
  }
  const items = matches
    .map((m) => {
      const cat = categoryMap.get(m.guide.category);
      const href = `/guides/${esc(m.guide.slug)}${m.sectionId ? "#" + esc(m.sectionId) : ""}`;
      return `<a class="g-result-item" href="${href}" data-guide-slug="${esc(m.guide.slug)}"${m.sectionId ? ` data-section-id="${esc(m.sectionId)}"` : ""}>${iconImg(m.guide.icon)}<div><div class="g-result-meta">${esc(cat ? cat.title : "")}${m.sectionTitle ? " · " + esc(m.sectionTitle) : ""}</div><strong>${esc(m.guide.title)}</strong><p>${esc(m.snippet || m.guide.summary)}</p></div></a>`;
    })
    .join("");
  return header + `<div class="g-result-list">${items}</div>`;
}

function renderEpicChecklist(doneSet, permit, farm) {
  const matches =
    farm &&
    permit === farm.permit &&
    doneSet.size === farm.epicDone.length &&
    farm.epicDone.every((id) => doneSet.has(id));
  const checklist = epicChecklist(permit);
  const total = checklist.reduce((sum, t) => sum + t.items.length, 0);
  const doneCount = checklist.reduce(
    (sum, t) => sum + t.items.filter((i) => doneSet.has(i.id)).length,
    0,
  );
  const pct = total ? Math.round((doneCount / total) * 100) : 0;

  const tiers = checklist
    .map(
      (t) =>
        `<div class="g-check-tier"><div class="g-check-tier-title">${esc(t.tier)}</div><div class="g-check-grid">${t.items
          .map((item) => {
            const checked = doneSet.has(item.id);
            return `<label class="g-check-item${checked ? " is-done" : ""}"><input type="checkbox" data-epic-id="${esc(item.id)}"${checked ? " checked" : ""}>${iconImg(item.icon)}<div><strong>${esc(item.name)}</strong><span>${esc(item.note)}</span></div></label>`;
          })
          .join(
            "",
          )}</div>${t.milestone ? `<div class="g-check-note"${t.anchor ? ` id="${esc(t.anchor)}"` : ""}><strong>${esc(t.milestone)}</strong> ${esc(t.advice)}</div>` : ""}</div>`,
    )
    .join("");

  return `<div class="g-widget" id="epic-checklist-widget">
    ${farmSource("epic", farm, matches)}
    <div class="g-widget-head">
      <div><h3>Check off each maxed upgrade</h3><p>${farm ? "Edits last until reload." : "Progress is saved on this device."}</p></div>
      <div class="g-check-progress">
        <span id="epic-progress-text">${doneCount} / ${total} done</span>
        <span class="g-progress-track" aria-hidden="true"><span id="epic-progress-bar" style="width:${pct}%"></span></span>
        ${doneCount > 0 ? '<button type="button" class="g-clear-btn" id="epic-reset-btn">Reset</button>' : ""}
      </div>
    </div>
    <div class="g-widget-head g-permit-bar">
      <div class="g-segmented" role="group" aria-label="Permit type">
        <button type="button" data-permit-choice="pro" aria-pressed="${permit === "pro"}">Pro Permit</button>
        <button type="button" data-permit-choice="standard" aria-pressed="${permit === "standard"}">Standard</button>
      </div>
      <p>${permit === "pro" ? "Ten silos let you wait until Tier 5 for Silo Capacity." : "With only two silos, prioritize Silo Capacity in Tier 2."}</p>
    </div>
    ${tiers}
  </div>`;
}

function renderLoadouts(rows) {
  return `<div class="g-loadout-list">${rows
    .map(
      (r) =>
        `<div class="g-loadout-row"><div class="g-loadout-top"><strong>${esc(r.name)}</strong><span>${esc(r.note)}</span></div><div class="g-items-strip">${r.items
          .map(
            (it) =>
              `<span class="g-item-card">${iconImg(it.icon)}<span>${esc(it.name)}</span>${it.sub ? `<small>${esc(it.sub)}</small>` : ""}</span>`,
          )
          .join("")}</div></div>`,
    )
    .join("")}</div>`;
}

function renderBoostCombos(group, permit, farm) {
  const data = BOOST_COMBOS[group];
  if (!data) return "";
  const activePermit = permit === "standard" ? "standard" : "pro";
  return `<div class="g-widget" data-boost-group="${esc(group)}">
    ${farmSource("permit", farm, permit === farm?.permit)}
    <div class="g-widget-head">
      <div><h3>Boost Combos</h3><p>Matching boosts add. Different types multiply. Boost Beacons amplify other boosts except Soul Mirrors.</p></div>
      <div class="g-segmented" role="group" aria-label="Permit type">
        <button type="button" data-permit-choice="pro" aria-pressed="${activePermit === "pro"}">Pro Permit (5 boosts)</button>
        <button type="button" data-permit-choice="standard" aria-pressed="${activePermit === "standard"}">Standard (2 boosts)</button>
      </div>
    </div>
    ${group === "contract" ? '<p><a href="/guides/prestige-preload#preload-steps" data-guide-slug="prestige-preload" data-section-id="preload-steps">Start boosts in your Dilithium set</a>, then switch to your hatchery set.</p>' : ""}
    ${renderLoadouts(data[activePermit])}
  </div>`;
}

export function shiftPosition({ count, remainPct }) {
  return `translate(${44 + count * 1.4} ${114 - remainPct})`;
}

function shiftChart(metrics) {
  const points = SHIFT_CURVE.points.slice(0, 220).map((step) => {
    const remaining = (step.after / SHIFT_REF_SE) * 100;
    return `${44 + step.step * 1.4},${(114 - remaining).toFixed(2)}`;
  });
  return `<svg class="g-shift-chart" viewBox="0 0 366 147" role="img" aria-label="The balance declines slowly at first, then steeply between 100 and 200 shifts.">
    <g fill="var(--muted)" font-size="12">
      ${[100, 50, 0].map((n) => `<path d="M44 ${114 - n}h308" stroke="var(--line-strong)"/><text x="38" y="${118 - n}" text-anchor="end">${n}%</text>`).join("")}
      ${[0, 50, 100, 150, 200].map((n) => `<text x="${44 + n * 1.4}" y="133" text-anchor="middle">${n}</text>`).join("")}
    </g>
    <path d="M44 14 L${points.join(" ")} V114 H44 Z" fill="var(--soul)" opacity=".09"/>
    <polyline points="44,14 ${points.join(" ")}" fill="none" stroke="var(--soul)" stroke-width="2.5"/>
    <g id="shift-point" transform="${shiftPosition(metrics)}">
      <circle r="10" fill="var(--accent)" opacity=".15"/>
      <circle r="5" fill="var(--accent)" stroke="var(--panel)" stroke-width="2"/>
    </g>
  </svg>`;
}

function renderShiftExplorer(shiftCount) {
  const m = shiftMetrics(shiftCount);
  const tableMilestones = [25, 50, 75, 100, 150, 200]
    .map((n) => {
      const s = shiftMetrics(n);
      return `<tr><td class="g-num">Shift #${n}</td><td class="g-num">${s.stepPct < 0.1 ? s.stepPct.toFixed(3) : s.stepPct.toFixed(2)}%</td><td class="g-num">${s.remainPct.toFixed(1)}%</td></tr>`;
    })
    .join("");

  return `<div class="g-widget" id="shift-explorer-widget">
    <div class="g-widget-head">
      <div><h3>Interactive Shift Cost Check</h3><p>Example starting at 1 s (10²¹) SE and 0 shifts, using Bock's exact shiftCost formula.<em class="tooltip-joke">${esc(nextJoke("shiftBudget"))}</em></p></div>
    </div>
    <strong class="g-shift-caption">Starting Soul Eggs left by shift count</strong>
    ${shiftChart(m)}
    <div class="g-shift-controls">
      <label for="shift-slider">Total shifts: <strong id="shift-count-val">${m.count}</strong></label>
      <input id="shift-slider" class="g-shift-range" type="range" min="1" max="220" value="${m.count}" aria-label="Total PoV shifts" aria-describedby="shift-remain-pct">
    </div>
    <p class="g-shift-verdict" id="shift-verdict">${esc(m.verdict)}</p>
    <div class="g-shift-stats">
      <div class="g-shift-stat"><span>Cost of shift #${m.count}</span><b id="shift-step-pct">${m.stepPct < 0.1 ? m.stepPct.toFixed(3) : m.stepPct.toFixed(2)}%</b></div>
      <div class="g-shift-stat"><span>Starting SE remaining</span><b id="shift-remain-pct">${m.remainPct.toFixed(1)}%</b></div>
      <div class="g-shift-stat"><span>Target TE at 2/shift</span><b id="shift-te-target">~${m.count * 2} TE</b></div>
    </div>
    <div class="g-table-wrap" style="margin-top:14px">
      <table class="g-table">
        <thead><tr><th>Milestone</th><th>Cost of That Shift</th><th>Starting SE Left</th></tr></thead>
        <tbody>${tableMilestones}</tbody>
      </table>
    </div>
  </div>`;
}

function renderBottleneckPipeline(stages) {
  return `<div class="g-pipeline">${stages
    .map(
      (s, idx) =>
        `${idx > 0 ? '<span class="g-pipe-arrow" aria-hidden="true">→</span>' : ""}<div class="g-pipe-card"><div class="g-pipe-head"><span class="g-pipe-num">${esc(s.num)}</span>${iconImg(s.icon)}<strong>${esc(s.title)}</strong></div><svg viewBox="0 0 100 6" width="100%" aria-hidden="true"><rect width="100" height="6" rx="3" fill="var(--line)"/><rect width="${[100, 45, 100, 25][idx]}" height="6" rx="3" fill="${idx % 2 ? "var(--accent)" : "var(--red)"}"/></svg><span class="g-pipe-sign">${esc(s.sign)}</span><p>${esc(s.fix)}</p></div>`,
    )
    .join("")}</div>`;
}

function renderWeeklyStrip(days) {
  return `<div class="g-week-strip">${days
    .map(
      (d) =>
        `<div class="g-week-day"><span class="g-week-label">${esc(d.day)}</span><strong>${esc(d.event)}</strong><p>${esc(d.action)}</p></div>`,
    )
    .join("")}</div>`;
}

function renderPrestigeCurve(caption) {
  return `<div class="g-curve-card">
    <svg class="g-curve-svg" viewBox="0 0 420 155" role="img" aria-label="Diminishing returns curve of Soul Eggs versus Bocks">
      <rect x="44" y="16" width="118" height="106" rx="6" fill="var(--green-tint)" />
      <rect x="162" y="16" width="234" height="106" rx="6" fill="var(--soft)" />
      <line x1="44" y1="122" x2="396" y2="122" stroke="var(--line)" stroke-width="1.5" />
      <line x1="44" y1="16" x2="44" y2="122" stroke="var(--line)" stroke-width="1.5" />
      <path d="M 44 122 C 62 72, 95 48, 162 39 C 245 29, 325 26, 396 24" fill="none" stroke="var(--soul)" stroke-width="3.2" stroke-linecap="round" />
      <circle cx="162" cy="39" r="5" fill="var(--green)" stroke="var(--panel)" stroke-width="2" />
      <g font-size="17" text-anchor="middle">
        <text x="102" y="36" font-weight="700" fill="var(--green)">Prestige</text>
        <text x="280" y="72" font-weight="700" fill="var(--ink-soft)">Slower gains</text>
        <text x="220" y="146" fill="var(--muted)">Bocks earned →</text>
        <text x="18" y="72" fill="var(--muted)" transform="rotate(-90 18 72)">Soul Eggs</text>
      </g>
    </svg>
    <p class="g-curve-caption">${esc(caption)}</p>
  </div>`;
}

function renderShipRoadmap(block) {
  const shortItems = block.shortShips
    .map(
      (s) =>
        `<span class="g-ship-chip">${s.icon ? iconImg(s.icon) : `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#666a7c" d="M4 21v-6l5-4h6l5 4v6l-8-4z"/><path fill="#9395dc" d="M8 17V9Q8 5 12 1Q16 5 16 9V17Z"/><circle cx="12" cy="9" r="2" fill="white"/><path d="M10 18h4l-2 6Z" fill="#efad35"/></svg>`}<span>${s.num}. ${esc(s.name)}</span></span>`,
    )
    .join("");
  const f = block.finalShip;
  return `<div class="g-ship-roadmap">
    <div class="g-ship-zone shorts">
      <div class="g-ship-zone-head">
        <span class="g-ship-tag">Ships 1–10</span>
        <strong>Send Shorts to unlock the next ship</strong>
      </div>
      <div class="g-ship-list">${shortItems}</div>
    </div>
    <div class="g-ship-zone final">
      <div class="g-ship-zone-head">
        <span class="g-ship-tag final">Ship 11</span>
        <strong>Switch to Extended Here</strong>
      </div>
      <div class="g-ship-final-row">
        ${iconImg(f.icon)}
        <div><strong>${esc(f.name)}</strong><span>${esc(f.sub)}</span></div>
      </div>
    </div>
  </div>`;
}

function renderFuelTankCalc(tankCap, parkDarkMatter, farm) {
  const plan = fuelTankPlan(tankCap, parkDarkMatter);
  const sizeBtns = FUEL_TANK_SIZES.filter((s) => s >= 10 || s === plan.cap)
    .map(
      (s) =>
        `<button type="button" data-fuel-cap="${s}" aria-pressed="${plan.cap === s}">${s < 1 ? s * 1000 + "B" : s + "T"}</button>`,
    )
    .join("");
  const barSegs = plan.slices
    .map(
      (sl) =>
        `<span class="g-fuel-seg ${esc(sl.cls)}" style="width:${sl.pct}%" title="${esc(sl.name)}: ${sl.amountT}T"></span>`,
    )
    .join("");
  const legend = plan.slices
    .map(
      (sl) =>
        `<div class="g-fuel-pill ${esc(sl.cls)}">${iconImg(sl.icon)}<div><strong>${esc(sl.name)}</strong><span>${sl.amountT}T (${Math.round(sl.pct)}%)</span></div></div>`,
    )
    .join("");

  return `<div class="g-widget" id="fuel-tank-widget">
    ${farm && farm.tank == null ? '<div class="farm-source" role="status"><span>Tank size unavailable · Using manual settings</span></div>' : farmSource("fuel", farm, tankCap === farm?.tank / 1e12)}
    <div class="g-widget-head">
      <div><h3>ExLiner fuel planner</h3><p>Pick your Fuel Tank size to see exact fills and launches per refill.</p></div>
      <div class="g-segmented" role="group" aria-label="Fuel tank capacity">${sizeBtns}</div>
    </div>
    <div class="g-fuel-toggle-row">
      <label class="g-fuel-check"><input type="checkbox" id="fuel-park-dm"${plan.parkDarkMatter ? " checked" : ""}><span>Park home farm on Dark Matter (only tank 3 fuels)</span></label>
      <span class="g-fuel-launches"><strong id="fuel-launches-val">${plan.launches}</strong> ExLiner launches / refill</span>
    </div>
    <div class="g-fuel-bar" aria-label="Fuel tank split">${barSegs}</div>
    <p role="status">${plan.launches ? plan.free + "T spare after whole launches." : "Too small for one refill. Visit the fuel farms or upgrade your tank."}</p>
    ${plan.launches ? `<div class="g-fuel-legend">${legend}</div>` : ""}
  </div>`;
}

function deliveryTruck(laid, capacity) {
  const shipped = Math.min(laid, capacity);
  const spare = capacity - shipped;
  const caption = spare
    ? `${spare} empty spaces`
    : `${laid - shipped} left behind`;
  const eggs = Array.from({ length: Math.max(laid, capacity) }, (_, i) => {
    const loaded = i < shipped;
    const color = loaded ? "#92400e" : spare ? "#3b82f6" : "#dc2626";
    return `<g transform="translate(${202 - 22 * i} 33)">
      ${loaded ? '<g class="g-cargo">' : ""}
      <path d="M0 -11C-4 -11 -8 -2 -8 3a8 8 0 0 0 16 0C8 -2 4 -11 0 -11Z" fill="${loaded ? "#fef3c7" : spare ? "none" : "#fee2e2"}" stroke="${color}" stroke-width="1.6" ${i >= laid ? 'stroke-dasharray="3 2"' : ""}/>
      ${loaded ? '<circle cx="-3" cy="-3" r="2" fill="white"/></g>' : ""}
    </g>`;
  });
  const width = capacity * 22 + 6;
  return `<svg width="100%" class="g-truck" viewBox="0 0 282 100" role="img" aria-label="${laid} eggs laid, room for ${capacity}, ${shipped} delivered, ${caption}">
    <rect class="g-truck-bed" x="${216 - width}" y="10" width="${width}" height="44" rx="7" fill="#dbeafe" stroke="#60a5fa" stroke-width="1.5"/>
    <path d="M220 55V19H245L261 39V55Z" fill="var(--accent)"/>
    <path d="M228 25H242L252 38H228Z" fill="var(--panel)"/>
    <path d="M${216 - width} 56H262" stroke="var(--ink-soft)" stroke-width="4" stroke-linecap="round"/>
    ${[234 - width, 241].map((x) => `<circle cx="${x}" cy="58" r="7" fill="var(--panel)" stroke="var(--ink-soft)" stroke-width="5"/>`).join("")}
    ${eggs.join("")}
    <text x="141" y="91" font-size="15" text-anchor="middle" fill="var(--ink)" font-weight="600">${shipped} delivered · ${caption}</text>
  </svg>`;
}

function renderDeliveryBalance() {
  return `<div class="g-balance-grid">
    <div class="g-balance-card ok">
      <div class="g-balance-head"><strong>Shipping &gt; Laying</strong><span class="g-balance-pill ok">Green Truck Bar</span></div>
      ${deliveryTruck(5, 8)}
      <p>Trucks have spare room. Equip <strong>Metronome</strong> + slot <strong>Tachyon Stones</strong>.</p>
      <div class="g-items-strip">
        <span class="g-item-card">${iconImg("afx_quantum_metronome_4.png")}<span>Metronome</span></span>
        <span class="g-item-card">${iconImg("afx_tachyon_stone_4.png")}<span>Tachyon Stones</span></span>
      </div>
    </div>
    <div class="g-balance-card warn">
      <div class="g-balance-head"><strong>Laying &gt; Shipping</strong><span class="g-balance-pill warn">Red Truck Bar</span></div>
      ${deliveryTruck(8, 5)}
      <p>Eggs are capped at the depot. Equip <strong>Compass</strong> + swap in <strong>Quantum Stones</strong>.</p>
      <div class="g-items-strip">
        <span class="g-item-card">${iconImg("afx_interstellar_compass_4.png")}<span>Compass</span></span>
        <span class="g-item-card">${iconImg("afx_quantum_stone_4.png")}<span>Quantum Stones</span></span>
      </div>
    </div>
  </div>`;
}

function renderPovBoard(eggs) {
  return `<div class="g-pov-board">${eggs
    .map((e) => {
      const pills = POV_MENUS.map((m) => {
        const isOpen = m === e.unlocked;
        return `<span class="g-pov-pill${isOpen ? " is-open" : " is-locked"}">${isOpen ? "✓ " : "🔒 "}${esc(m)}</span>`;
      }).join("");
      return `<div class="g-pov-card">
        <div class="g-pov-head">${iconImg(e.icon)}<div><strong>${esc(e.name)} (${esc(e.code)})</strong><span>${esc(e.note)}</span></div></div>
        <div class="g-pov-pills">${pills}</div>
      </div>`;
    })
    .join("")}</div>`;
}

function growthFields(s) {
  return {
    te: ["Truth Eggs", 1000],
    epicHatch: ["Epic IHR / 20", 20],
    calm: ["Calm / 20", 20],
    lifePct: ["Life Stones (%)", 200],
    hatchPct: ["Colleggtible IHR (%)", s.hatchMax ?? maxColleggtibleIHR],
  };
}
function field(key, label, value, max) {
  return `<label>${label}<input data-plan="${key}" ${max ? `type="number" required min="0" max="${max}" step="${key.endsWith("Pct") ? "any" : "1"}"` : 'type="text" autocomplete="off"'} value="${esc(value)}" ${key === "baseEB" ? 'placeholder="Use target"' : ""}></label>`;
}
function picker(key, label, state, options, icon) {
  return `<label><span>${icon ? gearIcon(iconImg(icon), state[key]) : ""}${label}</span><select data-plan="${key}">${options.map(([value, text]) => `<option value="${value}"${value === state[key] ? " selected" : ""}>${text}</option>`).join("")}</select></label>`;
}
function stoneTiers(stones) {
  return [...new Set(stones)]
    .map((tier) => {
      const count = stones.filter((t) => t === tier).length;
      return (count > 1 ? count + " × " : "") + esc(tier);
    })
    .join(" + ");
}
function socketPlan(state) {
  const gear = plannedGear(state);
  const names = {
    endGusset: "Gusset",
    light: "Light",
    totem: "Lunar Totem",
    cube: "Puzzle Cube",
    necklace: "Necklace",
    chalice: "Chalice",
  };
  const includeLife =
    state.advanced && state.lifePct === state.farmPlan?.lifePct;
  const rows = [];
  let moves = 0,
    loose = 0;
  for (const [key, item] of gear) {
    const sockets = [];
    if (item.stones?.length) sockets.push(stoneTiers(item.stones) + " Clarity");
    else if (!item.clarity) sockets.push("Inactive · no Clarity");
    if (includeLife && item.life?.length)
      sockets.push(stoneTiers(item.life) + " Life");
    if (!sockets.length) continue;
    moves += (item.moved || 0) + (includeLife ? item.lifeMoved || 0 : 0);
    loose += (item.added || 0) + (includeLife ? item.lifeAdded || 0 : 0);
    rows.push(
      `<div><b>${esc(item.code)} ${names[key]}</b> <span>${sockets.join(" · ")}</span></div>`,
    );
  }
  if (!rows.length) return "";
  const changes = [
    moves && `${moves} to move`,
    loose && `${loose} loose`,
  ].filter(Boolean);
  return `<details class="end-notes socket-plan" data-joke-details="stoneFees" ${state.socketsOpen ? "open" : ""}><summary>Planned slots${changes.length ? " · " + changes.join(" · ") : ""}</summary>${rows.join("")}</details>`;
}

function advancedInputs(s, stones, awayOptions) {
  const fields = growthFields(s);
  const growth = (key) => field(key, fields[key][0], s[key], fields[key][1]);
  const gear = (k, label, icon) =>
    picker(k, label, s, gearOptions(k, s), "afx_" + icon + "_4.png");
  const slots = gussets[s.endGusset][2];
  return `<div class="end-inputs">
 ${field("baseEB", "Base EB (%)", s.baseEB)}
 ${field("population", "Chickens now", s.population)}
 ${growth("te")}
 ${gear("light", "Light of Eggendil", "light_eggendil")}
 ${gear("necklace", "Necklace", "demeters_necklace")}
 ${gear("totem", "Lunar Totem", "lunar_totem")}
 ${gear("cube", "Puzzle Cube", "puzzle_cube")}
 ${picker(
   "endGusset",
   "Gusset",
   s,
   Object.entries(gussets).map(([v, [label]]) => [v, label]),
   "afx_ornate_gusset_4.png",
 )}
 ${slots ? picker("clarity", "Gusset Clarity", s, stones, "afx_clarity_stone_3.png") : "<label>Gusset Clarity<select disabled><option>None</option></select></label>"}
 ${picker(
   "pegg",
   "P.E.G.G.",
   s,
   peggBonuses.map((m, i) => [
     i,
     i ? "+" + Math.round((m - 1) * 100) + "%" : "None",
   ]),
   "egg_pegg.png",
 )}
 ${picker("away", "Away eggs", s, awayOptions, "egg_chocolate.png")}
 ${gear("chalice", "Chalice", "the_chalice")}
 </div><div class="end-inputs end-growth">
 ${growth("epicHatch")}
 ${growth("calm")}
 ${growth("lifePct")}
 ${growth("hatchPct")}
 </div>`;
}
function purchaseDetail(step) {
  if (step.kind === "universes")
    return step.count === 4 ? "Build all four" : `Build ${step.count} more`;
  const single = step.start === step.end;
  const levels = single
    ? `Level ${step.start}`
    : `Levels ${step.start}–${step.end}`;
  if (step.kind === "wd") return levels;
  return levels + (single ? " · 10× value" : " · 10× each");
}

function purchaseStrategy({ milestones, wd, fromSave }) {
  if (!milestones.length)
    return '<small class="end-assumptions">Chicken Universes and Wormhole Dampening covered. Focus on growth and equip your Gusset only if needed.</small>';
  const icons = {
    universes: "ei_hab_icon_chicken_universe.png",
    layering: "egg_enlightenment.png",
    wd: "afx_puzzle_cube_4.png",
  };
  const items = milestones
    .map((step) => {
      return `<li>${iconImg(icons[step.kind])}<div><b>${purchaseLabel(step)}</b><small>${purchaseDetail(step)}</small></div></li>`;
    })
    .join("");
  const layering = milestones.findIndex((step) => step.kind === "layering");
  const dampening = milestones.findIndex((step) => step.kind === "wd");
  let tip;
  if (!wd)
    tip = "Skip Wormhole Dampening. Equip your Gusset just before habs fill.";
  else if (dampening < 0)
    tip =
      "You have enough Wormhole Dampening. Finish your habs and focus on growth.";
  else if (layering >= 0 && layering < dampening) {
    const first = milestones[layering];
    const pause = milestones[dampening];
    if (milestones[dampening + 1]?.kind === "layering")
      tip = `Buy the first 10× upgrade, then get Wormhole Dampening to level ${pause.end} for room to grow while saving for the second.`;
    else
      tip =
        first.start === first.end
          ? "Save for the 10× earnings upgrade first, even if you can afford Wormhole Dampening sooner."
          : "Save for both 10× earnings upgrades before buying Wormhole Dampening.";
  } else if (layering >= 0)
    tip = `Pause Wormhole Dampening after level ${milestones[dampening].end} to buy Multiversal Layering.`;
  else
    tip =
      "Save for Wormhole Dampening and buy it during the Friday research sale.";
  return `<section class="end-strategy"><h4>${fromSave ? "Remaining purchases" : "Purchase strategy"}</h4><ol>${items}</ol><p>${tip}</p></section>`;
}

export function endResults(state) {
  const estimate = diamondEstimate(state);
  const { wd, eb, delay, fromSave } = estimate;
  const mine = planEB(state);
  const ratio = mine / (eb * 1e21);
  const compare =
    mine != null
      ? `<div><span>Your base EB</span><strong>${displayNumber(mine).replace(/ /g, "")}%</strong></div>`
      : "";
  const status =
    mine > 0
      ? `<span class="end-status ${ratio >= 1 ? "enough" : "short"}">${ratio >= 1 ? displayNumber(ratio) + "× target" : displayNumber(ratio * 100) + "% of target"}</span>`
      : "";
  const html = `<div class="end-target" role="status" aria-atomic="true">
 <div><span>Diamond EB target</span><strong id="end-eb-val">${formatDiamondEB(eb)}</strong></div>
 ${compare}
 <div><span>Wormhole Dampening</span><b id="end-wd-val">${wd ? wd + " level" + (wd === 1 ? "" : "s") : "None needed"}</b></div>
 ${status}</div>`;
  const delayLine =
    estimate.milestones.length && delay != null && mine > 0
      ? `<small class="end-assumptions">${housingDelay(delay)} · ${fromSave ? "From your farm" : "From a fresh start"}</small>`
      : "";
  const plan = delayLine + purchaseStrategy(estimate) + socketPlan(state);
  if (!state.advanced)
    return (
      html +
      plan +
      `<small class="end-assumptions">${state.light === "none" ? "No Light" : state.light + " Light"} · Friday start · EB without artifacts. ${wd ? "<b>1S = 1,000s.</b>" : "Includes four Chicken Universes."}</small>`
    );
  for (const [key, [label, max]] of Object.entries(growthFields(state))) {
    const value = state[key];
    if (
      !Number.isFinite(value) ||
      value < 0 ||
      value > max ||
      (!key.endsWith("Pct") && !Number.isInteger(value))
    )
      return (
        html +
        `<small class="end-assumptions" role="status">${label} must be ${key.endsWith("Pct") ? "a number" : "a whole number"} from 0 to ${max}.</small>`
      );
  }
  const run = runEstimate(state, eb);
  if (!run)
    return (
      html +
      '<small class="end-assumptions">Enter a valid EB and population, e.g. 23s and 500M.</small>'
    );
  const row = (title, icon, goal, result) => {
    const { neural, minutes, rate, already } = result;
    const days = minutes / 1440;
    const time = already
      ? "Reached"
      : days >= 1
        ? Number(days.toFixed(1)) + " d"
        : Math.max(1, Math.round(minutes / 60)) + " h";
    return `<div><b>${iconImg("icon_trophy_" + icon + ".png")}<span>${title}<small> ${goal}</small></span></b><span>${already ? "—" : neural + " / 30"}</span><span>${already ? "—" : displayNumber(rate)}</span><strong>${time}</strong></div>`;
  };
  return (
    html +
    plan +
    `<div class="end-dates" role="status">
 <div><span>Trophy</span><span>Neural Linking</span><span>Away IHR/min</span><span>Time left</span></div>
 ${row("Platinum", "plat", "1B", run.platinum)}
 ${row("Diamond", "diamond", "10B", run.diamond)}
 </div><small class="end-assumptions">${mine != null ? "" : "Using the target EB. "}Growth times exclude housing delays. Assumes full silos and 2× video.</small>
 <details class="end-notes estimate-notes" data-joke-details="enlightenment" ${state.estimateOpen ? "open" : ""}><summary>How this is estimated</summary>Artifact percentages show total Clarity. Life Stones use their combined bonus after Clarity. Burrito and Easter each add up to 5% IHR. Their bonuses multiply to 10.25% together. Each row shows total farm growth and research bought by that milestone. Growth times assume immediate research purchases and sufficient shipping and housing. The EB target assumes Friday sales. ${state.standard ? "Standard Permit halves away earnings. Use both earners for housing, then swap the weaker one for the Gusset. The growth estimate uses your selected Chalice." : "Swap the Chalice for the Gusset when habs fill."} Delay counts time spent at full capacity while saving for housing or waiting for Friday.</details>`
  );
}

export function plannerSource(state) {
  const { farmPlan } = state;
  return farmSource(
    "planner",
    farmPlan,
    farmPlan &&
      Object.keys(farmPlan).every((key) => state[key] === farmPlan[key]),
  );
}

export function renderEndChecker(state) {
  const { endGusset } = state;
  const [, , slots] = gussets[endGusset];

  function group(key, label, options, image, cls = "g-widget-head") {
    const attr = key === "endGusset" ? "end-gusset" : key;
    return `<div class="${cls}"><h3>${image ? gearIcon(iconImg(image), state[key]) : ""}${label}</h3>
      <div class="g-segmented" role="group" aria-label="${label}">${options
        .map(
          ([id, text]) =>
            `<button type="button" data-${attr}="${id}" aria-pressed="${id === state[key]}">${text}</button>`,
        )
        .join("")}</div></div>`;
  }
  const stones =
    slots === 2
      ? [
          ["T3", "2 × T3"],
          ["mixed", "T4 + T3"],
          ["T4", "2 × T4"],
        ]
      : [
          ["T3", slots + " × T3"],
          ["T4", slots + " × T4"],
        ];
  if (
    state.savedChoices?.endGusset === endGusset &&
    state.savedChoices.clarity === "saved"
  ) {
    const gear = state.savedGear.endGusset;
    const label = gear.stones?.length
      ? stoneTiers(gear.stones)
      : gear.clarity * 100 + "%";
    stones.push(["saved", label]);
  }
  const awayOptions = [
    ["none", "None"],
    ["wood", "Wood"],
    ["chocolate", "Chocolate"],
    ["both", "Both"],
  ];
  if (state.awayValue && ![1, 2, 3, 6].includes(state.awayValue))
    awayOptions.push(["saved", Number(state.awayValue.toFixed(3)) + "×"]);
  const gear = (key, label, file, tiers) => {
    const extra = gearOptions(key, state).filter(
      ([id]) =>
        !tiers.includes(id) &&
        (id === state[key] || id === state.savedChoices?.[key]),
    );
    return group(
      key,
      label,
      [...tiers.map((t) => [t, t]), ...extra],
      "afx_" + file + "_4.png",
      "end-item",
    );
  };
  const toggle = `<div class="end-mode">${plannerSource(state)}<div class="g-segmented"><button type="button" data-mode="basic" aria-pressed="${!state.advanced}">Basic</button><button type="button" data-mode="advanced" aria-pressed="${state.advanced}">Advanced</button></div></div>`;
  if (state.advanced)
    return `<div class="g-widget" id="end-checker-widget">${toggle}${advancedInputs(state, stones, awayOptions)}<div id="end-output">${endResults(state)}</div></div>`;
  return `<div class="g-widget" id="end-checker-widget">${toggle}
    ${group(
      "endGusset",
      "Gusset",
      Object.entries(gussets).map(([id, [label]]) => [id, label]),
      "afx_ornate_gusset_" + (endGusset === "none" ? 4 : endGusset[1]) + ".png",
    )}
    ${slots ? group("clarity", "Gusset Clarity", stones, "afx_clarity_stone_3.png") : ""}
    ${group(
      "pegg",
      "P.E.G.G.",
      peggBonuses.map((m, i) => [
        i,
        i ? "+" + Math.round((m - 1) * 100) + "%" : "None",
      ]),
      "egg_pegg.png",
    )}
    ${group(
      "away",
      "Away eggs · " + Number(awayMultiplier(state).toFixed(3)) + "×",
      awayOptions,
      "egg_chocolate.png",
    )}
    <div class="end-gear">
      ${gear("necklace", "Necklace", "demeters_necklace", ["T4R", "T4E"])}
      ${gear("totem", "Lunar Totem", "lunar_totem", ["T4E", "T4L"])}
      ${gear("cube", "Puzzle Cube", "puzzle_cube", ["T4E", "T4L"])}
    </div>
    ${endResults(state)}
  </div>`;
}

function guideLink(slug, label, sectionId = "") {
  return `<a href="/guides/${esc(slug)}${sectionId ? "#" + esc(sectionId) : ""}" data-guide-slug="${esc(slug)}" ${sectionId ? 'data-section-id="' + esc(sectionId) + '"' : ""}>${esc(label.replace(/ →$/, "\u00A0→"))}</a>`;
}

function timeline(multi) {
  const stages = multi
    ? [
        [0, 78, "Leg 1"],
        [78, 51, "Climb"],
        [129, 78, "Leg 2"],
        [207, 51, "Climb"],
        [258, 78, "Leg 3"],
      ]
    : [[0, 336, "Run chickens → Prestige"]];
  return `<div class="g-timing">
 <div>${multi ? '<a data-guide-slug="prestige-preload" data-section-id="preload-steps" href="/guides/prestige-preload#preload-steps">Equip Dilithium</a>' : "Equip Dilithium"} → Start boosts → Swap to ${multi ? "hatchery or prestige" : "prestige"} set</div>
 <svg viewBox="0 0 336 68" role="img" aria-label="${multi ? "Three prestige legs and two climbs back to Universe" : "One prestige"} inside one extended boost timer">
   <text x="168" y="13" text-anchor="middle" font-size="13" fill="var(--accent-hover)">One extended boost timer</text>
   <rect y="21" width="336" height="5" rx="2.5" fill="var(--line)"/>
   <rect class="g-boost-clock" y="21" width="336" height="5" rx="2.5" fill="var(--accent)"/>
   ${stages.map(([x, w, label], i) => `<g transform="translate(${x + 1} 32)"><rect width="${w - 2}" height="34" rx="5" fill="${i % 2 ? "var(--panel)" : "#5654d7"}"/><text x="${w / 2 - 1}" text-anchor="middle" y="22" fill="${i % 2 ? "var(--ink)" : "white"}" font-size="${i % 2 ? 13 : 15}">${label}</text></g>`).join("")}
 </svg><small>${multi ? "Each leg ends with a prestige. The clock keeps running while you climb back to Universe." : "Dilithium extends the timer even after you swap it out."}</small></div>`;
}

function renderSuffixGrid(items) {
  return `<div class="g-suffix-grid">${items
    .map(
      (it) =>
        `<div class="g-suffix-chip"><strong>${esc(it.sym)}</strong><span>${esc(it.exp)}</span><small>${esc(it.name)}</small></div>`,
    )
    .join("")}</div>`;
}

function renderTableRow(row) {
  return `<tr>${row.map((cell, ci) => `<td${ci === 0 ? ' class="g-num"' : ""}>${esc(cell)}</td>`).join("")}</tr>`;
}

function renderClarityExample(block, sockets) {
  const count = sockets.filter(Boolean).length;
  const strength = count * 50;
  const state =
    count === 0 ? "is-off" : count === 1 ? "is-partial" : "is-active";
  const status = count === 0 ? "Inactive" : `${strength}% power`;
  const results = [
    "Without Clarity, the Ankh and all three Life Stones are inactive.",
    "One T3 Clarity Stone activates the Ankh at half strength. Each T4 Life Stone adds +2% to internal hatchery rate (IHR) instead of +4%.",
    "Two T3 Clarity Stones restore full strength, giving the remaining T4 Life Stone its full +4% IHR.",
    "Three T3 Clarity Stones boost the Ankh past full strength, leaving no slot for Life Stones.",
  ];
  return `<div class="g-clarity-tiers">${block.items.map((it) => `<div>${iconImg(it.icon)}<span>${esc(it.name)}</span><strong>${esc(it.value)}</strong></div>`).join("")}</div>
   <div class="g-widget g-ankh ${state}">
    <div class="g-widget-head"><div><h3>${esc(block.title)}</h3><p>Select a slot to switch between T3 Clarity and T4 Life.</p></div></div>
    <div class="g-ankh-mix">
      <div class="g-ankh-host">${gearIcon(iconImg("afx_tungsten_ankh_3.png"), "T3L")}<div><strong>T3L Ankh</strong><small>+100% base</small></div></div>
      <div class="g-sockets">${sockets
        .map((clarity, i) => {
          const name = clarity ? "T3 Clarity" : "T4 Life";
          return `<button type="button" class="${clarity ? "is-clarity" : "is-life"}" data-socket="${i}" aria-pressed="${clarity}" aria-label="Slot ${i + 1}, ${name}. Switch to ${clarity ? "T4 Life" : "T3 Clarity"}">
          ${iconImg(clarity ? "afx_clarity_stone_3.png" : "afx_life_stone_4.png")}
          <strong>${name}</strong><small>${clarity ? "50% power" : "+" + count * 2 + "% IHR"}</small>
        </button>`;
        })
        .join("")}</div>
    </div>
    <div class="g-ankh-result" role="status"><strong>+${strength}% egg value · ${status}</strong><p>${results[count]}</p></div>
   </div>`;
}

function stoneSummary(items) {
  const stones = items.flatMap((a) => a.stones);
  return [...new Set(stones)]
    .map((stone) => {
      const count = stones.filter((s) => s === stone).length;
      return (
        count + "× T" + stone.tier + " " + stone.family.replace(" stone", "")
      );
    })
    .join(" · ");
}

function pathIcon(item) {
  return gearIcon(iconImg(item.image.replace("/assets/", "")), item.code);
}

function runGear(label, items) {
  const slots = items
    .map((a) => {
      const sockets = a.stones
        .map(
          (s) =>
            `<img loading="lazy" src="${esc(assetUrl(s.image))}" alt="${esc("T" + s.tier + " " + s.family)}">`,
        )
        .join("");
      const title = [a.name, a.effect, stoneSummary([a])]
        .filter(Boolean)
        .join(" · ");
      return `<div class="g-run-item rarity-${a.rarity}" title="${esc(title)}">
      ${pathIcon(a)}<b>${esc(a.code)}</b><span>${esc(a.short)}</span>
      ${sockets ? `<div class="g-run-sockets">${sockets}</div>` : ""}
    </div>`;
    })
    .join("");
  return `<div class="g-run-gear">
    <div class="g-run-label"><strong>${esc(label)}</strong><span>${esc(stoneSummary(items))}</span></div>
    <div class="g-run-items">${slots}</div>
  </div>`;
}

const virtueEggs = {
  C: "Curiosity",
  I: "Integrity",
  K: "Kindness",
  R: "Resilience",
  H: "Humility",
};
function stopIcon(egg) {
  const name = virtueEggs[egg];
  return `<span class="g-stop-egg" title="${name}" role="img" aria-label="${name}">${iconImg("egg_" + name.toLowerCase() + ".png")}<b>${egg}</b></span>`;
}

function lifetimeAmount(target) {
  return target >= 1e18
    ? Number((target / 1e18).toFixed(3)) + "Q"
    : displayNumber(target).replace(" ", "");
}

function runStops({
  steps,
  batches,
  to,
  perEgg,
  gear,
  build,
  carry,
  carryNote,
}) {
  const bank = steps.at(-1)?.fuel;
  const eggTarget = perEgg ?? Math.floor(to / 5);
  const overshoot = to - 5 * eggTarget;
  const target = POV_FACTS.thresholds[eggTarget - 1];
  const amount = lifetimeAmount(target);
  // Show the first tank inline, then fold identical refills into one circuit.
  const lastH = steps.findLastIndex((s) => s.egg === "H");
  const firstH = steps.findIndex((s) => s.egg === "H");
  // Without a Humility stop, show each target inline with its setup step.
  const late = lastH >= 0 && Boolean(build || gear);
  const fold =
    firstH >= 0 &&
    batches > 1 &&
    !steps.slice(firstH + 1, lastH + 1).some((s) => s.banked || s.bankedH);
  const end = lastH < 0 ? steps.length - 1 : fold ? firstH : lastH;
  const setup = steps
    .slice(0, end + 1)
    .map(
      ({ egg, goal, finish, fuel, banked, bankedH, deliveredAlready }, i) => {
        const label =
          egg === "C" && goal
            ? goal.replace(/ (\d+|max)(?=,|$)/g, "\u00a0$1")
            : goal;
        const parts = [
          esc(label),
          banked || bankedH
            ? "Use " +
              lifetimeAmount(banked || bankedH) +
              " " +
              egg +
              " in tank"
            : "",
          fuel ? `<span class="g-bank">Bank ${esc(fuel)}</span>` : "",
        ];
        return `<li><span class="g-stop-num">${i}</span>${stopIcon(egg)}<span>${parts.filter(Boolean).join(" · ")}</span>${!late && finish && !deliveredAlready ? `<b class="g-stop-target">${amount}</b>` : ""}</li>`;
      },
    )
    .join("");
  let refill = "";
  if (fold) {
    const circuit = steps
      .slice(end + 1, end + 5)
      .map(
        ({ egg, goal, fuel }) =>
          `<span>${stopIcon(egg)}${esc(fuel || goal.replace(/^Send /, ""))}</span>`,
      )
      .join("");
    refill = `<div class="g-refill"><strong>Refill ×${batches - 1} · shifts ${end + 1}–${lastH}</strong><div>${circuit}</div></div>`;
  }
  const order = steps
    .slice(lastH < 0 ? steps.length : lastH)
    .flatMap(({ egg, deliveredAlready }, i) =>
      deliveredAlready
        ? []
        : [`<span><small>${lastH + i}</small>${stopIcon(egg)}</span>`],
    )
    .join(" → ");
  const deliverLabel = overshoot
    ? `Deliver ${amount}+ lifetime per egg (+${overshoot} TE overshoot)`
    : `Deliver ${amount} lifetime per egg`;
  const carryLine = carryNote
    ? carryNote
    : carry
      ? `Use ${carry} R from the previous run.`
      : "";
  return `<div class="g-stops">
 <div class="g-stop-heading"><strong>Shift</strong><span>${late ? "" : "Lifetime per egg"}</span></div>
 <ol start="0">${setup}</ol>
 ${refill}
 ${carryLine ? `<div class="g-fuel-note">${esc(carryLine)}</div>` : ""}
 ${!late && overshoot ? `<div class="g-fuel-note">Includes +${overshoot} TE overshoot.</div>` : ""}
 ${late && order ? `<div class="g-deliver"><strong>${deliverLabel}</strong><div>${order}</div></div>` : ""}
 ${bank ? `<div class="g-fuel-note">Bank ${esc(bank)} R before prestige${steps.at(-1).deliveredAlready ? " on shift " + (steps.length - 1) : ""}.</div>` : ""}
 </div>`;
}
function formatApproxYears(days) {
  return `~${(days / 365.25).toFixed(1)} years`;
}
export function formatApproxSpan(days) {
  if (!Number.isFinite(days) || days <= 0) return "Done";
  if (days < 335) return formatApproxDuration(Math.max(1, Math.round(days)));
  return formatApproxYears(days);
}
function pluralTarget(target) {
  if (!target || target === "Untargeted") return target;
  return target.endsWith("s") ? target + "es" : target + "s";
}
function renderPovPathPicker(paths) {
  const rows = paths
    .map(
      (p) =>
        `<tr><td><a href="#${esc(p.id)}" data-pov-path="${esc(p.id)}"><strong>${esc(p.title.replace(" route", ""))}</strong></a></td><td class="g-num">${p.shifts}</td><td class="g-num">${formatApproxYears(p.rows.at(-1).day)}</td><td>${esc(p.bestFor)}</td></tr>`,
    )
    .join("");
  const mine = `<tr data-my-path-picker-row><td><a href="#route-my-path" data-pov-path="route-my-path"><strong>My path</strong></a></td><td class="g-num" data-my-path-shifts>—</td><td class="g-num" data-my-path-time>—</td><td data-my-path-summary>Your connected save</td></tr>`;
  return `<div class="g-table-wrap g-path-picker"><table class="g-table"><thead><tr><th>Path</th><th>Shifts</th><th>Approx. Time</th><th>Best for</th></tr></thead><tbody>${rows}${mine}</tbody></table></div>`;
}
export function renderCurrentAscension({ current, claimedTE, pendingTE }) {
  if (!current) return "";
  const { egg, steps, shifts, days, to } = current;
  const action = steps.length
    ? "Prestige at " + to + " TE"
    : pendingTE
      ? "Prestige now"
      : "No pending TE";
  const stops = steps
    .map((step) => {
      const verb = step.shift ? "Shift to" : "Stay on";
      const purchases = (step.purchases ?? [])
        .map(
          (item) =>
            `<div class="g-fuel-note">${item.delay ? "Earn for " + durationMinutes(item.delay * 1440) + ", then buy" : "Buy"} ${esc(item.name)} · ${displayNumber(item.price)} gems${item.sale ? " · Friday sale" : ""}</div>`,
        )
        .join("");
      const ship = step.launch;
      const launch = ship
        ? `<div class="g-fuel-note">${ship.wait ? "Wait " + durationMinutes(ship.wait * 1440) + " for a slot. " : ""}Send ${ship.count} × ${ship.duration === "epic" ? "extended" : "short"} ${esc(ship.name)}${ship.targetName ? " · Target " + esc(ship.targetName) : ""} · Up to ${Math.min(ship.count, ship.slots)} at once · ${displayNumber(ship.price)} gems${ship.direct ? " · Fuel " + lifetimeAmount(ship.direct) + " H" : ""}. Collect before prestige.</div>`
        : "";
      return `<li><span class="g-stop-num">${step.shift}</span>${stopIcon(step.egg)}<span>${verb} ${virtueEggs[step.egg]} · ${durationMinutes(step.days * 1440)}${step.gain ? " · +" + step.gain + " TE" : ""}${step.bank ? " · Bank " + lifetimeAmount(step.bank) + " " + step.egg : ""}${purchases}${launch}</span>${step.target ? `<b class="g-stop-target">${lifetimeAmount(step.target)}</b>` : ""}</li>`;
    })
    .join("");
  return `<details class="g-run" open>
    <summary><strong>Current run</strong><span class="g-run-focus">${action}</span>
    <span class="g-run-time">${days ? durationMinutes(days * 1440) : ""}</span><span class="g-run-shifts">${shifts} shift${shifts === 1 ? "" : "s"}</span></summary>
    <div class="g-run-body"><div class="g-stops">
    <div class="g-stop-heading"><strong>${virtueEggs[egg]} · ${claimedTE} claimed + ${pendingTE} pending</strong>${steps.some((s) => s.target) ? "<span>Lifetime per egg</span>" : ""}</div>
    ${steps.length ? `<ol>${stops}</ol><div class="g-deliver"><strong>Prestige to claim ${to - claimedTE} TE</strong></div>` : ""}
    <div class="g-fuel-note">${!steps.length && !pendingTE ? "Keep building. The path below starts after prestige." : "Uses your equipped artifacts for this run."}</div>
    </div>${current.next ? runGear("After collecting · example", unpackGearSet(current.next)) : ""}</div></details>`;
}

export function renderPovRuns(rows) {
  return rows
    .map((row) => {
      const { from, to, time, shifts, name, gear, next } = row;
      const example = row.personalized ? " · example" : "";
      const launches = row.launches
        ?.map(
          (batch, i) => `Tank ${i + 1} · ${esc(pluralTarget(batch.target))}`,
        )
        .join("<br>");
      return `<details class="g-run">
      <summary>
        <strong>${from} → ${to} TE</strong>
        <span class="g-run-time">${esc(time)}</span>
        <span class="g-run-shifts">${shifts} shifts</span>
        <span class="g-run-focus">${esc(name)}</span>
      </summary>
      <div class="g-run-body">
        ${runStops(row)}
        ${launches ? `<div class="g-fuel-note">${launches}</div>` : ""}
        ${row.equip?.length ? runGear("After the Chicken Heavies" + example, row.equip) : ""}
        ${gear?.length ? runGear("Equip on last H" + example, gear) : ""}
        ${next?.length ? runGear("Next run · " + to + " TE" + example, next) : ""}
      </div>
    </details>`;
    })
    .join("");
}
function renderPovPath({
  id,
  title,
  text,
  rows,
  open,
  planner,
  shifts: totalShifts,
}) {
  const finishDay = rows.at(-1).day;
  const retained = shiftMetrics(totalShifts).remainPct.toFixed(1);
  return `<details class="g-path" id="${esc(id)}"${open ? " open" : ""}>
    <summary><strong>${esc(title)}</strong><span>${totalShifts} shifts · ${formatApproxYears(finishDay)}</span></summary>
    <div class="g-path-intro">${esc(text)} <strong>Keep ${retained}% of 1s SE</strong> from 0 prior shifts.${planner ? ` Behind pace? Switch to General or replan with <a href="${esc(planner[1])}" target="_blank" rel="noopener noreferrer">${esc(planner[0].replace(" · ", "’s "))}</a>.` : ""}</div>
    ${renderPovRuns(rows)}
  </details>`;
}
function renderPovMyPath(uiState) {
  return `<details class="g-path" id="route-my-path"${uiState.myPathOpen ? " open" : ""}>
    <summary><strong>My path</strong><span data-my-path-meta>Connect Egg ID</span></summary>
    <div id="my-path-body"></div>
  </details>`;
}

function renderBlock(block, uiState) {
  switch (block.type) {
    case "clarity-example":
      return renderClarityExample(block, uiState.sockets);
    case "diagram":
      return `<div class="g-diagram ${esc(block.name)}">${diagrams[block.name].join("")}</div>`;
    case "guide-link":
      return `<p>${guideLink(block.slug, block.text, block.sectionId)}</p>`;
    case "legendary-luck":
      return '<div id="legendary-luck"></div>';
    case "ship-loot":
      return '<div id="loot-explorer">Loading ship drops…</div>';
    case "ship-loot-target":
      return '<div id="loot-target-panel">Loading loot target…</div>';
    case "soul-comparison":
      return '<div id="soul-comparison"></div>';
    case "p":
      return `<p>${esc(block.text)}${block.link ? ` <a href="${esc(block.link[1])}"${block.link[1].startsWith("/") && !block.link[1].endsWith(".pdf") ? "" : ' target="_blank" rel="noopener noreferrer"'}>${esc(block.link[0].replace(" · ", "’s "))}</a>.` : ""}</p>`;
    case "bullets":
      return `<ul class="g-bullets">${block.items
        .map(
          (i) =>
            `<li>${i.lead ? `<strong>${esc(i.lead)}</strong> ` : ""}${esc(i.text)}</li>`,
        )
        .join("")}</ul>`;
    case "steps":
      return `<ol class="g-steps">${block.items
        .map(
          (s, idx) =>
            `<li class="g-step">${s.icon ? iconImg(s.icon, "g-step-icon") : `<span class="g-step-num">${idx + 1}</span>`}<div class="g-step-body"><strong>${s.slug ? guideLink(s.slug, s.title) : esc(s.title)}</strong><p>${esc(s.text)}</p></div></li>`,
        )
        .join("")}</ol>`;
    case "callout":
      return `<div class="g-callout${block.tone === "warn" ? " is-warning" : ""}"><span class="g-callout-tag">${esc(block.tag || "Note")}</span><p>${esc(block.text)}</p></div>`;
    case "icon-grid":
      return `<div class="g-icon-grid${block.items.length % 3 === 0 ? " thirds" : ""}">${block.items
        .map(
          (it) =>
            `<div class="g-icon-card">${iconImg(it.icon)}<div>${it.badge ? `<span class="g-badge">${esc(it.badge)}</span>` : ""}<strong>${esc(it.title)}</strong><p>${esc(it.text)}</p></div></div>`,
        )
        .join("")}</div>`;
    case "loadout-list":
      return renderLoadouts(block.rows);
    case "timeline":
      return timeline(block.multi);
    case "pov-path-picker":
      return renderPovPathPicker(block.paths);
    case "pov-path":
      return renderPovPath(
        uiState.myPathOpen ? { ...block, open: false } : block,
      );
    case "pov-my-path":
      return renderPovMyPath(uiState);
    case "route":
      return `<ol class="g-passes">${block.items
        .map(
          (pass) => `<li>
        <div class="g-pass-head"><strong>${esc(pass.title)}</strong>
        <div class="g-pass-path">${pass.nodes.map((n) => `<span title="${esc(n.sub)}">${iconImg(n.icon)}${esc(n.label)}</span>`).join("")}</div></div>
        <p>${esc(pass.text)}</p></li>`,
        )
        .join("")}</ol>`;
    case "methods":
      return `<div class="g-methods">${block.rows.map(([stage, method], i) => `<div><span>${esc(stage)}</span> → ${i ? guideLink(["", "prestige-preload", "prestige-multistige", "prestige-lunarstige"][i], method) : esc(method)}</div>`).join("")}</div>`;
    case "flow":
      return `<div class="g-flow">${block.nodes
        .map(
          (n, idx) =>
            `<div class="g-flow-step">${idx > 0 ? '<span class="g-flow-arrow" aria-hidden="true">→</span>' : ""}<div class="g-flow-node">${iconImg(n.icon)}<div><span>${esc(n.label)}</span>${n.sub ? `<small>${esc(n.sub)}</small>` : ""}</div></div></div>`,
        )
        .join("")}</div>`;
    case "table":
      return `<div class="g-table-wrap"><table class="g-table"><thead><tr>${block.headers
        .map((h) => `<th>${esc(h)}</th>`)
        .join(
          "",
        )}</tr></thead><tbody>${block.rows.map(renderTableRow).join("")}</tbody>${block.footer ? `<tfoot>${renderTableRow(block.footer)}</tfoot>` : ""}</table></div>`;
    case "epic-checklist":
      return renderEpicChecklist(
        uiState.epicDone,
        uiState.permit,
        uiState.farm,
      );
    case "boost-combos":
      return renderBoostCombos(block.group, uiState.permit, uiState.farm);
    case "shift-explorer":
      return renderShiftExplorer(uiState.shiftCount);
    case "bottleneck-pipeline":
      return renderBottleneckPipeline(block.stages);
    case "weekly-strip":
      return renderWeeklyStrip(block.days);
    case "prestige-curve":
      return renderPrestigeCurve(block.caption);
    case "ship-roadmap":
      return renderShipRoadmap(block);
    case "fuel-tank-calc":
      return renderFuelTankCalc(
        uiState.fuelCap,
        uiState.fuelParkDM,
        uiState.farm,
      );
    case "delivery-balance":
      return renderDeliveryBalance();
    case "pov-board":
      return renderPovBoard(block.eggs);
    case "end-checker":
      return renderEndChecker(uiState);
    case "suffix-grid":
      return renderSuffixGrid(block.items);
    default:
      return "";
  }
}

export function renderGuide(guide, uiState) {
  const cat = categoryMap.get(guide.category);
  const idx = GUIDES.findIndex((g) => g.slug === guide.slug);
  const prev = idx > 0 ? GUIDES[idx - 1] : null;
  const next = idx >= 0 && idx < GUIDES.length - 1 ? GUIDES[idx + 1] : null;

  const tldr = `<section class="g-tldr" aria-label="Quick summary">

    <ol${guide.sequential ? ' class="g-sequence"' : ""}>${guide.tldr
      .map(
        ([label, text]) =>
          `<li><strong>${esc(label)}</strong>${esc(text)}</li>`,
      )
      .join("")}</ol>
  </section>`;

  const sections = guide.sections
    .map((s) => {
      const showIcon =
        s.icon &&
        s.icon !== guide.icon &&
        !s.blocks.some(
          (b) =>
            b.items?.some((it) => it.icon === s.icon) ||
            b.eggs?.some((e) => e.icon === s.icon) ||
            b.nodes?.some((n) => n.icon === s.icon) ||
            b.rows?.some((r) => r.items?.some((it) => it.icon === s.icon)),
        );
      return `<section class="g-section" id="${esc(s.id)}"><div class="g-section-head">${showIcon ? iconImg(s.icon) : ""}<h2>${esc(s.title)}</h2></div>${s.blocks.map((b) => renderBlock(b, uiState)).join("")}</section>`;
    })
    .join("");

  const links = reading[guide.slug] || [];
  const more = links.length
    ? `<aside class="g-reading" aria-label="Further reading"><h2>Further reading</h2>
    ${links.map(([title, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)}<span aria-hidden="true"> ↗</span></a>`).join("")}</aside>`
    : "";
  const pager = `<nav class="g-pager" aria-label="Adjacent guides">
    ${prev ? `<a class="g-pager-card" href="/guides/${esc(prev.slug)}" data-guide-slug="${esc(prev.slug)}"><span>← Previous</span><strong>${esc(prev.title)}</strong></a>` : ""}
    ${next ? `<a class="g-pager-card next" href="/guides/${esc(next.slug)}" data-guide-slug="${esc(next.slug)}"><span>Next →</span><strong>${esc(next.title)}</strong></a>` : ""}
  </nav>`;

  return `
    <div class="g-crumbs">
      <a href="/guides" data-guide-slug="">Guides</a>
      <span aria-hidden="true">/</span>
      <button type="button" class="g-topic-link" data-cat-filter="${esc(guide.category)}">${esc(cat.title)}</button>
    </div>
    <div class="g-article-head">
      <div class="g-article-icon">${iconImg(guide.icon)}</div>
      <div>
        <h1>${esc(guide.title)}</h1>
        <p class="g-lead">${esc(guide.lead || guide.summary)}</p>
      </div>
    </div>
    ${sections}
    ${guide.tldr.length ? tldr : ""}
    ${more}
    ${pager}
  `;
}
