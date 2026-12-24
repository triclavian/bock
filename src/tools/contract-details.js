import { eggIcon } from "../ui/eggs.js";
import versions from "../../build/asset-versions.js";
import { gearCards } from "../ui/coop-members.js";
import { catalogMap } from "../domain/catalog.js";
import { FARM_FACTS } from "../domain/farm.js";
import boosts from "../data/growth-boost-facts.json" with { type: "json" };
import { number } from "./grid.js";
import { assetUrl } from "../ui/asset-url.js";
import { esc, displayNumber } from "../ui/display.js";
import { duration, eggName, group, showDetails, timestamp } from "./details.js";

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
  "artifacts in case",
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
const words = (s) =>
  s
    ?.replaceAll("_", " ")
    .replaceAll("-", " ")
    .replace(/^afx /, "")
    .replace(/^./, (c) => c.toUpperCase());

const aliases = new Map(
  Object.entries({
    epic_internal_incubators: "epic_internal_hatchery",
    cheaper_research: "lab_upgrade",
    int_hatch_sharing: "internal_hatchery_sharing",
    int_hatch_calm: "internal_hatchery_calm",
    soul_eggs: "soul_food",
    afx_mission_time: "afx_mission_duration",
  }),
);
const names = new Map(
  Object.entries({
    afx_mission_time: "FTL Drive Upgrades",
    afx_mission_capacity: "Zero-G Quantum Containment",
    epic_egg_laying: "Epic Comfy Nests",
    jimbos_orange_big: "50× Bird Feed · 2h",
    jimbos_orange: "50× Bird Feed · 10m",
    jimbos_purple: "10× Bird Feed · 30m",
    jimbos_purple_v2: "10× Bird Feed · 15m",
    jimbos_purple_big: "10× Bird Feed · 3h",
    soul_beacon_blue_v2: "5× Soul Beacon · 30m",
    soul_mirror_blue: "Soul Mirror · 10m",
    quantum_bulb: "Quantum Warming Bulb",
    subsidy_application: "Subsidy Application",
    blank_check: "Blank Check · +100%",
    money_printer: "Money Printer · +500%",
    soul_mirror_orange: "Soul Mirror · 1d",
    soul_mirror_purple: "Soul Mirror · 1h",
    soul_beacon_purple: "50× Soul Beacon · 30m",
    soul_beacon_purple_v2: "50× Soul Beacon · 20m",
    soul_beacon_orange: "500× Soul Beacon · 10m",
    dilithium_bulb: "Dilithium Warming Bulb",
  }),
);
export function reward(g) {
  const boost =
    Object.hasOwn(FARM_FACTS.boosts, g.rewardSubType) &&
    FARM_FACTS.boosts[g.rewardSubType];
  if (boost)
    return `${g.rewardAmount} × ${boost.value}× ${boost.type === "prism" ? "Tachyon Prism" : "Boost Beacon"} · ${duration(boosts.seconds[g.rewardSubType])}`;
  const id = g.rewardSubType;
  if (id && [5, 9].includes(g.rewardType))
    return (
      (g.rewardAmount != null ? g.rewardAmount + " × " : "") +
      (names.get(id) || words(aliases.get(id) || id))
    );
  const kind =
    (g.rewardType === 4 && g.rewardAmount === 1
      ? "Prophecy Egg"
      : rewards[g.rewardType]) ||
    (g.rewardType != null ? "Reward " + g.rewardType : "");
  const subtype =
    g.rewardSubType &&
    g.rewardSubType !== "subtype" &&
    !/^\d+$/.test(g.rewardSubType)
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
// Keep markers at their exact thresholds. Stagger close rewards on narrow screens.
export function rewardTrack(goals, field, amount, awarded, projection = null) {
  const target = goals.at(-1)?.[field];
  if (!(target > 0) || goals.some((g) => !(g[field] > 0))) return "";
  const percent = (value) => Math.min(100, Math.max(0, (value / target) * 100));
  const lanes = [];
  const markers = goals
    .map((g, i) => {
      const pos = percent(g[field]);
      let lane = lanes.findIndex((prev) => pos - prev >= 13);
      if (lane < 0) lane = lanes.length;
      lanes[lane] = pos;
      const label =
        reward(g) +
        " · " +
        (field === "score"
          ? number(g.score) + " CXP"
          : displayNumber(g.targetAmount) + " eggs");
      return `<span class="track-prize ${i < awarded ? "claimed" : ""}" style="left:${pos}%;--lift:${lane * 34}px" title="${esc(label)}" role="img" aria-label="${esc(label)}">${rewardIcon(g)}</span>`;
    })
    .join("");
  return `<div class="reward-track" style="margin-top:${18 + (lanes.length - 1) * 34}px">
    ${projection > amount ? `<span class="projected" style="width:${percent(projection)}%"></span>` : ""}
    ${amount != null ? `<span class="confirmed" style="width:${percent(amount)}%"></span>` : ""}${markers}</div>`;
}

function deliveryTrack(goals, achieved, delivered) {
  const minimum = achieved > 0 ? goals[achieved - 1]?.targetAmount : null;
  const value = delivered ?? minimum;
  const track = rewardTrack(goals, "targetAmount", value, achieved);
  if (!track) return "";
  const percent =
    delivered == null
      ? ""
      : " · " +
        number(Math.min(100, (delivered / goals.at(-1).targetAmount) * 100)) +
        "% delivered";
  return `<div class="delivery-track"><div>${value != null ? (delivered == null ? "At least " : "") + displayNumber(value) + (percent || " delivered") : "Delivery goals"}<span>${displayNumber(goals.at(-1).targetAmount)} eggs</span></div>${track}</div>`;
}

export function goalDetails(set, achieved, length, egg, delivered) {
  const { goals, modifiers } = set;
  return (
    deliveryTrack(goals, achieved, delivered) +
    `<div class="goal-list">${
      goals
        .map(
          (g, i) => `<div>
    <b class="${achieved > i ? "earned" : ""}">${achieved > i ? '<span aria-label="Achieved">✓</span> ' : ""}Goal ${i + 1}</b>
    <span>${egg ? `<img width="22" height="22" src="${esc(egg)}" alt="">` : ""} ${displayNumber(g.targetAmount)} eggs${g.targetSoulEggs > 0 ? `<small>Target SE · ${displayNumber(g.targetSoulEggs)}</small>` : ""}</span>
    <b class="prize">${rewardIcon(g)}<span>${esc(reward(g))}</span></b>
  </div>`,
        )
        .join("") || "<p>No saved goals.</p>"
    }</div>
  <small>${esc([duration(set.lengthSeconds || length), ...(modifiers || []).map((m) => (dimensions[m.dimension] || m.description || "Modifier " + m.dimension) + " ×" + m.value)].filter(Boolean).join(" · "))}</small>`
  );
}

function result(r) {
  if (!r) return "";
  const e = r.evaluation;
  return (
    group("Your run", {
      Accepted: timestamp(r.timeAccepted),
      "Co-op": r.coop,
      Grade: grades[r.evaluation?.grade || r.grade] || leagues[r.league],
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
          "Score change": e.cxpChange,
          "Original length": duration(e.originalLength),
          "Contribution ratio": e.contributionRatio,
          Completion:
            e.completionPercent == null
              ? null
              : Math.round(
                  e.completionPercent * (e.completionPercent > 1 ? 100 : 10000),
                ) /
                  100 +
                "%",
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

export function showContract(row, loadTeam, initial = row.selectedRun ?? 0) {
  const runs = row.runs || [],
    selectedRun = initial;
  const picker =
    runs.length > 1
      ? `<label>Saved run<select id="attempt">${runs.map((r, i) => `<option ${i === selectedRun ? "selected" : ""}>${esc([r.active ? "Active" : "Archived", timestamp(r.timeAccepted), r.coop, "#" + (i + 1)].filter(Boolean).join(" · "))}</option>`).join("")}</select></label>`
      : "";
  const dialog = showDetails(row.name, row.id, picker + '<div id="run"></div>');
  function render(i) {
    const r = runs[i];
    const def = r?.definition || row.definition || {};
    const sets = goalSets(def);
    const grade =
      r?.evaluation?.grade ||
      r?.grade ||
      (!r ? grades.indexOf(row.grade) : null);
    const match = def.gradeSpecs?.length
      ? sets.findIndex((s) => s.grade === grade)
      : def.goalSets?.length
        ? (r?.league ?? -1)
        : 0;
    const selected =
      match >= 0 && match < sets.length ? match : sets.length - 1;
    const body = dialog.querySelector("#run");
    const egg = eggIcon(def.egg, def.customEggId);
    body.innerHTML = `<div class="detail-intro">${egg ? `<img width="40" height="40" src="${esc(egg)}" alt="">` : ""}${esc([eggName(def.egg, def.customEggId), r ? (r.active ? "Active" : "Archived") : "No saved run", words(def.seasonId)].filter(Boolean).join(" · "))}</div>
      ${
        r
          ? `<div class="run-stats">${[
              ["Goals", number(r.goalsAchieved) + " / " + number(r.total)],
              ...(r.evaluation?.cxp == null
                ? [
                    [
                      "Your delivery",
                      displayNumber(r.coopLastUploadedContribution),
                    ],
                    ["Boosts used", number(r.boostsUsed)],
                    ["Grade", grades[r.grade] || leagues[r.league] || "—"],
                  ]
                : [
                    ["Score", number(r.evaluation?.cxp)],
                    [
                      "Teamwork",
                      r.evaluation?.teamworkScore?.toFixed(3) ?? "—",
                    ],
                    ["Time", duration(r.evaluation?.completionTime) || "—"],
                  ]),
            ]
              .map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`)
              .join("")}</div>`
          : ""
      }
      ${def.description ? `<p>${esc(def.description)}</p>` : ""}
      <div class="detail-group">
        <div class="goal-heading"><h3>Goals &amp; rewards</h3>
        ${sets.length > 1 ? `<select aria-label="Grade or league">${sets.map((s, j) => `<option ${j === selected ? "selected" : ""}>${esc(s.label)}${r && j === match ? " · Your run" : ""}</option>`).join("")}</select>` : ""}</div>
        ${r ? `<small>${esc(r.evidence || "")} ${r.pe && r.earned == null ? "· PE unconfirmed" : ""}</small>` : ""}
        <div id="goals"></div>
      </div>
      ${teamPanel(r, loadTeam)}
      ${r ? `<details open class="fold"><summary>Run &amp; evaluation</summary>${result(r)}</details>` : ""}
      <details class="fold"><summary>Rules &amp; release</summary>${group(
        "Contract rules",
        {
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
        },
      )}</details>`;
    let delivered =
      r &&
      (r.evaluation?.solo || def.maxCoopSize === 1) &&
      !r.pointsReplay &&
      !r.evaluation?.replay
        ? (r.coopLastUploadedContribution ?? null)
        : null;
    const team = body.querySelector("[data-team]");
    if (team) {
      team.onclick = async () => {
        const outlet = body.querySelector(".teammates");
        team.disabled = true;
        team.hidden = true;
        outlet.textContent = "Checking the recorded run…";
        try {
          const roster = await loadTeam({
            id: row.id,
            coop: r.coop,
            timeAccepted: r.timeAccepted,
            active: r.active,
          });
          if (!outlet.isConnected) return;
          const members = roster?.members;
          if (members?.length && members.every((m) => m.eggs != null)) {
            delivered = members.reduce((n, m) => n + m.eggs, 0);
            goals(body.querySelector("select")?.selectedIndex ?? selected);
          }
          outlet.innerHTML = members?.length
            ? teamRows(members)
            : {
                expired: "The game has no roster for this co-op.",
                reused:
                  "Multiple runs used this code. The roster is ambiguous.",
                missing: "Run missing from this save. Refresh the farm.",
                offline: "Roster unavailable. Try again.",
              }[roster?.reason] ||
              "The co-op details differ from this saved run.";
          team.hidden = !!members?.length;
        } catch {
          team.hidden = false;
          outlet.textContent = "Roster unavailable. Try again.";
        } finally {
          team.disabled = false;
        }
      };
    }
    const goals = (j) => {
      body.querySelector("#goals").innerHTML = goalDetails(
        sets[j],
        j === match ? r?.goalsAchieved : null,
        def.lengthSeconds,
        egg,
        j === match ? delivered : null,
      );
    };
    goals(selected);
    if (team) void team.onclick();
    const select = body.querySelector("select");
    if (select) select.onchange = () => goals(select.selectedIndex);
  }
  render(selectedRun);
  const select = dialog.querySelector("#attempt");
  if (select) select.onchange = () => render(select.selectedIndex);
}

export function rewardIcon(g) {
  const id = g.rewardSubType || "";
  const icon = {
    1: "b_icon_money_printer",
    2: "icon_golden_egg",
    3: "egg_soul",
    4: "egg_of_prophecy",
    5: "r_icon_" + (aliases.get(id) || id),
    6: "icon_piggy_golden_egg",
    7: "icon_piggy_multiply",
    8: "icon_piggy_level_up",
    9: "b_icon_" + id.replace(/_v2$/, ""),
    10: "b_icon_token",
    11: "icon_afx_chest_3",
    12: "icon_afx_chest_3",
    13: "r_icon_hold_to_hatch",
    14: "icon_shell_script_colored",
    15: "egg_truth",
  }[g.rewardType];
  const file = icon + ".png";
  return Object.hasOwn(versions, file)
    ? `<img width="32" height="32" alt="" src="${assetUrl("/assets/" + file)}">`
    : '<span class="unknown-reward" aria-hidden="true">?</span>';
}
function teamPanel(r, load) {
  if (!r) return "";
  if (!r.coop || r.evaluation?.solo)
    return '<p class="note">No co-op recorded.</p>';
  const link = r.definition?.identifier
    ? "https://eicoop-carpet.netlify.app/" +
      encodeURIComponent(r.definition.identifier) +
      "/" +
      encodeURIComponent(r.coop)
    : null;
  return `<div class="detail-group"><div class="goal-heading"><h3>Teammates · ${esc(r.coop)}</h3>${link ? `<a class="inventory-link" target="_blank" rel="noreferrer" href="${esc(link)}">Co-op tracker ↗</a>` : ""}${load && r.timeAccepted ? `<button data-team hidden>Retry</button>` : ""}</div><div class="teammates" role="status">${!r.timeAccepted ? "Run date missing. Roster unavailable." : ""}</div></div>`;
}
function memberGear(equipment = []) {
  if (!equipment.length) return "";
  return gearCards(
    equipment.map(({ key, stones = [] }) => {
      const artifact = catalogMap.get(key);
      return (
        artifact && {
          ...artifact,
          stones: stones.map((k) => catalogMap.get(k)).filter(Boolean),
        }
      );
    }),
  );
}
function teamRows(members) {
  const total = members.every((m) => m.eggs != null)
    ? members.reduce((n, m) => n + m.eggs, 0)
    : null;
  return (
    `<small>${number(members.length)} member${members.length === 1 ? "" : "s"}${total != null ? " · " + displayNumber(total) + " eggs delivered" : ""}</small>` +
    members
      .map(
        (m) =>
          `<details class="player"><summary>${esc(m.name)}${m.own ? " · You" : ""}<b>${displayNumber(m.eggs)} eggs${total ? " · " + number((100 * m.eggs) / total) + "%" : ""}</b><small>${[m.rate == null ? "" : displayNumber(m.rate * 3600) + "/h", m.population == null ? "" : displayNumber(m.population) + " chickens", m.spent == null ? "" : number(m.spent) + " tokens spent"].filter(Boolean).join(" · ")}</small>${total ? `<progress aria-label="Share delivered" value="${m.eggs}" max="${total}"></progress>` : ""}</summary>${group("Contribution", { Share: total ? number((100 * m.eggs) / total) + "%" : null, "Eggs / hour": m.rate == null ? null : displayNumber(m.rate * 3600), Chickens: m.population, "Hab space": m.capacity, "Tokens held": m.tokens, "Tokens spent": m.spent, "Laying buff": m.deflector == null ? null : number((m.deflector - 1) * 100) + "%", "Prophecy Eggs": m.pe, "Soul Eggs": m.se, "Eggs of Truth": m.te, "Laying / hour": m.lay == null || m.population == null ? null : displayNumber(m.lay * m.population * 3600), "Shipping / hour": m.ship == null ? null : displayNumber(m.ship * 3600), Finalized: m.final })}${memberGear(m.equipment)}</details>`,
      )
      .join("")
  );
}
