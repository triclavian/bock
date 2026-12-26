import { ProgressData } from "../domain/progress-data.js";
import {
  linScale,
  linTicks,
  countTicks,
  timeTicks,
  stepPath,
  nearest,
} from "./progress-geometry.js";
import { egg, int, fmtDate, fmtDateTime } from "./progress-format.js";
import { setJokeTip, stableJoke } from "./tooltip-humor.js";

const VIRTUE = ProgressData.virtueNames.map((name) => ({ name }));

function frame(el) {
  const W = Math.max(220, el.clientWidth),
    H = 360;
  return { W, H, l: 44, r: 8, t: 42, b: H - 32 };
}
function axisX(f, x, from, to) {
  return timeTicks(from, to, f.W)
    .map(
      (tk) =>
        '<text x="' +
        x(tk.t) +
        '" y="' +
        (f.H - 5) +
        '" text-anchor="middle" font-size="11" fill="#868998">' +
        tk.label +
        "</text>",
    )
    .join("");
}
function axisY(f, ticks, y, fmt) {
  return ticks
    .map(
      (v) =>
        '<line x1="' +
        f.l +
        '" x2="' +
        (f.W - f.r) +
        '" y1="' +
        y(v) +
        '" y2="' +
        y(v) +
        '" stroke="#efeff5"/><text x="' +
        (f.l - 6) +
        '" y="' +
        (y(v) + 4) +
        '" text-anchor="end" font-size="11" fill="#868998">' +
        fmt(v) +
        "</text>",
    )
    .join("");
}

export function renderSecondaryCharts({
  $,
  view,
  snapshots,
  attachHover,
  charts,
  jokeContext,
}) {
  // Carry the last observation into the range for both step charts.
  const { before, from, to, list } = view;
  const series = ProgressData.thin(
    (before ? [{ ...before, t: from, events: [] }] : []).concat(list),
  );
  renderRarity();
  renderTE();
  renderGE();

  function clearGoldenEggs(el) {
    el.innerHTML = '<div class="progress-chart-empty"><div></div></div>';
    const copy = el.firstElementChild.firstElementChild;
    $("ge-legend").innerHTML = "";
    charts.delete("ge-chart");
    copy.textContent = "GE history begins with your next update";
    setJokeTip(
      copy,
      "ge-empty-tip",
      stableJoke(jokeContext, "goldenEggs", "emptyHistory"),
    );
  }
  function renderRarity() {
    const el = $("rar-chart"),
      f = frame(el);
    const x = linScale(from, to, f.l, f.W - f.r),
      keys = [
        ["common", "Common", "#788197"],
        ["rare", "Rare", "#2f6fd0"],
        ["epic", "Epic", "#8a4fe0"],
        ["legendary", "Legendary", "#e0a21a"],
      ];
    const latest = list.at(-1);
    const lanes = keys.map(([key, name, color], index) => {
      const known = series.filter((s) => Number.isFinite(s[key]));
      const ticks = countTicks(Math.max(0, ...known.map((s) => s[key])));
      const max = ticks.at(-1);
      const labelY = f.t - 24 + index * 82;
      const top = labelY + 24,
        bottom = labelY + 64;
      return {
        key,
        name,
        color,
        known,
        max,
        ticks,
        labelY,
        top,
        bottom,
        y: linScale(0, max, bottom, top),
      };
    });
    let svg = axisX(f, x, from, to);
    for (const lane of lanes) {
      const { key, name, color, known, max, ticks, labelY, top, y } = lane;
      const count =
        latest[key] == null ? "—" : latest[key].toLocaleString("en-US");
      svg += `<g class="rarity-lane" data-rarity="${key}" role="group" aria-label="${name}: ${count}; scale 0 to ${max.toLocaleString("en-US")}">
        <rect x="0" y="${labelY - 8}" width="6" height="8" rx="2" fill="${color}"/>
        <text x="12" y="${labelY}" fill="var(--ink)" font-size="11.5" font-weight="600">${name}</text>
        <text x="${f.W - f.r}" y="${labelY}" text-anchor="end" fill="var(--ink)" font-size="12" font-weight="600">${count}</text>`;
      if (known.length) {
        for (const value of ticks) {
          const position = y(value);
          svg += `<line x1="${f.l}" x2="${f.W - f.r}" y1="${position}" y2="${position}" stroke="#efeff5"/>
            <text x="${f.l - 6}" y="${position + 4}" text-anchor="end" font-size="10" fill="#868998">${int(value)}</text>`;
        }
        const line = stepPath(
          known.map((s) => [x(s.t), y(s[key])]),
          x(to),
        );
        svg += `<path class="rarity-line" d="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`;
      } else {
        svg += `<text x="${f.l}" y="${top + 20}" font-size="11" fill="#868998">No history yet</text>`;
      }
      svg += "</g>";
    }
    svg += '<g class="cursor"></g>';
    el.innerHTML =
      '<svg viewBox="0 0 ' +
      f.W +
      " " +
      f.H +
      '" height="' +
      f.H +
      '" role="img" aria-label="Artifact counts over time, each rarity on its own scale">' +
      svg +
      '</svg><div class="tip"></div>';
    $("rar-legend").textContent = "Separate scale per rarity";
    attachHover("rar-chart", {
      w: f.W,
      l: f.l,
      r: f.r,
      t: lanes[0].top,
      b: lanes.at(-1).bottom,
      x,
      pick: (tt) => nearest(series, tt),
      points: (s) =>
        lanes
          .filter(({ key }) => Number.isFinite(s[key]))
          .map(({ key, color, y }) => ({ y: y(s[key]), color })),
      tip: (s) =>
        '<div class="t-date">' +
        fmtDateTime(s.t) +
        '</div><div class="t-val">' +
        int(s.artifacts) +
        " artifacts</div>" +
        keys
          .slice()
          .reverse()
          .map(
            ([k, n, c]) =>
              '<div class="t-row"><span><i class="sw" style="background:' +
              c +
              '"></i>' +
              n +
              "</span><span>" +
              int(s[k]) +
              "</span></div>",
          )
          .join("") +
        '<div class="t-row"><span>T4 legendary families</span><span>' +
        s.t4l +
        " / 21</span></div>",
    });
  }
  function renderTE() {
    if (view.list.some((s) => s.te.some((n) => n == null))) {
      $("te-chart").innerHTML =
        '<div class="progress-chart-empty">No claimed egg breakdown yet</div>';
      setJokeTip(
        $("te-chart").querySelector(".progress-chart-empty"),
        "te-empty-tip",
        stableJoke(jokeContext, "truthEggs", "emptyHistory"),
      );
      $("te-legend").innerHTML = "";
      charts.delete("te-chart");
      return;
    }
    const el = $("te-chart"),
      f = frame(el);
    const x = linScale(from, to, f.l, f.W - f.r),
      colors = ["#e0952a", "#3d7be0", "#49a35b", "#d9573f", "#c95fb0"];
    const all = series.flatMap((s) => s.te),
      lo = Math.min(...all),
      hi = Math.max(...all),
      ticks = linTicks(Math.max(0, lo - 1), hi + 1, 4, true);
    const y = linScale(
      Math.min(lo - 1, ticks[0]),
      Math.max(hi + 1, ticks.at(-1)),
      f.b,
      f.t,
    );
    let svg = axisY(f, ticks, y, int) + axisX(f, x, from, to);
    VIRTUE.forEach((v, i) => {
      svg +=
        '<path class="progress-trace" pathLength="1" style="--enter-delay:' +
        i * 65 +
        'ms" d="' +
        stepPath(
          series.map((s) => [x(s.t), y(s.te[i]) + (i - 2) * 1.2]),
          x(to),
        ) +
        '" fill="none" stroke="' +
        colors[i] +
        '" stroke-width="2" stroke-linejoin="round"/>';
    });
    // Direct end-of-line labels grouped by identical final value with collision avoidance.
    const latestTe = list.at(-1)?.te;
    if (latestTe && f.W >= 260) {
      const byVal = new Map();
      VIRTUE.forEach((v, i) => {
        const val = latestTe[i];
        if (!byVal.has(val)) byVal.set(val, []);
        byVal.get(val).push({ name: v.name, color: colors[i], val });
      });
      const tags = [...byVal.values()]
        .map((group) => ({
          val: group[0].val,
          y: y(group[0].val),
          color: group[0].color,
          text:
            group.length === 1
              ? group[0].name + " " + group[0].val
              : group.map((g) => g.name.slice(0, 3)).join("/") +
                " " +
                group[0].val,
        }))
        .sort((a, b) => a.y - b.y);
      const minGap = 15;
      let nextY = f.t + 10;
      for (const [i, tag] of tags.entries()) {
        const maxY = f.b - 4 - (tags.length - 1 - i) * minGap;
        const ty = Math.min(maxY, Math.max(nextY, tag.y - 5));
        nextY = ty + minGap;
        svg +=
          '<text x="' +
          (f.W - f.r - 4) +
          '" y="' +
          ty +
          '" text-anchor="end" font-size="10.5" font-weight="650" fill="' +
          tag.color +
          '" stroke="#fff" stroke-width="3.5" paint-order="stroke">' +
          tag.text +
          "</text>";
      }
    }
    svg += '<g class="cursor"></g>';
    el.innerHTML =
      '<svg viewBox="0 0 ' +
      f.W +
      " " +
      f.H +
      '" height="' +
      f.H +
      '" role="img" aria-label="Truth Eggs by virtue egg over time">' +
      svg +
      '</svg><div class="tip"></div>';
    const end = list.at(-1),
      start = before || list[0];
    $("te-legend").innerHTML = VIRTUE.map(
      (v, i) =>
        '<span><i style="background:' +
        colors[i] +
        ';border-radius:50%"></i>' +
        v.name +
        " <b>" +
        end.te[i] +
        "</b>" +
        (end.te[i] > start.te[i]
          ? ' <span style="color:var(--truth-deep)">+' +
            (end.te[i] - start.te[i]) +
            "</span>"
          : "") +
        "</span>",
    ).join("");
    attachHover("te-chart", {
      w: f.W,
      l: f.l,
      r: f.r,
      t: f.t,
      b: f.b,
      x,
      pick: (tt) => nearest(series, tt),
      points: (s) =>
        s.te.map((n, i) => ({ y: y(n) + (i - 2) * 1.2, color: colors[i] })),
      tip: (s) =>
        '<div class="t-date">' +
        fmtDateTime(s.t) +
        '</div><div class="t-val">' +
        s.teTotal +
        " Truth Eggs</div>" +
        VIRTUE.map(
          (v, i) =>
            '<div class="t-row"><span><i class="sw" style="background:' +
            colors[i] +
            '"></i>' +
            v.name +
            "</span><span>" +
            s.te[i] +
            " / 98</span></div>",
        ).join(""),
    });
  }
  function renderGE() {
    const el = $("ge-chart"),
      baseFrame = frame(el);
    if (!snapshots.some((s) => s.geEarned != null && s.geSpent != null)) {
      return clearGoldenEggs(el);
    }
    const income = ProgressData.weekly(snapshots, from, to, (s) => s.geEarned);
    const expense = ProgressData.weekly(snapshots, from, to, (s) => s.geSpent);
    const weeks = income
      .map((w, i) => ({ ...w, earned: w.value, spent: expense[i]?.value }))
      .filter(
        (w) =>
          w.earned != null && w.spent != null && w.earned >= 0 && w.spent >= 0,
      );
    if (!weeks.length) {
      return clearGoldenEggs(el);
    }
    const hi = Math.max(...weeks.map((w) => w.earned)),
      lo = -Math.max(...weeks.map((w) => w.spent));
    const fmtCompactGe = (v) => {
      if (v === 0) return "0";
      const sign = v > 0 ? "+" : "-";
      const abs = Math.abs(v);
      if (abs >= 1e6) return sign + egg(abs).replace(/\s+/g, "");
      if (abs >= 1e3)
        return (
          sign +
          (abs >= 1e5 ? Math.round(abs / 1e3) : +(abs / 1e3).toPrecision(3)) +
          "K"
        );
      return sign + int(abs);
    };
    const ticks = linTicks(lo, hi, 4),
      fmtTick = fmtCompactGe,
      labelWidth = Math.max(...ticks.map((v) => fmtTick(v).length)) * 7 + 10,
      f = { ...baseFrame, l: Math.max(baseFrame.l, labelWidth) },
      x = linScale(from, to, f.l, f.W - f.r),
      y = linScale(
        Math.min(lo, ticks[0]),
        Math.max(hi, ticks.at(-1)),
        f.b,
        f.t,
      );
    let svg = axisY(f, ticks, y, fmtTick) + axisX(f, x, from, to);
    for (const [index, w] of weeks.entries()) {
      const barMotion =
        ' class="progress-bar" style="transform-origin:0 ' +
        y(0) +
        "px;--enter-delay:" +
        Math.min(index, 15) * 14 +
        'ms"';
      const x0 = x(w.start) + 1.5,
        bw = Math.max(1, x(w.end) - x(w.start) - 3);
      svg +=
        "<rect" +
        barMotion +
        ' x="' +
        x0 +
        '" y="' +
        y(w.earned) +
        '" width="' +
        bw +
        '" height="' +
        Math.max(0.5, y(0) - y(w.earned)) +
        '" rx="2" fill="#c9a227"/>';
      if (w.spent)
        svg +=
          "<rect" +
          barMotion +
          ' x="' +
          x0 +
          '" y="' +
          y(0) +
          '" width="' +
          bw +
          '" height="' +
          Math.max(0.5, y(-w.spent) - y(0)) +
          '" rx="2" fill="#b9bccb"/>';
    }
    svg +=
      '<line x1="' +
      f.l +
      '" x2="' +
      (f.W - f.r) +
      '" y1="' +
      y(0) +
      '" y2="' +
      y(0) +
      '" stroke="#c9cbd6"/><g class="cursor"></g>';
    el.innerHTML =
      '<svg viewBox="0 0 ' +
      f.W +
      " " +
      f.H +
      '" height="' +
      f.H +
      '" role="img" aria-label="Golden eggs earned and spent per week">' +
      svg +
      '</svg><div class="tip"></div>';
    const earned = weeks.reduce((n, w) => n + w.earned, 0),
      spent = weeks.reduce((n, w) => n + w.spent, 0);
    $("ge-legend").innerHTML =
      '<span><i style="background:#c9a227"></i>Earned <b>' +
      egg(earned) +
      '</b></span><span><i style="background:#b9bccb"></i>Spent <b>' +
      egg(spent) +
      "</b></span><span>Balance <b>" +
      egg(list.at(-1).ge) +
      "</b></span>";
    const weekOf = (tt) =>
      weeks.find((w) => tt >= w.start && tt < w.end) || weeks.at(-1);
    attachHover("ge-chart", {
      w: f.W,
      l: f.l,
      r: f.r,
      t: f.t,
      b: f.b,
      x,
      pick: (tt) => ({ ...nearest(snapshots, tt), t: tt }),
      snapT: (s) => {
        const w = weekOf(s.t);
        return (w.start + w.end) / 2;
      },
      tip: (s) => {
        const w = weekOf(s.t);
        return (
          '<div class="t-date">Week of ' +
          fmtDate(w.start) +
          '</div><div class="t-row"><span><i class="sw" style="background:#c9a227"></i>Earned</span><span>' +
          egg(w.earned) +
          '</span></div><div class="t-row"><span><i class="sw" style="background:#b9bccb"></i>Spent</span><span>' +
          egg(w.spent) +
          "</span></div>"
        );
      },
    });
  }
}
