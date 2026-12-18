import {
  FUEL_SHIPS,
  planFuelTank,
  tankLaunchCounts,
  voyageSeconds,
} from "../domain/fuel-planner.js";
import { TANK_CAPACITIES } from "../domain/fuel-tank.js";
import { FARM_FACTS } from "../domain/farm.js";
import { isPov } from "../domain/shared.js";
import { displayNumber, esc } from "./display.js";
import { fuelAppearance } from "./fuel-tank.js";

const HUMILITY_EGG = 52;
const names = new Map(FARM_FACTS.eggs.map((e) => [e.id, e.name]));
const whole = (n) => n.toLocaleString("en-US");
function timeLabel(seconds) {
  const minutes = Math.round(seconds / 60);
  const days = Math.floor(minutes / 1440),
    hours = Math.floor((minutes % 1440) / 60),
    mins = minutes % 60;
  return [days && days + "d", hours && hours + "h", mins && mins + "m"]
    .filter(Boolean)
    .join(" ");
}
export function fuelPlanHtml(plan, activeEgg = null) {
  if (!plan)
    return '<p class="fuel-plan-message">Choose your tank size to calculate limits.</p>';
  const warning = plan.manualFill
    ? '<p class="fuel-plan-warning">The 1% slider steps don’t fit this split. Use the limits below and stop each fill at its target. Rounding may still leave the last mission short.</p>'
    : plan.roundingRisk
      ? '<p class="fuel-plan-warning">There isn’t room to buffer every fuel. Rounding may leave you short of the last mission.</p>'
      : "";
  if (!plan.unlimited && !plan.count)
    return '<div class="fuel-plan-message"><strong>This tank is too small for one mission.</strong><p>Choose a larger tank, a shorter voyage, or an egg you can fuel directly from your farm.</p></div>';
  const unusedFarm =
    activeEgg !== null && !plan.fuels.some((f) => f.fromFarm)
      ? `<p class="fuel-plan-note">${esc(names.get(activeEgg) || "This egg")} is not used by this mission, so all fuel comes from the tank.</p>`
      : "";
  return `<div class="fuel-plan-summary"><div><strong>${plan.unlimited ? "No tank needed" : whole(plan.count) + " " + (plan.count === 1 ? "mission" : "missions")}</strong><span>${plan.unlimited ? "Fuel every launch directly from your farm" : "from one tank fill"}</span></div>${plan.unlimited ? "" : `<div class="fuel-plan-space"><b>${esc(displayNumber(plan.total))} / ${esc(displayNumber(plan.capacity))}</b><span>reserved · ${esc(displayNumber(plan.free))} free</span></div>`}</div>
    ${warning}<div class="fuel-plan-rows"><div class="fuel-plan-columns"><span>Fuel</span><span>Set tank limit</span><span>Buffer included</span></div>${plan.fuels
      .map((f) => {
        const look = fuelAppearance(f.egg);
        return `<div class="fuel-plan-row" style="--fuel-color:${look.color}"><div class="fuel-plan-egg"><img src="${esc(look.icon)}" width="28" height="32" alt=""><div><b>${esc(names.get(f.egg))}</b><small>${esc(displayNumber(f.amount))} / mission</small></div></div><div class="fuel-plan-limit"><b>${f.fromFarm ? "0" : esc(displayNumber(f.limit))}</b><small>${f.fromFarm ? "Fuel from farm" : f.percent + "% of tank"}</small>${plan.manualFill && !f.fromFarm ? `<small class="fuel-plan-target">Fill target: ${whole(f.target)} eggs</small>` : ""}</div><span class="fuel-plan-buffer${!f.fromFarm && f.buffer === 0 ? " is-unbuffered" : ""}">${f.fromFarm ? "—" : f.buffer === 0 ? "No buffer" : "+" + esc(displayNumber(f.buffer))}</span></div>`;
      })
      .join("")}</div>
    ${plan.fuels.some((f) => f.fromFarm) ? `<p class="fuel-plan-note">Stay on ${esc(names.get(activeEgg))} and fuel it directly into each ship. Its tank limit can stay at 0.</p>` : ""}
    ${plan.unlimited ? "" : '<p class="fuel-plan-note">Limits use 1% slider steps, with extra fuel where space allows. Clear other stored egg types before filling.</p>'}${unusedFarm}`;
}

// Community suggestions for specific drops and fuel budgets.
const virtueVoyagePicks = {
  2: { short: "Gold meteorites" },
  3: { short: "Early materials" },
  5: { short: "Gold & geodes" },
  6: { short: "General materials" },
  7: { epic: "Compass & gusset" },
  9: { epic: "Metronomes & geodes" },
};

function tankLaunchTable(tank, virtue, directEgg) {
  if (directEgg == null) {
    if (!tank) return '<p class="fuel-plan-note">No saved fuel balance.</p>';
    if (!tank.fuels?.length) return '<p class="fuel-plan-note">Tank empty.</p>';
  }
  const ships = tankLaunchCounts(tank, virtue, directEgg);
  const cell = ({ id, count, direct }, picks) => {
    const tip = picks?.[id];
    const canFuel = count === Infinity || (tank && count > 0);
    const classes = [canFuel ? "" : "tank-zero", tip ? "tank-voyage-pick" : ""]
      .filter(Boolean)
      .join(" ");
    const quantity =
      count === Infinity ? "Farm only" : tank ? whole(count) : "—";
    const fuel =
      canFuel && direct
        ? `<small>${displayNumber(direct)} / launch</small>`
        : "";
    return `<td${classes ? ` class="${classes}"` : ""}>${quantity}${fuel}${tip ? `<span class="tank-voyage-tip">${esc(tip)}</span>` : ""}</td>`;
  };
  const caption =
    directEgg == null ? "Launches from saved fuel" : "Launches with farm fuel";
  return `<table class="tank-launch-table">
    <caption>${caption}</caption>
    <thead><tr><th scope="col">Ship</th>${ships[0].voyages.map((voyage) => `<th scope="col">${voyage.name}</th>`).join("")}</tr></thead>
    <tbody>${ships.map((ship) => `<tr><th scope="row">${esc(ship.name)}</th>${ship.voyages.map((voyage) => cell(voyage, virtue ? virtueVoyagePicks[ship.id] : null)).join("")}</tr>`).join("")}</tbody>
  </table>`;
}

export function mountFuelPlanner(dialog) {
  const find = (id) => dialog.querySelector("#" + id);
  const shipInput = find("fuel-plan-ship"),
    durationInput = find("fuel-plan-duration"),
    eggInput = find("fuel-plan-egg"),
    capacityInput = find("fuel-plan-capacity"),
    directInput = find("tank-direct-fuel");
  let virtue = false,
    ftl = 0,
    owner = null,
    tank = null,
    directEgg = null;
  const directChoices = new Map();
  const choices = new Map();
  shipInput.innerHTML = FUEL_SHIPS.map(
    (s) => `<option value="${s.id}">${esc(s.name)}</option>`,
  ).join("");
  capacityInput.innerHTML =
    '<option value="">Choose tank size</option>' +
    TANK_CAPACITIES.map(
      (n) => `<option value="${n}">${esc(displayNumber(n))} eggs</option>`,
    ).join("");
  function durations(selected = durationInput.value || "epic") {
    const ship = Number(shipInput.value);
    durationInput.innerHTML = FUEL_SHIPS.find((s) => s.id === ship)
      .durations.map(
        (d) =>
          `<option value="${d.id}">${d.name} · ${timeLabel(voyageSeconds(ship, d.id, ftl))}</option>`,
      )
      .join("");
    durationInput.value = selected;
  }
  function render() {
    const activeEgg = eggInput.value === "" ? null : Number(eggInput.value);
    const input = {
      capacity: Number(capacityInput.value),
      ship: Number(shipInput.value),
      duration: durationInput.value,
      activeEgg,
      virtue,
    };
    find("fuel-plan-result").innerHTML = fuelPlanHtml(
      planFuelTank(input),
      activeEgg,
    );
    choices.set(virtue, {
      ship: input.ship,
      duration: input.duration,
      capacity: input.capacity,
    });
  }
  function renderLaunches() {
    find("tank-launches").innerHTML = tankLaunchTable(
      tank,
      virtue,
      directInput.checked ? directEgg : null,
    );
  }
  dialog.addEventListener("change", (event) => {
    if (event.target === directInput) {
      directChoices.set(directEgg, directInput.checked);
      renderLaunches();
      return;
    }
    if (event.target === shipInput) durations();
    render();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target.closest("[data-close-fuel-planner]")) dialog.close();
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        dialog.close();
    }
  });
  return (profile, farm) => {
    if (owner !== profile) {
      choices.clear();
      owner = profile;
    }
    virtue = isPov(farm);
    ftl =
      Number(profile.epic?.find((r) => r.id === "afx_mission_time")?.level) ||
      0;
    const saved = choices.get(virtue);
    shipInput.value = String(saved?.ship ?? 10);
    durations(saved?.duration || "epic");
    eggInput.innerHTML =
      '<option value="">None · store every fuel</option>' +
      FARM_FACTS.eggs
        .filter((e) => (virtue ? e.id >= 50 && e.id <= 54 : e.id < 50))
        .map((e) => `<option value="${e.id}">${esc(e.name)}</option>`)
        .join("");
    const farmEgg =
      !farm?.snapshotOnly && names.has(farm?.eggId) ? farm.eggId : null;
    directEgg = virtue ? HUMILITY_EGG : farmEgg;
    eggInput.value = directEgg == null ? "" : String(directEgg);
    tank = profile.fuelTanks?.[virtue ? "virtue" : "normal"];
    find("tank-direct-setting").hidden = directEgg == null;
    find("tank-direct-label").textContent =
      directEgg == null ? "" : "Fuel " + names.get(directEgg) + " from farm";
    directInput.checked =
      directEgg != null && (directChoices.get(directEgg) ?? virtue);
    find("fuel-plan-context").textContent = virtue
      ? "Virtue fuel"
      : "Home fuel";
    renderLaunches();
    capacityInput.value = String(tank?.capacity ?? saved?.capacity ?? "");
    render();
    dialog.showModal();
  };
}
