import { FARM_FACTS } from "../domain/farm.js";
import { effectOf } from "../domain/effects.js";
import { bonusPercent, displayNumber, esc } from "./display.js";

const valid = (n) => Number.isFinite(n) && n >= 0;
const row = (label, value) =>
  `<div class="craft-tip-row"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
const amount = (label, n, unit = "") =>
  valid(n) ? row(label, displayNumber(n) + unit) : "";
const bonus = (label, n) =>
  Number.isFinite(n) && Math.abs(n - 1) > 1e-9
    ? row(label, bonusPercent(n))
    : "";

function memberRateDetails(member, items, farm, kind, rates) {
  const details = member.rateDetails;
  const title = { lay: "Laying", ship: "Shipping", delivered: "Rate" }[kind];
  const rate =
    kind === "lay"
      ? rates.production
      : kind === "ship"
        ? rates.shipping
        : member.rate * 3600;
  let body = "";
  if (kind === "delivered") {
    body += amount("Laying / h", rates.production);
    body += amount("Shipping / h", rates.shipping);
    body +=
      '<span class="member-rate-limit">Delivery rate: the lower of laying and shipping.</span>';
  } else if (kind === "lay") {
    body += amount("Chickens", member.population);
    body += amount("Hab capacity", member.capacity);
    body += valid(member.ihr)
      ? amount("IHR / hab / min", member.ihr * 60)
      : row("IHR / hab / min", "—");
    if (valid(member.population) && member.capacity > 0)
      body += row(
        "Habs full",
        displayNumber((100 * member.population) / member.capacity) + "%",
      );
    body += amount("Eggs / hen / min", member.lay * 60);
    if (valid(member.lay) && valid(member.capacity))
      body += amount(
        "Laying at full habs / h",
        member.lay * member.capacity * 3600,
      );
  } else {
    if (Array.isArray(details?.vehicles)) {
      const vehicles = details.vehicles.filter(
        (id) =>
          Number.isInteger(id) && id >= 0 && id < FARM_FACTS.vehicles.length,
      );
      const trains = details.vehicles.reduce(
        (n, id, i) =>
          n + (id === 11 ? Math.max(1, details.trains?.[i] || 1) : 0),
        0,
      );
      body += amount("Vehicles", vehicles.length);
      if (trains) body += amount("Hyperloop cars", trains);
    }
    if (rates.production !== null && rates.shipping !== null) {
      if (rates.shipping > 0)
        body += row(
          "Shipping used",
          displayNumber(
            (100 * Math.min(rates.production, rates.shipping)) / rates.shipping,
          ) + "%",
        );
      body +=
        rates.production > rates.shipping
          ? amount("Unshipped / h", rates.production - rates.shipping)
          : amount("Spare capacity / h", rates.shipping - rates.production);
    }
  }
  if (kind !== "delivered") {
    let bonuses = "";
    if (details?.research) {
      const levels = new Map(details.research.map((r) => [r.id, r.level]));
      const mult = (rows) =>
        rows.reduce(
          (n, r) => n * (1 + Math.max(0, levels.get(r.id) || 0) * r.perLevel),
          1,
        );
      if (kind === "lay") bonuses += bonus("Research", mult(FARM_FACTS.laying));
      else if (details.vehicles?.length) {
        let base = 0,
          researched = 0;
        for (const [i, id] of details.vehicles.entries()) {
          if (!Number.isInteger(id) || !valid(FARM_FACTS.vehicles[id]))
            continue;
          const capacity =
            FARM_FACTS.vehicles[id] *
            (id === 11 ? Math.max(1, details.trains?.[i] || 1) : 1);
          base += capacity;
          researched +=
            capacity *
            mult(
              FARM_FACTS.shipping.filter(
                (r) =>
                  (!r.hoverOnly || id >= 9) && (!r.hyperloopOnly || id === 11),
              ),
            );
        }
        body += amount("Base fleet / h", base * 60);
        if (base > 0) bonuses += bonus("Fleet research", researched / base);
      }
    }
    const dimension = kind === "lay" ? "lay" : "ship";
    let stones = 1;
    for (const a of items || []) {
      if (!a) continue;
      if (effectOf(a)?.dimension === dimension)
        bonuses += bonus(a.family, 1 + a.delta);
      for (const s of a.stones)
        if (effectOf(s)?.dimension === dimension) stones *= 1 + s.delta;
    }
    bonuses += bonus(
      kind === "lay" ? "Tachyon stones" : "Quantum stones",
      stones,
    );
    if (kind === "lay")
      bonuses += bonus("Teammate Deflectors", details?.teamLay);
    const dim = kind === "lay" ? 4 : 5;
    const modifier = (rows) =>
      (rows || []).reduce(
        (n, r) =>
          n *
          ((typeof r.dimension === "string"
            ? FARM_FACTS.dimensions[r.dimension]
            : r.dimension) === dim
            ? r.value
            : 1),
        1,
      );
    if (farm.rulesKnown !== false)
      bonuses += bonus("Contract rule", modifier(farm.modifiers));
    bonuses += bonus("Colleggtibles", modifier(details?.collectibles));
    if (bonuses) body += `<div class="member-rate-bonuses">${bonuses}</div>`;
  }
  const limit =
    rates.productionDelivered && rates.shippingDelivered
      ? "Laying matches shipping"
      : rates.productionDelivered
        ? "Laying limited"
        : rates.shippingDelivered
          ? "Shipping limited"
          : "";
  return `<span class="craft-tip-title">${title} / h</span><strong class="member-rate-total">${valid(rate) ? esc(displayNumber(rate)) : "—"}</strong>${body}${limit ? `<span class="member-rate-limit">${limit}</span>` : ""}`;
}

export { memberRateDetails };
