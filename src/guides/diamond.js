import farmFacts from "../data/farm-facts.json" with { type: "json" };

import { CATALOG, gearCode } from "../domain/catalog.js";
import { applyEffect } from "../domain/effects.js";
import {
  diamondHousing,
  enlightenmentRun,
  hatchMultiplier,
} from "../domain/enlightenment-run.js";
import { displayNumber } from "../ui/display.js";
import { parseEggNumber } from "../ui/parse-egg-number.js";

const pct = (factor) => Number(((factor - 1) * 100).toFixed(3));
export const maxColleggtibleIHR = pct(
  farmFacts.customEggs.reduce((product, egg) => {
    const best = egg.buffs.at(-1);
    return best?.dimension === 3 ? product * best.value : product;
  }, 1),
);

const gearFamilies = {
  light: 5,
  necklace: 6,
  totem: 0,
  cube: 23,
  chalice: 9,
};
const variants = Object.fromEntries(
  Object.entries(gearFamilies).map(([key, id]) => [
    key,
    CATALOG.filter((a) => a.id === id && (id === 5 || a.slots)),
  ]),
);
const gearChoice = (key, item, clarity) => {
  const tier = gearCode(item);
  return clarity === (key === "light" ? 1 : item.slots * 0.5)
    ? tier
    : tier + "@" + clarity;
};
export function gearOptions(key, state) {
  const list = [["none", "None"]];
  for (const item of variants[key]) {
    const tier = gearCode(item);
    const base = key === "light" ? 1 : item.slots * 0.5;
    const saved = state.savedGear?.[key];
    const choices =
      key === "chalice"
        ? Array.from({ length: item.slots * 2 }, (_, i) => (i + 1) * 0.5)
        : [base];
    if (saved?.code === tier && !choices.includes(saved.clarity))
      choices.push(saved.clarity);
    for (const clarity of choices) {
      const code = gearChoice(key, item, clarity);
      const label =
        key === "light"
          ? tier + " · " + (1 + item.delta) + "×"
          : tier + " · " + clarity * 100 + "%";
      list.push([code, label]);
    }
  }
  return list;
}
function gearFactor(key, code) {
  const [tier, scale] = code.split("@");
  const item = variants[key].find((a) => gearCode(a) === tier);
  if (!item) return 1;
  if (key === "light") return 1 + item.delta;
  const factors = { cost: 1, egg: 1, away: 1, hatch: 1 };
  applyEffect(factors, item, Number(scale ?? item.slots * 0.5));
  return Object.values(factors).reduce((a, b) => a * b, 1);
}
export function guideSetup(profile) {
  const { gear, buffs, active } = profile;
  const endGusset = gear.endGusset?.code.toLowerCase() ?? "none";
  const slots = gussets[endGusset][2];
  const strength = gear.endGusset?.clarity;
  const stones = gear.endGusset?.stones;
  const clarity =
    !slots ||
    (strength === slots * 0.5 && (!stones || stones.every((t) => t === "T3")))
      ? "T3"
      : strength === slots
        ? "T4"
        : strength === 1.5 && slots === 2
          ? "mixed"
          : "saved";
  const away =
    Object.keys(awayBonuses).find((k) => awayBonuses[k] === buffs[2]) ??
    "saved";
  const config = {
    endGusset,
    clarity,
    away,
    pegg: Math.max(0, peggBonuses.indexOf(buffs[6])),
    savedGear: gear,
    awayValue: buffs[2],
    hatchPct: pct(buffs[3]),
    // Backups may include new eggs before the next catalog refresh.
    hatchMax: Math.max(maxColleggtibleIHR, pct(buffs[3])),
    buffs,
    baseEB: displayNumber(profile.eb).replace(/ /g, ""),
    actualEB: profile.eb,
    te: profile.te,
    epicHatch: profile.epicHatch,
    calm: profile.calm,
    lifePct: profile.lifePct,
    contractors: profile.contractors ?? 10,
    lab: profile.lab,
    layingLevel: profile.layingLevel,
    population: active ? String(active.population) : "0",
    active,
    standard: profile.permit === "standard",
  };
  for (const key of Object.keys(gearFamilies)) {
    const item = gear[key];
    const variant = variants[key].find((a) => gearCode(a) === item?.code);
    config[key] = variant ? gearChoice(key, variant, item.clarity) : "none";
  }
  config.savedChoices = Object.fromEntries(
    Object.keys(gear).map((key) => [key, config[key]]),
  );
  config.savedChoices.clarity = clarity;
  return config;
}

function planNumber(value) {
  return /^(?:0+(?:\.0*)?|\.0+)$/.test(String(value).trim())
    ? 0
    : parseEggNumber(value);
}
export const planEB = (state) => state.actualEB ?? planNumber(state.baseEB);

export function plannedGear(state) {
  const { savedGear, savedChoices } = state;
  if (!savedChoices) return [];
  const used = ["endGusset", ...earningKeys(state), "cube"];
  if (state.advanced) used.push("chalice");
  return used
    .filter(
      (key) =>
        savedGear[key] &&
        state[key] === savedChoices[key] &&
        (key !== "endGusset" || state.clarity === savedChoices.clarity),
    )
    .map((key) => [key, savedGear[key]]);
}

function growthFactors(state) {
  return {
    te: Math.max(0, Number(state.te) || 0),
    epicHatch: Math.max(0, Math.min(20, Number(state.epicHatch) || 0)),
    calm: Math.max(0, Math.min(20, Number(state.calm) || 0)),
    hatchGear:
      gearFactor("chalice", state.chalice) *
      (1 + Math.max(0, Number(state.lifePct) || 0) / 100),
    hatchEggs: 1 + Math.max(0, Number(state.hatchPct) || 0) / 100,
    layingLevel: Math.max(0, Number(state.layingLevel) || 0),
  };
}

export function runEstimate(state, target) {
  const eb = planEB(state);
  const population = state.population === "" ? 0 : planNumber(state.population);
  if ((eb == null && state.baseEB !== "") || population == null) return null;
  const { income, cost } = runFactors(state);
  const { active } = state;
  const current = population === active?.population ? active : null;
  return enlightenmentRun({
    eb: eb ?? target * 1e21,
    earningGear: income,
    researchCost: cost,
    ...growthFactors(state),
    population,
    levels: current?.levels,
    cash: current?.cash,
  });
}
export const awayMultiplier = (state) =>
  awayBonuses[state.away] ?? state.awayValue;
function earningKeys(state) {
  const keys = ["light", "totem", "necklace"];
  if (!state.standard) return keys;
  return keys
    .sort((a, b) => gearFactor(b, state[b]) - gearFactor(a, state[a]))
    .slice(0, 2);
}
function runFactors(state) {
  const buffs = state.buffs || {};
  const earners = earningKeys(state);
  const factorFor = (key) =>
    earners.includes(key) ? gearFactor(key, state[key]) : 1;
  const light = factorFor("light"),
    necklace = factorFor("necklace"),
    totem = factorFor("totem");
  // Reserve one of the two Standard slots for the Chalice, then Gusset.
  const growthIncome =
    state.standard && gearFactor("chalice", state.chalice) > 1
      ? factorFor(earners[0])
      : light * necklace * totem;
  const cube = gearFactor("cube", state.cube);
  const discount = (level) =>
    1 - 0.05 * Math.max(0, Math.min(10, Number(level) || 0));
  const other = (buffs[1] || 1) * (buffs[4] || 1) * (state.standard ? 0.5 : 1);
  return {
    income: growthIncome * awayMultiplier(state) * other,
    cost: 0.3 * discount(state.lab) * cube * (buffs[9] || 1),
    habCost: discount(state.contractors ?? 10) * (buffs[8] || 1),
    finishIncome:
      (state.standard ? factorFor(earners[0]) : growthIncome) *
      awayMultiplier(state) *
      other,
  };
}

export const gussets = {
  t4l: ["T4L", 0.25, 3],
  t4e: ["T4E", 0.22, 2],
  t2e: ["T2E", 0.12, 2],
  t3r: ["T3R", 0.16, 1],
  none: ["None", 0, 0],
};

const egg = (id) => farmFacts.customEggs.find((e) => e.id === id).buffs;
export const peggBonuses = [1, ...egg("pegg").map((b) => b.value)];
const chocolate = egg("chocolate").at(-1).value;
const wood = egg("wood").at(-1).value;
const awayBonuses = { none: 1, wood, chocolate, both: chocolate * wood };

export const diamondDefaults = {
  advanced: false,
  light: "T4",
  chalice: "T4E",
  baseEB: "",
  actualEB: null,
  te: 0,
  lifePct: 0,
  hatchPct: 0,
  epicHatch: 20,
  calm: 20,
  lab: 10,
  layingLevel: 20,
  population: "0",
  endGusset: "t4e",
  clarity: "T3",
  pegg: 0,
  away: "none",
  necklace: "T4E",
  totem: "T4E",
  cube: "T4E",
};

// Use the current Friday for a connected farm and a Friday start for
// the repeatable, fresh-farm benchmark. Dates are approximated by UTC day.
export function diamondEstimate(state, now = new Date()) {
  const { endGusset, clarity, pegg } = state;
  const [, bonus, slots] = gussets[endGusset];
  const effect =
    clarity === "saved"
      ? state.savedGear.endGusset.clarity
      : clarity === "mixed" && slots === 2
        ? 1.5
        : slots * (clarity === "T4" ? 1 : 0.5);
  const capacity = 7.56 * (1 + effect * bonus) * peggBonuses[pegg];
  const wd = Math.max(0, Math.ceil((10 / capacity - 1) / 0.02));
  // Keep both Standard slots earning until the Gusset replaces the weaker
  // earner. The separate growth projection can still use the Chalice.
  const housing = state.standard ? { ...state, chalice: "none" } : state;
  const { income, finishIncome, cost, habCost } = runFactors(housing);
  const growth = growthFactors(housing);
  const rate = hatchMultiplier(growth);
  const active =
    state.active && planNumber(state.population) === state.active.population
      ? state.active
      : null;
  const saved = active
    ? {
        ...active,
        saleMinutes:
          ((5 - now.getUTCDay() + 7) % 7) * 1440 -
          now.getUTCHours() * 60 -
          now.getUTCMinutes(),
      }
    : null;
  const { target, delay, milestones } = diamondHousing(
    {
      bare: 7.56e9 * peggBonuses[pegg],
      gusset: 1 + effect * bonus,
      wd,
      growthRate: rate,
      finishRate: rate / gearFactor("chalice", housing.chalice),
      earningGear: income,
      finishFactor: finishIncome / income,
      researchCost: cost,
      habCost,
      layingLevel: growth.layingLevel,
    },
    planEB(state),
    saved,
  );
  return {
    wd,
    capacity,
    eb: target / 1e21,
    delay,
    milestones,
    fromSave: !!active,
  };
}

export function purchaseLabel(step) {
  if (step.kind === "universes")
    return step.count === 1 ? "Chicken Universe" : "Chicken Universes";
  return step.kind === "wd" ? "Wormhole Dampening" : "Multiversal Layering";
}

export function nextPurchase(step) {
  if (!step) return "";
  if (step.kind === "universes")
    return `Build ${step.count}${step.count === 4 ? "" : " more"} ${purchaseLabel(step)}`;
  const cost = displayNumber(step.firstCost).replace(/ /g, "");
  return `${purchaseLabel(step)} ${step.start} · $${cost} on Friday`;
}

export function housingDelay(minutes) {
  if (minutes == null) return "";
  if (minutes === 0) return "No housing delay expected";
  if (minutes > 36500 * 1440) return "Housing delay over 100 years";
  return (
    "Housing delay ~" +
    (minutes < 1440
      ? Math.max(1, Math.round(minutes / 60)) + " h"
      : Number((minutes / 1440).toFixed(1)) + " d")
  );
}

// Keep the displayed estimate to two significant digits before selecting a suffix.
export function formatDiamondEB(eb) {
  if (eb >= 1e9 || eb < 0.001)
    return (
      displayNumber(Number((eb * 1e21).toPrecision(2))).replace(/ /g, "") + "%"
    );
  const units = ["Q", "s", "S", "o"];
  let value = Number((eb * 1000).toPrecision(2));
  let i = 0;
  while (value >= 1000 && i < units.length - 1) {
    value /= 1000;
    i++;
  }
  return value + units[i] + "%";
}
