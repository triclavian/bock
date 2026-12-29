import { mountArtifactGlow } from "../browser/artifact-glow.js";
import { $ } from "../ui/display.js";
import { validPlayerId } from "../domain/shared.js";
import { mountTooltipBounds } from "../browser/tooltip-bounds.js";
import { mountTooltipHumor } from "../ui/tooltip-humor.js";
import { mountSiteNav } from "../ui/site-nav.js";
import {
  TOOLS_EID_KEY,
  activateSavedAccount,
  loadFarmButtonLabel,
  mountAccountSwitcher,
  normalizePlayerId,
  resolveToolsStartupEid,
  updateSavedAccountName,
} from "../ui/saved-accounts.js";
import { mountCommunityStats } from "../ui/community-stats.js";
import { updateShipCountdowns } from "../ui/ship-flights.js";
import { rememberAcre } from "./wasmegg.js";
import { profileView } from "./profile.js";
import { contractsView } from "./contracts.js";
import { rocketsView } from "./rockets.js";
import { craftingView } from "./crafting.js";
import { inventoryView, consumptionView } from "./inventory.js";
import { eggsView } from "./eggs.js";
import { linksView } from "./links.js";
const tool = location.pathname.split("/")[2] || "contracts";
const rockets = tool === "rockets";
const isStaticTool = tool === "consumption" || tool === "links";
$(tool)?.setAttribute("aria-current", "page");
document
  .querySelector(`[data-drawer-tool="${tool}"]`)
  ?.setAttribute("aria-current", "page");
$("title").textContent = {
  profile: "Profile",
  contracts: "Past contracts",
  rockets: "Rockets tracker",
  inventory: "Inventory",
  crafting: "Crafting planner",
  "eggs-laid": "Eggs laid",
  consumption: "Consumption sheet",
  links: "Links",
}[tool];
document.title = $("title").textContent + " · The Bock Stops Here";
mountTooltipHumor(document);
mountTooltipBounds(document);
let accountSwitcher;
const siteNav = mountSiteNav({
  onOpenDrawer: () => accountSwitcher?.close(),
  onOpenSettings: () => {
    accountSwitcher?.close();
    accountSwitcher?.render();
  },
});
mountCommunityStats();
if (tool !== "eggs-laid" && tool !== "links")
  mountArtifactGlow(document.defaultView);
if (rockets)
  setInterval(() => {
    if ($("ship-flights")) updateShipCountdowns();
  }, 1000);

let current;
let researchPlan;
let loading = false;

const loadSubmit = $("load")?.querySelector("button.primary");

function syncLoadButton() {
  if (loadSubmit) loadSubmit.textContent = loadFarmButtonLabel($("eid")?.value);
}

function syncAccountUi(farmName) {
  const connected = !isStaticTool && !!farmName;
  $("profile-pill")?.classList.toggle("is-connected", connected);
  $("name").textContent = farmName || "Connect ID";
  if ($("settings-farm-name"))
    $("settings-farm-name").textContent = isStaticTool
      ? "Not needed for this page"
      : farmName || "Not connected";
  if ($("change")) {
    $("change").hidden = isStaticTool;
    $("change").textContent = connected ? "+ Add Egg ID" : "Connect ID";
  }
  syncLoadButton();
}

async function load(eid, { manual = false } = {}) {
  if (isStaticTool) return;
  if (loading) return;
  eid = normalizePlayerId(eid);
  if (!validPlayerId(eid)) {
    $("message").textContent = "Enter EI followed by 16 digits.";
    return;
  }
  loading = true;
  $("message").textContent =
    current === eid ? "Refreshing farm…" : "Loading farm…";
  $("load").hidden = true;
  $("refresh").disabled = $("change").disabled = true;
  $("report").setAttribute("aria-busy", "true");
  $("report").inert = true;
  try {
    const res = await fetch("/api/profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ eid, tool }),
    });
    const data = await res.json().catch(() => null);
    if (!data) throw Error("Could not load farm. Please retry.");
    if (!res.ok) throw Error(data.error || "Could not load farm.");
    $("report").inert = false;
    if (current && current !== eid) researchPlan = undefined;
    const realName = data.name || "";
    const farmName = realName || "Your farm";
    $("snapshot").textContent = data.savedAt
      ? "Saved " +
        new Date(data.savedAt * 1000).toLocaleString(undefined, {
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })
      : "";
    $("message").textContent = "";
    if (rockets)
      rocketsView(
        data,
        async ({ missionIndex, ship, type, startTimeDerived }) => {
          const mission = {
            missionIndex,
            ship,
            type,
            startTimeDerived,
            savedAt: data.savedAt,
          };
          const response = await fetch("/api/profile", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ eid, tool, mission }),
          });
          if (!response.ok) throw Error();
          return (await response.json()).loot;
        },
      );
    else if (tool === "profile") {
      const acre = await rememberAcre(data.progress.acre, eid);
      researchPlan = profileView(
        { ...data, progress: { ...data.progress, acre } },
        researchPlan,
      );
    } else if (tool === "inventory") inventoryView(data);
    else if (tool === "crafting") craftingView(data);
    else if (tool === "eggs-laid") eggsView(data);
    else {
      const rosters = new Map();
      contractsView(data, async (team) => {
        const key = JSON.stringify(team);
        if (rosters.has(key)) return rosters.get(key);
        const response = await fetch("/api/profile", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            eid,
            tool,
            team,
          }),
        });
        if (!response.ok) throw Error();
        const result = await response.json();
        if (result.members?.length) rosters.set(key, result);
        return result;
      });
    }
    $("account").hidden = false;
    // The report is inserted after the browser's initial fragment navigation.
    if (
      !current &&
      (location.hash === "#epic-research" || location.hash === "#mission-log")
    )
      $(location.hash.slice(1))?.scrollIntoView();
    current = eid;
    if (manual) {
      activateSavedAccount(eid, realName);
    } else {
      try {
        sessionStorage.setItem(TOOLS_EID_KEY, eid);
      } catch {
        /* Storage disabled */
      }
      updateSavedAccountName(eid, realName);
    }
    syncAccountUi(farmName);
    accountSwitcher?.render();
    if (manual && $("settings-dialog")?.open) $("settings-dialog").close();
  } catch (error) {
    $("message").textContent =
      (current ? "Showing previous save. " : "") +
      (error instanceof TypeError
        ? "Could not load farm. Please retry."
        : error.message);
    $("load").hidden = !!current;
    if (!current) $("eid").value = eid;
  } finally {
    loading = false;
    $("refresh").disabled = $("change").disabled = false;
    $("report").removeAttribute("aria-busy");
    $("report").inert = false;
  }
}

function switchFarm() {
  if (isStaticTool) return;
  current = null;
  researchPlan = undefined;
  $("message").textContent = "";
  $("account").hidden = true;
  $("load").hidden = false;
  $("report").replaceChildren();
  $("eid").value = "";
  syncAccountUi(null);
  accountSwitcher?.render();
  if ($("settings-dialog")?.open) $("settings-dialog").close();
  $("eid").focus();
  try {
    sessionStorage.setItem(TOOLS_EID_KEY, "");
  } catch {}
}

accountSwitcher = mountAccountSwitcher({
  trigger: $("connect-toggle"),
  menu: $("profile-menu"),
  lists: [$("saved-accounts"), $("load-saved-accounts")],
  getCurrentEid: () => current,
  isDisabled: () => isStaticTool,
  onOpenMenu: () => siteNav.closeTools(),
  onSelect: (eid) => {
    if (eid === current) {
      if ($("settings-dialog")?.open) $("settings-dialog").close();
      return;
    }
    void load(eid, { manual: true });
  },
  onAdd: switchFarm,
  onRemove: syncLoadButton,
});

$("eid")?.addEventListener("input", syncLoadButton);

$("refresh").onclick = () => {
  if (current) load(current);
};
$("change").onclick = switchFarm;
if ($("connect-toggle")) {
  $("connect-toggle").onclick = () => {
    if (isStaticTool) {
      siteNav.openSettings();
      return;
    }
    if (accountSwitcher.toggle()) return;
    if (current) siteNav.openSettings();
    else {
      $("load").hidden = false;
      $("eid").focus();
    }
  };
}
$("load").onsubmit = (e) => {
  e.preventDefault();
  load($("eid").value, { manual: true });
};
syncAccountUi(null);
const saved = resolveToolsStartupEid();
if (tool === "consumption") {
  $("load").hidden = true;
  consumptionView();
} else if (tool === "links") {
  $("load").hidden = true;
  linksView();
} else {
  if (saved) load(saved);
  // Back/Forward may restore a document from before a farm switch.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    const selected = resolveToolsStartupEid() ?? "";
    if (selected !== (current ?? "")) location.reload();
  });
}
