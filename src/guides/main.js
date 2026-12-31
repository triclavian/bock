import { mountArtifactGlow } from "../browser/artifact-glow.js";
import { mountSiteNav } from "../ui/site-nav.js";
import { mountCommunityStats } from "../ui/community-stats.js";
import { mountTooltipHumor } from "../ui/tooltip-humor.js";
import { guideConnection } from "./connect.js";
import { guideSetup, diamondDefaults } from "./diamond.js";
import { mountLuck } from "./luck.js";
import { mountLoot } from "./loot.js";
import { mountComparison, readComparison } from "./comparison.js";
import { mountMyPath } from "./my-path.js";
import {
  GUIDES,
  GUIDE_MAP,
  GUIDE_ALIASES,
  epicChecklist,
  BOOST_COMBOS,
} from "./content/index.js";
import {
  renderSidebar,
  renderOverview,
  renderGuide,
  renderEndChecker,
  endResults,
  plannerSource,
  renderSearchResults,
  shiftMetrics,
  shiftPosition,
} from "./render.js";

const EPIC_KEY = "bock.guides.epicDone";
const PERMIT_KEY = "bock.guides.permit";

function loadEpicDone() {
  try {
    const raw = localStorage.getItem(EPIC_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveEpicDone(set) {
  try {
    localStorage.setItem(EPIC_KEY, JSON.stringify([...set]));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

function loadPermit() {
  try {
    return localStorage.getItem(PERMIT_KEY) === "standard" ? "standard" : "pro";
  } catch {
    return "pro";
  }
}

function savePermit(permit) {
  try {
    localStorage.setItem(PERMIT_KEY, permit);
  } catch {
    // Ignore storage errors.
  }
}

function slugFromPath(pathname) {
  const match = pathname.match(/^\/guides\/([^/]+)\/?$/);
  if (!match) return "";
  const slug = decodeURIComponent(match[1]);
  if (GUIDE_ALIASES.has(slug)) {
    const target = GUIDE_ALIASES.get(slug);
    history.replaceState(history.state, "", "/guides/" + target);
    return target.split("#")[0];
  }
  return GUIDE_MAP.has(slug) ? slug : "";
}

function extractBlockText(b, parts) {
  if (b.title) parts.push(b.title);
  if (b.footer) parts.push(...b.footer);
  if (b.tag) parts.push(b.tag);
  if (b.text) parts.push(b.text);
  if (b.caption) parts.push(b.caption);
  if (b.headers) parts.push(...b.headers);
  if (b.items) {
    for (const it of b.items) {
      if (it.nodes) for (const n of it.nodes) parts.push(n.sub, n.label);
      if (it.lead) parts.push(it.lead);
      if (it.title) parts.push(it.title);
      if (it.badge) parts.push(it.badge);
      if (it.text) parts.push(it.text);
      if (it.sym) parts.push(it.sym);
      if (it.name) parts.push(it.name);
    }
  }
  if (b.stages) {
    for (const st of b.stages) {
      parts.push(st.title, st.sign, st.fix);
    }
  }
  if (b.days) {
    for (const d of b.days) {
      parts.push(d.day, d.event, d.action);
    }
  }
  if (b.shortShips) {
    for (const s of b.shortShips) parts.push(s.name);
  }
  if (b.finalShip) {
    parts.push(b.finalShip.name, b.finalShip.sub || "");
  }
  if (b.eggs) {
    for (const e of b.eggs) {
      parts.push(e.name, e.code, e.unlocked, e.note);
    }
  }
  if (b.nodes) {
    for (const n of b.nodes) {
      if (n.label) parts.push(n.label);
      if (n.sub) parts.push(n.sub);
    }
  }
  if (b.rows) {
    for (const r of b.rows) {
      if (Array.isArray(r)) {
        parts.push(...r);
      } else {
        if (r.route)
          parts.push(
            r.route,
            r.from + " → " + r.to + " TE",
            r.time,
            ...r.steps.map((step) => step.goal),
          );
        if (r.name) parts.push(r.name);
        if (r.note) parts.push(r.note);
        if (r.items) {
          for (const it of r.items) {
            if (it.name) parts.push(it.name);
            if (it.sub) parts.push(it.sub);
          }
        }
      }
    }
  }
  if (b.paths) {
    for (const p of b.paths) {
      if (p.bestFor) parts.push(p.bestFor);
    }
  }
  if (b.type === "epic-checklist") {
    for (const tier of epicChecklist()) {
      if (tier.milestone) parts.push(tier.milestone, tier.advice);
      parts.push(tier.tier);
      for (const item of tier.items) {
        parts.push(item.name, item.note);
      }
    }
  }
  if (b.type === "boost-combos" && BOOST_COMBOS[b.group]) {
    for (const permitRows of Object.values(BOOST_COMBOS[b.group])) {
      for (const row of permitRows) {
        parts.push(row.name, row.note || "");
        for (const item of row.items) {
          parts.push(item.name, item.sub || "");
        }
      }
    }
  }
}

function extractSectionText(section) {
  const parts = [section.title];
  for (const b of section.blocks) extractBlockText(b, parts);
  return parts.join(" ").toLowerCase();
}

const SEARCH_INDEX = GUIDES.map((guide) => {
  const sections = guide.sections.map((s) => ({
    id: s.id,
    title: s.title,
    text: extractSectionText(s),
  }));
  const headerText = [
    guide.title,
    guide.lead || "",
    guide.summary,
    ...(guide.keywords || []),
    ...guide.tldr.flat(),
  ]
    .join(" ")
    .toLowerCase();
  return {
    guide,
    fullText: headerText + " " + sections.map((s) => s.text).join(" "),
    sections,
  };
});

function searchGuides(query) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const results = [];
  for (const entry of SEARCH_INDEX) {
    if (!terms.every((t) => entry.fullText.includes(t))) continue;
    const titleLower = entry.guide.title.toLowerCase();
    let score = terms.every((t) => titleLower.includes(t)) ? 10 : 1;
    const matchedSection =
      entry.sections.find((sec) => terms.every((t) => sec.text.includes(t))) ||
      entry.sections.find((sec) => terms.some((t) => sec.text.includes(t))) ||
      null;
    if (entry.guide.keywords?.some((k) => k.toLowerCase() === terms.join(" ")))
      score += 4;
    if (matchedSection) score += 2;
    results.push({
      score,
      guide: entry.guide,
      sectionId: matchedSection?.id || "",
      sectionTitle: matchedSection?.title || "",
      snippet: entry.guide.lead || entry.guide.summary,
    });
  }
  results.sort((a, b) => b.score - a.score);
  return results;
}

const initialSlug = slugFromPath(location.pathname);
const comparison = initialSlug === "soul-eggs" ? readComparison() : null;
let disconnectComparison;
let disconnectMyPath;
const uiState = {
  slug: initialSlug,
  query: "",
  activeCategory: history.state?.topic || "all",
  epicDone: loadEpicDone(),
  permit: loadPermit(),
  shiftCount: 50,
  sockets: [true, false, false],
  fuelCap: 100,
  fuelParkDM: true,
  farmEid: null,
  myPathStyle: "general",
  myPathOpen: false,
  ...diamondDefaults,
};

mountArtifactGlow(document.defaultView);
const sidebarEl = document.getElementById("guides-sidebar");
const sidebarNavEl = document.getElementById("guides-nav") || sidebarEl;
const rootEl = document.getElementById("guide-root");
const searchInput = document.getElementById("guide-search");
const navToggle = document.getElementById("nav-toggle");
const navBackdrop = document.getElementById("nav-backdrop");
const toastEl = document.getElementById("g-toast");
let toastTimer = null;

function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2000);
}

function setDrawer(open) {
  if (!sidebarEl || !navToggle || !navBackdrop) return;
  if (open) siteNav?.setDrawerOpen?.(false);
  sidebarEl.classList.toggle("is-open", open);
  navToggle.setAttribute("aria-expanded", String(open));
  navBackdrop.hidden = !open;
}

function updateTitle() {
  const guide = uiState.slug ? GUIDE_MAP.get(uiState.slug) : null;
  document.title = uiState.query
    ? `Search “${uiState.query}” — Bock Guides`
    : guide
      ? `${guide.title} — Bock Guides`
      : "Guides — The Bock Stops Here";
}

// On phones the diagrams often start below the fold.
const diagrams = window.IntersectionObserver
  ? new window.IntersectionObserver(
      (entries, observer) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("in-view");
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.5 },
    )
  : null;

let siteNav;
const restore = guideConnection(
  (profile, eid) => {
    const farmPlan = guideSetup(profile);
    Object.assign(uiState, farmPlan, {
      farmPlan,
      farm: profile,
      farmEid: eid || null,
      permit: profile.permit,
      epicDone: new Set(profile.epicDone),
      fuelCap: profile.tank != null ? profile.tank / 1e12 : 100,
    });
    render();
  },
  showToast,
  { onOpenMenu: () => siteNav?.closeTools() },
);

function render(scrollTo = null) {
  const { farm } = uiState;
  if (scrollTo === "trophy-times" && uiState.slug === "enlightenment-diamond") {
    uiState.advanced = true;
    scrollTo = "gusset-eb-table";
  }
  diagrams?.disconnect();
  disconnectComparison?.();
  disconnectComparison = null;
  disconnectMyPath?.();
  disconnectMyPath = null;
  if (!sidebarNavEl || !rootEl) return;
  sidebarNavEl.innerHTML = renderSidebar(uiState.query ? "" : uiState.slug);
  if (uiState.query.trim()) {
    const matches = searchGuides(uiState.query);
    rootEl.innerHTML = renderSearchResults(uiState.query.trim(), matches);
  } else if (uiState.slug && GUIDE_MAP.has(uiState.slug)) {
    rootEl.innerHTML = renderGuide(GUIDE_MAP.get(uiState.slug), uiState);
    const luck = rootEl.querySelector("#legendary-luck");
    if (luck) mountLuck(luck, farm);
    const loot = rootEl.querySelector("#loot-explorer");
    if (loot)
      mountLoot(loot, farm?.loot, rootEl.querySelector("#loot-target-panel"));
    const panel = rootEl.querySelector("#soul-comparison");
    if (panel)
      disconnectComparison = mountComparison(panel, farm ?? comparison);
    const myPath = rootEl.querySelector("#route-my-path");
    if (myPath)
      disconnectMyPath = mountMyPath(myPath, {
        farm,
        eid: uiState.farmEid,
        style: uiState.myPathStyle,
        trials: uiState.myPathTrials,
        onTrialsChange(next) {
          uiState.myPathTrials = next;
        },
        onStyleChange(next) {
          uiState.myPathStyle = next;
        },
        onToggle(open) {
          uiState.myPathOpen = open;
        },
      });
    if (
      !farm &&
      !(comparison && panel) &&
      rootEl.querySelector(
        "#legendary-luck,#end-checker-widget,#loot-explorer,#soul-comparison,#route-my-path,[data-permit-choice],[data-fuel-cap]",
      )
    )
      restore();
    rootEl
      .querySelectorAll(".g-timing svg, .g-truck")
      .forEach((svg) => diagrams?.observe(svg));
  } else {
    rootEl.innerHTML = renderOverview(uiState.activeCategory);
  }
  updateTitle();
  const active = sidebarEl.querySelector(".g-nav-link.active");
  if (active && sidebarEl.clientHeight) {
    const offset = active.offsetTop - sidebarEl.scrollTop;
    if (offset < 40 || offset + active.offsetHeight > sidebarEl.clientHeight)
      sidebarEl.scrollTop = active.offsetTop - sidebarEl.clientHeight / 2;
  }
  if (scrollTo === "top") {
    window.scrollTo({ top: 0, behavior: "instant" });
  } else if (typeof scrollTo === "string" && scrollTo) {
    const target = document.getElementById(scrollTo);
    if (target) target.scrollIntoView({ behavior: "smooth" });
  }
}

function navigate(slug, sectionId = "", push = true) {
  const validSlug = slug && GUIDE_MAP.has(slug) ? slug : "";
  uiState.activeCategory = "all";
  uiState.slug = validSlug;
  uiState.query = "";
  if (searchInput && searchInput.value) searchInput.value = "";
  setDrawer(false);
  if (push) {
    const url =
      "/guides" +
      (validSlug ? "/" + encodeURIComponent(validSlug) : "") +
      (sectionId ? "#" + encodeURIComponent(sectionId) : "");
    history.pushState({ slug: validSlug }, "", url);
  }
  render(sectionId || "top");
}

function updateShiftDisplay(value) {
  uiState.shiftCount = Number(value) || 1;
  const m = shiftMetrics(uiState.shiftCount);
  document
    .getElementById("shift-point")
    ?.setAttribute("transform", shiftPosition(m));
  const countEl = document.getElementById("shift-count-val");
  const stepEl = document.getElementById("shift-step-pct");
  const remainEl = document.getElementById("shift-remain-pct");
  const teEl = document.getElementById("shift-te-target");
  const verdictEl = document.getElementById("shift-verdict");
  if (countEl) countEl.textContent = String(m.count);
  if (stepEl) {
    stepEl.textContent =
      (m.stepPct < 0.1 ? m.stepPct.toFixed(3) : m.stepPct.toFixed(2)) + "%";
    const label = stepEl.previousElementSibling;
    if (label) label.textContent = `Cost of shift #${m.count}`;
  }
  if (remainEl) remainEl.textContent = m.remainPct.toFixed(1) + "%";
  if (teEl) teEl.textContent = `~${m.count * 2} TE`;
  if (verdictEl) verdictEl.textContent = m.verdict;
}

document.addEventListener("click", (event) => {
  if (event.target.closest("[data-farm-connect]")) {
    if (event.target.closest("#route-my-path")) uiState.myPathOpen = true;
    restore.openDialog();
    return;
  }
  const scope = event.target.closest("[data-farm-reset]")?.dataset.farmReset;
  if (scope && uiState.farm) {
    const { farm, farmPlan } = uiState;
    if (scope === "planner") {
      Object.assign(uiState, farmPlan);
      refreshPlan(true);
      document
        .querySelector('[data-mode][aria-pressed="true"]')
        ?.focus({ preventScroll: true });
      return;
    }
    if (scope === "fuel") uiState.fuelCap = farm.tank / 1e12;
    else if (scope === "permit" || scope === "epic") {
      uiState.permit = farm.permit;
      if (scope === "epic") uiState.epicDone = new Set(farm.epicDone);
    } else return;
    render();
    const field = scope === "fuel" ? "data-fuel-cap" : "data-permit-choice";
    rootEl
      .querySelector(`[${field}][aria-pressed="true"]`)
      ?.focus({ preventScroll: true });
    return;
  }
  const filterChip = event.target.closest("button[data-cat-filter]");
  if (filterChip) {
    const previous = uiState.activeCategory;
    uiState.activeCategory =
      filterChip.getAttribute("data-cat-filter") || "all";
    const topic = uiState.activeCategory;
    uiState.slug = "";
    history.pushState({ topic }, "", "/guides");
    render("top");
    const focus = uiState.activeCategory === "all" ? previous : "all";
    rootEl.querySelector(`[data-cat-filter="${focus}"]`)?.focus();
    return;
  }

  const povPathLink = event.target.closest("a[data-pov-path]");
  if (
    povPathLink &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey &&
    event.button === 0
  ) {
    event.preventDefault();
    const target = document.getElementById(povPathLink.dataset.povPath);
    if (target) {
      uiState.myPathOpen = povPathLink.dataset.povPath === "route-my-path";
      for (const el of rootEl.querySelectorAll(".g-path"))
        el.open = el === target;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    return;
  }

  const link = event.target.closest("a[data-guide-slug]");
  if (
    link &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey &&
    event.button === 0
  ) {
    event.preventDefault();
    navigate(
      link.getAttribute("data-guide-slug") || "",
      link.getAttribute("data-section-id") || "",
      true,
    );
    return;
  }

  const brand = event.target.closest("#brand-home");
  if (
    brand &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    event.button === 0
  ) {
    event.preventDefault();
    uiState.activeCategory = "all";
    navigate("", "", true);
    return;
  }

  const clearBtn = event.target.closest("#clear-search");
  if (clearBtn) {
    uiState.query = "";
    if (searchInput) {
      searchInput.value = "";
      searchInput.focus();
    }
    render("top");
    return;
  }

  const socket = event.target.closest("button[data-socket]");
  if (socket) {
    const i = Number(socket.dataset.socket);
    uiState.sockets[i] = !uiState.sockets[i];
    render();
    if (event.detail === 0) {
      rootEl
        .querySelector(`[data-socket="${i}"]`)
        ?.focus({ preventScroll: true });
    }
    return;
  }

  const permitBtn = event.target.closest("button[data-permit-choice]");
  if (permitBtn) {
    uiState.permit =
      permitBtn.getAttribute("data-permit-choice") === "standard"
        ? "standard"
        : "pro";
    if (!uiState.farm) savePermit(uiState.permit);
    render();
    document
      .querySelector('[data-permit-choice][aria-pressed="true"]')
      ?.focus({ preventScroll: true });
    return;
  }

  const fuelCapBtn = event.target.closest("button[data-fuel-cap]");
  if (fuelCapBtn) {
    uiState.fuelCap = Number(fuelCapBtn.getAttribute("data-fuel-cap")) || 100;
    render();
    document
      .querySelector('[data-fuel-cap][aria-pressed="true"]')
      ?.focus({ preventScroll: true });
    return;
  }

  const choice = event.target.closest("#end-checker-widget button");
  if (choice) {
    if (choice.dataset.mode) {
      uiState.advanced = choice.dataset.mode === "advanced";
      refreshPlan(true);
      document
        .querySelector('[data-mode][aria-pressed="true"]')
        ?.focus({ preventScroll: true });
      return;
    }
    const key = Object.keys(diamondDefaults).find((k) => k in choice.dataset);
    if (!key) return;
    if (choice.getAttribute("aria-pressed") === "true") return;
    uiState[key] =
      key === "pegg" ? Number(choice.dataset[key]) : choice.dataset[key];
    if (
      key === "endGusset" &&
      (uiState.clarity === "saved" ||
        (uiState.clarity === "mixed" &&
          !["t2e", "t4e"].includes(uiState.endGusset)))
    )
      uiState.clarity = "T3";
    refreshPlan(true);
    const attr = key === "endGusset" ? "end-gusset" : key;
    document
      .querySelector(`#end-checker-widget [data-${attr}][aria-pressed="true"]`)
      ?.focus({ preventScroll: true });
    return;
  }

  const resetBtn = event.target.closest("#epic-reset-btn");
  if (resetBtn) {
    uiState.epicDone.clear();
    if (!uiState.farm) saveEpicDone(uiState.epicDone);
    render();
    showToast("Checklist reset");
  }
});

function refreshPlan(full = false) {
  const widget = document.getElementById("end-checker-widget");
  if (!widget) return;
  // A temporarily invalid field or a mode change can hide either disclosure.
  uiState.socketsOpen =
    widget.querySelector(".socket-plan")?.open ?? uiState.socketsOpen;
  uiState.estimateOpen =
    widget.querySelector(".estimate-notes")?.open ?? uiState.estimateOpen;
  if (full) {
    widget.outerHTML = renderEndChecker(uiState);
    return;
  }
  document.getElementById("end-output").innerHTML = endResults(uiState);
  const source = document.querySelector("#end-checker-widget .farm-source");
  if (source) source.outerHTML = plannerSource(uiState);
}

document.addEventListener("change", (event) => {
  const select = event.target.closest("select[data-plan]");
  if (select) {
    const key = select.dataset.plan;
    uiState[key] = key === "pegg" ? Number(select.value) : select.value;
    if (key === "endGusset") {
      if (uiState.clarity === "saved" || uiState.clarity === "mixed")
        uiState.clarity = "T3";
    }
    if (["endGusset", "light", "necklace", "totem", "cube"].includes(key)) {
      refreshPlan(true);
      document
        .querySelector(`[data-plan="${key}"]`)
        ?.focus({ preventScroll: true });
    } else refreshPlan();
    return;
  }
  const checkbox = event.target.closest("input[data-epic-id]");
  if (checkbox) {
    const id = checkbox.getAttribute("data-epic-id");
    if (checkbox.checked) uiState.epicDone.add(id);
    else uiState.epicDone.delete(id);
    if (!uiState.farm) saveEpicDone(uiState.epicDone);
    render();
    return;
  }

  if (event.target.id === "fuel-park-dm") {
    uiState.fuelParkDM = Boolean(event.target.checked);
    render();
    document.getElementById("fuel-park-dm")?.focus({ preventScroll: true });
  }
});

document.addEventListener("input", (event) => {
  const input = event.target.closest("input[data-plan]");
  if (input) {
    const key = input.dataset.plan;
    if (key === "baseEB") uiState.actualEB = null;
    // Preserve incomplete edits across gear changes and calculator redraws.
    uiState[key] =
      input.type === "number"
        ? input.value === ""
          ? ""
          : Number(input.value)
        : input.value.trim().replace(/%$/, "");
    refreshPlan();
    return;
  }
  if (event.target.id === "guide-search") {
    uiState.query = event.target.value;
    render("top");
    return;
  }
  if (event.target.id === "shift-slider") {
    updateShiftDisplay(event.target.value);
  }
});

if (navToggle) {
  navToggle.addEventListener("click", () => {
    setDrawer(!sidebarEl.classList.contains("is-open"));
  });
}

if (navBackdrop) {
  navBackdrop.addEventListener("click", () => setDrawer(false));
}

document.addEventListener("keydown", (event) => {
  if (
    event.key === "/" &&
    searchInput &&
    document.activeElement !== searchInput &&
    !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "")
  ) {
    event.preventDefault();
    if (
      navToggle &&
      window.getComputedStyle(navToggle).display !== "none" &&
      !sidebarEl?.classList.contains("is-open")
    )
      setDrawer(true);
    searchInput.focus();
    searchInput.select();
  } else if (
    event.key === "Enter" &&
    document.activeElement === searchInput &&
    sidebarEl?.classList.contains("is-open")
  ) {
    setDrawer(false);
  } else if (event.key === "Escape") {
    if (sidebarEl?.classList.contains("is-open")) {
      setDrawer(false);
    } else if (uiState.query && document.activeElement === searchInput) {
      uiState.query = "";
      searchInput.value = "";
      render("top");
    }
  }
});

window.addEventListener("popstate", () => {
  uiState.slug = slugFromPath(location.pathname);
  uiState.activeCategory = history.state?.topic || "all";
  uiState.query = "";
  if (searchInput) searchInput.value = "";
  render(location.hash ? location.hash.slice(1) : "top");
});

siteNav = mountSiteNav({
  onOpenSettings() {
    restore.closeMenu();
    restore.renderAccounts();
    const permitSelect = document.getElementById("guide-settings-permit");
    if (permitSelect) {
      permitSelect.value = uiState.permit === "standard" ? "standard" : "pro";
      permitSelect.disabled = Boolean(uiState.farm);
    }
  },
  onOpenDrawer() {
    restore.closeMenu();
    setDrawer(false);
  },
});
mountCommunityStats();
mountTooltipHumor(document);

const permitSelect = document.getElementById("guide-settings-permit");
if (permitSelect) {
  permitSelect.value = uiState.permit === "standard" ? "standard" : "pro";
  permitSelect.addEventListener("change", () => {
    uiState.permit = permitSelect.value === "standard" ? "standard" : "pro";
    if (!uiState.farm) savePermit(uiState.permit);
    render();
  });
}

const headerEl = document.querySelector(".site-header");
if (headerEl) {
  const syncHeaderHeight = () => {
    const h = Math.floor(headerEl.getBoundingClientRect().height);
    if (h > 0)
      document.documentElement.style.setProperty("--header-h", h + "px");
  };
  syncHeaderHeight();
  if (typeof ResizeObserver === "function") {
    new ResizeObserver(syncHeaderHeight).observe(headerEl);
  }
}

render(location.hash ? location.hash.slice(1) : null);
