import { $, esc, displayNumber } from "../ui/display.js";
import { assetUrl } from "../ui/asset-url.js";
import { catalog } from "../ui/inventory-export.js";
import { ProgressData } from "../domain/progress-data.js";
import { RARITIES, gearCode } from "../domain/catalog.js";
import yields from "../data/consumption-facts.json" with { type: "json" };
import { metric, number } from "./grid.js";
import { eggName, timestamp, showDetails } from "./details.js";
import { reward, rewardIcon } from "./contract-details.js";
import { icon } from "./inventory.js";
import { mountResearch } from "./epic-research.js";
import { mountTrophies } from "./wasmegg.js";
import { eggIcon } from "../ui/eggs.js";

const art = (file) =>
  `<img alt="" width="24" height="24" src="${assetUrl("/assets/" + file + ".png")}">`;
const link = (title, path) =>
  `<a class="inventory-link" href="/tools/${path}">${title} ›</a>`;
const bar = (title, extra = "") =>
  `<div class="bar"><h2>${title}</h2>${extra}</div>`;
const row = (label, value) =>
  `<div><dt>${esc(label)}</dt><dd>${esc(typeof value === "number" ? number(value) : (value ?? "—"))}</dd></div>`;
const stats = (entries) =>
  `<dl>${Object.entries(entries)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => row(k, v))
    .join("")}</dl>`;
const panel = (title, entries, extra = "", body = "") =>
  `<section>${bar(title, extra)}${stats(entries)}${body}</section>`;
const sum = (array, fn) => array.reduce((n, x) => n + fn(x), 0);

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
    ${top ? `<button id="all-crafts" aria-haspopup="dialog"><span>Most crafted</span><b>All ${c.rows.length} tiers ›</b><span class="top-crafts">${top}</span></button>` : ""}</section>`;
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

function tanks(rockets, savedAt) {
  const fuel = Object.entries(rockets.tanks)
    .map(([key, t]) =>
      t
        ? `<div class="tank-level"><div><b>${key === "normal" ? "Home" : "Virtue"} fuel</b><span>${displayNumber(t.total)} / ${displayNumber(t.capacity)}</span></div>
   ${t.capacity ? `<progress aria-label="${key} tank" value="${t.total}" max="${t.capacity}"></progress>` : ""}
   ${t.fuels.map((f) => `<span title="${esc(f.name)}"><img width="22" alt="${esc(f.name)}" src="${esc(eggIcon(f.egg))}">${displayNumber(f.amount)}</span>`).join("")}</div>`
        : "",
    )
    .join("");
  return panel(
    "Ships & fuel",
    {
      "Home launches": rockets.counts[0],
      "Virtue launches": rockets.counts[1],
      "Completed flights": rockets.completed,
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
    fuel,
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
        `<a href="/tools/contracts?season=${encodeURIComponent(s.id)}">${esc(s.name)} · ${number(s.count)} PE${s.byScore ? " (by score)" : ""}</a>`,
    )
    .join("");
  return `<section class="source-panel">${bar("Prophecy Egg sources")}
    <div class="source-list">${sources.map(([label, n, img]) => `<div>${img ? art(img) : ""}<span><small>${label}</small><b>${number(n)}</b></span></div>`).join("")}</div>
    ${paid ? `<div class="season-links"><span>Season awards</span>${paid}</div>` : !c.seasonEvidence ? `<p class="note">Season records unavailable. Unmatched PE may include season rewards.</p>` : ""}
  </section>`;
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
  const owned = boosts
    .filter((b) => b.level > 0)
    .sort((left, right) => right.level - left.level);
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
      Unclaimed: g.unclaimed,
      "Piggy bank": g.bank,
      [g.piggyLevel
        ? "With level " + number(g.piggyLevel) + " bonus"
        : "With level bonus"]: g.piggy,
      "Piggy breaks": a.piggyBreaks,
      "Piggy filled": a.piggyFull ? timestamp(a.piggyFilledAt) : undefined,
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
    `<div class="trophy-line">${[5, 4, 3, 2, 1].map((n) => `<span>${art("icon_trophy_" + ["", "bronze", "silver", "gold", "plat", "diamond"][n])}${p.trophies == null ? "—" : p.medals.filter((m) => m >= n).length}</span>`).join("")}</div><div class="card-link">${link("Production by egg", "eggs-laid")}</div>`,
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
          ? number(c.best) + " · " + (c.bestName || "")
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
          `<div class="stock-line columns"><span>Egg</span><span>Delivered</span><span>TE</span></div>${Array.from({ length: 5 }, (_, i) => `<div class="stock-line"><span><img alt="" src="${eggIcon(50 + i)}" width="22">${esc(eggName(50 + i))}</span><b>${displayNumber(v.delivered[i])}</b><b>${number(v.earned[i])}</b></div>`).join("")}`,
        )
      : ""
  }
  ${panel("Shell tickets", { Balance: g.tickets, Earned: g.ticketsEarned, Spent: g.ticketsSpent, Unclaimed: g.ticketsPending }, art("icon_shell_script_colored"))}
  </div>
  <section id="epic-research"></section>
   ${
     owned.length
       ? `<section>${bar("Boosts", `<span>${number(sum(owned, (b) => b.level))} owned</span>`)}<div class="boost-grid">${owned
           .map((b) => {
             const item = { rewardType: 9, rewardSubType: b.id };
             const fallback = {
               subsidy_application: "+10%",
               soul_beacon_blue_v2: "5×",
               quantum_bulb: "∞",
             };
             const badge = Object.hasOwn(fallback, b.id)
               ? `<span class="boost-symbol" aria-hidden="true">${fallback[b.id]}</span>`
               : rewardIcon(item);
             return `<div>${badge}<span>${esc(reward({ ...item, rewardAmount: 1 }).replace(/^1 × /, ""))}</span><b>×${number(b.level)}</b></div>`;
           })
           .join("")}</div></section>`
       : ""
   }`;
  mountTrophies($("wasmegg"), data);
  if ($("all-crafts")) $("all-crafts").onclick = () => showCrafts(craft);
  return mountResearch($("epic-research"), research, g.ge, plan);
}
