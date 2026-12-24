import { mountArtifactGlow } from "../browser/artifact-glow.js";
import { $ } from "../ui/display.js";
import { validPlayerId } from "../domain/shared.js";
import { mountTooltipBounds } from "../browser/tooltip-bounds.js";
import { updateShipCountdowns } from "../ui/ship-flights.js";
import { contractsView } from "./contracts.js";
import { rocketsView } from "./rockets.js";
import { inventoryView, consumptionView } from "./inventory.js";
import { eggsView } from "./eggs.js";
const tool = location.pathname.split("/")[2] || "contracts";
const rockets = tool === "rockets";
$(tool).setAttribute("aria-current", "page");
$("title").textContent = {
  contracts: "Past contracts",
  rockets: "Rockets tracker",
  inventory: "Inventory visualizer",
  "eggs-laid": "Eggs laid",
  consumption: "Consumption sheet",
}[tool];
document.title = $("title").textContent + " · The Bock Stops Here";
mountTooltipBounds(document);
if (tool !== "eggs-laid") mountArtifactGlow(document.defaultView);
if (rockets)
  setInterval(() => {
    if ($("ship-flights")) updateShipCountdowns();
  }, 1000);

function stored(storage, key) {
  try {
    return globalThis[storage].getItem(key);
  } catch {
    return null;
  }
}

let current;
async function load(eid, preference) {
  if (!validPlayerId(eid)) {
    $("message").textContent = "Enter EI followed by 16 digits.";
    return;
  }
  $("message").textContent = "Loading farm…";
  $("load").hidden = $("account").hidden = true;
  $("report").replaceChildren();
  try {
    const communityContracts =
      ["contracts", "eggs-laid"].includes(tool) &&
      (preference ?? stored("localStorage", "egg-forge-community-eid") === eid);
    const res = await fetch("/api/profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ eid, tool, communityContracts }),
    });
    const data = await res.json();
    if (!res.ok) throw Error(data.error || "Could not load farm.");
    $("name").textContent = data.name || "Your farm";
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
    if (rockets) rocketsView(data);
    else if (tool === "inventory") inventoryView(data);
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
            communityContracts:
              communityContracts &&
              stored("localStorage", "egg-forge-community-eid") === eid,
          }),
        });
        if (!response.ok) throw Error();
        const { members } = await response.json();
        if (members?.length) rosters.set(key, members);
        return members;
      });
    }
    if (["contracts", "eggs-laid"].includes(tool)) {
      $("report").insertAdjacentHTML(
        "afterbegin",
        `<div class="connection"><label><input id="community" type="checkbox" ${communityContracts ? "checked" : ""}> Community tracker</label><small>${tool === "contracts" ? "Adds season PE, CXP, teamwork and older contracts." : "Adds archived deliveries."} Shares your Egg ID and co-op codes with the community tracker. Applies across Bock for this farm.</small></div>`,
      );
      $("community").onchange = () => {
        const enabled = $("community").checked;
        try {
          if (enabled) localStorage.setItem("egg-forge-community-eid", eid);
          else if (stored("localStorage", "egg-forge-community-eid") === eid)
            localStorage.removeItem("egg-forge-community-eid");
        } catch {}
        load(eid, enabled);
      };
    }
    current = eid;
    try {
      sessionStorage.setItem("bock-tools-eid", eid);
    } catch {
      /* Storage disabled */
    }
    $("account").hidden = false;
  } catch (error) {
    $("report").replaceChildren();
    $("message").textContent = error.message;
    $("load").hidden = false;
  }
}
$("refresh").onclick = () => load(current);
$("change").onclick = () => {
  $("account").hidden = true;
  $("load").hidden = false;
  $("report").replaceChildren();
  $("eid").value = "";
  $("eid").focus();
  try {
    sessionStorage.removeItem("bock-tools-eid");
  } catch {}
};
$("load").onsubmit = (e) => {
  e.preventDefault();
  load($("eid").value.trim().toUpperCase());
};
const saved =
  stored("sessionStorage", "bock-tools-eid") ||
  stored("localStorage", "egg-forge-eid");
if (tool === "consumption") {
  $("load").hidden = true;
  consumptionView();
} else if (saved) load(saved);
