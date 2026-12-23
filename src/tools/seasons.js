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
  section.innerHTML = `<div class="bar"><h2>Season tracker</h2><select id="season" aria-label="Season">${seasons.map((s) => `<option>${esc(s.name)}${s.current ? " · Current" : s.goals.some((g) => g.rewardType === 4 && s.lastReward >= g.score) ? " · PE earned" : ""}</option>`).join("")}</select></div><div id="season-body"></div>`;
  function render(preview = 5) {
    const s = seasons[$("season").selectedIndex];
    const goals = s.previews?.[preview] || s.goals;
    const next = goals.find((g) => g.score > s.score);
    const milestone = goals.find((g) => g.rewardType === 4);
    const awards = goals.filter((g) => g.score <= s.lastReward);
    const entries = s.entries.toSorted(
      (a, b) => (b.score ?? -1) - (a.score ?? -1),
    );
    const max = entries[0]?.score;
    const saved = entries.filter((e) => e.attempt != null).length;
    const grade = ["", "C", "B", "A", "AA", "AAA"][s.grade];
    $("season-body").innerHTML = `<div class="season-track">
 <div>${s.previews ? `<label>Reward grade <select id="preview-grade">${["C", "B", "A", "AA", "AAA"].map((g, i) => `<option value="${i + 1}" ${i + 1 === preview ? "selected" : ""}>${g}</option>`).join("")}</select></label>` : ""}${grade ? "<small>Starting grade · " + grade + "</small>" : ""}
 ${s.score == null ? `<small>${saved ? "This save has no season score." : "No season score recorded."}</small>` : `<strong>${number(s.score)} CXP</strong>`}
 ${goals.length && s.score != null && !s.previews ? `<progress value="${s.score}" max="${goals.at(-1).score}" aria-label="Season score"></progress><small>${next && s.current ? number(next.score - s.score) + " to next milestone" : awards.length + " of " + goals.length + " rewards awarded"}</small>${milestone && s.current && milestone.score > s.score ? `<div class="pe-target">${rewardIcon(milestone)}${number(milestone.score - s.score)} CXP to PE</div>` : ""}` : ""}</div>
 <div>${goals.map((g) => `<div class="milestone ${awards.includes(g) ? "earned" : g === next && s.score != null && s.current ? "next-goal" : ""}"><b>${number(g.score)}</b><span class="prize">${rewardIcon(g)}<span>${esc(reward(g))}</span></span><small>${s.previews || s.score == null ? "" : awards.includes(g) ? "✓ Awarded" : s.score >= g.score ? "Reached" : s.current ? (g === next ? "Next" : "") : "Missed"}</small></div>`).join("") || "<small>No milestone data for this grade and season.</small>"}</div></div>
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
