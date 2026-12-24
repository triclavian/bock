import { mountSeasons } from "./seasons.js";
import { showContract } from "./contract-details.js";
import { $, esc, displayNumber } from "../ui/display.js";
import { assetUrl } from "../ui/asset-url.js";
import { eggIcon } from "../ui/eggs.js";
import { metric, number } from "./grid.js";

const prophecy = `<img alt="" width="18" height="18" src="${assetUrl("/assets/egg_of_prophecy.png")}">`;
const date = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const attempt = (r) => r.runs?.[r.selectedRun ?? 0];
const season = (r) =>
  attempt(r)?.evaluation?.seasonId ||
  attempt(r)?.definition?.seasonId ||
  r.definition?.seasonId;
const seasonName = (s) =>
  s?.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase()) || "";
function contractLine(r, index, scored) {
  const run = attempt(r),
    e = run?.evaluation;
  const icon = eggIcon(r.egg, r.custom);
  const reward = r.pe
    ? `<span class="reward ${r.earned === r.pe ? "earned" : ""}">${prophecy}${r.earned == null ? "?" : number(r.earned)}/${number(r.pe)}<small>Goal ${r.rewards.join(", ")}</small></span>`
    : "—";
  return `<div class="contract line">
    <div class="item">${icon ? `<img loading="lazy" width="32" height="32" src="${esc(icon)}" alt="">` : "<span></span>"}
      <div><button class="row-link" data-contract="${index}" aria-haspopup="dialog">${esc(r.name)}</button><small>${esc(run?.coop || r.id)}</small></div>
    </div>
    <span class="date">${r.date ? date.format(r.date * 1000) : "—"}${r.score != null ? `<span class="compact-score"> · ${number(r.score)} CXP</span>` : ""}<small>${esc(seasonName(season(r)))}</small></span>
    <span class="grade">${esc(r.grade || "—")}</span>
    <span class="score">${scored ? number(r.score) : displayNumber(run?.coopLastUploadedContribution)}</span>
    <span class="team-score">${scored ? (e?.teamworkScore?.toFixed(3) ?? "—") : number(run?.boostsUsed)}</span>
    <span class="token-score">${e?.giftTokensSent != null || e?.giftTokensReceived != null ? `${number(e.giftTokensSent)} ↑ ${number(e.giftTokensReceived)} ↓` : "—"}</span>
    <span class="goal-count">${number(r.achieved)} / ${number(r.total)}</span>
    <span class="pe">${reward}</span>
    <span class="status"><b class="${esc(r.status)}">${r.status === "Unplayed" ? "No record" : esc(r.status)}</b></span>
  </div>`;
}

export function contractsView(
  { rows, source, coverage, seasons, prophecy: account, totalScore },
  loadTeam,
) {
  const played = rows.filter((r) => r.status !== "Unplayed");
  const pe = rows.filter((r) => r.pe > 0);
  const sum = (key) => pe.reduce((n, r) => n + (r[key] ?? 0), 0);
  const available = sum("pe"),
    earned = sum("earned");
  const complete = rows.filter((r) => r.status === "Complete").length;
  const balance =
    account?.total != null &&
    account.trophies != null &&
    account.calendar != null
      ? account.total -
        account.calendar -
        account.trophies -
        account.awarded -
        earned
      : null;
  const hasSeasons = seasons?.some(
    (s) => s.grade && (s.score != null || s.lastReward != null),
  );
  const scored = played.some((r) => r.score != null);
  const paid = (seasons || [])
    .map((s, i) => {
      const count = s.goals
        .filter(
          (g) => g.rewardType === 4 && (s.lastReward ?? s.score) >= g.score,
        )
        .reduce((n, g) => n + g.rewardAmount, 0);
      return count
        ? `<button data-season="${i}">${esc(s.name)} · ${number(count)} PE${s.lastReward == null ? " (by score)" : ""}</button>`
        : "";
    })
    .join("");
  const sources = account
    ? [
        ["Contract goals", earned, "egg_of_prophecy"],
        ["Seasons", hasSeasons ? account.awarded : null, "icon_afx_chest_3"],
        ["Trophies", account.trophies, "icon_trophy_diamond"],
        ["Daily gifts", account.calendar, "icon_golden_egg"],
        ...(balance
          ? [
              [
                balance < 0
                  ? "Overcount"
                  : hasSeasons
                    ? "Unattributed"
                    : "Source unknown",
                Math.abs(balance),
                null,
              ],
            ]
          : []),
      ]
    : [];
  const note =
    source === "archive"
      ? "Backup + contract archive"
      : source === "unavailable"
        ? "Archive unavailable · backup only. Older runs may be missing."
        : "Backup only";
  $("report").innerHTML = `<div class="metrics">
    ${metric("Contract PE", earned, available, prophecy)}
    ${metric("PE contracts", pe.filter((r) => r.pe === r.earned).length, pe.length)}
    ${metric("Completed", complete, rows.length)}
    ${metric("Attempted", played.length, rows.length)}
  </div>
  ${account ? `<section class="source-panel"><div class="bar"><h2>Prophecy Eggs · ${number(account.total)}</h2><span>${totalScore != null ? number(totalScore) + " lifetime CXP" : ""}</span></div><div class="source-list">${sources.map(([label, n, img]) => `<div>${img ? `<img width="34" height="34" alt="" src="${assetUrl("/assets/" + img + ".png")}">` : ""}<span><small>${label}</small><b>${number(n)}</b></span></div>`).join("")}</div>${paid ? `<div class="season-links"><span>Season awards</span>${paid}</div>` : !hasSeasons ? `<p class="note">Season records unavailable. Unmatched PE may include season rewards.</p>` : ""}</section>` : ""}
  <section id="seasons"></section>
  <section class="${scored ? "" : "backup-history"}">
    <div class="bar"><h2>Contract history</h2><button id="copy">Copy results</button><span id="count" aria-live="polite"></span></div>
    <div class="filters history-filters">
      <input id="search" aria-label="Search contracts" type="search" placeholder="Name, ID or co-op">
      <select id="status" aria-label="Contract status"><option value="">All statuses</option><option value="played">Played</option><option>Complete</option><option>Partial</option><option>Active</option><option value="Unplayed">No record</option><option value="replay">Multiple runs</option><option>Unknown</option></select>
      <select id="reward" aria-label="Prophecy Eggs"><option value="">All rewards</option><option value="pe">With PE</option><option value="missing">Confirmed missing PE</option><option value="unknown">Unconfirmed PE</option><option value="earned">PE earned</option></select>
      <select id="period" aria-label="Filter by season"><option value="">All seasons</option>${(seasons || []).map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("")}</select>
      <select id="order" aria-label="Sort contracts"><option>Newest first</option><option>Oldest first</option><option>Name A–Z</option>${scored ? "<option>Highest score</option><option>Best teamwork</option><option>Most tokens sent</option>" : ""}<option value="delivered">Most delivered</option></select>
    </div>
    <p class="note">${note} ${coverage ? ` · Saved runs · ${coverage.active} active · ${coverage.backup} past${coverage.archive != null ? " · " + coverage.archive + " in archive" : ""}` : ""} · ? = unconfirmed (${pe.filter((r) => r.earned == null).length} contracts).</p>
    <div class="contract columns"><span>Contract</span><span class="date">Date</span><span class="grade">Grade</span><span class="score">${scored ? "CXP" : "Delivered"}</span><span class="team-score">${scored ? "Teamwork" : "Boosts"}</span><span class="token-score">Tokens ↑ ↓</span><span>Goals</span><span>PE</span><span>Status</span></div>
    <div id="results"></div><button class="more" id="more"></button>
  </section>`;
  mountSeasons(seasons, rows, loadTeam);
  for (const button of $("report").querySelectorAll("[data-season]")) {
    button.onclick = () => {
      $("season").selectedIndex = Number(button.dataset.season);
      $("season").onchange();
      $("season").focus({ preventScroll: true });
      $("seasons").scrollIntoView({ block: "start" });
    };
  }
  function filter() {
    const query = $("search").value.trim().toLowerCase(),
      status = $("status").value,
      reward = $("reward").value;
    const matches = rows.filter(
      (r) =>
        (!$("period").value || season(r) === $("period").value) &&
        (!query ||
          (
            r.name +
            " " +
            r.id +
            " " +
            (r.runs || []).map((x) => x.coop).join(" ")
          )
            .toLowerCase()
            .includes(query)) &&
        (!status ||
          r.status === status ||
          (status === "played" && !!r.runs?.length) ||
          (status === "replay" && r.runs?.length > 1)) &&
        (!reward ||
          (r.pe > 0 &&
            (reward === "pe" ||
              (reward === "unknown" && r.earned == null) ||
              (reward === "missing"
                ? r.earned < r.pe && r.earned != null
                : reward === "earned" && r.earned === r.pe)))),
    );
    if ($("order").value === "delivered") {
      const delivered = (r) => attempt(r)?.coopLastUploadedContribution ?? -1;
      matches.sort((a, b) => delivered(b) - delivered(a));
    } else
      switch ($("order").selectedIndex) {
        case 1:
          matches.reverse();
          break;
        case 2:
          matches.sort((a, b) => a.name.localeCompare(b.name));
          break;
        case 4:
        case 5: {
          const key =
            $("order").selectedIndex === 4 ? "teamworkScore" : "giftTokensSent";
          const score = (r) => attempt(r)?.evaluation?.[key] ?? -1;
          matches.sort((a, b) => score(b) - score(a));
          break;
        }
        case 3:
          matches.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
          break;
      }
    $("copy").textContent = "Copy results";
    $("copy").onclick = async () => {
      const button = $("copy");
      const lines = matches.map((r) => {
        const e = attempt(r)?.evaluation;
        return [
          r.name,
          r.id,
          r.date ? new Date(r.date * 1000).toISOString().slice(0, 10) : "",
          seasonName(season(r)),
          r.grade,
          r.score,
          e?.teamworkScore,
          e?.giftTokensSent,
          e?.giftTokensReceived,
          attempt(r)?.coopLastUploadedContribution,
          attempt(r)?.boostsUsed,
          r.achieved,
          r.total,
          r.earned,
          r.pe,
          r.status,
        ]
          .map((v) =>
            String(v ?? "")
              .replace(/[\t\r\n]+/g, " ")
              .replace(/^([=+@-])/, "'$1"),
          )
          .join("\t");
      });
      try {
        await navigator.clipboard.writeText(
          [
            "Name\tID\tDate (UTC)\tSeason\tGrade\tCXP\tTeamwork\tTokens sent\tTokens received\tDelivered\tBoosts\tGoals met\tGoals\tPE earned\tPE available\tStatus",
            ...lines,
          ].join("\n"),
        );
        button.textContent = "Copied";
      } catch {
        button.textContent = "Clipboard unavailable";
      }
    };
    $("results").onclick = (e) => {
      const button = e.target.closest("[data-contract]");
      if (button) showContract(matches[button.dataset.contract], loadTeam);
    };
    $("count").textContent = matches.length + " of " + rows.length;
    let limit = 0;
    function append() {
      const batch = matches.slice(limit, limit + 50);
      $("results").insertAdjacentHTML(
        "beforeend",
        batch.map((row, i) => contractLine(row, limit + i, scored)).join(""),
      );
      limit += batch.length;
      $("more").hidden = limit >= matches.length;
      $("more").textContent =
        "Show more · " + (matches.length - limit) + " left";
    }
    $("results").innerHTML = matches.length
      ? ""
      : '<p class="empty">No matching contracts.</p>';
    $("more").onclick = append;
    append();
  }
  for (const id of ["search", "status", "reward", "period", "order"])
    $(id).oninput = filter;
  filter();
}
