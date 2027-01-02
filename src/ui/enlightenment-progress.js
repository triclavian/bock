import { gearIcon } from "./artifact-glow.js";
import { enlightenmentTrophies } from "../domain/enlightenment-planner.js";
import { nahPlan } from "../domain/enlightenment-capacity.js";
import { guideProfile } from "../domain/guide-profile.js";
import {
  diamondEstimate,
  guideSetup,
  housingDelay,
  nextPurchase,
} from "../guides/diamond.js";
import { displayNumber, esc } from "./display.js";
import { assetUrl } from "./asset-url.js";

export function progressPlan(profile, model, now = Date.now()) {
  if (enlightenmentTrophies(model).at(-1).claimed) return nahPlan(profile);
  const saved = guideProfile(profile);
  const { eb, wd, delay, milestones } = diamondEstimate(
    guideSetup(saved),
    new Date(now),
  );
  const gusset = saved.gear.endGusset;
  const stones = gusset?.stones ?? [];
  const clarity =
    new Set(stones).size === 1 && stones.length > 1
      ? stones.length + "× " + stones[0]
      : stones.join("/");
  const gear = gusset?.clarity
    ? gusset.code + " Gusset + " + clarity + " Clarity"
    : "No Gusset";
  return {
    eb,
    wd,
    delay,
    next: nextPurchase(milestones[0]),
    gear,
    gusset: gusset?.clarity ? gusset : null,
    actualEB: saved.eb,
    ready: saved.eb >= eb * 1e21,
  };
}

function gearBadge(gusset) {
  if (!gusset)
    return `<img alt="" width="40" height="40" src="${assetUrl("/assets/icon_trophy_diamond.png")}">`;
  const icon = (name, size) =>
    `<img alt="" width="${size}" height="${size}" src="${assetUrl("/assets/afx_" + name + ".png")}">`;
  return `<div class="goal-gear" aria-hidden="true">${gearIcon(icon("ornate_gusset_" + gusset.code[1], 40), gusset.code)}<div>${gusset.stones.map((code) => icon("clarity_stone_" + code[1], 16)).join("")}</div></div>`;
}

export function milestoneEta(minutes, now) {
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
  const time = end.toLocaleTimeString("en-US", {
    hour: "numeric",
    hour12: true,
    minute: "2-digit",
  });
  return `<time datetime="${end.toISOString()}">${day} <span>${time}</span></time>`;
}

function milestone(row, now) {
  const icon = row.name === "Platinum" ? "plat" : row.name.toLowerCase();
  return `<li><img width="22" height="22" alt="${row.name}" title="${row.name}" src="${assetUrl("/assets/icon_trophy_" + icon + ".png")}"><b>${displayNumber(row.target).replace(" ", "")}</b>
 <span>${row.pe} PE</span><div class="milestone-status">${row.claimed ? "<strong>✓ Earned</strong>" : milestoneEta(row.minutes, now)}</div></li>`;
}

function guideComparison(plan) {
  const ratio = plan.actualEB / (plan.eb * 1e21);
  if (ratio === 1) return "at guide target";
  if (ratio < 1) return displayNumber(ratio * 100) + "% of guide";
  return displayNumber(ratio).replace(" ", "") + "× above guide";
}

export function progressHtml(model, plan, now) {
  const rows = enlightenmentTrophies(model);
  const nah = rows.at(-1).claimed;
  const target = nah ? plan.target : rows.at(-1).target;
  const pop = model.stats.population;
  const percent = Math.min(100, (pop / target) * 100);
  const goal = nah ? "NAH" : "Diamond";
  let detail;
  if (nah) {
    const minutes =
      pop >= target
        ? 0
        : model.growthRate > 0
          ? (target - pop) / model.growthRate
          : Infinity;
    detail = `<div class="enlightenment-check">${gearBadge({ code: "T4L", stones: ["T4", "T4", "T4"] })}<div class="goal-summary"><strong>✓ Diamond · ${rows.reduce((sum, row) => sum + row.pe, 0)} PE</strong>
 <span>${milestoneEta(minutes, now)}</span>
 <span>${plan.missing.length ? "Need " + esc(plan.missing.join(" + ")) : "T4L Gusset + 3 T4 Clarity · Max hab research"}</span></div></div>`;
  } else {
    const needsRoom = pop < target && model.growthCapacity < target;
    const advice =
      needsRoom && (plan.next || plan.delay != null)
        ? `<div class="housing-advice">${plan.next ? `<span class="housing-next">→ ${esc(plan.next)}</span>` : ""}${plan.delay != null ? `<span>${housingDelay(plan.delay)}</span>` : ""}</div>`
        : "";
    const status =
      pop >= target
        ? "Diamond reached"
        : model.growthCapacity >= target
          ? "Room for Diamond"
          : plan.ready
            ? "Diamond looks achievable"
            : "Below guide target";
    detail = `<ol>${rows.map((row) => milestone(row, now)).join("")}</ol>
 <div class="enlightenment-check">${gearBadge(plan.gusset)}<div class="goal-summary diamond-summary"><div class="housing-status"><b>${status}</b>
 <span>${esc(plan.gear)} · Wormhole Dampening ${plan.wd}</span>
 <a href="/guides/enlightenment-diamond" target="_blank" rel="noopener">EB ${guideComparison(plan)} ↗</a></div>
 ${advice}</div></div>`;
  }
  const gap = target - model.growthCapacity;
  if (nah && gap > 0 && pop < target)
    detail += `<div class="enlightenment-gap">${goal} needs ${displayNumber(gap)} more hab space</div>`;
  return `<div class="enlightenment-goal"><b>${goal} · ${displayNumber(pop).replace(" ", "")} / ${nah ? (target / 1e9).toFixed(2) + "B" : "10B"}</b>
 <progress aria-label="${goal} population" max="100" value="${percent}"></progress>
 <b>${Math.floor(percent)}%</b></div>${detail}`;
}
