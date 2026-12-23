import { showContract } from "./contract-details.js";
import { $, esc } from "../ui/display.js";
import { assetUrl } from "../ui/asset-url.js";
import { eggIcon } from "../ui/eggs.js";
import { metric, number } from "./grid.js";

const prophecy = `<img alt="" width="18" height="18" src="${assetUrl("/assets/egg_of_prophecy.png")}">`;
const date = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});
function contractLine(r, index) {
  const icon = eggIcon(r.egg, r.custom);
  const reward = r.pe
    ? `<span class="reward ${r.earned === r.pe ? "earned" : ""}">${prophecy}${number(r.earned)}/${number(r.pe)}<small>Goal ${r.rewards.join(", ")}</small></span>`
    : "—";
  return `<div class="contract line">
    <div class="item">${icon ? `<img loading="lazy" width="32" height="32" src="${esc(icon)}" alt="">` : "<span></span>"}
      <div><button class="row-link" data-contract="${index}" aria-haspopup="dialog">${esc(r.name)}</button><small>${esc(r.id)}</small></div>
    </div>
    <span class="date">${r.date ? date.format(r.date * 1000) : "—"}</span>
    <span class="grade">${esc(r.grade || "—")}</span>
    <span class="score">${number(r.score)}</span>
    <span class="goal-count">${number(r.achieved)} / ${number(r.total)}</span>
    <span class="pe">${reward}</span>
    <span class="status"><b class="${esc(r.status)}">${esc(r.status)}</b></span>
  </div>`;
}

export function contractsView({ rows, source }) {
  const played = rows.filter((r) => r.status !== "Unplayed");
  const pe = rows.filter((r) => r.pe > 0);
  const sum = (key) => pe.reduce((n, r) => n + (r[key] ?? 0), 0);
  const available = sum("pe"),
    earned = sum("earned");
  const complete = rows.filter((r) => r.status === "Complete").length;
  const note =
    source === "archive"
      ? "Backup + contract archive"
      : source === "unavailable"
        ? "Archive unavailable · backup only. Older runs may be missing."
        : "Backup only · Enable community access under Contract connection on the dashboard for older runs.";
  $("report").innerHTML = `<div class="metrics">
    ${metric("Prophecy Eggs", earned, available, prophecy)}
    ${metric("PE contracts", pe.filter((r) => r.pe === r.earned).length, pe.length)}
    ${metric("Completed", complete, rows.length)}
    ${metric("Attempted", played.length, rows.length)}
  </div>
  <section>
    <div class="bar"><h2>Contract history</h2><span id="count" aria-live="polite"></span></div>
    <div class="filters">
      <input id="search" aria-label="Search contracts" type="search" placeholder="Search name or ID">
      <select id="status" aria-label="Contract status"><option value="">All statuses</option><option>Complete</option><option>Partial</option><option>Active</option><option>Unplayed</option><option>Unknown</option></select>
      <select id="reward" aria-label="Prophecy Eggs"><option value="">All rewards</option><option value="pe">With PE</option><option value="missing">Missing PE</option><option value="earned">PE earned</option></select>
      <select id="order" aria-label="Sort contracts"><option>Newest first</option><option>Oldest first</option><option>Name A–Z</option><option>Highest score</option></select>
    </div>
    <p class="note">${note} · Dates show acceptance or latest release for unplayed contracts.</p>
    <div class="contract columns"><span>Contract</span><span class="date">Date</span><span class="grade">Grade</span><span class="score">Score</span><span>Goals</span><span>PE</span><span>Status</span></div>
    <div id="results"></div>
  </section>`;
  function filter() {
    const query = $("search").value.trim().toLowerCase(),
      status = $("status").value,
      reward = $("reward").value;
    const matches = rows.filter(
      (r) =>
        (!query || (r.name + " " + r.id).toLowerCase().includes(query)) &&
        (!status || r.status === status) &&
        (!reward ||
          (r.pe > 0 &&
            (reward === "pe" ||
              (reward === "missing"
                ? r.earned < r.pe && r.earned != null
                : r.earned === r.pe)))),
    );
    switch ($("order").selectedIndex) {
      case 1:
        matches.reverse();
        break;
      case 2:
        matches.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 3:
        matches.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
        break;
    }
    $("results").onclick = (e) => {
      const button = e.target.closest("[data-contract]");
      if (button) showContract(matches[button.dataset.contract]);
    };
    $("count").textContent = matches.length + " of " + rows.length;
    $("results").innerHTML =
      matches.map(contractLine).join("") ||
      '<p class="empty">No matching contracts.</p>';
  }
  for (const id of ["search", "status", "reward", "order"])
    $(id).oninput = filter;
  filter();
}
