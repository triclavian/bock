import { farmStats } from "../domain/farm.js";
import { isPov } from "../domain/pov.js";
import { mountCommunityStats } from "../ui/community-stats.js";
import { $, esc } from "../ui/display.js";
import { mountEnlightenmentPlanner } from "../ui/enlightenment-planner.js";
import { renderContractProgress, updateSaveAge } from "../ui/farm.js";
import { mountFuelPlanner } from "../ui/fuel-planner.js";
import { mountGrowthPlanner } from "../ui/growth-planner.js";
import { mountInstallApp } from "../ui/install-app.js";
import { goalAvailable } from "../ui/loadout.js";
import { overallStats } from "../ui/overview.js";
import { renderPoV } from "../ui/pov.js";
import { renderPrestigeEstimate } from "../ui/preload.js";
import { ProgressView } from "../ui/progress.js";
import { mountRebuildPath } from "../ui/rebuild-path.js";
import {
  mountAccountSwitcher,
  readSavedAccounts,
} from "../ui/saved-accounts.js";
import { mountShiftBudget } from "../ui/shift-budget.js";
import { mountSiteNav } from "../ui/site-nav.js";
import { refreshJoke } from "../ui/tooltip-humor.js";
import { mountUnitsHelp } from "../ui/units-help.js";
import { bindFarmControls } from "./farm-controls.js";
import {
  bindInventoryControls,
  clearInventoryFilters,
  selectInventoryTab,
} from "./inventory-controls.js";
import { bindLoadoutControls } from "./loadout-controls.js";
import { renderDashboard } from "./render.js";
import { chosenFarm } from "./selectors.js";
import { createSession } from "./session.js";
import { defaultFarmView, setState, state } from "./state.js";
import {
  rememberView,
  restoreView,
  withRestoringView,
} from "./view-storage.js";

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

let customPicker;
function render() {
  renderDashboard({
    closeCustomPicker: () => customPicker?.close(),
    renderEnlightenment: (farm, profile) =>
      enlightenmentPlanner.render(farm, profile),
  });
}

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

customPicker = bindLoadoutControls({ render, selectGoal, openRebuildPath });
bindInventoryControls();
bindFarmControls({
  applyFarm,
  showArtifactSet,
  selectInventoryTab,
  clearInventoryFilters,
  siteNav,
  openShiftBudget,
  openFuelPlanner,
  openGrowthPlanner,
  enlightenmentPlanner,
});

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
