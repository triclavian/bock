import { $, esc } from "../ui/display.js";
import { number } from "./grid.js";
import { reward, rewardIcon, showContract } from "./contract-details.js";
import { eggIcon } from "../ui/eggs.js";

export function mountSeasons(seasons, rows, loadTeam) {
  const section = $("seasons");
  if (!seasons?.length) {
    section.hidden = true;
    return;
  }
  section.innerHTML = `<div class="bar"><h2>Season tracker</h2><select id="season" aria-label="Season">${seasons.map((s) => `<option>${esc(s.name)}${s.current ? " · Current" : ""}</option>`).join("")}</select></div><div id="season-body"></div>`;
  function render(preview = 5) {
    const s = seasons[$("season").selectedIndex];
    const goals = s.previews?.[preview] || s.goals;
    const next = goals.find((g) => g.score > s.score);
    const entries = s.entries.toSorted(
      (a, b) => (b.score ?? -1) - (a.score ?? -1),
    );
    const max = entries[0]?.score;
    const saved = entries.filter((e) => e.attempt != null).length;
    const grade = ["", "C", "B", "A", "AA", "AAA"][s.grade];
    $("season-body").innerHTML = `<div class="season-track">
 <div>${s.previews ? `<select aria-label="Preview grade" id="preview-grade">${["C", "B", "A", "AA", "AAA"].map((g, i) => `<option value="${i + 1}" ${i + 1 === preview ? "selected" : ""}>Preview · ${g}</option>`).join("")}</select>` : ""}<small>${grade ? "Starting grade " + grade : "Starting grade unavailable"}</small><strong>${number(s.score)} CXP</strong>
 ${goals.length && s.score != null ? `<progress value="${s.score}" max="${goals.at(-1).score}" aria-label="Season score"></progress><small>${next ? number(next.score - s.score) + " to next milestone" : "All targets reached"}</small>` : ""}</div>
 <div>${goals.map((g) => `<div class="milestone ${!s.previews && s.lastReward >= g.score ? "earned" : ""}"><b>${number(g.score)}</b><span>${rewardIcon(g)}${esc(reward(g))}</span><small>${!s.previews && s.lastReward >= g.score ? "✓ Awarded" : s.previews ? "Preview" : s.score == null ? "Unknown" : s.score >= g.score ? "Reached" : s.current ? "Upcoming" : "Below target"}</small></div>`).join("") || "<small>No milestone data for this grade and season.</small>"}</div></div>
 <details class="season-list"><summary>Season contracts · ${saved} saved run${saved === 1 ? "" : "s"}</summary>
 ${
   entries
     .map(({ index, attempt, score, credited }) => {
       const row = rows[index],
         r = row.runs?.[attempt],
         def = r?.definition || row.definition,
         icon = eggIcon(def.egg, def.customEggId);
       return `<button class="season-run" data-index="${index}" data-attempt="${attempt ?? 0}">${icon ? `<img src="${esc(icon)}" alt="" width="28">` : "<span></span>"}<span>${esc(row.name)}<small>${!r ? "No record" : r.active ? "Active" : credited === true ? "Counted" : credited === false ? "Excluded" : "Credit unknown"}${r?.pointsReplay || r?.evaluation?.replay ? " · Replay" : ""}</small></span>${score != null && max ? `<progress value="${score}" max="${max}" aria-label="Run score"></progress>` : "<span></span>"}<b>${number(score)}</b></button>`;
     })
     .join("") || '<p class="empty">No contracts recorded for this season.</p>'
 }</details>`;
    if ($("preview-grade"))
      $("preview-grade").onchange = () => {
        render(Number($("preview-grade").value));
        $("preview-grade").focus();
      };
  }
  $("season").onchange = () => render();
  section.onclick = (e) => {
    const b = e.target.closest("[data-attempt]");
    if (b)
      showContract(rows[b.dataset.index], loadTeam, Number(b.dataset.attempt));
  };
  render();
}
