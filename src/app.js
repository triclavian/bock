import { mountShiftBudget } from "./ui/shift-budget.js";
import { mountFuelPlanner } from "./ui/fuel-planner.js";
import { mountGrowthPlanner } from "./ui/growth-planner.js";
import { mountEnlightenmentPlanner } from "./ui/enlightenment-planner.js";
import { mountUnitsHelp } from "./ui/units-help.js";
import { refreshJoke } from "./ui/tooltip-humor.js";
import { stoneSettingPlan } from "./stone-setting.js";
import { POV_DRONE_RULES, povDroneEstimate } from "./drones.js";
import {
  loadoutHtml,
  goalAvailable,
  renderGoals,
  durationSummary,
} from "./ui/loadout.js";
import { contractKey, deflectorRequired } from "./browser/requirements.js";
import {
  updateSaveAge,
  renderFarm,
  renderContractProgress,
} from "./ui/farm.js";
import { overallStats } from "./ui/overview.js";
import {
  renderPrestigeEstimate,
  calibrationMultiplier,
  preloadEstimate,
} from "./ui/preload.js";
import { compareCustomSet } from "./loadout-comparison.js";
import { mountCustomArtifactPicker } from "./ui/artifact-picker.js";
import {
  customSetKey,
  customSlotItems,
  selectCustomArtifact,
  customLoadoutHtml,
  customComparisonHtml,
} from "./ui/custom-loadout.js";
import { renderStones } from "./ui/stones.js";
import { farmItems, farmStones, chosenFarm } from "./browser/selectors.js";
import { bonusPercent, $, displayNumber, esc } from "./ui/display.js";
import { state, setState } from "./browser/state.js";
import { isPov } from "./pov.js";
import { ENLIGHTENMENT_EGG } from "./shared.js";
import { farmStats, habitatGussets } from "./farm.js";
import { renderPoV, setForecastAway } from "./ui/pov.js";

import { GOALS } from "./catalog.js";
import { ProgressView } from "./ui/progress.js";
import { optimize, value as scoreLoadout } from "./engine.js";
import { compareLoadout, renderInventory } from "./ui/inventory.js";
import { droneSummaryHtml } from "./ui/drones.js";

import { createSession } from "./browser/session.js";

mountUnitsHelp($("units-help"));
const openShiftBudget = mountShiftBudget($("shift-budget-dialog"));
const openFuelPlanner = mountFuelPlanner($("fuel-planner-dialog"));
const openGrowthPlanner = mountGrowthPlanner($("growth-planner-dialog"));
const enlightenmentPlanner = mountEnlightenmentPlanner(
  $("enlightenment-planner"),
  $("enlightenment-trophy-dialog"),
);

function applyFarm() {
  const f = chosenFarm();
  if (!goalAvailable(state.goal, f)) state.goal = "current";
  const stats = farmStats(f, state.profile);
  if (stats) {
    $("lay").value = Math.max(0.001, stats.layingBare);
    $("ship").value = Math.max(0.001, stats.shippingBare);
  }
  render();
}

$("overall-stats").onclick = (e) => {
  if (e.target.closest("#completion-open")) $("completion-dialog").showModal();
};
$("close-completion").onclick = () => $("completion-dialog").close();

function selectGoal(next, mode) {
  state.socketModes[state.goal] = $("resocket").checked;
  state.goal = next;
  if (mode !== undefined) state.socketModes[state.goal] = mode;
  $("resocket").checked = state.socketModes[state.goal] ?? false;
  render();
}

function showArtifactSet(goal, optimizeStones) {
  selectGoal(goal, optimizeStones);
  $("goals").querySelector(".active")?.focus({ preventScroll: true });
  $("loadout-section").scrollIntoView({ block: "start" });
}

function showMessage(msg) {
  $("message").textContent = msg;
  $("message").style.display = msg ? "block" : "none";
}
let toastTimer;
function toast(msg) {
  $("toast").textContent = msg;
  $("toast").classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.add("hidden"), 3000);
}
$("prestige-estimate").onchange = (e) => {
  if (e.target.matches("[data-prestige-event]")) {
    setState({ prestigeEvent: +e.target.value });
    renderPrestigeEstimate();
    rememberView();
  }
};
$("prestige-calibration").oninput = () => {
  const input = $("prestige-calibration");
  const value = Number(input.value);
  input.setCustomValidity(
    Number.isFinite(value) && value > 0
      ? ""
      : "Use a multiplier greater than 0.",
  );
  input.setAttribute("aria-invalid", String(!input.checkValidity()));
  if (!input.checkValidity()) return;
  setState({ prestigeCalibration: value });
  if (state.goal === "custom") render();
  else renderPrestigeEstimate();
  rememberView();
};
$("prestige-calibration").onchange = () => {
  $("prestige-calibration").oninput();
  if (!$("prestige-calibration").checkValidity())
    $("prestige-calibration").reportValidity();
};
const viewIds = [
  "rarity-filter",
  "tier-filter",
  "slot-filter",
  "inventory-sort",
  "inventory-view",
  "search",
  "boost-context",
  "display-mode",
];
let restoringView = false;
function viewKey(p = state.profile) {
  return "egg-forge-view-v1:" + (p.sourceEid || "local");
}
function rememberView() {
  if (restoringView) return;
  try {
    const f = chosenFarm();
    localStorage.setItem(
      viewKey(),
      JSON.stringify({
        inventoryDefaults: 2,
        multistige: $("multistige").checked,
        farm: f?.contractId || (f?.snapshotOnly && "pov-progress") || f?.eggId,
        goal: state.goal,
        away: state.away,
        expandedFamilies: [...state.expandedFamilies],
        resocket: $("resocket").checked,
        socketModes: state.socketModes,
        customSets: state.customSets,
        deflectorRequirements: Object.fromEntries(state.deflectorRequirements),
        droneBase: state.droneBase,
        droneEvent: state.droneEvent,
        prestigeEvent: state.prestigeEvent,
        prestigeCalibration: state.prestigeCalibration,
        options: Object.fromEntries(viewIds.map((id) => [id, $(id).value])),
      }),
    );
  } catch {}
}
function restoreView() {
  try {
    const v = JSON.parse(localStorage.getItem(viewKey()) || "null");
    if (!v) return;
    const f = state.profile.farms.find(
      (candidate) =>
        (candidate.contractId ||
          (candidate.snapshotOnly && "pov-progress") ||
          candidate.eggId) === v.farm,
    );
    if (f) state.selectedFarmIndex = f.index;
    for (const [key, required] of Object.entries(v.deflectorRequirements || {}))
      if (typeof required === "boolean")
        state.deflectorRequirements.set(key, required);
    if (f?.type === 3 && v.options?.team === "yes" && !v.deflectorRequirements)
      state.deflectorRequirements.set(contractKey(f), true);
    for (const id of v.expandedFamilies || [])
      if (Number.isInteger(id)) state.expandedFamilies.add(id);
    $("multistige").checked = v.multistige === true;
    if (GOALS[v.goal]) state.goal = v.goal;
    state.away = !!v.away;
    Object.assign(state.socketModes, v.socketModes || {});
    state.customSets = Object.fromEntries(
      Object.entries(v.customSets || {})
        .filter(([key, ids]) => key.length < 256 && Array.isArray(ids))
        .slice(0, 100)
        .map(([key, ids]) => [
          key,
          ids.slice(0, 4).map((id) => (typeof id === "string" ? id : null)),
        ]),
    );
    $("resocket").checked = !!v.resocket;
    state.droneBase = [3, 6, 12, 24].includes(v.droneBase) ? v.droneBase : 24;
    state.droneEvent = [1, 2, 3, 4].includes(v.droneEvent) ? v.droneEvent : 1;
    state.prestigeEvent = [1, 2, 3, 4].includes(v.prestigeEvent)
      ? v.prestigeEvent
      : 2;
    state.prestigeCalibration = calibrationMultiplier(v.prestigeCalibration);
    $("prestige-calibration").value = String(state.prestigeCalibration);
    for (const id of viewIds)
      if (
        typeof v.options?.[id] === "string" &&
        !(
          id === "slot-filter" &&
          v.inventoryDefaults !== 2 &&
          v.options[id] === "1"
        )
      )
        $(id).value = v.options[id];
    document.body.classList.toggle(
      "display-initials",
      $("display-mode").value === "initials",
    );
  } catch {}
}

function setProfile(p) {
  restoringView = true;
  p = { ...p, farms: [...(p.farms || [])] };
  if (!p.farms.some(isPov))
    p.farms.push({
      index: -1,
      type: 2,
      eggId: 50,
      eggName: "Progress",
      name: "Path of Virtue",
      snapshotOnly: true,
      equippedIds: [],
      equipmentKnown: false,
      ...p.virtueEquipment,
    });
  setState({ profile: p });
  $("community-contracts").checked =
    !!p.sourceEid && session.usesCommunity(p.sourceEid);
  state.teamOverrides.clear();
  state.deflectorRequirements.clear();
  state.expandedFamilies.clear();
  state.inventoryLimits.clear();
  $("inventory-view").value = "auto";
  $("multistige").checked = false;
  state.goal = "current";
  state.customSets = {};
  state.prestigeCalibration = 1;
  $("prestige-calibration").value = "1";
  $("prestige-calibration").setCustomValidity("");
  $("prestige-calibration").removeAttribute("aria-invalid");
  $("resocket").checked = false;
  $("pe").value = p.pe;
  $("rcb").value = p.rcb;
  $("slots").value = String(p.slots);
  $("tier-filter").value = "all";
  $("slot-filter").value = "all";
  $("inventory-sort").value = "best";
  $("profile-name").textContent = p.name;
  $("refresh-btn").classList.toggle("hidden", !p.sourceEid);
  $("profile-tag").textContent = p.demo ? "Demo" : "Connected";
  $("permit-label").textContent =
    p.slots === 4 ? "Pro Permit" : "Standard Permit";
  state.selectedFarmIndex = p.farms?.some((f) => f.index === p.currentFarm)
    ? p.currentFarm
    : (p.farms?.[0]?.index ?? 0);
  $("farm-select").innerHTML = p.farms?.length
    ? p.farms
        .map(
          (f) =>
            '<option value="' +
            f.index +
            '">' +
            esc(f.label || f.name + " · " + f.eggName) +
            "</option>",
        )
        .join("")
    : '<option value="0">No farm data</option>';
  restoreView();
  $("farm-select").value = String(state.selectedFarmIndex);
  restoringView = false;
  $("farm-select").disabled = !p.farms?.length;
  overallStats();
  applyFarm();
  ProgressView.setAccount(p);
}

function render() {
  for (const b of $("play-mode").children) {
    const active = b.dataset.away === String(state.away);
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  }
  $("loadout-section").classList.remove("hidden");
  const selected = chosenFarm();
  const selectedPov = isPov(selected);
  const enlightenment = selected?.eggId === ENLIGHTENMENT_EGG;
  const g = GOALS[state.goal];
  renderGoals($("goals"), state.goal, selected);
  const boost =
    $("boost-context").value === "auto"
      ? state.goal === "prestige"
        ? 2
        : 0
      : +$("boost-context").value;
  const num = (id, fallback) =>
    $(id).checkValidity() && Number.isFinite(+$(id).value)
      ? +$(id).value
      : fallback;
  const available = farmItems(selected),
    keepDeflector = deflectorRequired(selected),
    current = state.goal === "current",
    custom = state.goal === "custom";
  $("require-deflector").checked = keepDeflector;
  $("deflector-option").classList.toggle(
    "hidden",
    selected?.type !== 3 ||
      !["current", "delivery", "growth"].includes(state.goal) ||
      !available.some((a) => a.id === 26),
  );
  $("multistige-option").hidden = state.goal !== "prestige";
  const multistige = state.goal === "prestige" && $("multistige").checked;
  state.params = {
    ...state.profile,
    multistige,
    virtueMode: selectedPov,
    enlightenment,
    droneEnlightenment: enlightenment,
    droneGoldBase:
      selectedPov && povDroneEstimate([], {}, POV_DRONE_RULES)
        ? POV_DRONE_RULES.rewardChance
        : undefined,
    stonePool: farmStones(selected),
    pe: num("pe", state.profile.pe),
    rcb: num("rcb", state.profile.rcb),
    slots: +$("slots").value,
    lay: num("lay", 100),
    ship: num("ship", 100),
    away: state.away,
    feedBoost: boost > 0 && !enlightenment,
    soulBoost: boost > 1 && !enlightenment,
    resocket: custom ? false : $("resocket").checked,
    required: ["delivery", "growth"].includes(state.goal) && keepDeflector,
    requiredGussets: multistige
      ? null
      : habitatGussets(selected, state.profile, available),
  };
  $("play-mode").classList.toggle(
    "hidden",
    !["wealth", "research", "prestige"].includes(state.goal),
  );
  const slotIds = selected?.equipmentSlots || selected?.equippedIds || [];
  const actualSlots = Array.from(
      { length: state.profile.slots },
      (_, i) => available.find((a) => a.uid === slotIds[i]) || null,
    ),
    equipmentKnown =
      selected?.equipmentKnown &&
      slotIds.every((id) => !id || available.some((a) => a.uid === id));
  const equipped = actualSlots.filter(Boolean);
  state.params.equipped = equipmentKnown ? equipped : undefined;
  const customSlots = custom
    ? customSlotItems(state, available, actualSlots, selected)
    : null;
  state.result = custom
    ? { items: customSlots.filter(Boolean), slotItems: customSlots, score: 1 }
    : current
      ? { items: equipped, slotItems: actualSlots, score: 1 }
      : optimize(available, state.goal, state.params);
  const differences =
    !current && equipmentKnown
      ? compareLoadout(
          equipped,
          state.result.items,
          available,
          state.params.resocket,
        )
      : null;
  if (differences && state.params.requiredGussets)
    state.result.items.forEach((a, i) => {
      if (a.id === 8)
        differences.cards[i].title += " · Required for current population";
    });
  $("stone-optimization").classList.toggle(
    "hidden",
    current ||
      custom ||
      (state.goal === "drones" && !state.params.droneEnlightenment),
  );

  $("custom-controls").classList.toggle("hidden", !custom);
  $("custom-comparison").classList.toggle("hidden", !custom);
  $("custom-equipped").disabled = !equipmentKnown;
  customPicker.close();
  $("loadout").innerHTML = custom
    ? customLoadoutHtml(customSlots)
    : loadoutHtml(state, {
        current,
        selected,
        slotIds,
        differences,
      });
  $("multiplier").textContent = custom
    ? state.result.items.length + " / " + customSlots.length
    : current
      ? selected?.equipmentKnown
        ? state.result.items.length + " / " + state.profile.slots
        : "—"
      : bonusPercent(state.result.score);
  $("metric-unit").textContent = custom
    ? "custom artifacts"
    : current
      ? "currently equipped"
      : state.goal === "duration"
        ? "boost duration"
        : state.goal === "drones"
          ? selectedPov
            ? "drone yield vs. no artifacts"
            : "Golden Egg yield vs. no artifacts"
          : g.unit + " vs. no artifacts";

  const droneHtml = droneSummaryHtml(state, selectedPov);
  $("drone-summary").classList.toggle("hidden", !droneHtml);
  $("drone-summary").innerHTML = droneHtml;
  const assumption = $("drone-assumption");
  const assumptionWasHidden = assumption.classList.contains("hidden");
  assumption.classList.toggle(
    "hidden",
    state.goal !== "drones" || !selectedPov || !!droneHtml,
  );
  if (assumptionWasHidden && !assumption.classList.contains("hidden"))
    refreshJoke(assumption, "povDroneAssumption");

  const duration = $("duration-summary");
  duration.hidden = state.goal !== "duration";
  if (!duration.hidden)
    duration.innerHTML = durationSummary(state.result.items, state.params);

  const stats = farmStats(selected, state.profile);
  renderFarm(selected, stats);
  enlightenmentPlanner.render(selected, state.profile);
  const configurationNote =
    differences?.summary ||
    (state.params.resocket ? "Stones reassigned" : "Current sockets");
  const impact = [];
  if (!current && !custom) {
    if (stats && !enlightenment && !multistige && state.goal !== "drones") {
      const projected = farmStats(selected, state.profile, state.result.items);
      const delivery = displayNumber(projected.delivery * 60);
      if (
        state.goal === "delivery" ||
        delivery !== displayNumber(stats.delivery * 60)
      )
        impact.push(delivery + " eggs / h delivery");
    }
    impact.push(configurationNote);
  }
  if (
    selectedPov &&
    !selected.snapshotOnly &&
    selected.eggId !== 52 &&
    !current &&
    !differences?.unchanged
  )
    impact.push("Change equipment on Humility");
  if (!current && !custom && equipmentKnown) {
    const equippedScore = scoreLoadout(equipped, state.goal, state.params);
    if (equippedScore > 0 && Number.isFinite(equippedScore)) {
      const ratio = state.result.score / equippedScore;
      const sameScore = Math.abs(ratio - 1) < 0.0001;
      if (!sameScore || !differences.unchanged)
        impact.push(
          (sameScore ? "No improvement" : bonusPercent(ratio)) +
            " vs. currently equipped",
        );
    }
  }
  if (!current && state.params.resocket) {
    const setting = stoneSettingPlan(
      state.result.items,
      available,
      equipmentKnown ? equipped : [],
    );
    if (setting.insertions || setting.total === null)
      impact.push(
        "Stone setting: " +
          (setting.total === null
            ? "unavailable"
            : setting.total.toLocaleString("en-US") + " GE"),
      );
  }
  if (custom) {
    const normal = !selectedPov && !state.params.enlightenment;
    const comparison = compareCustomSet({
      farm: selected,
      profile: state.profile,
      params: state.params,
      items: state.result.items,
      equipped: equipmentKnown ? equipped : null,
      preload: (items) =>
        preloadEstimate(
          state.params,
          items,
          state.prestigeEvent,
          state.prestigeCalibration,
        ),
      droneBase: state.droneBase,
      droneEvent: state.droneEvent,
    });
    $("custom-comparison").innerHTML = customComparisonHtml(comparison, {
      equipmentKnown,
      normal,
      droneBase: selectedPov ? null : state.droneBase,
      droneEvent: state.droneEvent,
      prestigeEvent: state.prestigeEvent,
    });
    impact.push(differences?.summary || "Equipped comparison unavailable");
  } else $("custom-comparison").innerHTML = "";
  $("loadout-impact").textContent = impact.join(" · ");
  renderInventory();
  renderStones();
  renderPrestigeEstimate();
  rememberView();
}
// Observed preloaded-prestige calibration retained from the original farm model.
// 13.02q at a 2x event corresponds to 6.51q at the normal event multiplier.

function clearInventoryFilters(term = "") {
  $("search").value = term;
  $("rarity-filter").value = "all";
  $("tier-filter").value = "all";
  $("slot-filter").value = "all";
  state.inventoryLimits.clear();
  renderInventory();
  rememberView();
}
$("clear-inventory-filters").onclick = () => clearInventoryFilters();
$("goals").onclick = (e) => {
  const b = e.target.closest("[data-goal]");
  if (b) selectGoal(b.dataset.goal);
};
const customPicker = mountCustomArtifactPicker($("loadout"), {
  getContext: () =>
    state.goal === "custom"
      ? { slots: state.result.slotItems, available: farmItems() }
      : null,
  onSelect: (slot, uid) => {
    selectCustomArtifact(state, farmItems(), [], chosenFarm(), slot, uid);
    render();
    $("custom-slot-" + slot)?.focus({ preventScroll: true });
  },
});
$("custom-equipped").onclick = () => {
  const farm = chosenFarm();
  if (state.goal !== "custom" || !state.params.equipped) return;
  state.customSets[customSetKey(farm)] = [
    ...(farm?.equipmentSlots || farm?.equippedIds || []),
  ];
  render();
};
$("custom-clear").onclick = () => {
  if (state.goal !== "custom") return;
  state.customSets[customSetKey(chosenFarm())] = [];
  render();
};
$("custom-comparison").onchange = (e) => {
  const input = e.target;
  const n = +input.value;
  const isBase = input.matches("[data-custom-drone-base]");
  if (isBase && [3, 6, 12, 24].includes(n)) state.droneBase = n;
  else if ([1, 2, 3, 4].includes(n)) {
    if (input.matches("[data-custom-drone-event]")) state.droneEvent = n;
    else if (input.matches("[data-custom-prestige-event]"))
      state.prestigeEvent = n;
    else return;
  } else return;
  const attribute = isBase
    ? "data-custom-drone-base"
    : input.matches("[data-custom-drone-event]")
      ? "data-custom-drone-event"
      : "data-custom-prestige-event";
  render();
  const details = $("custom-comparison").querySelector("details");
  details.open = true;
  details.querySelector("[" + attribute + "]")?.focus({ preventScroll: true });
};
$("farm-select").onchange = () => {
  state.selectedFarmIndex = +$("farm-select").value;
  applyFarm();
};
const handleFarmUpgrade = (e) => {
  const b = e.target.closest("[data-upgrade]");
  if (!b) return;
  if (b.dataset.upgrade === "artifacts") {
    showArtifactSet("delivery", true);
  } else if (b.dataset.upgrade === "gusset") {
    clearInventoryFilters("Gusset");
    $("search").focus();
  } else if (b.dataset.upgrade === "growth") showArtifactSet("growth");
};
$("upgrade-options").onclick = handleFarmUpgrade;
$("bottleneck").onclick = handleFarmUpgrade;
$("display-mode").onchange = () => {
  document.body.classList.toggle(
    "display-initials",
    $("display-mode").value === "initials",
  );
  rememberView();
};
$("inventory-grid").onclick = (e) => {
  if (e.target.closest(".artifact-craft")) return;
  const expand = e.target.closest("[data-family-expand]");
  if (expand) {
    const id = +expand.dataset.familyExpand;
    if (state.expandedFamilies.has(id)) state.expandedFamilies.delete(id);
    else state.expandedFamilies.add(id);
    renderInventory();
    rememberView();
    setTimeout(
      () =>
        document
          .querySelector('button[data-family-expand="' + id + '"]')
          ?.focus({ preventScroll: true }),
      0,
    );
    return;
  }
  const more = e.target.closest("[data-inventory-more]");
  if (more) {
    const key = more.dataset.inventoryMore;
    state.inventoryLimits.set(
      key,
      (state.inventoryLimits.get(key) || state.INVENTORY_PAGE) +
        state.INVENTORY_PAGE,
    );
    renderInventory();
    setTimeout(
      () =>
        document
          .querySelector('[data-inventory-more="' + key + '"]')
          ?.focus({ preventScroll: true }),
      0,
    );
  }
};
$("play-mode").onclick = (e) => {
  if (e.target.dataset.away === undefined) return;
  state.away = e.target.dataset.away === "true";
  for (const b of $("play-mode").children) {
    const active = b.dataset.away === String(state.away);
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  }
  render();
};
for (const id of [
  "pe",
  "rcb",
  "slots",
  "lay",
  "ship",
  "resocket",
  "boost-context",
])
  $(id).onchange = () => {
    if (!$(id).checkValidity()) {
      $(id).reportValidity();
      return;
    }
    render();
  };
$("require-deflector").onchange = () => {
  const farm = chosenFarm();
  if (farm?.type !== 3) return;
  state.deflectorRequirements.set(
    contractKey(farm),
    $("require-deflector").checked,
  );
  render();
};
$("team-bonus").onchange = () => {
  const f = chosenFarm();
  if (!f) return;
  const input = $("team-bonus"),
    raw = input.value.trim();
  if (
    raw !== "" &&
    (!input.checkValidity() ||
      !Number.isFinite(+raw) ||
      +raw < 0 ||
      +raw > 100000)
  ) {
    input.reportValidity();
    return;
  }
  if (raw === "") state.teamOverrides.delete(f.index);
  else state.teamOverrides.set(f.index, +raw);
  state.adviceCache.clear();
  applyFarm();
};
$("team-auto").onclick = () => {
  state.teamOverrides.delete(state.selectedFarmIndex);
  state.adviceCache.clear();
  applyFarm();
};
$("drone-summary").onchange = (e) => {
  if (e.target.matches("[data-drone-base]"))
    setState({ droneBase: +e.target.value });
  if (e.target.matches("[data-drone-event]"))
    setState({ droneEvent: +e.target.value });
  $("drone-summary").innerHTML = droneSummaryHtml(state, isPov(chosenFarm()));
  rememberView();
};
$("pov-content").onchange = (event) => {
  if (!event.target.matches("[data-forecast-mode]")) return;
  setForecastAway(event.target.value === "away");
  renderPoV(chosenFarm());
  $("pov-content").querySelector("[data-forecast-mode]")?.focus();
};
$("pov-content").onclick = (e) => {
  if (e.target.closest("[data-pov-shifts]")) openShiftBudget(state.profile);
  const button = e.target.closest("[data-pov-goal]");
  if (button) showArtifactSet(button.dataset.povGoal, true);
};
$("farm-tank").onclick = (e) => {
  if (e.target.closest("[data-open-fuel-planner]"))
    openFuelPlanner(state.profile, chosenFarm());
};
$("farm-panel").addEventListener("click", (e) => {
  if (!e.target.closest("[data-open-growth-planner]")) return;
  const farm = chosenFarm();
  if (farm?.eggId === ENLIGHTENMENT_EGG) enlightenmentPlanner.open();
  else
    openGrowthPlanner(
      { ...state.profile, required: deflectorRequired(farm) },
      farm,
    );
});
$("multistige").onchange = () => render();
try {
  $("show-all-tiers").checked =
    localStorage.getItem("egg-show-all-tiers") !== "false";
} catch {}
for (const id of ["show-all-tiers", "craft-sale"]) {
  $(id).onchange = () => {
    if (id === "show-all-tiers") {
      state.inventoryLimits.clear();
      try {
        localStorage.setItem("egg-show-all-tiers", String($(id).checked));
      } catch {}
    }
    renderInventory();
    renderStones();
    rememberView();
  };
}
$("search").oninput = () => {
  state.inventoryLimits.clear();
  renderInventory();
  rememberView();
};
for (const id of [
  "rarity-filter",
  "tier-filter",
  "slot-filter",
  "inventory-sort",
  "inventory-view",
])
  $(id).onchange = () => {
    state.inventoryLimits.clear();
    renderInventory();
    rememberView();
  };
const session = createSession({ setProfile, showMessage, toast });
$("find-id").onclick = () => {
  refreshJoke($("help").querySelector("p"), "eggId");
  $("help").showModal();
};
$("close-help").onclick = () => $("help").close();
setProfile(state.profile);
setInterval(() => {
  updateSaveAge();
  renderContractProgress(chosenFarm());
  if (isPov(chosenFarm())) renderPoV(chosenFarm());
  enlightenmentPlanner.update();
}, 30000);
session.restoreAccount();

// Image errors do not bubble; capture them without inline JavaScript handlers.
document.addEventListener?.(
  "error",
  (event) => {
    const img = event.target;
    if (
      img?.tagName !== "IMG" ||
      !img.nextElementSibling?.classList.contains("image-fallback")
    )
      return;
    img.style.display = "none";
    img.nextElementSibling.style.display = "grid";
  },
  true,
);

export { applyFarm, selectGoal, restoreView, setProfile, render };
