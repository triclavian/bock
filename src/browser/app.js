import { mountShiftBudget } from "../ui/shift-budget.js";
import { mountFuelPlanner } from "../ui/fuel-planner.js";
import { mountGrowthPlanner } from "../ui/growth-planner.js";
import { mountRebuildPath } from "../ui/rebuild-path.js";
import { mountEnlightenmentPlanner } from "../ui/enlightenment-planner.js";
import { mountCommunityStats } from "../ui/community-stats.js";
import { mountUnitsHelp } from "../ui/units-help.js";
import { mountInstallApp } from "../ui/install-app.js";
import { mountSiteNav } from "../ui/site-nav.js";
import {
  mountAccountSwitcher,
  readSavedAccounts,
} from "../ui/saved-accounts.js";
import { refreshJoke, setJokeTip, stableJoke } from "../ui/tooltip-humor.js";
import { stoneSettingPlan } from "../domain/stone-setting.js";
import { POV_DRONE_RULES, povDroneEstimate } from "../domain/drones.js";
import {
  loadoutHtml,
  goalAvailable,
  renderGoals,
  durationSummary,
} from "../ui/loadout.js";
import { contractKey, deflectorRequired } from "./requirements.js";
import {
  updateSaveAge,
  renderFarm,
  renderContractProgress,
} from "../ui/farm.js";
import { overallStats } from "../ui/overview.js";
import { mountCompletionExport } from "../ui/completion-png.js";
import { renderPrestigeEstimate, prestigeOptions } from "../ui/preload.js";
import { prestigePresets, prestigeEstimates } from "../domain/prestige.js";
import {
  rememberView,
  restoreView,
  withRestoringView,
} from "./view-storage.js";
import { compareCustomSet } from "../domain/loadout-comparison.js";
import { mountCustomArtifactPicker } from "../ui/artifact-picker.js";
import {
  customSetKey,
  customSlotItems,
  selectCustomArtifact,
  customLoadoutHtml,
  customComparisonHtml,
} from "../ui/custom-loadout.js";
import { renderStones } from "../ui/stones.js";
import { farmItems, farmStones, chosenFarm } from "./selectors.js";
import { bonusPercent, $, displayNumber, esc } from "../ui/display.js";
import { state, setState, defaultFarmView } from "./state.js";
import { isPov } from "../domain/pov.js";
import { ENLIGHTENMENT_EGG } from "../domain/shared.js";
import {
  farmStats,
  habitatGussets,
  prestigeRCB,
  researchRCB,
} from "../domain/farm.js";
import { renderPoV, setForecastAway } from "../ui/pov.js";

import { GOALS } from "../domain/catalog.js";
import { ProgressView } from "../ui/progress.js";
import { optimize, value as scoreLoadout } from "../domain/engine.js";
import { compareLoadout, renderInventory } from "../ui/inventory.js";
import { droneSummaryHtml } from "../ui/drones.js";

import { createSession } from "./session.js";

mountUnitsHelp($("units-help"));
mountInstallApp(
  $("install-app-row"),
  $("install-app-btn"),
  $("install-app-sub"),
);
mountCommunityStats();
const openShiftBudget = mountShiftBudget($("shift-budget-dialog"));
const openFuelPlanner = mountFuelPlanner($("fuel-planner-dialog"));
const openGrowthPlanner = mountGrowthPlanner($("growth-planner-dialog"));
const openRebuildPath = mountRebuildPath(
  $("rebuild-path-dialog"),
  (seconds) => {
    setState({ prestigeRebuild: seconds });
    renderPrestigeEstimate();
    rememberView();
    toast("Rebuild time set to " + seconds + "s");
  },
);
const enlightenmentPlanner = mountEnlightenmentPlanner(
  $("enlightenment-planner"),
  $("enlightenment-trophy-dialog"),
);

function applyFarm(resetRCB = true) {
  const f = chosenFarm();
  if (resetRCB) state.rcbOverride = null;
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
mountCompletionExport(
  $("completion-export-dialog"),
  $("completion-download"),
  () => state.profile,
);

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
  const settingsMessage = $("settings-message");
  const inSettings = Boolean(settingsMessage && $("settings-dialog")?.open);
  $("message").textContent = inSettings ? "" : msg;
  $("message").style.display = !inSettings && msg ? "block" : "none";
  if (settingsMessage) {
    settingsMessage.textContent = inSettings ? msg : "";
    settingsMessage.hidden = !(inSettings && msg);
  }
}
let toastTimer;
function toast(msg) {
  $("toast").textContent = msg;
  $("toast").classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.add("hidden"), 3000);
}
$("prestige-estimate").onclick = (e) => {
  if (e.target.closest("[data-open-rebuild-path]")) {
    openRebuildPath(state.params, state.result?.items || []);
    return;
  }
  if (!e.target.matches("[data-prestige-auto]")) return;
  setState({ prestigeRebuild: null });
  renderPrestigeEstimate();
  rememberView();
};
$("prestige-estimate").onchange = (e) => {
  const input = e.target;
  if (input.matches("[data-prestige-preset]")) {
    state.prestigeChoices[state.params.presetKey] = input.value;
    render();
    return;
  }
  if (input.matches("[data-prestige-event]"))
    setState({ prestigeEvent: +input.value });
  else if (input.matches("[data-prestige-duration]"))
    setState({ prestigeDilithium: input.value === "dilithium" });
  else if (input.matches("[data-prestige-rebuild], [data-prestige-running]")) {
    if (!input.reportValidity()) return;
    if (input.matches("[data-prestige-running]"))
      setState({ prestigeRunning: input.valueAsNumber });
    else
      setState({
        prestigeRebuild: input.value === "" ? null : input.valueAsNumber,
      });
  } else return;
  renderPrestigeEstimate();
  rememberView();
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
let pendingStartupProfile = false;
function setProfile(p) {
  pendingStartupProfile = false;
  $("dashboard-view").classList.remove("is-pending-profile");
  withRestoringView(() => {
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
    setState({ profile: p, ...defaultFarmView() });
    state.teamOverrides.clear();
    state.deflectorRequirements.clear();
    state.expandedFamilies.clear();
    state.inventoryLimits.clear();
    $("inventory-view").value = "auto";
    $("prestige-calibration").value = "1";
    $("prestige-calibration").setCustomValidity("");
    $("prestige-calibration").removeAttribute("aria-invalid");
    $("resocket").checked = false;
    $("pe").value = p.pe;
    $("slots").value = String(p.slots);
    $("rarity-filter").value = "all";
    $("search").value = "";
    $("boost-context").value = "auto";
    $("display-mode").value = "images";
    document.body.classList.remove("display-initials");
    $("tier-filter").value = "all";
    $("slot-filter").value = "all";
    $("inventory-sort").value = "best";
    $("profile-name").textContent = p.demo ? "Connect ID" : p.name;
    $("refresh-btn").classList.toggle("hidden", !p.sourceEid);
    if ($("connect-toggle"))
      $("connect-toggle").title = p.demo
        ? "Connect Egg ID"
        : "Switch Egg ID (" + p.name + ")";
    $("profile-pill")?.classList.toggle("is-connected", !p.demo);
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
    $("contract-delay").selectedIndex = -1;
    restoreView();
    if (!$("contract-delay").value)
      $("contract-delay").value =
        $("contract-delay").querySelector("[selected]").value;
    $("farm-select").value = String(state.selectedFarmIndex);
  });
  $("farm-select").disabled = !p.farms?.length;
  overallStats();
  applyFarm();
  ProgressView.setAccount(p);
}

function renderMode(id, key) {
  for (const b of $(id).children) {
    const active = b.dataset[key] === String(state[key]);
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  }
}
function render() {
  renderMode("play-mode", "away");
  renderMode("prestige-mode", "multistige");
  $("loadout-section").classList.remove("hidden");
  const selected = chosenFarm();
  const selectedPov = isPov(selected);
  const enlightenment = selected?.eggId === ENLIGHTENMENT_EGG;
  const plannerRCB = selectedPov || enlightenment;
  $("rcb").closest("label").hidden = plannerRCB;
  const baseRCB =
    state.goal === "prestige"
      ? prestigeRCB(state.profile.epic)
      : researchRCB(selected, state.profile.epic);
  $("rcb").value = state.rcbOverride ?? baseRCB;
  const g = GOALS[state.goal];
  renderGoals($("goals"), state.goal, selected);
  const context = $("boost-context").value;
  const boost = context === "auto" ? 0 : +context;
  const num = (id, fallback) =>
    $(id).checkValidity() && Number.isFinite($(id).valueAsNumber)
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
  $("prestige-mode").classList.toggle("hidden", state.goal !== "prestige");
  const multistige = state.goal === "prestige" && state.multistige;
  const prestige = state.goal === "prestige";
  const slots = +$("slots").value;
  const presetKey = (multistige ? "multi" : "preload") + slots;
  const presets =
    prestige || custom ? prestigePresets(slots, multistige, context) : {};
  const choice = state.prestigeChoices[presetKey];
  const combo = Object.hasOwn(presets, choice)
    ? presets[choice]
    : Object.values(presets)[0];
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
    rcb: plannerRCB ? baseRCB : (state.rcbOverride ?? baseRCB),
    slots,
    presetKey,
    presets,
    prestigeBoosts: combo,
    lay: num("lay", 100),
    ship: num("ship", 100),
    away: state.away,
    feedBoost: prestige ? !!combo.feed : boost > 0 && !enlightenment,
    soulBoost: prestige ? !!combo.soul : boost > 1 && !enlightenment,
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
  if ((prestige || custom) && !selectedPov && !enlightenment) {
    const duration = optimize(available, "duration", {
      ...state.params,
      resocket: prestige ? state.params.resocket : !!state.socketModes.prestige,
    });
    state.params.dilithiumSeconds = Math.round(600 * duration.score);
  }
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
  const equippedScore =
    !current && !custom && equipmentKnown
      ? scoreLoadout(equipped, state.goal, state.params)
      : null;
  const hasEquippedBaseline =
    equippedScore !== null &&
    equippedScore > 0 &&
    Number.isFinite(equippedScore);
  const equippedRatio = hasEquippedBaseline
    ? state.result.score / equippedScore
    : null;
  const sameAsEquipped =
    hasEquippedBaseline && Math.abs(equippedRatio - 1) < 0.0001;
  const goalUnit =
    state.goal === "drones" && selectedPov ? "Drone yield" : g.unit;

  $("multiplier").textContent = custom
    ? state.result.items.length + " / " + customSlots.length
    : current
      ? selected?.equipmentKnown
        ? state.result.items.length + " / " + state.profile.slots
        : "—"
      : hasEquippedBaseline
        ? sameAsEquipped
          ? "+0%"
          : bonusPercent(equippedRatio)
        : bonusPercent(state.result.score);
  $("metric-unit").textContent = custom
    ? "Custom artifacts"
    : current
      ? "Equipped"
      : hasEquippedBaseline
        ? goalUnit + " vs equipped"
        : state.goal === "duration"
          ? goalUnit
          : goalUnit + " vs no artifacts";

  const droneHtml = droneSummaryHtml(state, selectedPov);
  $("drone-summary").classList.toggle("hidden", !droneHtml);
  $("drone-summary").innerHTML = droneHtml;
  const assumption = $("drone-assumption");
  const hideAssumption = state.goal !== "drones" || !selectedPov || !!droneHtml;
  assumption.classList.toggle("hidden", hideAssumption);
  if (!hideAssumption)
    setJokeTip(
      assumption,
      "drone-tip",
      stableJoke(state.profile, "droneAssumption", "povDroneAssumption"),
    );

  const duration = $("duration-summary");
  duration.hidden = state.goal !== "duration";
  if (!duration.hidden)
    duration.innerHTML = durationSummary(state.result.items, state.params);

  const stats = farmStats(selected, state.profile);
  renderFarm(selected, stats);
  enlightenmentPlanner.render(selected, state.profile);
  const configurationNote =
    differences?.summary ||
    (state.params.resocket ? "Stones reassigned" : "Current slots");
  const impact = [],
    changes = [];
  if (!current && !custom) {
    if (stats && !enlightenment && !multistige && state.goal !== "drones") {
      const projected = farmStats(selected, state.profile, state.result.items);
      const delivery = displayNumber(projected.delivery * 60);
      if (
        state.goal === "delivery" ||
        delivery !== displayNumber(stats.delivery * 60)
      )
        impact.push(delivery + " eggs/hr");
    }
    changes.push(configurationNote);
  }
  if (
    selectedPov &&
    !selected.snapshotOnly &&
    selected.eggId !== 52 &&
    !current &&
    !differences?.unchanged
  )
    changes.push("Swap artifacts on Humility");
  if (hasEquippedBaseline && Math.abs(equippedScore - 1) >= 0.0001) {
    impact.push(bonusPercent(state.result.score) + " vs no artifacts");
  }
  if (!current && state.params.resocket) {
    const setting = stoneSettingPlan(
      state.result.items,
      available,
      equipmentKnown ? equipped : [],
    );
    if (setting.insertions || setting.total === null)
      changes.push(
        setting.total === null
          ? "Stone cost unavailable"
          : setting.total.toLocaleString("en-US") + " GE",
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
        prestigeEstimates(
          {
            ...state.params,
            away: false,
            rcb: state.rcbOverride ?? prestigeRCB(state.profile.epic),
          },
          items,
          prestigeOptions(),
        )?.[0],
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
  $("loadout-impact").textContent = [impact, changes]
    .filter((row) => row.length)
    .map((row) => row.join(" · "))
    .join("\n");
  renderInventory();
  renderStones();
  renderPrestigeEstimate();
  rememberView();
}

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
let accountSwitcher;
let session;
const siteNav = mountSiteNav({
  onSelectTab: (tab) => ProgressView.selectTab?.(tab),
  onOpenDrawer: () => accountSwitcher?.close(),
  onOpenSettings: () => {
    accountSwitcher?.close();
    accountSwitcher?.render();
    session?.syncLoadButton?.();
    const el = $("settings-message");
    if (el) {
      el.textContent = "";
      el.hidden = true;
    }
  },
});
if ($("connect-toggle"))
  $("connect-toggle").onclick = () => {
    if (accountSwitcher?.toggle()) return;
    siteNav.openSettings();
    $("eid")?.focus();
    $("eid")?.select?.();
  };
if ($("brand-home"))
  $("brand-home").onclick = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    ProgressView.selectTab?.("dashboard");
  };
function selectInventoryTab(tab) {
  const isStones = tab === "stones";
  $("inv-tab-artifacts")?.setAttribute("aria-selected", String(!isStones));
  $("inv-tab-stones")?.setAttribute("aria-selected", String(isStones));
  if ($("inventory")) $("inventory").hidden = isStones;
  if ($("stone-inventory")) $("stone-inventory").hidden = !isStones;
}
if ($("inv-tab-artifacts"))
  $("inv-tab-artifacts").onclick = () => selectInventoryTab("artifacts");
if ($("inv-tab-stones"))
  $("inv-tab-stones").onclick = () => selectInventoryTab("stones");
if ($("farm-pills"))
  $("farm-pills").onclick = (e) => {
    const btn = e.target.closest("[data-farm-index]");
    if (!btn) return;
    state.selectedFarmIndex = +btn.dataset.farmIndex;
    $("farm-select").value = String(state.selectedFarmIndex);
    applyFarm();
    $("farm-pills").querySelector('[aria-pressed="true"]')?.focus();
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
    selectInventoryTab("artifacts");
    clearInventoryFilters("Gusset");
    $("search").focus();
  } else if (b.dataset.upgrade === "growth") showArtifactSet("growth");
};
$("upgrade-options").onclick = handleFarmUpgrade;
$("bottleneck").onclick = handleFarmUpgrade;
$("contract-progress").addEventListener("click", (event) => {
  if (!event.target.closest(".score-settings")) return;
  siteNav.openSettings();
  $("contract-delay").focus();
});
$("contract-delay").onchange = () => {
  renderContractProgress(chosenFarm());
  rememberView();
};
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
for (const [id, key] of [
  ["play-mode", "away"],
  ["prestige-mode", "multistige"],
]) {
  $(id).onclick = (e) => {
    if (e.target.dataset[key] === undefined) return;
    setState({ [key]: e.target.dataset[key] === "true" });
    render();
  };
}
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
    if (id === "boost-context") state.prestigeChoices = {};
    if (id === "rcb")
      state.rcbOverride = $(id).value === "" ? null : $(id).valueAsNumber;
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
  applyFarm(false);
};
$("team-auto").onclick = () => {
  state.teamOverrides.delete(state.selectedFarmIndex);
  state.adviceCache.clear();
  applyFarm(false);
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
session = createSession({
  setProfile,
  showMessage,
  toast,
  onAccountsChange: () => accountSwitcher?.render(),
  onLoadStart: () => {
    if (pendingStartupProfile) ProgressView.setPending();
  },
  onLoadError: (msg) => {
    if (pendingStartupProfile) ProgressView.setLoadError(msg);
  },
});
accountSwitcher = mountAccountSwitcher({
  trigger: $("connect-toggle"),
  menu: $("profile-menu"),
  lists: [$("saved-accounts")],
  getCurrentEid: () => state.profile.sourceEid,
  onOpenMenu: () => siteNav.closeTools(),
  onSelect: (eid) => {
    if (eid === state.profile.sourceEid) {
      $("eid").value = eid;
      void session.syncTrackingInput();
      return;
    }
    void session.switchAccount(eid);
  },
  onAdd: () => {
    if (!$("settings-dialog")?.open) siteNav.openSettings();
    if ($("eid")) {
      $("eid").value = "";
      void session.syncTrackingInput();
      $("eid").focus();
    }
  },
  onRemove: () => session.syncLoadButton(),
});
$("find-id").onclick = () => {
  refreshJoke($("help").querySelector("p"), "eggId");
  $("help").showModal();
};
$("close-help").onclick = () => $("help").close();
const startupId = session.startupPlayerId();
if (startupId) {
  pendingStartupProfile = true;
  $("dashboard-view").classList.add("is-pending-profile");
  const savedName = readSavedAccounts().find((a) => a.eid === startupId)?.name;
  $("profile-name").textContent = savedName || "Loading…";
  if ($("connect-toggle"))
    $("connect-toggle").title = savedName
      ? "Switch Egg ID (" + savedName + ")"
      : "Loading Egg ID";
  ProgressView.setPending();
} else {
  setProfile(state.profile);
}
accountSwitcher.render();
setInterval(() => {
  if (pendingStartupProfile) return;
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
