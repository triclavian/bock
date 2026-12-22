import { enlightenmentTrophies } from "../domain/enlightenment-planner.js";
import { nahPlan } from "../domain/enlightenment-capacity.js";
import { guideProfile } from "../domain/guide-profile.js";
import {
  diamondEstimate,
  formatDiamondEB,
  guideSetup,
} from "../guides/diamond.js";
import { displayNumber, esc } from "./display.js";
import { assetUrl } from "./asset-url.js";

export function progressPlan(profile, model) {
  if (enlightenmentTrophies(model).at(-1).claimed) return nahPlan(profile);
  const saved = guideProfile(profile);
  const { eb, wd } = diamondEstimate(guideSetup(saved));
  const gusset = saved.gear.endGusset;
  const stones = gusset?.stones ?? [];
  const clarity =
    new Set(stones).size === 1 && stones.length > 1
      ? stones.length + "× " + stones[0]
      : stones.join("/");
  const gear = gusset?.clarity
    ? gusset.code + " Gusset + " + clarity + " Clarity"
    : "No Gusset";
  return { eb, wd, gear, actualEB: saved.eb, ready: saved.eb >= eb * 1e21 };
}

function eta(minutes, now) {
  if (!minutes) return "Reached";
  if (!Number.isFinite(minutes)) return "No growth";
  if (minutes > 100 * 365 * 1440) return "100+ yr";
  const end = new Date(now + minutes * 60000);
  const day = end.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year:
      end.getFullYear() === new Date(now).getFullYear() ? undefined : "numeric",
  });
  const time = end.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `<time datetime="${end.toISOString()}">${day} <span>${time}</span></time>`;
}

function milestone(row, now) {
  const icon = row.name === "Platinum" ? "plat" : row.name.toLowerCase();
  return `<li><img width="22" height="22" alt="${row.name}" title="${row.name}" src="${assetUrl("/assets/icon_trophy_" + icon + ".png")}"><b>${displayNumber(row.target).replace(" ", "")}</b>
 <span>${row.pe} PE</span><div class="milestone-status">${row.claimed ? "<strong>✓ Earned</strong>" : eta(row.minutes, now)}</div></li>`;
}

export function progressHtml(model, plan, now) {
  const rows = enlightenmentTrophies(model);
  const nah = rows.at(-1).claimed;
  const target = nah ? plan.target : rows.at(-1).target;
  const pop = model.stats.population;
  const percent = Math.min(100, (pop / target) * 100);
  const goal = nah ? "NAH" : "Diamond";
  const rate = model.away ? "Away" : "Active";
  const room = model.growthCapacity < target ? " · assumes room" : "";
  const etaLabel = rate + " estimate" + room;
  let detail;
  if (nah) {
    const minutes =
      pop >= target
        ? 0
        : model.growthRate > 0
          ? (target - pop) / model.growthRate
          : Infinity;
    detail = `<div class="enlightenment-check"><strong>✓ Diamond · ${rows.reduce((sum, row) => sum + row.pe, 0)} PE</strong>
 <span>${eta(minutes, now)}</span>
 <span>${plan.missing.length ? "Need " + esc(plan.missing.join(" + ")) : "T4L Gusset + 3 T4 Clarity · Max hab research"}</span></div>`;
  } else {
    const status =
      pop >= target
        ? "Diamond reached"
        : model.growthCapacity >= target
          ? "Room for Diamond"
          : plan.ready
            ? "Diamond looks achievable"
            : "Below Guide target";
    detail = `<ol>${rows.map((row) => milestone(row, now)).join("")}</ol>
 <div class="enlightenment-check"><b>${status}</b>
 <span>${esc(plan.gear)} · <abbr title="Wormhole Dampening">WD</abbr> ${plan.wd}</span>
 <a href="/guides/enlightenment-diamond" target="_blank" rel="noopener">EB ${displayNumber(plan.actualEB).replace(" ", "")}% · Guide ${formatDiamondEB(plan.eb)}</a></div>`;
  }
  return `<div class="enlightenment-goal"><b>${goal} · ${displayNumber(pop)} / ${nah ? (target / 1e9).toFixed(2) + "B" : "10B"}</b>
 <progress aria-label="${goal} population" max="100" value="${percent}"></progress>
 <b>${Math.floor(percent)}%</b><small>${etaLabel}</small></div>${detail}`;
}
