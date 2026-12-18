import { ProgressData } from "../domain/progress-data.js";
import { egg, int, signed, WDAY, TIME, fmtDate } from "./progress-format.js";
import { progressChanged } from "../domain/comparison.js";
const same = ProgressData.same;

function uniqueRows(list, snapshots) {
  const rows = [];
  const preceding = snapshots[snapshots.indexOf(list[0]) - 1] || null;
  for (const s of list) {
    const last = rows.at(-1);
    if (last && same(last.snap, s)) {
      last.hidden.push(s);
      continue;
    }
    rows.push({
      snap: s,
      prev: last ? last.snap : preceding,
      hidden: [],
      events: s.events.slice(),
    });
  }
  return rows;
}
// Calendar days use the same local timezone as the displayed save dates.
function dailyRows(list, snapshots) {
  const day = (s) => new Date(s.t * 1000).toDateString();
  const groups = new Map();
  for (const snap of list) {
    const key = day(snap);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(snap);
  }
  const days = [...groups.values()];
  const first = days[0]?.at(-1);
  let prev = first
    ? snapshots.findLast((s) => s.t < first.t && day(s) !== day(first)) || null
    : null;
  return days.map((observations) => {
    const snap = observations.at(-1);
    const row = {
      snap,
      prev,
      hidden: observations.slice(0, -1),
      events: observations.flatMap((s) => s.events),
    };
    prev = snap;
    return row;
  });
}
const percentChange = (before, after) =>
  signed((after / before - 1) * 100, (v) => +v.toPrecision(2) + "%");

const COLS = [
  {
    key: "eb",
    name: "EB",
    c: "#2e9c5b",
    get: (s) => s.eb,
    fmt: (v) => egg(v) + "%",
    diff: percentChange,
  },
  {
    key: "se",
    name: "SE",
    c: "#7b4fd8",
    get: (s) => s.se,
    fmt: egg,
    diff: percentChange,
  },
  {
    key: "pe",
    name: "PE",
    c: "#d9822b",
    get: (s) => s.pe,
    fmt: int,
    diff: (a, b) => signed(b - a, int),
  },
  {
    key: "te",
    name: "TE",
    c: "#1f9e8a",
    get: (s) => s.teTotal,
    fmt: int,
    diff: (a, b) => signed(b - a, int),
  },
  {
    key: "povShifts",
    name: "PoV shifts",
    c: "#5654d7",
    get: (s) => s.povShifts,
    fmt: int,
    diff: (a, b) => signed(b - a, int),
  },
  {
    key: "ge",
    name: "Golden eggs",
    c: "#b8901a",
    quiet: true,
    get: (s) => s.ge,
    fmt: egg,
    diff: (a, b) => signed(b - a, egg),
  },
  {
    key: "prestiges",
    name: "Prestiges",
    c: "#5b6478",
    get: (s) => s.prestiges,
    fmt: int,
    diff: (a, b) => signed(b - a, int),
  },
  {
    key: "artifacts",
    name: "Artifacts",
    c: "#5654d7",
    quiet: true,
    get: (s) => s.artifacts,
    fmt: int,
    diff: (a, b) => signed(b - a, int),
  },
  {
    key: "rare",
    name: "Rare",
    c: "#2f6fd0",
    quiet: true,
    get: (s) => s.rare,
    fmt: int,
    diff: (a, b) => signed(b - a, int),
  },
  {
    key: "epic",
    name: "Epic",
    c: "#8a4fe0",
    quiet: true,
    get: (s) => s.epic,
    fmt: int,
    diff: (a, b) => signed(b - a, int),
  },
  {
    key: "legendary",
    name: "Legendary",
    c: "#c9890f",
    get: (s) => s.legendary,
    fmt: int,
    diff: (a, b) => signed(b - a, int),
  },
  {
    key: "completion",
    name: "Completion",
    c: "#2f6fd0",
    get: (s) => s.completion,
    fmt: (v) => (v == null ? "—" : egg(v) + "%"),
    diff: (a, b) => signed(+(b - a).toFixed(1), (v) => v + ""),
  },
];

function historyTableMarkup(shown) {
  let html =
    '<colgroup><col class="history-date"><col span="' +
    COLS.length +
    '"></colgroup><thead>' +
    '<tr class="history-super-head">' +
    '<th scope="colgroup">Snapshot</th>' +
    '<th scope="colgroup" colspan="3">Earnings</th>' +
    '<th scope="colgroup" colspan="2">Virtue</th>' +
    '<th scope="colgroup" colspan="2">Activity</th>' +
    '<th scope="colgroup" colspan="5">Artifacts &amp; Completion</th>' +
    '</tr><tr class="history-col-head"><th scope="col">When</th>' +
    COLS.map((c) => '<th scope="col">' + c.name + "</th>").join("") +
    "</tr></thead><tbody>";
  for (const r of shown) {
    const s = r.snap,
      p = r.prev;
    html +=
      '<tr class="row" data-t="' +
      s.t +
      '"><td class="when"><b>' +
      WDAY.format(s.t * 1000) +
      " " +
      fmtDate(s.t) +
      "</b>" +
      TIME.format(s.t * 1000) +
      "</td>";
    for (const c of COLS) {
      const before = p && c.get(p),
        after = c.get(s);
      const changed = p && progressChanged(c.key, before, after);
      const delta = changed
        ? (c.key === "eb" || c.key === "se") && before <= 0
          ? signed(after - before, egg) + (c.key === "eb" ? "%" : "")
          : c.diff(before, after)
        : "";
      html +=
        "<td" +
        (changed
          ? ' class="' +
            (c.quiet ? "chg quiet" : "chg") +
            '" style="--c:' +
            c.c +
            '"'
          : "") +
        ">" +
        c.fmt(c.get(s)) +
        (changed ? "<small>" + delta + "</small>" : "") +
        "</td>";
    }
    html += "</tr>";
  }
  if (!shown.length)
    html +=
      '<tr><td colspan="' +
      (COLS.length + 1) +
      '" style="text-align:left;color:#686b7a;padding:18px">No snapshots match this filter in the selected range.</td></tr>';
  return html + "</tbody>";
}

export { uniqueRows, dailyRows, historyTableMarkup };
