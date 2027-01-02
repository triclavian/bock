import { GOALS } from "../domain/catalog.js";
import { POV_DRONE_RULES, povDroneEstimate } from "../domain/drones.js";
import { optimize, value as scoreLoadout } from "../domain/engine.js";
import {
  farmStats,
  habitatGussets,
  prestigeRCB,
  researchRCB,
} from "../domain/farm.js";
import { compareCustomSet } from "../domain/loadout-comparison.js";
import { isPov } from "../domain/pov.js";
import { prestigeEstimates, prestigePresets } from "../domain/prestige.js";
import { ENLIGHTENMENT_EGG } from "../domain/shared.js";
import { stoneSettingPlan } from "../domain/stone-setting.js";
import {
  customComparisonHtml,
  customLoadoutHtml,
  customSlotItems,
} from "../ui/custom-loadout.js";
import { $, bonusPercent, displayNumber } from "../ui/display.js";
import { droneSummaryHtml } from "../ui/drones.js";
import { renderFarm } from "../ui/farm.js";
import { compareLoadout, renderInventory } from "../ui/inventory.js";
import { durationSummary, loadoutHtml, renderGoals } from "../ui/loadout.js";
import { prestigeOptions, renderPrestigeEstimate } from "../ui/preload.js";
import { renderStones } from "../ui/stones.js";
import { setJokeTip, stableJoke } from "../ui/tooltip-humor.js";
import { hideArtifactDetailTip } from "../ui/artifact-detail-tip.js";
import { deflectorRequired } from "./requirements.js";
import { chosenFarm, farmItems, farmStones } from "./selectors.js";
import { state } from "./state.js";
import { rememberView } from "./view-storage.js";

function renderMode(id, key) {
  for (const b of $(id).children) {
    const active = b.dataset[key] === String(state[key]);
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  }
}

function readNum(id, fallback) {
  return $(id).checkValidity() && Number.isFinite($(id).valueAsNumber)
    ? +$(id).value
    : fallback;
}

function buildRenderParams(
  selected,
  available,
  keepDeflector,
  { selectedPov, enlightenment, plannerRCB, baseRCB, context },
) {
  const boost = context === "auto" ? 0 : +context;
  const prestige = state.goal === "prestige";
  const custom = state.goal === "custom";
  const multistige = prestige && state.multistige;
  const slots = +$("slots").value;
  const presetKey = (multistige ? "multi" : "preload") + slots;
  const presets =
    prestige || custom ? prestigePresets(slots, multistige, context) : {};
  const choice = state.prestigeChoices[presetKey];
  const combo = Object.hasOwn(presets, choice)
    ? presets[choice]
    : Object.values(presets)[0];
  const params = {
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
    pe: readNum("pe", state.profile.pe),
    rcb: plannerRCB ? baseRCB : (state.rcbOverride ?? baseRCB),
    slots,
    presetKey,
    presets,
    prestigeBoosts: combo,
    lay: readNum("lay", 100),
    ship: readNum("ship", 100),
    away: state.away,
    feedBoost: prestige ? !!combo.feed : boost > 0 && !enlightenment,
    soulBoost: prestige ? !!combo.soul : boost > 1 && !enlightenment,
    resocket: custom ? false : $("resocket").checked,
    required: ["delivery", "growth"].includes(state.goal) && keepDeflector,
    requiredGussets: multistige
      ? null
      : habitatGussets(selected, state.profile, available),
  };
  if ((prestige || custom) && !selectedPov && !enlightenment) {
    const duration = optimize(available, "duration", {
      ...params,
      resocket: prestige ? params.resocket : !!state.socketModes.prestige,
    });
    params.dilithiumSeconds = Math.round(600 * duration.score);
  }
  return params;
}

function renderCustomComparison(
  selected,
  selectedPov,
  equipped,
  equipmentKnown,
) {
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
}

function buildLoadoutImpact({
  selected,
  selectedPov,
  enlightenment,
  multistige,
  current,
  custom,
  available,
  equipped,
  equipmentKnown,
  differences,
  stats,
  hasEquippedBaseline,
  equippedScore,
}) {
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
    impact.push(differences?.summary || "Equipped comparison unavailable");
  }
  return [impact, changes]
    .filter((row) => row.length)
    .map((row) => row.join(" · "))
    .join("\n");
}

export function renderDashboard({ closeCustomPicker, renderEnlightenment }) {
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
  state.params = buildRenderParams(selected, available, keepDeflector, {
    selectedPov,
    enlightenment,
    plannerRCB,
    baseRCB,
    context,
  });
  const multistige = state.params.multistige;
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
  closeCustomPicker();
  hideArtifactDetailTip();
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
  renderEnlightenment(selected, state.profile);
  if (custom) {
    renderCustomComparison(selected, selectedPov, equipped, equipmentKnown);
  } else {
    $("custom-comparison").innerHTML = "";
  }
  $("loadout-impact").textContent = buildLoadoutImpact({
    selected,
    selectedPov,
    enlightenment,
    multistige,
    current,
    custom,
    available,
    equipped,
    equipmentKnown,
    differences,
    stats,
    hasEquippedBaseline,
    equippedScore,
  });
  renderInventory();
  renderStones();
  renderPrestigeEstimate();
  rememberView();
}
