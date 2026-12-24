import { mountArtifactGlow } from "../browser/artifact-glow.js";
import { $ } from "../ui/display.js";
import { validPlayerId } from "../domain/shared.js";
import { mountTooltipBounds } from "../browser/tooltip-bounds.js";
import { updateShipCountdowns } from "../ui/ship-flights.js";
import { profileView } from "./profile.js";
import { contractsView } from "./contracts.js";
import { rocketsView } from "./rockets.js";
import { inventoryView, consumptionView } from "./inventory.js";
import { eggsView } from "./eggs.js";
const tool = location.pathname.split("/")[2] || "contracts";
const rockets = tool === "rockets";
$(tool).setAttribute("aria-current", "page");
$("title").textContent = {
  profile: "Profile",
  contracts: "Past contracts",
  rockets: "Rockets tracker",
  inventory: "Inventory",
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
async function load(eid) {
  if (!validPlayerId(eid)) {
    $("message").textContent = "Enter EI followed by 16 digits.";
    return;
  }
  $("message").textContent = "Loading farm…";
  $("load").hidden = $("account").hidden = true;
  $("report").replaceChildren();
  try {
    const communityContracts =
      ["profile", "contracts", "eggs-laid"].includes(tool) &&
      stored("localStorage", "egg-forge-community-eid") === eid;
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
    else if (tool === "profile") profileView(data);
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
        const result = await response.json();
        if (result.members?.length) rosters.set(key, result);
        return result;
      });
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
