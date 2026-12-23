import { esc, displayNumber } from "../ui/display.js";
import {
  duration,
  eggName,
  exact,
  group,
  showDetails,
  timestamp,
} from "./details.js";

const grades = ["Unset", "C", "B", "A", "AA", "AAA"];
const leagues = ["Elite", "Standard"];
const rewards = [
  "",
  "Cash",
  "Golden Eggs",
  "Soul Eggs",
  "Prophecy Eggs",
  "Epic Research",
  "Piggy fill",
  "Piggy multiplier",
  "Piggy levels",
  "Boost",
  "Boost tokens",
  "Artifact",
  "Artifact case",
  "Chickens",
  "Shell tickets",
  "Virtue gems",
];
const dimensions = [
  "",
  "Earnings",
  "Away earnings",
  "Internal hatchery",
  "Egg laying",
  "Shipping",
  "Hab capacity",
  "Vehicle cost",
  "Hab cost",
  "Research cost",
];
const issues = [
  "None",
  "Low contribution",
  "Bad contribution",
  "Dishonorable discharge",
  "Poor teamwork",
  "Abandoned co-op",
  "Time cheat",
];
const words = (s) => s?.replaceAll("_", " ");

function reward(g) {
  const kind =
    rewards[g.rewardType] ||
    (g.rewardType != null ? "Reward " + g.rewardType : "");
  const subtype =
    g.rewardSubType && g.rewardSubType !== "subtype"
      ? words(g.rewardSubType)
      : "";
  return (
    [
      g.rewardAmount != null ? displayNumber(g.rewardAmount) : "",
      kind,
      subtype && "· " + subtype,
    ]
      .filter(Boolean)
      .join(" ") || "—"
  );
}
function goalSets(def) {
  if (def.gradeSpecs?.length)
    return def.gradeSpecs.map((s) => ({
      ...s,
      label: grades[s.grade] || "Grade " + s.grade,
    }));
  if (def.goalSets?.length)
    return def.goalSets.map((goals, i) => ({
      goals,
      label: leagues[i] || "League " + i,
    }));
  return [{ goals: def.goals || [], label: "Goals" }];
}
export function goalDetails(set, achieved, length) {
  const { goals, modifiers } = set;
  return `<div class="goal-list">${
    goals
      .map(
        (g, i) => `<div>
    <b class="${achieved > i ? "earned" : ""}">${achieved > i ? '<span aria-label="Achieved">✓</span> ' : ""}Goal ${i + 1}</b>
    <span>${displayNumber(g.targetAmount)} eggs${g.targetSoulEggs > 0 ? `<small>Target SE · ${displayNumber(g.targetSoulEggs)}</small>` : ""}</span>
    <b>${esc(reward(g))}</b>
  </div>`,
      )
      .join("") || "<p>No saved goals.</p>"
  }</div>
  <small>${esc([duration(set.lengthSeconds || length), ...(modifiers || []).map((m) => (dimensions[m.dimension] || m.description || "Modifier " + m.dimension) + " ×" + m.value)].filter(Boolean).join(" · "))}</small>`;
}

function result(r) {
  if (!r) return "";
  const e = r.evaluation;
  return (
    group("Your run", {
      Accepted: timestamp(r.timeAccepted),
      "Co-op": r.coop,
      Grade: grades[r.grade] || leagues[r.league],
      "Goals achieved": r.goalsAchieved,
      "Peak population": r.maxFarmSizeReached,
      "Boosts used": r.boostsUsed,
      "Last uploaded": r.coopLastUploadedContribution,
      "At last reward": r.lastAmountWhenRewardGiven,
      "Contribution final": r.coopContributionFinalized,
      "Points replay": r.pointsReplay,
      Cancelled: r.cancelled,
      "Farm shared": r.coopShareFarm,
      "Co-op end": timestamp(r.coopSharedEndTime),
      "Simulation end": timestamp(r.coopSimulationEndTime),
      "Grace ends": timestamp(r.coopGracePeriodEndTime),
    }) +
    (e
      ? group("Evaluation", {
          Score: e.cxp,
          "Score change": e.cxpChange,
          Teamwork: e.teamworkScore,
          "Completion time": duration(e.completionTime),
          "Original length": duration(e.originalLength),
          "Contribution ratio": e.contributionRatio,
          "Completion %": e.completionPercent,
          "Evaluated grade": grades[e.grade],
          "Grade performance": e.gradePerformance,
          "Co-op size": e.coopSize,
          Solo: e.solo,
          "Extra players": e.extraPlayers,
          "Soul power": e.soulPower,
          "Other bonuses": e.otherBonuses,
          Replay: e.replay,
          Season: words(e.seasonId),
          "Season credit": e.countedInSeason,
          Status: ["Unknown", "Pending", "Evaluating", "Complete"][e.status],
          "Evaluation started": timestamp(e.evaluationStartTime),
          "Last contribution":
            e.lastContributionTime > 1e9
              ? timestamp(e.lastContributionTime)
              : duration(e.lastContributionTime),
          "Time cheats": e.timeCheats,
          Issues: e.issues?.map((id) => issues[id] || id).join(", "),
          Notes: e.notes?.join(" · "),
        }) +
        group("Team activity", {
          "Chicken runs sent": e.chickenRunsSent,
          "Token allotment": e.boostTokenAllotment,
          "Buff time value": e.buffTimeValue,
          "Tokens sent": e.giftTokensSent,
          "Tokens received": e.giftTokensReceived,
          "Sent value": e.giftTokenValueSent,
          "Received value": e.giftTokenValueReceived,
        })
      : "")
  );
}

export function showContract(row) {
  const { runs = [], selectedRun = 0 } = row;
  const picker =
    runs.length > 1
      ? `<label>Saved run<select id="attempt">${runs.map((r, i) => `<option ${i === selectedRun ? "selected" : ""}>${esc([r.active ? "Active" : "Archived", timestamp(r.timeAccepted), r.coop, "#" + (i + 1)].filter(Boolean).join(" · "))}</option>`).join("")}</select></label>`
      : "";
  const dialog = showDetails(row.name, row.id, picker + '<div id="run"></div>');
  function render(i) {
    const r = runs[i];
    const def = r?.definition || row.definition || {};
    const sets = goalSets(def);
    const grade = r?.evaluation?.grade || r?.grade;
    const match = def.gradeSpecs?.length
      ? sets.findIndex((s) => s.grade === grade)
      : (r?.league ?? 0);
    const selected =
      match >= 0 && match < sets.length ? match : sets.length - 1;
    const body = dialog.querySelector("#run");
    body.innerHTML = `<div class="detail-intro">${esc([eggName(def.egg, def.customEggId), r ? (r.active ? "Active" : "Archived") : "Unplayed", words(def.seasonId)].filter(Boolean).join(" · "))}</div>
      ${def.description ? `<p>${esc(def.description)}</p>` : ""}
      <div class="detail-group">
        <div class="goal-heading"><h3>Goals &amp; rewards</h3>
        ${sets.length > 1 ? `<select aria-label="Grade or league">${sets.map((s, j) => `<option ${j === selected ? "selected" : ""}>${esc(s.label)}${r && j === match ? " · Your run" : ""}</option>`).join("")}</select>` : ""}</div>
        <div id="goals"></div>
      </div>
      ${result(r)}
      ${group("Contract rules", {
        Released: timestamp(def.startTime),
        Expires: timestamp(def.expirationTime),
        "Max co-op": def.maxCoopSize,
        "Co-op allowed": def.coopAllowed,
        "Max boosts": def.maxBoosts,
        "Token interval": duration(def.minutesPerToken * 60),
        "Chicken run cooldown": duration(def.chickenRunCooldownMinutes * 60),
        "Max Soul Eggs": def.maxSoulEggs,
        Leggacy: def.leggacy,
        "CC only": def.ccOnly,
        Shells: def.defaultShellIds?.filter(Boolean).join(", "),
      })}
      ${exact(r || def)}`;
    const goals = (j) => {
      body.querySelector("#goals").innerHTML = goalDetails(
        sets[j],
        j === match ? r?.goalsAchieved : null,
        def.lengthSeconds,
      );
    };
    goals(selected);
    const select = body.querySelector("select");
    if (select) select.onchange = () => goals(select.selectedIndex);
  }
  render(selectedRun);
  const select = dialog.querySelector("#attempt");
  if (select) select.onchange = () => render(select.selectedIndex);
}
