import { renderSecondaryCharts } from "./progress-secondary-charts.js";
import { downloadProgressCsv } from "../browser/progress-export.js";
import { progressAdvice } from "./progress-advice.js";
import { uniqueRows, dailyRows, historyTableMarkup } from "./progress-table.js";
import {
  linScale,
  logScale,
  linTicks,
  logTicks,
  timeTicks,
  stepPath,
  nearest,
} from "./progress-geometry.js";
import {
  egg,
  int,
  pct1,
  signed,
  multiplier,
  DATEY,
  WDAY,
  fmtDate,
  fmtDateTime,
} from "./progress-format.js";
import { createProgressClient } from "../browser/progress-client.js";
import { esc, statIcon } from "./display.js";
import { ProgressData } from "../domain/progress-data.js";
import { progressChanged } from "../domain/comparison.js";
import { progressDemo } from "../domain/progress-demo.js";
import { setJokeTip, stableJoke } from "./tooltip-humor.js";
const ProgressView = (() => {
  const root = document.getElementById("progress-view");
  if (!root?.addEventListener)
    return { setAccount() {}, invalidate() {}, clearHistory() {} };
  for (const icon of root.querySelectorAll("[data-chart-icon]"))
    icon.innerHTML = statIcon(icon.dataset.chartIcon);

  /* ---------------- Metrics ---------------- */
  const METRICS = [
    {
      key: "eb",
      name: "Earnings bonus",
      short: "EB",
      color: "#2e9c5b",
      get: (s) => s.eb,
      fmt: (v) => egg(v) + "%",
      log: true,
    },
    {
      key: "se",
      name: "Soul Eggs",
      short: "SE",
      color: "#7b4fd8",
      get: (s) => s.se,
      fmt: egg,
      log: true,
    },
    {
      key: "pe",
      name: "Prophecy Eggs",
      short: "PE",
      color: "#d9822b",
      get: (s) => s.pe,
      fmt: int,
      step: 1,
    },
    {
      key: "te",
      name: "Truth Eggs",
      short: "TE",
      color: "#1f9e8a",
      get: (s) => s.teTotal,
      fmt: int,
      step: 1,
    },
    {
      key: "ge",
      name: "Golden eggs",
      short: "GE",
      color: "#b8901a",
      get: (s) => s.ge,
      fmt: egg,
    },
    {
      key: "prestiges",
      name: "Prestiges",
      short: "Prestiges",
      color: "#5b6478",
      get: (s) => s.prestiges,
      fmt: int,
      step: 1,
    },
    {
      key: "artifacts",
      get name() {
        return RARITY_NAMES[state.rarity];
      },
      short: "Artifacts",
      color: "#5654d7",
      get: (s) => (state.rarity === "all" ? s.artifacts : s[state.rarity]),
      fmt: int,
    },
    {
      key: "completion",
      name: "Game completion",
      short: "Completion",
      color: "#2f6fd0",
      get: (s) => s.completion,
      fmt: (v) => (v == null ? "—" : egg(v) + "%"),
    },
  ];
  const M = Object.fromEntries(METRICS.map((m) => [m.key, m]));
  const RARITY_NAMES = {
    all: "Artifacts",
    rare: "Rare artifacts",
    epic: "Epic artifacts",
    legendary: "Legendary artifacts",
  };
  const roleOf = ProgressData.roleOf;
  let SNAPS = [],
    NOW = Date.now() / 1000;
  let jokeContext = {};
  /* ---------------- State ---------------- */
  const RANGES = [
    ["1M", 31],
    ["3M", 92],
    ["6M", 183],
    ["All", Infinity],
  ];
  const EVENT_TYPES = [
    { key: "prestige", name: "Prestiges", color: "#8b90a0" },
    { key: "role", name: "Farmer roles", color: "#2e9c5b" },
    { key: "legendary", name: "Legendaries", color: "#e0a21a" },
    { key: "pe", name: "Prophecy Eggs", color: "#d9822b" },
    { key: "te", name: "Truth Eggs", color: "#1f9e8a" },
    { key: "ship", name: "Ships", color: "#4f6bd0" },
  ];
  const state = {
    range: "6M",
    metric: "eb",
    view: "total",
    scale: {},
    rarity: "all",
    hover: null,
    pin: null,
    filter: "all",
    limit: 25,
    animate: true,
  };
  // Milestones ride the main line as small ticker markers and lead the tooltip.
  // Prestiges are too frequent to mark (the steps show them); they stay in the tooltip.
  const MILESTONE_ORDER = ["role", "legendary", "ship", "te", "pe"];
  const isMilestone = (e) => MILESTONE_ORDER.includes(e.type);
  const milestonesOf = (s) => s.events.filter(isMilestone);
  let view = [];
  function inRange() {
    const days = RANGES.find((r) => r[0] === state.range)[1];
    const from = Number.isFinite(days)
      ? Math.max(SNAPS[0].t, NOW - days * 86400)
      : SNAPS[0].t;
    let list = SNAPS.filter((s) => s.t >= from);
    if (!list.length && SNAPS.length)
      list = [{ ...SNAPS.at(-1), t: from, events: [] }];
    return {
      from: Number.isFinite(days) ? from : SNAPS[0].t,
      to: NOW,
      list,
      before: SNAPS.filter((s) => s.t < from).at(-1),
    };
  }
  const scaleOf = (m) => state.scale[m.key] || (m.log ? "log" : "linear");
  const $ = (id) =>
    document.getElementById("progress-" + (id === "view" ? "chart-view" : id));

  /* ---------------- Chart registry (for shared crosshair) ---------------- */
  const charts = new Map();
  function attachHover(id, chart) {
    charts.set(id, chart);
    const el = $(id),
      svg = el.querySelector("svg");
    const pick = (e) => {
      const r = svg.getBoundingClientRect(),
        x = (e.clientX - r.left) * (chart.w / r.width);
      if (x < chart.l - 4 || x > chart.w - chart.r + 4) return null;
      return chart.pick(
        chart.x.inv(Math.min(Math.max(x, chart.l), chart.w - chart.r)),
        x,
      );
    };
    el.onpointermove = (e) => {
      if (e.target.closest(".flag")) return;
      const s = pick(e);
      setHover(s ? s.t : null, id, s);
    };
    el.onpointerleave = () => setHover(null);
    el.onclick = (e) => {
      if (e.target.closest(".flag")) return;
      const s = pick(e);
      if (s) pinAt(s.t);
    };
  }
  function pinAt(t) {
    t = nearest(view.list, t)?.t ?? t;
    state.pin = state.pin === t ? null : t;
    renderPin();
    updateCursors();
    if (state.pin) revealRow(state.pin);
    else highlightPinned();
  }
  function placeTip(el, tip, x) {
    tip.classList.add("show");
    const width = tip.offsetWidth;
    const desired = x > el.clientWidth * 0.6 ? x - width - 14 : x + 14;
    tip.style.left =
      Math.max(0, Math.min(desired, el.clientWidth - width)) + "px";
    tip.style.right = "";
  }
  function setHover(t, source, snap) {
    state.hover = t;
    updateCursors();
    for (const [id, c] of charts) {
      const tip = $(id).querySelector(".tip");
      if (!tip) continue;
      if (t == null || id !== source) {
        tip.classList.remove("show");
        continue;
      }
      tip.innerHTML = c.tip(snap);
      const x = (c.x(snap.t) / c.w) * $(id).clientWidth;
      placeTip($(id), tip, x);
      tip.style.top = "8px";
    }
    renderHeroHeader();
    renderRail();
  }
  function updateCursors() {
    for (const [id, c] of charts) {
      const g = $(id).querySelector(".cursor");
      if (!g) continue;
      let html = "";
      for (const [t, cls] of [
        [state.pin, "pin"],
        [state.hover, "hover"],
      ]) {
        if (t == null) continue;
        const s = c.pick(t);
        if (!s) continue;
        const x = c.x(c.snapT ? c.snapT(s) : s.t);
        if (x < c.l - 1 || x > c.w - c.r + 1) continue;
        html +=
          '<line x1="' +
          x +
          '" x2="' +
          x +
          '" y1="' +
          c.t +
          '" y2="' +
          c.b +
          '" stroke="' +
          (cls === "pin" ? "#5654d7" : "#20212766") +
          '" stroke-width="' +
          (cls === "pin" ? 1.5 : 1) +
          '"' +
          (cls === "pin" ? ' stroke-dasharray="4 3"' : "") +
          "/>";
        for (const p of c.points ? c.points(s) : [])
          html +=
            '<circle cx="' +
            x +
            '" cy="' +
            p.y +
            '" r="4.5" fill="#fff" stroke="' +
            p.color +
            '" stroke-width="2.2"/>';
      }
      g.innerHTML = html;
    }
  }

  /* ---------------- Rail ---------------- */
  function deltaText(m, a, b) {
    if (a == null || b == null) return { text: "—", flat: true };
    const va = m.get(a),
      vb = m.get(b);
    if (va == null || vb == null) return { text: "—", flat: true };
    if (!progressChanged(m.key, va, vb))
      return { text: "no change", flat: true };
    if (m.log && va <= 0) return { text: signed(vb - va, egg), flat: false };
    if (m.log)
      return {
        text: vb / va >= 100 ? "×" + int(vb / va) : multiplier(va, vb),
        flat: false,
      };
    if (m.key === "completion")
      return {
        text: signed(vb - va, (v) => +v.toFixed(1) + " pts"),
        flat: false,
      };
    if (m.fmt === egg) return { text: signed(vb - va, egg), flat: false };
    return { text: signed(vb - va, int), flat: false };
  }
  function spark(m, list, from, to) {
    const w = 120,
      h = 26,
      x = linScale(from, to, 1, w - 1),
      vals = list.map(m.get);
    const lo = Math.min(...vals),
      hi = Math.max(...vals);
    const y = m.log
      ? logScale(lo, hi === lo ? lo * 1.01 : hi, h - 2, 2)
      : linScale(lo, hi === lo ? lo + 1 : hi, h - 2, 2);
    const pts = list.map((s) => [x(s.t), y(m.get(s))]);
    return (
      '<svg viewBox="0 0 ' +
      w +
      " " +
      h +
      '" preserveAspectRatio="none" aria-hidden="true"><path d="' +
      stepPath(pts, w - 1) +
      '" fill="none" stroke="' +
      m.color +
      '" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>'
    );
  }
  function renderRail({ redrawSparks = false, sparkMetric = null } = {}) {
    const { from, to, list, before } = view;
    const at = state.hover != null ? nearest(list, state.hover) : list.at(-1);
    const base = before || list[0];
    // Tile identity and focus survive metric selection. Only changed chart data
    // replaces a sparkline; hero animation state does not own the rail lifecycle.
    if ($("rail").children.length === METRICS.length) {
      METRICS.forEach((m) => {
        const b = $("rail").querySelector('[data-metric="' + m.key + '"]'),
          d = deltaText(m, base, at);
        const pressed = String(state.metric === m.key);
        if (b.getAttribute("aria-pressed") !== pressed)
          b.setAttribute("aria-pressed", pressed);
        for (const [selector, text] of [
          [".m-label", m.name],
          [".m-value", m.fmt(m.get(at))],
          [".m-delta", d.text],
        ]) {
          const element = b.querySelector(selector);
          if (element.textContent !== text) element.textContent = text;
        }
        b.querySelector(".m-delta").classList.toggle("flat", d.flat);
        if (redrawSparks || sparkMetric === m.key)
          b.querySelector("svg").outerHTML = spark(m, list, from, to);
      });
      return;
    }
    $("rail").innerHTML = METRICS.map((m, index) => {
      const d = deltaText(m, base, at);
      return (
        '<button type="button" class="metric" data-metric="' +
        m.key +
        '" aria-pressed="' +
        (state.metric === m.key) +
        '" style="--c:' +
        m.color +
        ";--enter-delay:" +
        index * 25 +
        "ms" +
        '"><span class="m-label">' +
        m.name +
        '</span><span class="m-value">' +
        m.fmt(m.get(at)) +
        '</span><span class="m-delta' +
        (d.flat ? " flat" : "") +
        '">' +
        d.text +
        "</span>" +
        spark(m, list, from, to) +
        "</button>"
      );
    }).join("");
  }

  /* ---------------- Story line ---------------- */

  /* ---------------- Hero chart ---------------- */
  function renderHeroHeader() {
    const m = M[state.metric],
      { list, before } = view;
    const hov = state.hover != null ? nearest(list, state.hover) : null;
    const s = hov || list.at(-1),
      base = before || list[0];
    $("hero").style.setProperty("--c", m.color);
    $("hero-name").textContent = m.name;
    if (state.view === "weekly" && hov && charts.get("hero-chart")?.weekOf) {
      const wk = charts.get("hero-chart").weekOf(state.hover);
      $("hero-value").textContent = wk ? weekLabel(m, wk.value) : "—";
      $("hero-sub").innerHTML = wk
        ? "Week of <b>" + fmtDate(wk.start) + "</b>"
        : "";
    } else {
      $("hero-value").textContent = m.fmt(m.get(s));
      const d = deltaText(m, base, s);
      let role = "";
      if (m.key === "eb") {
        const r = roleOf(s.eb),
          next = r.nextEb === null ? null : roleOf(r.nextEb),
          pct = Math.round(r.progress * 100);
        const desc = next ? pct + "% of the way to " + next.name : r.name;
        role =
          '<span class="role-chip" style="--p:' +
          pct +
          '%" title="' +
          desc +
          '" aria-label="' +
          r.name +
          ", " +
          desc +
          '"><span class="ring" aria-hidden="true"></span>' +
          r.name +
          "</span>";
      }
      $("hero-sub").innerHTML =
        (hov
          ? "<b>" +
            WDAY.format(s.t * 1000) +
            " " +
            fmtDateTime(s.t) +
            "</b> · " +
            d.text +
            " since " +
            fmtDate(view.from)
          : (d.flat ? "No change" : "<b>" + d.text + "</b>") +
            " since " +
            fmtDate(view.from)) + role;
    }
  }
  function weekLabel(m, v) {
    return m.log
      ? signed(v, pct1)
      : m.key === "completion"
        ? signed(v, (x) => +x.toFixed(1) + " pts")
        : signed(v, m.fmt === egg ? egg : int);
  }
  function eventShape(type, x, y, big) {
    // A thin white outline keeps markers legible on the line without breaking it.
    const c = EVENT_TYPES.find((e) => e.key === type).color,
      ring = ' stroke="#fff" stroke-width="1.6" paint-order="stroke"';
    if (type === "legendary") {
      const r = big ? 6.2 : 5;
      return (
        '<path d="M' +
        x +
        " " +
        (y - r) +
        "L" +
        (x + r) +
        " " +
        y +
        "L" +
        x +
        " " +
        (y + r) +
        "L" +
        (x - r) +
        " " +
        y +
        'Z" fill="' +
        c +
        '"' +
        ring +
        "/>"
      );
    }
    if (type === "ship")
      return (
        '<rect x="' +
        (x - 4) +
        '" y="' +
        (y - 4) +
        '" width="8" height="8" rx="1.8" fill="' +
        c +
        '"' +
        ring +
        "/>"
      );
    if (type === "role")
      return (
        '<path d="M' +
        (x - 6) +
        " " +
        (y + 4.5) +
        "L" +
        x +
        " " +
        (y - 6) +
        "L" +
        (x + 6) +
        " " +
        (y + 4.5) +
        'Z" fill="' +
        c +
        '"' +
        ring +
        "/>"
      );
    return (
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="4" fill="' +
      c +
      '"' +
      ring +
      "/>"
    );
  }
  const toggleButtons = (attr, items, active) =>
    items
      .map(
        ([k, label = k]) =>
          `<button type="button" data-${attr}="${k}" aria-pressed="${active === k}">${label}</button>`,
      )
      .join("");
  function renderHero() {
    const m = M[state.metric],
      el = $("hero-chart"),
      W = Math.max(240, el.clientWidth),
      small = W < 560;
    const flagsOn = state.view === "total",
      H = (small ? 250 : 320) + (flagsOn ? 30 : 0),
      l = small ? 50 : 66,
      r = 12,
      t = 16,
      b = H - 24 - (flagsOn ? 30 : 0);
    const { from, to, list, before } = view,
      x = linScale(from, to, l, W - r);
    const series = ProgressData.thin(
      (before ? [{ ...before, t: from, events: [] }] : []).concat(list),
    );
    let svg = "",
      chart;
    $("view").innerHTML = toggleButtons(
      "view",
      [
        ["total", "Total"],
        ["weekly", "Weekly gain"],
      ],
      state.view,
    );
    // Artifacts swap the scale switch for a rarity switch; only EB and SE offer log vs. linear.
    if (m.key === "artifacts") {
      $("scale").setAttribute("aria-label", "Rarity");
      $("scale").innerHTML = toggleButtons(
        "rarity",
        [
          ["all", "All"],
          ["rare", "Rare"],
          ["epic", "Epic"],
          ["legendary", "Legendary"],
        ],
        state.rarity,
      );
      $("scale").style.display = "";
    } else {
      $("scale").setAttribute("aria-label", "Scale");
      $("scale").innerHTML = toggleButtons(
        "scale",
        [
          ["log", "Log"],
          ["linear", "Linear"],
        ],
        scaleOf(m),
      );
      $("scale").style.display =
        state.view === "weekly" || !m.log ? "none" : "";
    }
    const xt = timeTicks(from, to, W);
    for (const tk of xt)
      svg +=
        '<line x1="' +
        x(tk.t) +
        '" x2="' +
        x(tk.t) +
        '" y1="' +
        t +
        '" y2="' +
        b +
        '" stroke="#f0f0f5"/><text x="' +
        x(tk.t) +
        '" y="' +
        (b + 18) +
        '" text-anchor="middle" font-size="11.5" fill="#868998">' +
        tk.label +
        "</text>";

    if (state.view === "weekly") {
      const weeks = ProgressData.weekly(SNAPS, from, to, m.get, !!m.log, m.key);
      const vals = weeks.map((w) => w.value),
        hi = Math.max(0, ...vals),
        lo = Math.min(0, ...vals);
      const ticks = linTicks(lo, hi || 1, 4, !m.log && m.step === 1),
        y = linScale(Math.min(lo, ticks[0]), Math.max(hi, ticks.at(-1)), b, t);
      for (const v of ticks)
        svg +=
          '<line x1="' +
          l +
          '" x2="' +
          (W - r) +
          '" y1="' +
          y(v) +
          '" y2="' +
          y(v) +
          '" stroke="' +
          (v === 0 ? "#c9cbd6" : "#ececf3") +
          '"/><text x="' +
          (l - 8) +
          '" y="' +
          (y(v) + 4) +
          '" text-anchor="end" font-size="11.5" fill="#868998">' +
          (m.log
            ? +v.toPrecision(3) + "%"
            : m.fmt === egg
              ? egg(v)
              : +v.toPrecision(4)) +
          "</text>";
      for (const w of weeks) {
        const x0 = x(w.start) + 2,
          x1 = x(w.end) - 2,
          y0 = y(Math.max(0, w.value)),
          y1 = y(Math.min(0, w.value));
        svg +=
          '<rect x="' +
          x0 +
          '" y="' +
          y0 +
          '" width="' +
          Math.max(1, x1 - x0) +
          '" height="' +
          Math.max(1, y1 - y0) +
          '" rx="3" fill="' +
          (w.value >= 0 ? m.color : "#b9bccb") +
          '" opacity="' +
          (w.value >= 0 ? 0.85 : 1) +
          '"/>';
      }
      chart = {
        w: W,
        l,
        r,
        t,
        b,
        x,
        pick: (tt) => ({ ...nearest(SNAPS, tt), t: tt }),
        weekOf: (tt) =>
          weeks.find((w) => tt >= w.start && tt < w.end) || weeks.at(-1),
        snapT: (s) => {
          const wk = weeks.find((w) => s.t >= w.start && s.t < w.end);
          return wk ? (wk.start + wk.end) / 2 : s.t;
        },
        tip: (s) => {
          const wk =
            weeks.find((w) => s.t >= w.start && s.t < w.end) || weeks.at(-1);
          return (
            '<div class="t-date">Week of ' +
            fmtDate(wk.start) +
            '</div><div class="t-val">' +
            weekLabel(m, wk.value) +
            "</div>"
          );
        },
      };
    } else {
      const vals = series.map(m.get),
        log = scaleOf(m) === "log",
        positive = vals.filter((v) => v > 0),
        lo = log
          ? Math.min(...(positive.length ? positive : [1]))
          : Math.min(...vals),
        hi = Math.max(...vals, log ? lo : 0);
      let y, ticks;
      if (log) {
        const low = Math.max(lo, 1e-12),
          high = Math.max(hi, low * 1.01),
          pad = Math.max(1.01, (high / low) ** 0.06),
          d0 = low / pad,
          d1 = high * pad;
        y = logScale(d0, d1, b, t);
        ticks = logTicks(d0, d1);
        if (m.key === "eb") {
          for (
            let p = Math.floor(Math.log10(d0));
            p <= Math.ceil(Math.log10(d1));
            p++
          ) {
            const yTop = Math.max(t, y(10 ** (p + 1))),
              yBot = Math.min(b, y(10 ** p));
            if (yBot <= yTop) continue;
            if (p % 2 === 0)
              svg +=
                '<rect x="' +
                l +
                '" y="' +
                yTop +
                '" width="' +
                (W - l - r) +
                '" height="' +
                (yBot - yTop) +
                '" fill="#f3faf6"/>';
            if (yBot - yTop > 18)
              svg +=
                '<text x="' +
                (W - r - 8) +
                '" y="' +
                (yBot - 7) +
                '" text-anchor="end" font-size="11.5" font-weight="600" fill="#5c9a75">' +
                roleOf(10 ** p * 1.0001).name +
                "</text>";
          }
        }
      } else {
        const span = hi - lo || Math.max(1, hi * 0.1),
          d0 = Math.max(
            m.key === "completion" ? 0 : -Infinity,
            lo - span * 0.08,
          ),
          d1 = hi + span * 0.08;
        ticks = linTicks(d0, d1, small ? 4 : 5, m.step === 1);
        y = linScale(
          Math.min(d0, ticks[0] ?? d0),
          Math.max(d1, ticks.at(-1) ?? d1),
          b,
          t,
        );
      }
      for (const v of ticks)
        svg +=
          '<line x1="' +
          l +
          '" x2="' +
          (W - r) +
          '" y1="' +
          y(v) +
          '" y2="' +
          y(v) +
          '" stroke="#ececf3"/><text x="' +
          (l - 8) +
          '" y="' +
          (y(v) + 4) +
          '" text-anchor="end" font-size="11.5" fill="#868998">' +
          (m.key === "eb"
            ? egg(v) + "%"
            : m.key === "completion"
              ? v.toFixed(1) + "%"
              : m.fmt === egg
                ? egg(v)
                : int(v)) +
          "</text>";
      const pts = series.map((s) => [x(s.t), y(m.get(s))]);
      const line = stepPath(pts, x(to));
      svg +=
        '<defs><linearGradient id="hero-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' +
        m.color +
        '" stop-opacity=".16"/><stop offset="1" stop-color="' +
        m.color +
        '" stop-opacity="0"/></linearGradient></defs>';
      svg +=
        '<path d="' +
        line +
        "V" +
        b +
        "H" +
        pts[0][0] +
        'Z" fill="url(#hero-fill)"/>';
      svg +=
        '<path class="hero-line" d="' +
        line +
        '" fill="none" stroke="' +
        m.color +
        '" stroke-width="2.4" stroke-linejoin="round"/>';
      chart = {
        w: W,
        l,
        r,
        t,
        b,
        x,
        pick: (tt) => nearest(series, tt),
        points: (s) => [{ y: y(m.get(s)), color: m.color }],
        tip: (s) => {
          const i = SNAPS.indexOf(s),
            prev = SNAPS[i - 1],
            ch = prev ? deltaText(m, prev, s) : null;
          return (
            milestoneTip(s) +
            '<div class="t-date">' +
            WDAY.format(s.t * 1000) +
            " " +
            fmtDateTime(s.t) +
            '</div><div class="t-val">' +
            m.fmt(m.get(s)) +
            "</div>" +
            (ch && !ch.flat
              ? '<div class="t-date">' +
                ch.text +
                " vs. previous snapshot</div>"
              : "") +
            eventsTip(s)
          );
        },
      };
    }
    svg +=
      '<line x1="' +
      l +
      '" x2="' +
      (W - r) +
      '" y1="' +
      b +
      '" y2="' +
      b +
      '" stroke="#d9dae3"/>';
    // Ticker flags: one thin row under the axis, clear of the lines. Events close together share
    // a flag that shows the most important icon and a count; hover or focus opens the details.
    const flags = [];
    if (flagsOn) {
      let cur = null;
      for (const s of list)
        for (const e of milestonesOf(s)) {
          const px = x(s.t);
          if (cur && px < cur.left + cur.w + 3) cur.items.push({ s, e });
          else {
            cur = {
              left: Math.max(l, px - 9, cur ? cur.left + cur.w + 3 : l),
              items: [{ s, e }],
            };
            flags.push(cur);
          }
          cur.w =
            cur.items.length > 1
              ? 27 + (String(cur.items.length).length - 1) * 7
              : 18;
        }
      const fy = b + 28;
      flags.forEach((f, i) => {
        f.left = Math.min(f.left, W - r - f.w);
        f.top = f.items
          .slice()
          .sort(
            (a, b2) =>
              MILESTONE_ORDER.indexOf(a.e.type) -
              MILESTONE_ORDER.indexOf(b2.e.type),
          )[0].e;
        const label = f.items
          .map((it) => fmtDate(it.s.t) + ": " + it.e.label)
          .join("; ");
        svg +=
          '<g class="flag" data-flag="' +
          i +
          '" tabindex="0" role="button" aria-label="' +
          esc(label) +
          '"><rect x="' +
          f.left +
          '" y="' +
          fy +
          '" width="' +
          f.w +
          '" height="18" rx="9" fill="#fff" stroke="#d9dae3"/>' +
          '<g transform="translate(' +
          (f.left + 9) +
          " " +
          (fy + 9) +
          ') scale(.82)">' +
          eventShape(f.top.type, 0, 0, f.top.big) +
          "</g>" +
          (f.items.length > 1
            ? '<text x="' +
              (f.left + 17) +
              '" y="' +
              (fy + 13) +
              '" font-size="10.5" font-weight="600" fill="#686b7a">' +
              f.items.length +
              "</text>"
            : "") +
          "</g>";
      });
    }
    svg += '<g class="cursor"></g>';
    el.innerHTML =
      '<svg viewBox="0 0 ' +
      W +
      " " +
      H +
      '" height="' +
      H +
      '" role="img" aria-label="' +
      esc(m.name + " over the selected range") +
      '">' +
      svg +
      '</svg><div class="tip"></div>';
    attachHover("hero-chart", chart);
    el.querySelectorAll(".flag").forEach((g) => {
      const f = flags[+g.dataset.flag];
      const show = () => showFlag(f, g);
      g.addEventListener("pointerenter", show);
      g.addEventListener("focus", show);
      g.addEventListener("pointerleave", () => {
        g.classList.remove("on");
        setHover(null);
      });
      g.addEventListener("blur", () => {
        g.classList.remove("on");
        setHover(null);
      });
      g.addEventListener("click", () => pinAt(f.items[0].s.t));
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          pinAt(f.items[0].s.t);
        }
      });
    });
    const legendEl = $("hero-legend");
    if (legendEl) {
      const showLegend = flagsOn && flags.length > 0;
      legendEl.hidden = !showLegend;
      if (showLegend) {
        const legendTypes = EVENT_TYPES.filter((e) => e.key !== "prestige");
        legendEl.innerHTML =
          '<div class="hero-event-items"><span class="hero-event-heading">Milestones:</span>' +
          legendTypes
            .map(
              (ev) =>
                '<span class="hero-event-item"><svg viewBox="-8 -8 16 16" width="13" height="13" aria-hidden="true">' +
                eventShape(ev.key, 0, 0, false) +
                "</svg>" +
                esc(ev.name) +
                "</span>",
            )
            .join("") +
          '</div><span class="hero-event-hint">Tap to pin</span>';
      }
    }
    const path = el.querySelector(".hero-line");
    if (path && state.animate) {
      const len = path.getTotalLength();
      path.style.setProperty("--len", len);
      path.classList.add("drawn");
    }
    state.animate = false;
    renderHeroHeader();
    renderPin();
    updateCursors();
  }
  function showFlag(f, g) {
    const el = $("hero-chart"),
      c = charts.get("hero-chart"),
      tip = el.querySelector(".tip");
    g.classList.add("on");
    state.hover = f.items[0].s.t;
    updateCursors();
    renderHeroHeader();
    renderRail();
    const shown = f.items.slice(0, 7);
    tip.innerHTML =
      '<div class="t-list">' +
      shown
        .map(
          (it) =>
            "<span>" +
            fmtDate(it.s.t) +
            "</span><span>" +
            esc(it.e.label) +
            "</span>",
        )
        .join("") +
      "</div>" +
      (f.items.length > shown.length
        ? '<div class="t-hint">+' +
          (f.items.length - shown.length) +
          " more nearby</div>"
        : "");
    const scale = el.clientWidth / c.w,
      cx = (f.left + f.w / 2) * scale;
    placeTip(el, tip, cx);
    tip.style.top = Math.max(0, c.b * scale - tip.offsetHeight - 6) + "px";
  }
  // Big moments lead the tooltip; smaller ones (prestiges, PE, TE) follow underneath.
  function milestoneTip(s) {
    const ms = milestonesOf(s).sort(
      (a, b) =>
        MILESTONE_ORDER.indexOf(a.type) - MILESTONE_ORDER.indexOf(b.type),
    );
    return ms.length
      ? '<div class="t-val" style="margin-bottom:4px">' +
          ms.map((e) => esc(e.label)).join("<br>") +
          "</div>"
      : "";
  }
  function eventsTip(s) {
    const ev = s.events.filter((e) => !isMilestone(e));
    return ev.length
      ? '<div class="t-ev">' +
          ev.map((e) => esc(e.label)).join("<br>") +
          "</div>"
      : "";
  }
  function renderPin() {
    $("pin").innerHTML = state.pin
      ? '<button type="button" id="progress-unpin" class="pin-chip" aria-label="Clear pinned date ' +
        fmtDate(state.pin) +
        '">Pinned ' +
        fmtDate(state.pin) +
        ' <span aria-hidden="true">×</span></button>'
      : "";
  }

  function renderCharts() {
    charts.clear();
    renderHero();
    renderSecondaryCharts({
      $,
      view,
      snapshots: SNAPS,
      attachHover,
      charts,
      jokeContext,
    });
  }

  /* ---------------- Table ---------------- */
  const tableRows = () =>
    state.filter === "daily"
      ? dailyRows(view.list, SNAPS)
      : uniqueRows(view.list, SNAPS);
  function renderTable() {
    let rows = tableRows();
    // Events on hidden duplicates belong to the row they collapse into (none in practice: duplicates have no events).
    if (state.filter === "prestige")
      rows = rows.filter((r) => r.events.some((e) => e.type === "prestige"));
    if (state.filter === "milestones")
      rows = rows.filter((r) => r.events.some(isMilestone));
    rows.reverse();
    $("table-filter").innerHTML = toggleButtons(
      "filter",
      [
        ["all", "All"],
        ["daily", "Daily"],
        ["prestige", "Prestiges"],
        ["milestones", "Milestones"],
      ],
      state.filter,
    );
    const shown = rows.slice(0, state.limit);
    $("table").innerHTML = historyTableMarkup(shown);
    $("more").innerHTML =
      rows.length > state.limit
        ? '<button type="button" id="progress-show-more">Show ' +
          Math.min(25, rows.length - state.limit) +
          " more</button>"
        : "";
    $("export").disabled = !SNAPS.some(
      (s) => s.t >= view.from && s.t <= view.to,
    );
    highlightPinned();
  }
  function rowFor(t) {
    const rows = tableRows();
    return (
      rows.find((r) => r.snap.t === t || r.hidden.some((h) => h.t === t)) ||
      null
    );
  }
  function revealRow(t) {
    if (state.filter !== "all") state.filter = "all";
    const rows = uniqueRows(view.list, SNAPS).reverse(),
      r = rowFor(t);
    if (!r) return;
    const idx = rows.findIndex((x) => x.snap.t === r.snap.t);
    if (idx >= state.limit) state.limit = Math.ceil((idx + 1) / 25) * 25;
    renderTable();
    const tr = root.querySelector('tr.row[data-t="' + r.snap.t + '"]');
    if (tr)
      tr.scrollIntoView({
        block: "center",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
  }
  function highlightPinned() {
    root.querySelectorAll("tr.hl").forEach((tr) => tr.classList.remove("hl"));
    if (!state.pin) return;
    const r = rowFor(state.pin);
    if (!r) return;
    root
      .querySelector('tr.row[data-t="' + r.snap.t + '"]')
      ?.classList.add("hl");
  }

  /* ---------------- Wiring ---------------- */
  function renderAll() {
    if (!SNAPS.length) return;
    view = inRange();
    $("range").innerHTML = toggleButtons(
      "range",
      RANGES.map(([k]) => [k]),
      state.range,
    );
    $("coverage").textContent =
      "Tracking since " + DATEY.format(SNAPS[0].t * 1000);
    renderRail({ redrawSparks: true });
    renderCharts();
    renderTable();
  }
  root.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.range) {
      state.range = b.dataset.range;
      state.hover = null;
      state.limit = 25;
      state.animate = true;
      if (state.pin && state.pin < inRange().from) state.pin = null;
      renderAll();
    } else if (b.dataset.metric) {
      if (state.metric === b.dataset.metric) return;
      state.metric = b.dataset.metric;
      state.animate = true;
      renderRail();
      renderHero();
    } else if (b.dataset.view) {
      state.view = b.dataset.view;
      state.animate = true;
      renderHero();
    } else if (b.dataset.scale) {
      state.scale[state.metric] = b.dataset.scale;
      state.animate = true;
      renderHero();
    } else if (b.dataset.rarity) {
      if (state.rarity === b.dataset.rarity) return;
      state.rarity = b.dataset.rarity;
      state.animate = true;
      renderRail({ sparkMetric: "artifacts" });
      renderHero();
    } else if (b.dataset.filter) {
      state.filter = b.dataset.filter;
      state.limit = 25;
      renderTable();
    } else if (b.id === "progress-export") {
      // Export actual observations, not folded table rows or synthetic chart points.
      const snapshots = SNAPS.filter((s) => s.t >= view.from && s.t <= view.to);
      const label = demo ? "demo-" : "";
      downloadProgressCsv(
        snapshots,
        `bock-progress-${label}${state.range}.csv`,
      );
    } else if (b.id === "progress-show-more") {
      state.limit += 25;
      renderTable();
    } else if (b.id === "progress-unpin") {
      state.pin = null;
      renderPin();
      updateCursors();
      highlightPinned();
    }
  });
  let resizeTimer;
  if (typeof ResizeObserver !== "undefined")
    new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!root.hidden && SNAPS.length >= 2) {
          renderCharts();
        }
      }, 80);
    }).observe(root);
  function display(snapshots) {
    SNAPS = ProgressData.derive(snapshots);
    if (!demo) sparseHistory = ProgressData.sparseHistory(SNAPS);
    updateDemoButton();
    NOW = Math.max(Date.now() / 1000, (SNAPS.at(-1)?.t || 0) + 1);
    state.hover = null;
    state.pin = null;
    state.limit = 25;
    state.animate = true;
    $("content").hidden = SNAPS.length < 2;
    $("empty").hidden = SNAPS.length >= 2;
    const trackingOn =
      SNAPS.length > 0 ||
      (!!account?.sourceEid &&
        document.getElementById("track-progress").checked);
    $("empty").textContent = SNAPS.length
      ? "Charts appear after your second snapshot."
      : account?.sourceEid
        ? trackingOn
          ? "Your first tracked snapshot will appear here."
          : "Enable progress tracking to start collecting snapshots."
        : "Load a farm to see your progress.";
    if (SNAPS.length < 2) {
      $("range").replaceChildren();
      $("export").disabled = true;
      const emptyKey = trackingOn
        ? "emptyHistory"
        : account?.sourceEid
          ? "trackProgress"
          : "eggId";
      setJokeTip(
        $("empty"),
        "progress-empty-tip",
        stableJoke(jokeContext, "progress-" + emptyKey, emptyKey),
      );
    }
    if (SNAPS.length >= 2) renderAll();
    else
      $("coverage").textContent = SNAPS.length
        ? "Tracking since " + DATEY.format(SNAPS[0].t * 1000)
        : "";
  }
  const progressClient = createProgressClient();
  let loadController;
  let account = null,
    demo = false,
    sparseHistory = false,
    sequence = 0,
    loaded = false;
  function updateAdvice() {
    $("advice").hidden = !account || !!account.demo !== demo;
    $("advice-status").textContent = "";
    $("advice-text").value =
      !$("advice").hidden && $("advice").open
        ? progressAdvice(account, loaded ? SNAPS : [])
        : "";
  }
  $("advice").addEventListener("toggle", updateAdvice);
  $("advice-copy").addEventListener("click", async () => {
    const field = $("advice-text");
    const prompt = field.value;
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt);
      if (field.value === prompt) $("advice-status").textContent = "Copied";
    } catch {
      if (field.value !== prompt) return;
      field.focus();
      field.select();
      $("advice-status").textContent =
        "Text selected. Use your device’s copy command.";
    }
  });
  function updateDemoButton() {
    $("demo").setAttribute("aria-pressed", String(demo));
    $("demo").classList.toggle("demo-suggested", !demo && sparseHistory);
  }
  async function load() {
    const seq = ++sequence;
    loadController?.abort();
    loadController = new AbortController();
    updateDemoButton();
    updateAdvice();

    if (demo) {
      display(progressDemo());
      loaded = true;
      updateAdvice();
      return;
    }
    if (!account?.sourceEid) {
      display([]);
      return;
    }
    // Clear the previous farm (or demo) while loading, including on failure.
    SNAPS = [];
    $("coverage").textContent = "";
    $("range").replaceChildren();
    $("export").disabled = true;
    $("content").hidden = true;
    $("empty").hidden = false;
    $("empty").textContent = "Loading progress…";
    try {
      const snapshots = await progressClient.load(
        account.sourceEid,
        loadController.signal,
      );
      if (seq !== sequence) return;
      display(snapshots);
      loaded = true;
      updateAdvice();
    } catch (error) {
      if (seq === sequence) {
        $("empty").textContent = error.message;
        $("content").hidden = true;
        $("empty").hidden = false;
      }
    }
  }
  function selectTab(name) {
    try {
      localStorage.setItem("bock-section", name);
    } catch {}
    const active = name === "progress";
    root.hidden = !active;
    document.getElementById("dashboard-view").hidden = active;
    document
      .getElementById("tab-dashboard")
      .setAttribute("aria-selected", String(!active));
    document
      .getElementById("tab-progress")
      .setAttribute("aria-selected", String(active));
    for (const btn of document.querySelectorAll("[data-drawer-tab]")) {
      const selected = btn.dataset.drawerTab === name;
      btn.setAttribute("aria-selected", String(selected));
      btn.classList.toggle("is-active", selected);
    }
    if (active) {
      if (!loaded || demo) void load();
      else if (SNAPS.length >= 2) renderAll();
    }
  }
  $("demo").onclick = () => {
    demo = !demo;
    loaded = false;
    void load();
  };
  document.getElementById("tab-dashboard").onclick = () =>
    selectTab("dashboard");
  document.getElementById("tab-progress").onclick = () => selectTab("progress");
  for (const [id, name] of [
    ["tab-dashboard", "dashboard"],
    ["tab-progress", "progress"],
  ])
    document.getElementById(id).addEventListener("keydown", (e) => {
      if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
        e.preventDefault();
        const target =
          e.key === "Home"
            ? "dashboard"
            : e.key === "End"
              ? "progress"
              : name === "progress"
                ? "dashboard"
                : "progress";
        selectTab(target);
        document.getElementById("tab-" + target).focus();
      }
    });
  try {
    const requested = new URLSearchParams(
      globalThis.location?.search || "",
    ).get("tab");
    if (requested === "progress") selectTab("progress");
    else if (requested === "dashboard") selectTab("dashboard");
    else if (localStorage.getItem("bock-section") === "progress")
      selectTab("progress");
  } catch {}
  return {
    selectTab,
    clearHistory: progressClient.clear,
    invalidate(id = account?.sourceEid) {
      if (id) progressClient.clear(id);
      if (id !== account?.sourceEid) return;
      loadController?.abort();
      loaded = false;
      ++sequence;
      if (!root.hidden) void load();
    },
    setAccount(p) {
      account = p;
      jokeContext = {};
      demo = !!p.demo;
      sparseHistory = false;
      updateDemoButton();
      loaded = false;
      updateAdvice();
      ++sequence;
      if (!root.hidden) void load();
    },
  };
})();

export { ProgressView };
