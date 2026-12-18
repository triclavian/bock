import { assetUrl } from "../ui/asset-url.js";
import { shiftBudget } from "../domain/pov.js";
import {
  CATEGORIES,
  GUIDES,
  QUICK_PATHS,
  EPIC_CHECKLIST,
  BOOST_COMBOS,
} from "./content/index.js";

export const esc = (s) =>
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
  let verdict =
    "Barely a scratch — over 95% of your starting Soul Eggs remain untouched, so shift freely whenever waiting slows your loop.";
  if (remainPct < 10) {
    verdict =
      "Heavy SE drain from your starting balance — still recoverable over time, so keep shifts purposeful and check Bock's Shift Budget for your own account.";
  } else if (remainPct < 40) {
    verdict =
      "Steeper per-shift cost, though still recoverable with future prestiges — worth it when shifts unlock strong permanent Truth Eggs.";
  } else if (remainPct < 80) {
    verdict =
      "Noticeable now, but very manageable — Soul Eggs can always be prestiged back later, while Truth Eggs compound permanently.";
  } else if (remainPct < 95) {
    verdict =
      "Still modest — over 80% of your starting Soul Eggs remain untouched, so don't let shift anxiety stall your run.";
  }
  return { count: n, stepPct, remainPct, verdict };
}

export function renderSidebar(activeSlug, openGroups) {
  const groups = CATEGORIES.map((cat) => {
    const catGuides = GUIDES.filter((g) => g.category === cat.id);
    const hasActive = catGuides.some((g) => g.slug === activeSlug);
    const isOpen = hasActive || openGroups.has(cat.id);
    const items = catGuides
      .map(
        (g) =>
          `<li><a class="g-nav-link${activeSlug === g.slug ? " active" : ""}" href="/guides/${esc(g.slug)}" data-guide-slug="${esc(g.slug)}"${activeSlug === g.slug ? ' aria-current="page"' : ""}>${iconImg(g.icon)}<span>${esc(g.shortTitle)}</span></a></li>`,
      )
      .join("");
    return `<div class="g-nav-group${isOpen ? " is-open" : ""}">
      <button type="button" class="g-nav-group-btn" data-toggle-cat="${esc(cat.id)}" aria-expanded="${isOpen}">
        ${iconImg(cat.icon)}
        <span class="g-nav-group-label">${esc(cat.title)}</span>
        <span class="g-nav-count">${catGuides.length}</span>
        <span class="g-nav-chev" aria-hidden="true">▾</span>
      </button>
      <ul class="g-nav-list"${isOpen ? "" : " hidden"}>${items}</ul>
    </div>`;
  }).join("");

  return (
    `<a class="g-nav-home${!activeSlug ? " active" : ""}" href="/guides" data-guide-slug=""${!activeSlug ? ' aria-current="page"' : ""}>All Guides Overview <span class="g-nav-count">${GUIDES.length}</span></a>` +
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

  const quick = QUICK_PATHS.map(
    (q) =>
      `<a class="g-quick-card" href="/guides/${esc(q.slug)}" data-guide-slug="${esc(q.slug)}">${iconImg(q.icon)}<div><strong>${esc(q.title)}</strong><span>${esc(q.subtitle)}</span></div></a>`,
  ).join("");

  const filterChips = [
    `<button type="button" class="g-filter-chip${activeCategory === "all" ? " active" : ""}" data-cat-filter="all" aria-pressed="${activeCategory === "all"}">All (${GUIDES.length})</button>`,
    ...CATEGORIES.map((cat) => {
      const active = activeCategory === cat.id;
      return `<button type="button" class="g-filter-chip${active ? " active" : ""}" data-cat-filter="${esc(cat.id)}" aria-pressed="${active}">${iconImg(cat.icon)}<span>${esc(cat.title)}</span></button>`;
    }),
  ].join("");

  const visibleCats =
    activeCategory === "all"
      ? CATEGORIES
      : CATEGORIES.filter((c) => c.id === activeCategory);

  const cats = visibleCats
    .map((cat) => {
      const links = GUIDES.filter((g) => g.category === cat.id)
        .map(
          (g) =>
            `<li><a href="/guides/${esc(g.slug)}" data-guide-slug="${esc(g.slug)}">${iconImg(g.icon)}<div><span class="g-link-title">${esc(g.title)}</span><span class="g-link-sub">${esc(g.summary)}</span></div><span class="g-arrow" aria-hidden="true">→</span></a></li>`,
        )
        .join("");
      return `<section class="g-cat-card"><div class="g-cat-head"><div class="g-cat-icon">${iconImg(cat.icon)}</div><div><h3>${esc(cat.title)}</h3><p>${esc(cat.description)}</p></div></div><ul class="g-cat-links">${links}</ul></section>`;
    })
    .join("");

  return `
    <section class="g-hero">
      <div>
        <h1>Simple Egg, Inc. Guides</h1>
        <p>Concise, practical basics covering every common Egg, Inc. question — from early eggs and prestiging methods to ships, contracts, Path of Virtue, and Enlightenment.</p>
      </div>
      <div class="g-hero-icons" aria-hidden="true">${heroIcons}</div>
    </section>
    <div class="g-block-heading"><h2>Start by Goal</h2><span>Most popular starting points</span></div>
    <div class="g-quick-grid">${quick}</div>
    <div class="g-block-heading"><h2>All Topics</h2><span>${GUIDES.length} short guides across ${CATEGORIES.length} categories</span></div>
    <div class="g-filter-bar" role="group" aria-label="Filter topics by category">${filterChips}</div>
    <div class="g-cat-grid${visibleCats.length === 1 ? " is-single" : ""}">${cats}</div>
  `;
}

export function renderSearchResults(query, matches) {
  const header = `<div class="g-search-head"><h1>Search: “${esc(query)}” <span class="g-result-count">(${matches.length})</span></h1><button type="button" class="g-clear-btn" id="clear-search">Clear search</button></div>`;
  if (!matches.length) {
    return (
      header +
      `<div class="g-empty"><p>No guides matched “${esc(query)}”. Try terms like <strong>lunarstige</strong>, <strong>ships</strong>, <strong>epic research</strong>, <strong>soul mirror</strong>, <strong>PoV</strong>, or <strong>enlightenment</strong>.</p></div>`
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

function renderEpicChecklist(doneSet) {
  const total = EPIC_CHECKLIST.reduce((sum, t) => sum + t.items.length, 0);
  const doneCount = EPIC_CHECKLIST.reduce(
    (sum, t) => sum + t.items.filter((i) => doneSet.has(i.id)).length,
    0,
  );
  const pct = total ? Math.round((doneCount / total) * 100) : 0;

  const tiers = EPIC_CHECKLIST.map(
    (t) =>
      `<div class="g-check-tier"><div class="g-check-tier-title">${esc(t.tier)}</div><div class="g-check-grid">${t.items
        .map((item) => {
          const checked = doneSet.has(item.id);
          return `<label class="g-check-item${checked ? " is-done" : ""}"><input type="checkbox" data-epic-id="${esc(item.id)}"${checked ? " checked" : ""}>${iconImg(item.icon)}<div><strong>${esc(item.name)}</strong><span>${esc(item.note)}</span></div></label>`;
        })
        .join("")}</div></div>`,
  ).join("");

  return `<div class="g-widget" id="epic-checklist-widget">
    <div class="g-widget-head">
      <div><h3>Epic Research Checklist</h3><p>Check off upgrades as you max them (saved locally).</p></div>
      <div class="g-check-progress">
        <span id="epic-progress-text">${doneCount} / ${total} done</span>
        <span class="g-progress-track" aria-hidden="true"><span id="epic-progress-bar" style="width:${pct}%"></span></span>
        ${doneCount > 0 ? '<button type="button" class="g-clear-btn" id="epic-reset-btn">Reset</button>' : ""}
      </div>
    </div>
    ${tiers}
  </div>`;
}

function renderBoostCombos(group, permit) {
  const data = BOOST_COMBOS[group];
  if (!data) return "";
  const activePermit = permit === "standard" ? "standard" : "pro";
  const rows = data[activePermit]
    .map(
      (r) =>
        `<div class="g-loadout-row"><div class="g-loadout-top"><strong>${esc(r.name)}</strong><span>${esc(r.note)}</span></div><div class="g-items-strip">${r.items
          .map(
            (item) =>
              `<span class="g-item-chip">${iconImg(item.icon)}<span>${esc(item.name)}</span>${item.sub ? `<small>${esc(item.sub)}</small>` : ""}</span>`,
          )
          .join("")}</div></div>`,
    )
    .join("");

  return `<div class="g-widget" data-boost-group="${esc(group)}">
    <div class="g-widget-head">
      <div><h3>Boost Combos</h3><p>Switch permits to see exact slot-matched combos.</p></div>
      <div class="g-segmented" role="group" aria-label="Permit type">
        <button type="button" data-permit-choice="pro" aria-pressed="${activePermit === "pro"}">Pro Permit (5 boosts)</button>
        <button type="button" data-permit-choice="standard" aria-pressed="${activePermit === "standard"}">Standard (2 boosts)</button>
      </div>
    </div>
    <div class="g-loadout-list">${rows}</div>
  </div>`;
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
      <div><h3>Interactive Shift Cost Check</h3><p>Example starting at 1 s (10²¹) SE and 0 shifts, using Bock's exact shiftCost formula.</p></div>
    </div>
    <div class="g-shift-controls">
      <label for="shift-slider">Total shifts: <strong id="shift-count-val">${m.count}</strong></label>
      <input id="shift-slider" class="g-shift-range" type="range" min="1" max="220" value="${m.count}" aria-label="Total PoV shifts">
    </div>
    <div class="g-shift-stats">
      <div class="g-shift-stat"><span>Cost of shift #${m.count}</span><b id="shift-step-pct">${m.stepPct < 0.1 ? m.stepPct.toFixed(3) : m.stepPct.toFixed(2)}%</b></div>
      <div class="g-shift-stat"><span>Starting SE remaining</span><b id="shift-remain-pct">${m.remainPct.toFixed(1)}%</b></div>
      <div class="g-shift-stat"><span>Target TE at 2/shift</span><b id="shift-te-target">~${m.count * 2} TE</b></div>
    </div>
    <p class="g-shift-verdict" id="shift-verdict">${esc(m.verdict)}</p>
    <div class="g-table-wrap" style="margin-top:14px">
      <table class="g-table">
        <thead><tr><th>Milestone</th><th>Cost of That Shift</th><th>Starting SE Left</th></tr></thead>
        <tbody>${tableMilestones}</tbody>
      </table>
    </div>
  </div>`;
}

function renderBlock(block, uiState) {
  switch (block.type) {
    case "p":
      return `<p>${esc(block.text)}</p>`;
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
            `<li class="g-step">${s.icon ? iconImg(s.icon, "g-step-icon") : `<span class="g-step-num">${idx + 1}</span>`}<div class="g-step-body"><strong>${esc(s.title)}</strong><p>${esc(s.text)}</p></div></li>`,
        )
        .join("")}</ol>`;
    case "callout":
      return `<div class="g-callout ${esc(block.tone || "tip")}"><span class="g-callout-tag">${esc(block.tag || "Note")}</span><p>${esc(block.text)}</p></div>`;
    case "icon-grid":
      return `<div class="g-icon-grid">${block.items
        .map(
          (it) =>
            `<div class="g-icon-card">${iconImg(it.icon)}<div>${it.badge ? `<span class="g-badge${it.tone ? " " + esc(it.tone) : ""}">${esc(it.badge)}</span>` : ""}<strong>${esc(it.title)}</strong><p>${esc(it.text)}</p></div></div>`,
        )
        .join("")}</div>`;
    case "loadout-list":
      return `<div class="g-loadout-list">${block.rows
        .map(
          (r) =>
            `<div class="g-loadout-row"><div class="g-loadout-top"><strong>${esc(r.name)}</strong><span>${esc(r.note)}</span></div><div class="g-items-strip">${r.items
              .map(
                (it) =>
                  `<span class="g-item-chip">${iconImg(it.icon)}<span>${esc(it.name)}</span>${it.sub ? `<small>${esc(it.sub)}</small>` : ""}</span>`,
              )
              .join("")}</div></div>`,
        )
        .join("")}</div>`;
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
        .join("")}</tr></thead><tbody>${block.rows
        .map(
          (row) =>
            `<tr>${row.map((cell, ci) => `<td${ci === 0 ? ' class="g-num"' : ""}>${esc(cell)}</td>`).join("")}</tr>`,
        )
        .join("")}</tbody></table></div>`;
    case "epic-checklist":
      return renderEpicChecklist(uiState.epicDone);
    case "boost-combos":
      return renderBoostCombos(block.group, uiState.permit);
    case "shift-explorer":
      return renderShiftExplorer(uiState.shiftCount);
    default:
      return "";
  }
}

export function renderGuide(guide, uiState) {
  const cat = categoryMap.get(guide.category);
  const idx = GUIDES.findIndex((g) => g.slug === guide.slug);
  const prev = idx > 0 ? GUIDES[idx - 1] : null;
  const next = idx >= 0 && idx < GUIDES.length - 1 ? GUIDES[idx + 1] : null;

  const toc =
    guide.sections.length > 1
      ? `<nav class="g-toc" aria-label="On this page">${guide.sections
          .map((s) => `<a href="#${esc(s.id)}">${esc(s.title)}</a>`)
          .join("")}</nav>`
      : "";

  const tldr = guide.tldr?.length
    ? `<section class="g-tldr" aria-label="Quick summary"><div class="g-tldr-label">Quick Takeaway</div><ul>${guide.tldr
        .map((line) => `<li>${esc(line)}</li>`)
        .join("")}</ul></section>`
    : "";

  const sections = guide.sections
    .map(
      (s) =>
        `<section class="g-section" id="${esc(s.id)}"><div class="g-section-head">${s.icon ? iconImg(s.icon) : ""}<h2>${esc(s.title)}</h2></div>${s.blocks
          .map((b) => renderBlock(b, uiState))
          .join("")}</section>`,
    )
    .join("");

  const pager = `<nav class="g-pager" aria-label="Adjacent guides">
    ${prev ? `<a class="g-pager-card" href="/guides/${esc(prev.slug)}" data-guide-slug="${esc(prev.slug)}"><span>← Previous</span><strong>${esc(prev.title)}</strong></a>` : ""}
    ${next ? `<a class="g-pager-card next" href="/guides/${esc(next.slug)}" data-guide-slug="${esc(next.slug)}"><span>Next →</span><strong>${esc(next.title)}</strong></a>` : ""}
  </nav>`;

  return `
    <div class="g-crumb-bar">
      <div class="g-crumbs">
        <a href="/guides" data-guide-slug="">Guides</a>
        <span aria-hidden="true">/</span>
        <span>${esc(cat ? cat.title : "")}</span>
      </div>
      <button type="button" class="g-copy-btn" id="copy-guide-link">Copy link</button>
    </div>
    <div class="g-article-head">
      <div class="g-article-icon">${iconImg(guide.icon)}</div>
      <div>
        <h1>${esc(guide.title)}</h1>
        <p class="g-article-sub">${esc(guide.summary)}</p>
      </div>
    </div>
    ${toc}
    ${tldr}
    ${sections}
    ${pager}
  `;
}
