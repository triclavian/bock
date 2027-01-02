import { tankLaunchCounts } from "../domain/fuel-planner.js";
import { displayNumber, EGG_SUFFIXES, esc } from "./display.js";
import { eggIcon } from "./eggs.js";
// Stable across tanks and the fuel planner, even when an egg is missing.
const fuelColors = {
  1: "#b85940",
  2: "#13815f",
  3: "#c13a77",
  4: "#dd7630",
  5: "#5562bc",
  6: "#00a6ab",
  7: "#b354a4",
  8: "#8a703c",
  9: "#7848bc",
  10: "#5f9939",
  11: "#137fc9",
  12: "#b82d55",
  13: "#008879",
  14: "#ed9524",
  15: "#404761",
  16: "#ab54cc",
  17: "#168caa",
  18: "#ae493e",
  19: "#deab25",
  50: "#413960",
  51: "#b25532",
  52: "#138e80",
  53: "#e1ad13",
  54: "#2385dc",
};
function fuelAppearance(egg) {
  return {
    color: fuelColors[egg] || "#788395",
    icon: eggIcon(egg),
  };
}

const exact = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 20 });
function fuelAmount(amount, limit = null) {
  const label = displayNumber(amount);
  const [digits, suffix = ""] = label.split(" ");
  const mantissa = Number(digits.replaceAll(",", ""));
  const tier = EGG_SUFFIXES.indexOf(suffix);
  const rounded = tier >= 0 ? mantissa * 1000 ** tier : amount;
  const target =
    amount > 0 && limit > amount && rounded >= limit
      ? limit
      : Number.isInteger(mantissa) && rounded > amount
        ? rounded
        : null;
  return { label, target, shortfall: target === null ? null : target - amount };
}
function fuelTankHtml(tank, virtue = false) {
  if (!tank) return "";
  const domain = virtue ? "virtue" : "normal";
  const basis = Math.max(tank.capacity || 0, tank.total);
  const empty = Number.isFinite(tank.capacity)
    ? Math.max(0, tank.capacity - tank.total)
    : 0;
  const emptyCard =
    empty > 0
      ? `<div class="fuel-row fuel-empty" style="--fuel-color:#b9bfcc"><span class="fuel-empty-marker" aria-hidden="true"></span><div class="fuel-copy"><span class="fuel-name">Empty</span><span class="tank-amount" data-joke="fuelTank" tabindex="0" aria-describedby="tank-${domain}-empty">${esc(displayNumber(empty))}<span class="tank-tip" role="tooltip" id="tank-${domain}-empty"><span class="craft-tip-title">Empty space</span><b class="tank-exact">${exact(empty)}</b></span></span></div></div>`
      : "";
  const barLabel = `${displayNumber(tank.total)} stored${tank.capacity === null ? "" : " of " + displayNumber(tank.capacity)}${empty > 0 ? ", " + displayNumber(empty) + " empty" : ""}`;
  return `<section class="fuel-tank" aria-label="${virtue ? "PoV fuel tank" : "Fuel tank"}">
    <div class="fuel-tank-heading"><h3>${virtue ? "PoV fuel tank" : "Fuel tank"}</h3><div class="fuel-tank-actions"><span>${displayNumber(tank.total)}${tank.capacity === null ? "" : " / " + displayNumber(tank.capacity)}</span><button type="button" class="fuel-plan-open" data-open-fuel-planner aria-haspopup="dialog" aria-controls="fuel-planner-dialog">Explore tank</button></div></div>
    <div class="fuel-tank-bar" role="img" aria-label="${esc(barLabel)}">${tank.fuels.map((f) => `<span class="fuel-tank-segment" style="width:${basis > 0 ? (100 * f.amount) / basis : 0}%;--fuel-color:${fuelAppearance(f.egg).color}"></span>`).join("")}${empty > 0 ? `<span class="fuel-tank-space" style="width:${(100 * empty) / basis}%"></span>` : ""}</div>
    <div class="fuel-tank-fuels" style="--fuel-columns:${Math.min(5, Math.max(1, tank.fuels.length + (empty > 0 ? 1 : 0)))}">${
      tank.fuels
        .map((f) => {
          const value = fuelAmount(f.amount, f.limit);
          const id = `tank-${domain}-${f.egg}`;
          const look = fuelAppearance(f.egg);
          return `<div class="fuel-row" style="--fuel-color:${look.color}">${look.icon ? `<img class="fuel-egg" src="${look.icon}" width="28" height="32" alt="" loading="lazy">` : '<span class="fuel-egg-fallback" aria-hidden="true"></span>'}<div class="fuel-copy"><span class="fuel-name">${esc(f.name)}</span><span class="tank-amount${value.target === null ? "" : " is-short"}" data-joke="fuelTank" tabindex="0" aria-describedby="${id}">${value.target === null ? esc(value.label) : "Just under " + esc(displayNumber(value.target))}<span class="tank-tip" role="tooltip" id="${id}"><span class="craft-tip-title">${esc(f.name)}</span><span class="craft-tip-heading">Stored eggs</span><b class="tank-exact">${exact(f.amount)}</b>${value.shortfall === null ? "" : `<span class="tank-shortfall">${displayNumber(value.shortfall)} short of ${displayNumber(value.target)}</span>`}</span></span></div></div>`;
        })
        .join("") + emptyCard || '<span class="tank-empty">Empty</span>'
    }</div>
  </section>`;
}

export { fuelAmount, fuelTankHtml, fuelAppearance };

// Tank diversion happens before shipping. Choose only a real in-game step.
export function fuelHeadroom(stats) {
  if (!stats || stats.laying <= stats.shipping) return null;
  const excess = stats.laying - stats.shipping;
  const percent =
    [100, 90, 50, 10].find(
      (p) => stats.laying * (100 - p) >= stats.shipping * 100,
    ) || 0;
  return {
    excess: excess * 60,
    percent,
    rate: (stats.laying * 60 * percent) / 100,
  };
}
export function tankSummary(tank, stats, eggId) {
  const fuels = tank?.fuels || [];
  const balances = fuels
    .map(
      (f) =>
        `<span class="tank-chip" style="--fuel-color:${fuelAppearance(f.egg).color}">${esc(f.name)} <b>${displayNumber(f.amount)}</b></span>`,
    )
    .join("");
  const best = tankLaunchCounts(tank, true).findLast(
    (ship) => ship.voyages[0].count > 0,
  );
  const trips = best
    ? `<span>→ ${best.voyages[0].count.toLocaleString("en-US")} × Short ${esc(best.id === 5 ? "Corvette" : best.name)}</span>`
    : "";
  const headroom = fuelHeadroom(stats);
  const current = fuels.find((f) => f.egg === eggId);
  const full = tank?.capacity != null && tank.total >= tank.capacity;
  const capped = current?.limit != null && current.amount >= current.limit;
  const fuel = full
    ? "Tank full"
    : capped
      ? "Egg limit reached"
      : !headroom
        ? ""
        : !headroom.percent
          ? "No free setting"
          : `${headroom.percent}% free fuel${Math.abs(headroom.rate - headroom.excess) < 1e-8 ? "" : " · " + displayNumber(headroom.rate) + "/hr"}`;
  const pill = headroom
    ? `<span class="fuel-surplus">Excess laying ${displayNumber(headroom.excess)}/hr · ${fuel}</span>`
    : "";
  return `<b>Fuel tank</b> <span class="tank-line">${balances || (tank ? "Empty" : "No tank data")}${trips}${pill}</span>`;
}
