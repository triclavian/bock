import { $, esc, displayNumber } from "../ui/display.js";
import { assetUrl } from "../ui/asset-url.js";
import { catalog } from "../ui/inventory-export.js";
import { ProgressData } from "../domain/progress-data.js";
import { RARITIES, gearCode } from "../domain/catalog.js";
import { orderedBoosts } from "../domain/boosts.js";
import { researchSpent } from "../domain/epic-research.js";
import { TANK_CAPACITIES } from "../domain/fuel-tank.js";
import {
  realWorldEggStats,
  realWorldGoldStats,
  realWorldFlockStats,
} from "../domain/fun-stats.js";
import { fuelAppearance } from "../ui/fuel-tank.js";
import yields from "../data/consumption-facts.json" with { type: "json" };
import { metric, number } from "./grid.js";
import { eggName, flightTime, timestamp, showDetails } from "./details.js";
import { reward, rewardIcon } from "./contract-details.js";
import { icon } from "./inventory.js";
import { mountResearch } from "./epic-research.js";
import { mountTrophies } from "./wasmegg.js";
import { eggIcon } from "../ui/eggs.js";

const art = (file) =>
  `<img alt="" width="24" height="24" src="${assetUrl("/assets/" + file + ".png")}">`;
const link = (title, path) =>
  `<a class="inventory-link" href="/tools/${path}">${title} ›</a>`;
const luckLink = (label = "Legendary luck ›") =>
  `<a class="inventory-link" href="/guides/legendary-luck">${label}</a>`;
const bar = (title, extra = "") =>
  `<div class="bar"><h2>${title}</h2>${extra}</div>`;
const row = (label, value, sub = "") =>
  `<div><dt>${esc(label)}</dt><dd>${esc(typeof value === "number" ? number(value) : (value ?? "—"))}${sub ? `<small class="fun-sub">${esc(sub)}</small>` : ""}</dd></div>`;
const stats = (entries) =>
  `<dl>${Object.entries(entries)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) =>
      v && typeof v === "object" && "value" in v
        ? row(k, v.value, v.sub)
        : row(k, v),
    )
    .join("")}</dl>`;
const panel = (title, entries, extra = "", body = "") =>
  `<section>${bar(title, extra)}${stats(entries)}${body}</section>`;
const sum = (array, fn) => array.reduce((n, x) => n + fn(x), 0);

const LIGHT_YEAR_M = 9.4607304725808e15;
const formatMass = (kg) =>
  kg >= 1000 ? displayNumber(kg / 1000) + " t" : displayNumber(kg) + " kg";
const formatLength = (m) =>
  m >= LIGHT_YEAR_M * 0.1
    ? displayNumber(m / LIGHT_YEAR_M) + " ly"
    : m >= 1000
      ? displayNumber(m / 1000) + " km"
      : displayNumber(m) + " m";
const formatRatio = (comp) =>
  comp ? `${displayNumber(comp.ratio)}× ${comp.label}` : "";

function showCrafts(c) {
  const details = c.rows
    .map(({ key, count, cost }) => {
      const a = catalog.get(key);
      return `<div class="craft-row"><span>${a ? icon(a, 30) : ""}${esc(a ? gearCode(a) + " " + a.name : key)}</span><b>${number(count)}</b><span>${number(cost)}</span></div>`;
    })
    .join("");
  showDetails(
    "Crafts by item",
    number(c.total) + " crafts · GE before sale discounts",
    `<div class="craft-row columns"><span>Item</span><span>Crafts</span><span>Full price GE</span></div>${details}`,
  );
}
function crafting(c) {
  const top = c.rows
    .slice(0, 5)
    .map(({ key, count }) => {
      const a = catalog.get(key);
      return a
        ? `<span title="${esc(gearCode(a) + " " + a.name)}" aria-label="${esc(gearCode(a) + " " + a.name + " × " + count)}">${icon(a, 32)}${number(count)}</span>`
        : "";
    })
    .join("");
  return `<section class="craft-card">${bar("Crafting", c.level ? `<b>Level ${c.level}</b>` : "")}
    <div class="xp"><strong>${number(c.xp)} XP</strong>${c.next ? `<span>${number(c.next - c.xp)} to level ${c.level + 1}</span><progress max="${c.next - c.start}" value="${c.xp - c.start}" aria-label="Crafting level progress"></progress>` : c.level ? "Max level" : ""}</div>
    ${stats({ "Rarity multiplier": c.mult ? c.mult + "×" : null, "Lifetime crafts": c.total, "Crafting GE at full price": c.cost })}
    ${top ? `<button id="all-crafts" aria-haspopup="dialog"><span>Most crafted</span><b>All ${c.rows.length} tiers ›</b><span class="top-crafts">${top}</span></button>` : ""}
    <div class="card-link">${luckLink()}</div></section>`;
}

function inventory(items, score) {
  const columns = ["Home", "Virtue"].map((farm) => {
    const held = items.filter((x) => x.farm === farm);
    if (!held.length) return null;
    const count = (fn) =>
      sum(held, (x) => (fn(catalog.get(x.key)) ? x.quantity : 0));
    let ge = 0,
      piggy = 0;
    for (const { key, quantity } of held) {
      const base = yields[key.replace(/:\d+$/, ":0")]?.full;
      ge += quantity * ((yields[key]?.demote ?? 0) + (base?.[2] ?? 0));
      piggy += quantity * (base?.[6] ?? 0);
    }
    return [
      count((a) => a?.kind === "Artifact"),
      ...[3, 2, 1].map((i) => count((a) => a?.rarity === i)),
      count((a) => a?.kind === "Stone"),
      sum(held, (x) => x.sockets * x.quantity),
      count((a) => a?.kind === "Fragment" || a?.kind === "Material"),
      displayNumber(ge),
      displayNumber(piggy),
    ];
  });
  return `<section>${bar("Inventory", link("All items", "inventory"))}
    <div class="stock-line columns"><span>${score != null ? "Score " + number(Math.floor(score)) : ""}</span><span>Home</span><span>Virtue</span></div>
    ${["Artifacts", RARITIES[3], RARITIES[2], RARITIES[1], "Loose stones", "Slotted stones", "Materials & fragments", "Est. GE from consuming", "Est. piggy fill"].map((label, i) => `<div class="stock-line"><span class="${i > 0 && i < 4 ? label : ""}">${label}</span>${columns.map((col) => `<b>${number(col?.[i])}</b>`).join("")}</div>`).join("")}</section>`;
}

function tankTierBar(level) {
  if (level == null) return "";
  const max = TANK_CAPACITIES.length - 1;
  const segments = TANK_CAPACITIES.map((cap, i) => {
    const filled = i <= level;
    const label = displayNumber(cap).replace(" ", "");
    return `<span class="tank-tier${filled ? " filled" : ""}${level === max && filled ? " maxed" : ""}" title="Level ${i}: ${esc(displayNumber(cap))}">${esc(label)}</span>`;
  }).join("");
  return `<div class="tank-level"><div><b>Fuel tank · Level ${level} / ${max}</b><span>${displayNumber(TANK_CAPACITIES[level])}</span></div>
    <div class="tank-tiers" role="img" aria-label="Fuel tank level ${level} of ${max}, ${esc(displayNumber(TANK_CAPACITIES[level]))} capacity">${segments}</div></div>`;
}

function tanks(rockets, savedAt) {
  const tankLevel =
    rockets.tanks.normal?.level ?? rockets.tanks.virtue?.level ?? null;
  const fuel = Object.entries(rockets.tanks)
    .map(([key, t]) => {
      if (!t) return "";
      const basis = Math.max(t.capacity || 0, t.total);
      const empty = t.capacity != null ? Math.max(0, t.capacity - t.total) : 0;
      const barHtml =
        basis > 0
          ? `<div class="tank-bar" role="img" aria-label="${key === "normal" ? "Home" : "Virtue"} tank ${esc(displayNumber(t.total))}${t.capacity ? " of " + esc(displayNumber(t.capacity)) : ""}">${t.fuels
              .map(
                (f) =>
                  `<span class="fuel-tank-segment" style="width:${(100 * f.amount) / basis}%;--fuel-color:${fuelAppearance(f.egg).color}"></span>`,
              )
              .join(
                "",
              )}${empty > 0 ? `<span class="fuel-tank-space" style="width:${(100 * empty) / basis}%"></span>` : ""}</div>`
          : "";
      const chips = t.fuels
        .map((f) => {
          const url = eggIcon(f.egg);
          const color = fuelAppearance(f.egg).color;
          return `<span title="${esc(f.name)}"><i class="tank-dot" style="--fuel-color:${color}" aria-hidden="true"></i>${url ? `<img width="22" height="22" alt="${esc(f.name)}" src="${esc(url)}">` : ""}${displayNumber(f.amount)}</span>`;
        })
        .join("");
      return `<div class="tank-level"><div><b>${key === "normal" ? "Home" : "Virtue"} fuel</b><span>${displayNumber(t.total)}${t.capacity != null ? " / " + displayNumber(t.capacity) : ""}</span></div>${barHtml}${chips}</div>`;
    })
    .join("");
  return panel(
    "Ships & fuel",
    {
      "Home launches": rockets.counts[0],
      "Virtue launches": rockets.counts[1],
      "Completed flights": rockets.completed,
      "Total flight time":
        rockets.flightSeconds != null
          ? flightTime(rockets.flightSeconds)
          : undefined,
      "Returned slots": rockets.slots,
      "Launch points": rockets.points,
      "Ship stars": rockets.stars + " / " + rockets.max,
      "First launch": timestamp(rockets.first) ?? undefined,
      "Days since first launch":
        rockets.first && savedAt
          ? Math.floor((savedAt - rockets.first) / 86400)
          : undefined,
    },
    link("Missions", "rockets"),
    tankTierBar(tankLevel) + fuel,
  );
}

function prophecyPanel(c) {
  const balance =
    c.total != null && c.calendar != null && c.trophies != null
      ? c.total - c.calendar - c.trophies - c.awarded - c.contractPE
      : null;
  const sources = [
    ["Contract goals", c.contractPE, "egg_of_prophecy"],
    ["Seasons", c.seasonEvidence ? c.awarded : null, "icon_afx_chest_3"],
    ["Trophies", c.trophies, "icon_trophy_diamond"],
    ["Daily gifts", c.calendar, "icon_golden_egg"],
  ];
  if (balance)
    sources.push([
      balance < 0
        ? "Overcount"
        : c.seasonEvidence
          ? "Unattributed"
          : "Source unknown",
      Math.abs(balance),
    ]);
  const paid = c.seasonAwards
    .map(
      (s) =>
        `<a href="/tools/contracts?season=${encodeURIComponent(s.id)}">${esc(s.name)} · ${number(s.count)} PE</a>`,
    )
    .join("");
  return `<section class="source-panel">${bar("Prophecy Egg sources")}
    <div class="source-list">${sources.map(([label, n, img]) => `<div>${img ? art(img) : ""}<span><small>${label}</small><b>${number(n)}</b></span></div>`).join("")}</div>
    ${paid ? `<div class="season-links"><span>Season awards</span>${paid}</div>` : !c.seasonEvidence ? `<p class="note">Season records unavailable. Unmatched PE may include season rewards.</p>` : ""}
  </section>`;
}

function realWorldCard(p, g) {
  const eggStats = realWorldEggStats(p.laid);
  const flock = realWorldFlockStats(p.peak);
  const goldOwned = realWorldGoldStats(g.ge);
  const goldSpent = realWorldGoldStats(g.spent);
  if (!eggStats && !flock && !goldOwned && !goldSpent) return "";
  const entries = {};
  if (eggStats) {
    entries["Eggs laid mass"] = {
      value: formatMass(eggStats.massKg),
      sub: formatRatio(eggStats.massComparison),
    };
    entries["Eggs end-to-end"] = {
      value: formatLength(eggStats.lengthM),
      sub: formatRatio(eggStats.lengthComparison),
    };
    if (eggStats.worldYears >= 0.01)
      entries["World egg supply"] = displayNumber(eggStats.worldYears) + " yr";
  }
  if (flock && flock.humanRatio >= 0.1) {
    entries["Peak flock"] = {
      value: displayNumber(flock.chickens),
      sub: displayNumber(flock.humanRatio) + "× humanity",
    };
  }
  if (goldOwned) {
    entries["Solid gold GE owned"] = {
      value: "$" + displayNumber(goldOwned.usd),
      sub: formatMass(goldOwned.massKg),
    };
  }
  if (goldSpent) {
    const spentSub =
      goldSpent.minedFraction >= 0.0001 && goldSpent.minedFraction < 1
        ? displayNumber(goldSpent.minedFraction * 100) + "% of all gold mined"
        : formatRatio(goldSpent.massComparison) || formatMass(goldSpent.massKg);
    entries["Solid gold GE spent"] = {
      value: "$" + displayNumber(goldSpent.usd),
      sub: spentSub,
    };
  }
  return panel(
    "Real-world scale",
    entries,
    "",
    '<p class="note">57 g, 5.7 cm egg · 53 cm³ 24K gold at $3,635/oz</p>',
  );
}

export function profileView(data, plan) {
  const {
    activity: a,
    progress: p,
    economy: g,
    contracts: c,
    crafting: craft,
    virtue: v,
    research,
    boosts,
  } = data;
  const grade = ["", "C", "B", "A", "AA", "AAA"][c.grade];
  const permit =
    p.permit == null ? "" : p.permit ? "Pro permit" : "Standard permit";
  const day = p.gifts > 0 ? p.gifts - 1 : null;
  const boostSummary = orderedBoosts(boosts);
  const erSpent = researchSpent(research);
  const medalNames = ["", "Bronze", "Silver", "Gold", "Platinum", "Diamond"];
  const medals19 = p.medals ? p.medals.slice(0, 19) : [];
  $("report").innerHTML = `<div class="metrics">
   ${metric("Soul Eggs", displayNumber(data.se), null, art("egg_soul"))}
   ${metric("Prophecy Eggs", data.pe, null, art("egg_of_prophecy"))}
   ${metric("Eggs of Truth", data.te, null, art("egg_truth"))}
   ${metric("Base earnings bonus", data.eb == null ? null : displayNumber(data.eb) + "%")}
  </div>
  ${prophecyPanel(c)}
  <section id="wasmegg"></section>
  <div class="profile-grid">
  ${crafting(craft)}
  ${panel(
    "Golden Eggs",
    {
      "Current balance": g.ge,
      "Lifetime earned": g.earned,
      "Lifetime spent": g.spent,
      "Epic Research (full price)": erSpent,
      "Boosts (shop value)": boostSummary.totalGe || undefined,
      Unclaimed: g.unclaimed,
      "Piggy bank": g.bank,
      [g.piggyLevel
        ? "With level " + number(g.piggyLevel) + " bonus"
        : "With level bonus"]: g.piggy,
      "Piggy breaks": a.piggyBreaks,
      "Piggy filled":
        a.piggyFull && a.piggyFilledAt > 0
          ? timestamp(a.piggyFilledAt)
          : undefined,
      "Lost increments": a.lostIncrements,
    },
    art("icon_golden_egg"),
    `<div class="card-link"><a class="inventory-link" href="#epic-research">Epic Research calculator ↓</a></div>`,
  )}
  ${inventory(data.inventory, data.inventoryScore)}
  ${panel(
    "Farm progress",
    {
      "Farmer rank": data.eb != null ? ProgressData.roleOf(data.eb).name : null,
      Prestiges: a.numPrestiges,
      "Eggs laid": displayNumber(p.laid),
      "Peak chickens": displayNumber(p.peak),
      "Highest egg": eggName(p.maxEgg),
      Hyperloop: p.hyperloop ? "Unlocked" : "Locked",
      Trophies: p.trophies == null ? null : p.trophies + " / 95",
      "Daily gifts":
        day == null
          ? p.gifts
          : number(p.gifts) +
            " · M" +
            (Math.floor(day / 28) + 1) +
            " D" +
            ((day % 28) + 1),
      "Next gift": timestamp(p.nextGift) ?? undefined,
    },
    `<span>${permit}</span>`,
    `<div class="trophy-line">${[5, 4, 3, 2, 1].map((n) => `<span title="${medalNames[n]}" aria-label="${medalNames[n]}">${art("icon_trophy_" + ["", "bronze", "silver", "gold", "plat", "diamond"][n])}${p.trophies == null ? "—" : medals19.filter((m) => m >= n).length}</span>`).join("")}</div><div class="card-link">${link("Production by egg", "eggs-laid")}</div>`,
  )}
  ${tanks(data.rockets, data.savedAt)}
  ${panel(
    "Contracts",
    {
      "Current grade": grade,
      "Completed / played": c.completed + " / " + c.played,
      [c.score != null ? "Lifetime CXP" : "Recorded CXP"]:
        c.score ?? c.recorded,
      [(c.seasonName || "Season") + " CXP"]: c.season,
      "Best score":
        c.best != null
          ? number(c.best) + (c.bestName ? " · " + c.bestName : "")
          : undefined,
    },
    link("History", "contracts"),
  )}
  ${panel("Activity", {
    "Drones downed": a.drones,
    "Elite drones": a.eliteDrones,
    "Boosts used": a.boostsUsed,
    "Video doublers": a.videoDoublers,
    "Unlimited chickens": a.unlimitedChickens,
    "Hatchery refills": a.refills,
    "1-hour warps": a.warp1,
    "8-hour warps": a.warp8,
    "Packs purchased": a.packs,
    "Lifetime cash": displayNumber(g.lifetime),
    "Prestige cash": displayNumber(g.prestige),
    "Soul boost cash": displayNumber(g.boostCash),
    "Unclaimed SE": displayNumber(p.pendingSE),
    "Unclaimed PE": p.pendingPE,
  })}
  ${
    v
      ? panel(
          "Path of Virtue",
          {
            Shifts: v.shifts,
            Resets: v.resets,
            "Next shift": v.cost == null ? null : displayNumber(v.cost) + " SE",
          },
          art("egg_truth"),
          `<div class="stock-line columns"><span>Egg</span><span>Delivered</span><span>TE</span></div>${Array.from({ length: 5 }, (_, i) => `<div class="stock-line"><span><img alt="" src="${esc(eggIcon(50 + i))}" width="22" height="22">${esc(eggName(50 + i))}</span><b>${displayNumber(v.delivered[i])}</b><b>${number(v.earned[i])}</b></div>`).join("")}`,
        )
      : ""
  }
  ${panel("Shell tickets", { Balance: g.tickets, Earned: g.ticketsEarned, Spent: g.ticketsSpent, Unclaimed: g.ticketsPending }, art("icon_shell_script_colored"))}
  ${realWorldCard(p, g)}
  </div>
  <section id="epic-research"></section>
   ${
     boostSummary.items.length
       ? `<section>${bar("Boosts", `<span${boostSummary.totalGe != null ? ` title="${esc(number(boostSummary.totalGe) + " GE at single-purchase shop prices")}"` : ""}>${number(boostSummary.totalCount)} owned${boostSummary.totalGe != null ? " · " + displayNumber(boostSummary.totalGe) + " GE shop value" : ""}</span>`)}<div class="boost-grid">${boostSummary.groups
           .map(
             (group) =>
               `<h3>${esc(group.category)}<small>${number(group.count)}${group.ge != null ? " · " + displayNumber(group.ge) + " GE" : ""}</small></h3>` +
               group.items
                 .map((b) => {
                   const item = { rewardType: 9, rewardSubType: b.id };
                   const badge = b.meta?.symbol
                     ? `<span class="boost-symbol" aria-hidden="true">${esc(b.meta.symbol)}</span>`
                     : rewardIcon(item);
                   const label =
                     b.meta?.name ||
                     reward({ ...item, rewardAmount: 1 }).replace(/^1 × /, "");
                   return `<div>${badge}<span>${esc(label)}${b.ge != null ? `<small>${displayNumber(b.ge)} GE</small>` : ""}</span><b>×${number(b.level)}</b></div>`;
                 })
                 .join(""),
           )
           .join("")}</div></section>`
       : ""
   }`;
  mountTrophies($("wasmegg"), data);
  if ($("all-crafts")) $("all-crafts").onclick = () => showCrafts(craft);
  return mountResearch($("epic-research"), research, g.ge, plan);
}
