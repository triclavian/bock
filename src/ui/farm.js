import { reward, rewardIcon } from "./contract-rewards.js";
import { createCoopMemberView } from "./coop-members.js";
import { contractScore } from "../domain/contract-score.js";
import { estimateBacklog } from "../domain/contract-shipping.js";
import { productionStatus } from "../domain/advice.js";
import { contractRules } from "./contract-rules.js";
import { setJokeTip, stableJoke } from "./tooltip-humor.js";
import { meaningfulGain as hasGain } from "../domain/comparison.js";
import { fuelTankHtml, tankSummary, fuelHeadroom } from "./fuel-tank.js";
import { renderShipFlights, updateShipCountdowns } from "./ship-flights.js";
import { eggIcon } from "./eggs.js";
import { assetUrl } from "./asset-url.js";
import {
  farmItems,
  farmStones,
  chosenFarm,
  withTeamOverride,
} from "../browser/selectors.js";
import {
  approximateDurationMinutes,
  bonusPercent,
  $,
  relativeAge,
  displayNumber,
  eventTime,
  durationMinutes,
  numberMarkup,
  statIcon,
  esc,
  fmt,
} from "../ui/display.js";
import { state } from "../browser/state.js";
import { isPov } from "../domain/pov.js";
import { ENLIGHTENMENT_EGG } from "../domain/shared.js";

import { renderPoV } from "../ui/pov.js";
import { cachedProductionAdvice } from "../browser/analysis.js";

import { farmStats } from "../domain/farm.js";
import { deflectorRequired } from "../browser/requirements.js";

const coopMemberView = createCoopMemberView($("coop-members"));

function updateSaveAge() {
  coopMemberView.updateAges();
  updateShipCountdowns();
  const farm = chosenFarm();
  $("farm-snapshot").textContent = farm?.snapshotOnly
    ? ""
    : farm?.savedAt
      ? "Saved " + relativeAge(farm.savedAt)
      : state.profile.demo
        ? "Demo snapshot"
        : "Backup snapshot";
  const missing = [];
  if (farm?.type === 3 && farm.rulesKnown === false)
    missing.push("contract rules");
  if (missing.length)
    $("farm-snapshot").textContent += " · Missing " + missing.join(" / ");
  $("profile-sync").textContent = state.profile.synced
    ? "Backup saved " + relativeAge(state.profile.synced)
    : state.profile.demo
      ? "Demo data"
      : "";
}

function farmPillStatus(farm) {
  if (
    !farm ||
    farm.snapshotOnly ||
    isPov(farm) ||
    farm.eggId === ENLIGHTENMENT_EGG
  )
    return "";
  const stats = farmStats(farm, state.profile);
  if (!stats) return "";
  const available = farmItems(farm),
    required = deflectorRequired(farm);
  const advice = cachedProductionAdvice(
    farm,
    {
      ...state.profile,
      virtueMode: false,
      stonePool: farmStones(farm),
      required,
    },
    available,
    state.profile,
  );
  return productionStatus(advice, farm)?.level || "";
}

function renderFarmPills(selected) {
  const pillsEl = $("farm-pills");
  const picker = pillsEl?.closest(".farm-picker");
  const farms = state.profile.farms || [];
  const usePills = farms.length > 1 && farms.length <= 5;
  if (!pillsEl || !picker) return;
  picker.classList.toggle("uses-pills", usePills);
  if (!usePills) {
    pillsEl.innerHTML = "";
    return;
  }
  pillsEl.innerHTML = farms
    .map((f) => {
      const active = f.index === selected?.index;
      const level = farmPillStatus(withTeamOverride(f));
      const icon = f.snapshotOnly
        ? assetUrl("/assets/egg_truth.png")
        : eggIcon(f.eggId, f.customEggId);
      const shortName = isPov(f)
        ? "Path of Virtue"
        : f.type === 3
          ? f.name && f.name !== "Contract"
            ? f.name
            : f.coopIdentifier || f.eggName || f.name
          : "Home";
      const hasCoop =
        !isPov(f) &&
        f.type === 3 &&
        !!f.coopIdentifier &&
        f.coopIdentifier !== shortName;
      const sub = isPov(f)
        ? ""
        : f.type === 3
          ? hasCoop
            ? f.coopIdentifier
            : "Coop"
          : f.eggName || "";
      return (
        '<button type="button" class="farm-pill' +
        (f.type === 3 ? " farm-pill-contract" : "") +
        (active ? " active" : "") +
        '" data-farm-index="' +
        f.index +
        '" aria-pressed="' +
        active +
        '" title="' +
        esc(f.label || f.name + " · " + f.eggName) +
        '">' +
        (level
          ? '<span class="farm-pill-dot" data-level="' +
            esc(level) +
            '" aria-hidden="true"></span>'
          : "") +
        (icon
          ? '<img src="' +
            esc(icon) +
            '" width="18" height="21" alt="" aria-hidden="true">'
          : "") +
        '<span class="farm-pill-label"><span class="farm-pill-name">' +
        esc(shortName) +
        "</span>" +
        (sub
          ? '<span class="farm-pill-sub' +
            (hasCoop ? " farm-pill-coop" : "") +
            '">· ' +
            esc(sub) +
            "</span>"
          : "") +
        "</span></button>"
      );
    })
    .join("");
}

function syncActionsTray() {
  const tray = $("farm-actions-tray");
  if (!tray) return;
  const bnHidden =
    $("bottleneck").classList.contains("hidden") ||
    !$("bottleneck").innerHTML.trim();
  const upCount = $("upgrade-options").children.length;
  tray.dataset.layout =
    bnHidden && !upCount
      ? "empty"
      : !bnHidden && upCount === 1
        ? "split"
        : !bnHidden && upCount > 1
          ? "stacked"
          : "single";
}

let lastFarmMoreKey = null;

function syncFarmMoreDefault(farm) {
  const key = [
    state.profile.sourceEid || (state.profile.demo ? "demo" : "local"),
    farm?.index ?? "",
    farm?.contractId || farm?.type || "",
  ].join(":");
  if (key === lastFarmMoreKey) return;
  lastFarmMoreKey = key;
  $("farm-more").open = farm?.type === 3;
}

function renderFarm(farm, stats) {
  renderFarmPills(farm);
  syncFarmMoreDefault(farm);
  const enlightenment = farm?.eggId === ENLIGHTENMENT_EGG;
  const growthDialog = enlightenment
    ? "enlightenment-trophy-dialog"
    : "growth-planner-dialog";
  const icon = farm?.snapshotOnly
    ? assetUrl("/assets/egg_truth.png")
    : eggIcon(farm?.eggId, farm?.customEggId);
  const egg = $("farm-egg");
  egg.classList.toggle("hidden", !icon);
  egg.parentElement.classList.toggle("has-egg", !!icon);
  if (icon) {
    if (egg.getAttribute("src") !== icon) egg.setAttribute("src", icon);
  } else egg.removeAttribute("src");
  $("farm-tank").innerHTML =
    farm?.type === 3
      ? ""
      : fuelTankHtml(
          state.profile.fuelTanks?.[isPov(farm) ? "virtue" : "normal"],
          isPov(farm),
        );
  const summary = $("farm-more").querySelector("summary");
  $("farm-more").classList.toggle(
    "summary-only",
    isPov(farm) && !$("farm-tank").innerHTML,
  );
  summary.onclick =
    isPov(farm) && !$("farm-tank").innerHTML ? (e) => e.preventDefault() : null;
  if (isPov(farm))
    summary.innerHTML = tankSummary(
      state.profile.fuelTanks?.virtue,
      stats,
      farm.eggId,
    );
  else
    summary.textContent = farm?.type === 3 ? "Team production" : "Farm details";
  $("farm-cash-label").textContent = isPov(farm)
    ? "Gems"
    : enlightenment
      ? "Saved cash"
      : "Cash";
  $("farm-cash").closest(".farm-context").hidden = !!farm?.snapshotOnly;
  $("farm-cash").textContent = stats
    ? (isPov(farm) ? "" : "$") + displayNumber(stats.cash)
    : "—";
  renderShipFlights(state.profile.shipFlights, isPov(farm));
  updateSaveAge();
  renderContractProgress(farm);
  coopMemberView.render(farm);
  renderTeamControls(farm);
  $("farm-panel").classList.toggle("static-progress", !!farm?.snapshotOnly);
  $("bottleneck").classList.toggle("hidden", isPov(farm) || enlightenment);
  $("farm-panel").classList.toggle("virtue-farm", isPov(farm));
  $("farm-more").classList.toggle(
    "hidden",
    isPov(farm) && !$("farm-tank").innerHTML && !fuelHeadroom(stats),
  );
  if (farm?.snapshotOnly) {
    $("farm-metrics").innerHTML =
      '<div class="empty-state">Enter PoV for farm rates and ETAs.</div>';
    $("farm-details").innerHTML = "";
    $("upgrade-options").innerHTML = "";
    syncActionsTray();
    renderPoV(farm);
    return;
  }
  if (!isPov(farm)) $("pov-panel").classList.add("hidden");
  if (!stats) {
    $("farm-metrics").innerHTML =
      '<div class="empty-state">' + "No farm stats in this backup." + "</div>";
    renderFarmStatus(productionStatus(null, farm));
    $("farm-details").innerHTML = "";
    $("upgrade-options").innerHTML = "";
    syncActionsTray();
    return;
  }
  const max = Math.max(stats.laying, stats.shipping, 1),
    shippingLimited =
      stats.limiting === "shipping" && stats.shipping < stats.laying,
    habitatLimited =
      !isPov(farm) && !enlightenment && stats.limiting === "habitat",
    layingLimited =
      !shippingLimited &&
      !habitatLimited &&
      (stats.limiting === "laying" || stats.laying <= stats.shipping),
    row = (glyph, label, value, unit, bar, sub, metricState = "", badge = "") =>
      '<div class="farm-metric"' +
      (metricState ? ' data-state="' + metricState + '"' : "") +
      '><div class="farm-metric-head"><div class="label"><span class="farm-metric-icon">' +
      statIcon(glyph) +
      "</span>" +
      label +
      "</div>" +
      (badge ? badge : "") +
      '</div><div class="value">' +
      numberMarkup(displayNumber(value)) +
      ' <span class="unit">' +
      unit +
      '</span></div><div class="meter"><span style="width:' +
      Math.max(0, Math.min(100, bar * 100)).toFixed(1) +
      '%"></span></div>' +
      (sub ? "<small>" + sub + "</small>" : "") +
      "</div>";
  const laySub = shippingLimited
    ? displayNumber((stats.laying - stats.shipping) * 60) + "/hr unshipped"
    : "";
  const layBadge = layingLimited
    ? '<span class="limit-badge" data-tone="amber">' +
      (isPov(farm) || enlightenment ? "LIMITING" : "Bottleneck") +
      "</span>"
    : "";
  const shipBadge = shippingLimited
    ? '<span class="limit-badge" data-tone="red">' +
      (isPov(farm) || enlightenment ? "LIMITING" : "Capped") +
      "</span>"
    : "";
  const popBadge = habitatLimited
    ? '<span class="limit-badge" data-tone="green">Habitats full</span>'
    : "";
  $("farm-metrics").innerHTML =
    row(
      "soul",
      "Laying",
      stats.laying * 60,
      "/hr",
      stats.laying / max,
      laySub,
      layingLimited ? "limit-amber" : "healthy",
      layBadge,
    ) +
    row(
      "shipping",
      "Shipping",
      stats.shipping * 60,
      "/hr",
      stats.shipping / max,
      Math.round(stats.utilization * 100) + "% used",
      shippingLimited ? "limit-red" : "healthy",
      shipBadge,
    ) +
    row(
      "farm",
      "Population",
      stats.population,
      "/ " + displayNumber(stats.capacity),
      stats.fullness,
      Math.round(stats.fullness * 100) +
        '% full <button type="button" class="growth-plan-open" data-open-growth-planner aria-haspopup="dialog" aria-controls="' +
        growthDialog +
        '">Plan growth</button>',
      "healthy",
      popBadge,
    );
  if (isPov(farm) || enlightenment) {
    state.lastAdvice = null;
    $("bottleneck").innerHTML = "";
    $("upgrade-options").innerHTML = "";
  } else {
    const labels = {
      shipping: "Shipping limited",
      habitat: "Habitats full",
      laying: "Laying limited",
    };
    const available = farmItems(farm),
      required = deflectorRequired(farm);
    state.lastAdvice = cachedProductionAdvice(
      farm,
      {
        ...state.profile,
        virtueMode: isPov(farm),
        stonePool: farmStones(farm),
        required,
      },
      available,
      state.profile,
    );
    const status = productionStatus(state.lastAdvice, farm);
    renderFarmStatus(
      status,
      labels[stats.limiting],
      state.lastAdvice?.artifacts?.changesStones,
    );
    renderUpgradeOptions(state.lastAdvice, status.source);
  }
  syncActionsTray();
  renderPoV(farm);
  const rules = farm.type === 3 ? contractRules(farm) : null;
  const details = isPov(farm)
    ? []
    : farm.type === 3
      ? [
          [
            "Teammate Deflectors",
            farm.teamKnown
              ? bonusPercent(farm.teamLay) +
                (farm.teamSource === "manual" ? " · entered" : "")
              : "Unavailable",
          ],
          [
            "Contract rules",
            rules,
            farm.rulesKnown === false
              ? "Contract details missing. Refresh your farm to retry."
              : "",
          ],
        ]
      : stats.full
        ? [["Chicken growth", "Habitats full"]]
        : [
            [
              "Active growth",
              displayNumber(stats.activeGrowth) + " chickens/min",
            ],
            ["Away growth", displayNumber(stats.growth) + " chickens/min"],
          ];
  $("farm-details").innerHTML = details
    .map(
      ([label, value, note]) =>
        "<div" +
        (label === "Contract rules" ? ' class="contract-rules"' : "") +
        "><span>" +
        label +
        "</span><b>" +
        (label.endsWith("growth")
          ? '<button type="button" class="growth-rate-link" data-open-growth-planner aria-haspopup="dialog" aria-controls="' +
            growthDialog +
            '">' +
            esc(value) +
            "</button>"
          : esc(value)) +
        "</b>" +
        (note
          ? '<small class="farm-detail-note">' + esc(note) + "</small>"
          : "") +
        "</div>",
    )
    .join("");
  const ruleRow = $("farm-details").querySelector(".contract-rules");
  if (ruleRow && rules === "Standard")
    setJokeTip(
      ruleRow,
      "contract-rules-tip",
      stableJoke(state.profile, farm.index, "contractStandardRules"),
      "Contracts can have special rules that change rates or costs. Standard means none apply.",
    );
}
function contractFinish(f) {
  const c = f?.contractForecast;
  if (!c || !c.target || !Array.isArray(c.production) || !c.production.length)
    return null;
  const rate = c.production.reduce((n, m) => n + Math.max(0, m.rate || 0), 0),
    unreported = c.production.reduce(
      (n, m) => n + (estimateBacklog(m, c).pending || 0),
      0,
    ),
    remaining = Math.max(0, c.target - c.totalAmount);
  if (!rate && remaining) return null;
  return {
    ready: remaining ? Math.max(0, remaining - unreported) / rate : 0,
    reported: remaining ? remaining / rate : 0,
    unreported: Math.min(remaining, unreported),
    unreportedTotal: unreported,
    rate,
    c,
  };
}
function contractPrizes(c, shipped) {
  const lanes = [];
  const markers = (c.goals || [])
    .map((g) => {
      const target = g.targetAmount;
      if (!(target > 0 && target <= c.target && g.rewardType)) return "";
      const pos = 100 * (target / c.target);
      let lane = lanes.findIndex((last) => pos - last >= 12);
      if (lane < 0) lane = lanes.length;
      lanes[lane] = pos;
      const reached = c.allGoalsAchieved || shipped >= target;
      const prize = esc(reward(g));
      const detail = esc(
        displayNumber(target) + " eggs" + (reached ? " · Reached" : ""),
      );
      return `<button type="button" class="contract-prize${reached ? " reached" : ""}" style="left:${pos}%;bottom:${lane * 31}px" aria-label="${prize} · ${detail}">${rewardIcon(g)}<span class="contract-prize-tip" role="tooltip" style="transform:translateX(-${pos}%)"><strong>${prize}</strong>${detail}</span></button>`;
    })
    .join("");
  return markers
    ? `<div class="contract-prizes" style="height:${lanes.length * 31}px">${markers}</div>`
    : "";
}
function scoreHtml(forecast) {
  const checkInDelay = Number($("contract-delay").value) * 60;
  const estimate = contractScore({ ...forecast, checkInDelay });
  if (!estimate) return "";
  const {
    score,
    noRuns,
    runCap,
    runBonus,
    flatBonus,
    ratio,
    speed,
    artifacts,
  } = estimate;
  const timing = !checkInDelay
    ? "No check-in delay"
    : forecast.ready + checkInDelay >= forecast.c.secondsRemaining
      ? "Check-in at deadline"
      : `Check-in ${durationMinutes(checkInDelay / 60)} after ETA`;
  const bonus = flatBonus ? `+${flatBonus}% AA/AAA` : "Token bonus excluded";
  const assumption = runCap
    ? ` with ${runCap} chicken ${runCap === 1 ? "run" : "runs"}`
    : "";
  return `<details class="contract-score">
    <summary>Est. score <b>${fmt(score)} CXP</b>${assumption}</summary>
    <div>${fmt(ratio)}× fair share · ${fmt(speed)}× speed · +${fmt(artifacts)}% artifacts · ${bonus}</div>
    ${runCap ? `<div>Without runs <b>${fmt(noRuns)} CXP</b> · Max runs +${runBonus}%</div>` : ""}
    ${timing} · <a href="/guide-data/contract-score.pdf" target="_blank" rel="noopener noreferrer">Score accuracy (PDF) ↗</a>
  </details>`;
}
function contractProgressHtml(a, now = Date.now() / 1000) {
  const c = a.c,
    target = c.target;
  const reported = Math.max(0, c.totalAmount || 0);
  const shipped = Math.min(target, reported);
  const pending = Math.max(0, Math.min(target - shipped, a.unreported));
  const complete = c.allGoalsAchieved || shipped >= target;
  const hasDeadline = Number.isFinite(c.secondsRemaining);
  const projectedTotal = Math.max(
    c.totalAmount || 0,
    complete
      ? c.totalAmount || 0
      : (c.totalAmount || 0) +
          (a.unreportedTotal ?? pending) +
          a.rate * Math.max(0, c.secondsRemaining || 0),
  );
  const projected =
    hasDeadline && !complete
      ? Math.max(0, Math.min(target, projectedTotal) - shipped - pending)
      : 0;
  const percent = (value) => ((value / target) * 100).toFixed(4);
  const finishAt =
    Number.isFinite(c.observedAt) && Number.isFinite(a.ready)
      ? c.observedAt + a.ready
      : null;
  const longFinish =
    finishAt === null
      ? null
      : approximateDurationMinutes((finishAt - now) / 60);
  const late = !complete && hasDeadline && a.ready > c.secondsRemaining;
  const finish = complete
    ? "Complete"
    : late
      ? "Not on track · " +
        durationMinutes((a.ready - c.secondsRemaining) / 60) +
        " late"
      : finishAt === null
        ? "Est. finish —"
        : finishAt <= now
          ? "Ready · check in"
          : "Est. finish " +
            (longFinish ? "in " + longFinish : eventTime(finishAt, now));
  const finishTitle = complete
    ? "All contract goals reached."
    : [
        late ? "Not projected to finish before the deadline." : "",
        finishAt !== null
          ? "Estimated finish with prompt check-ins: " +
            (longFinish ? "in " + longFinish : eventTime(finishAt, now)) +
            "."
          : "",
        hasDeadline && Number.isFinite(c.observedAt)
          ? "Deadline: " +
            eventTime(c.observedAt + c.secondsRemaining, now) +
            "."
          : "",
      ]
        .filter(Boolean)
        .join(" ");
  const label =
    displayNumber(reported) + " / " + displayNumber(target) + " shipped";
  return (
    '<div class="contract-progress"><div class="contract-progress-label"><span>' +
    label +
    "</span><b" +
    (late ? ' class="is-late"' : "") +
    ' title="Projected total by deadline at current rates">' +
    (hasDeadline && !complete
      ? displayNumber(projectedTotal) + " projected"
      : fmt((shipped / target) * 100) + "%") +
    "</b></div>" +
    contractPrizes(c, shipped) +
    '<div class="contract-progress-track" role="progressbar" aria-label="Contract completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
    percent(shipped) +
    '" aria-valuetext="' +
    esc(
      label +
        (pending ? "; " + displayNumber(pending) + " awaiting check-in" : ""),
    ) +
    '">' +
    '<span class="contract-progress-shipped" title="Shipped" style="width:' +
    percent(shipped) +
    '%"></span>' +
    '<span class="contract-progress-pending" title="Estimated eggs awaiting check-in" style="width:' +
    percent(pending) +
    '%"></span>' +
    '<span class="contract-progress-projected" title="Expected additional eggs by the contract deadline" style="width:' +
    percent(projected) +
    '%"></span></div>' +
    '<div class="contract-progress-footer">' +
    (pending
      ? '<span class="contract-progress-note">+' +
        displayNumber(pending) +
        " awaiting check-in</span>"
      : "") +
    '<span class="contract-progress-finish' +
    (late ? " is-late" : "") +
    '" title="' +
    esc(finishTitle) +
    '">' +
    esc(finish) +
    "</span></div>" +
    scoreHtml(a) +
    "</div>"
  );
}
function renderContractProgress(farm) {
  const a = farm?.type === 3 ? contractFinish(farm) : null;
  const progress = $("contract-progress");
  progress.hidden = !a;
  const open = progress.querySelector(".contract-score[open]");
  const html = a ? contractProgressHtml(a) : "";
  progress.innerHTML = html;
  if (open && progress.dataset.contract === farm?.contractId)
    progress.querySelector(".contract-score")?.setAttribute("open", "");
  progress.dataset.contract = farm?.contractId || "";
}
function renderTeamControls(farm) {
  $("contract-connection")?.classList.toggle(
    "hidden",
    farm?.type !== 3 || farm.teamKnown,
  );
  const manual = state.teamOverrides.has(farm?.index),
    missing = farm?.type === 3 && !farm.teamKnown;
  $("team-controls").classList.toggle("hidden", !manual && !missing);
  $("team-status").textContent = manual
    ? "Using entered Deflector bonus"
    : farm?.teamError === "HTTP_403"
      ? farm.teamErrorSource === "community"
        ? "Tracker connection denied (HTTP 403)"
        : "Direct contract lookup denied (HTTP 403)"
      : "Teammate Deflector bonus unavailable";
  $("team-bonus").value = manual
    ? String(state.teamOverrides.get(farm.index))
    : "";
  $("team-auto").classList.toggle("hidden", !manual);
}
function renderFarmStatus(status, condition = "", changesStones = false) {
  const box = $("bottleneck");
  box.dataset.level = status.level;
  const gear = status.source === "artifacts";
  const heading =
    status.delivery !== undefined || status.capacity !== undefined
      ? condition || status.label
      : status.label;
  let detail = status.action;
  if (status.delivery !== undefined) {
    const rate = displayNumber(status.delivery * 60) + " eggs/hr";
    const gain =
      status.baseline > 0
        ? bonusPercent(status.delivery / status.baseline) + " delivery"
        : "Start delivery";
    const action = gear
      ? changesStones
        ? "With stone changes"
        : ""
      : status.naturalGrowth && !status.target
        ? "At full habs"
        : status.action;
    detail = [
      action,
      gain,
      rate + (status.naturalGrowth && status.target ? " at full habs" : ""),
    ]
      .filter(Boolean)
      .join(" · ");
  } else if (status.capacity !== undefined)
    detail +=
      " · " + bonusPercent(status.capacity / status.baseline) + " hab space";
  const symbol =
    status.level === "green"
      ? '<path d="m5 12 4 4L19 6"/>'
      : status.level === "red"
        ? '<path d="m7 7 10 10M17 7 7 17"/>'
        : status.level === "yellow"
          ? '<path d="M12 5v9"/><circle cx="12" cy="18" r="1" fill="currentColor" stroke="none"/>'
          : '<path d="M8 8a4 4 0 0 1 8 0c0 3-4 3-4 6"/><circle cx="12" cy="18" r="1" fill="currentColor" stroke="none"/>';
  box.innerHTML =
    '<div class="farm-status-copy"><span class="farm-status-light" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">' +
    symbol +
    '</svg></span><div class="farm-status-text"><div class="farm-status-heading"><strong>' +
    esc(heading) +
    "</strong>" +
    (condition && heading !== condition
      ? '<span class="farm-status-condition">' + esc(condition) + "</span>"
      : "") +
    "</div>" +
    (detail ? "<p>" + esc(detail) + "</p>" : "") +
    "</div></div>" +
    (status.target
      ? '<button type="button" data-upgrade="' +
        esc(status.target) +
        '">' +
        esc(status.button) +
        "</button>"
      : "");
}

function renderUpgradeOptions(advice, recommended) {
  if (!advice) {
    $("upgrade-options").innerHTML = "";
    return;
  }
  const c = advice.current,
    lift = (x, y) => (y > 0 ? bonusPercent(x / y) : "Starts delivery");
  const row = (title, value, detail, action = "", button = "") =>
    '<div class="upgrade-option"><div class="upgrade-head"><b>' +
    title +
    '</b><span class="upgrade-value">' +
    esc(value) +
    "</span></div><p>" +
    detail +
    "</p>" +
    (action
      ? '<button type="button" data-upgrade="' +
        action +
        '">' +
        button +
        "</button>"
      : "") +
    "</div>";
  const a = advice.artifacts,
    artifactGain = a && hasGain(a.delivery, c.delivery);
  let html =
    artifactGain && recommended !== "artifacts"
      ? row(
          "Owned artifacts",
          lift(a.delivery, c.delivery),
          displayNumber(a.delivery * 60) +
            " eggs/hr" +
            (a.changesStones ? " · With stone changes" : ""),
          "artifacts",
          "Delivery set",
        )
      : "";
  const r = advice.research,
    researchGain = hasGain(r.delivery, c.delivery);
  if (researchGain && recommended !== "research")
    html += row(
      "Max research",
      lift(r.delivery, c.delivery),
      displayNumber(r.delivery * 60) + " eggs/hr",
    );
  if (c.limiting === "shipping") {
    const v = advice.vehicles;
    const future = advice.futureFleet;
    if (recommended !== "vehicles" && hasGain(v.delivery, c.delivery))
      html += row(
        "Vehicles / trains",
        lift(v.delivery, c.delivery),
        displayNumber(v.delivery * 60) +
          " eggs/hr · Current research" +
          (advice.hyperloop ? "" : " · Requires Hyperloop"),
      );
    else if (
      recommended !== "futureFleet" &&
      hasGain(future.delivery, Math.max(v.delivery, c.delivery))
    )
      html += row(
        "Max fleet + Hyperloop",
        lift(future.delivery, c.delivery),
        displayNumber(future.delivery * 60) + " eggs/hr",
      );
  } else if (c.full) {
    const gains = [
      ["spaceArtifacts", "Gusset", advice.spaceArtifacts.capacity],
      ["research", "Research", r.capacity],
      ["largerHabs", "Larger habitats", advice.largerHabs.capacity],
    ].filter(
      ([source, , n]) => source !== recommended && hasGain(n, c.capacity),
    );
    if (gains.length)
      html += row(
        "Habitat space",
        "",
        gains
          .map(([, label, n]) => label + " " + lift(n, c.capacity))
          .join(" · "),
        gains.some(([source]) => source === "spaceArtifacts") ? "gusset" : "",
        "View gusset",
      );
  } else {
    const pop = advice.population;
    if (recommended !== "population" && hasGain(pop.delivery, c.delivery))
      html += row(
        "Population",
        lift(pop.delivery, c.delivery),
        displayNumber(pop.delivery * 60) + " eggs/hr at full habs",
        "growth",
        "Hatchery set",
      );
  }
  $("upgrade-options").innerHTML = html;
}
export {
  updateSaveAge,
  renderFarm,
  contractFinish,
  contractProgressHtml,
  renderContractProgress,
  renderUpgradeOptions,
};
