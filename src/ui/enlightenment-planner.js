import {
  enlightenmentForecast,
  enlightenmentTrophies,
} from "../domain/enlightenment-planner.js";
import {
  enlightenmentCapacity,
  gussetSchedule,
} from "../domain/enlightenment-capacity.js";
import { ENLIGHTENMENT_EGG } from "../domain/shared.js";
import {
  milestoneEta,
  progressHtml,
  progressPlan,
} from "./enlightenment-progress.js";
import { RARITIES } from "../domain/catalog.js";
import { stoneSettingCost } from "../domain/stone-setting.js";
import {
  bonusPercent,
  displayNumber,
  durationMinutes,
  esc,
  image,
  statIcon,
} from "./display.js";

const budget = (price) => "$" + displayNumber(price);
const time = (minutes) =>
  !Number.isFinite(minutes)
    ? "—"
    : minutes >= 100 * 365 * 1440
      ? "100+ yr"
      : durationMinutes(minutes);
function growthTime(minutes) {
  if (!Number.isFinite(minutes)) return "No hatchery growth";
  if (!minutes) return "Reached";
  if (minutes < 1440) return durationMinutes(minutes);
  const hours = Math.ceil(minutes / 60);
  return (
    Math.floor(hours / 24) + "d" + (hours % 24 ? " " + (hours % 24) + "h" : "")
  );
}
const purchaseGroups = [
  [
    "research",
    "Research",
    "research",
    "Research is maxed or the next tier is locked.",
  ],
  ["habitats", "Habitats", "farm", "Habitats are fully upgraded."],
  [
    "vehicles",
    "Vehicles",
    "shipping",
    "No upgrades for the current fleet slots.",
  ],
  ["silos", "Silos", "silo", "Silo limit reached."],
  ["ships", "Ships", "rocket", "Ship prices unavailable."],
];

function purchaseDetail(item) {
  if (item.unit) return "+" + displayNumber(item.gain) + " " + item.unit;
  if (item.minutes) return durationMinutes(item.minutes) + " offline capacity";
  return item.detail;
}

const purchaseName = (item) =>
  (item.count > 1 ? item.count + " × " : "") + item.name;

function totemSettingText(setting) {
  const { clarity, settingFee } = setting;
  return (
    "Set T" +
    clarity.tier +
    " Clarity on Lunar Totem" +
    (settingFee === null ? "" : " (" + displayNumber(settingFee) + " GE)")
  );
}

function overviewHtml(model) {
  const {
    away,
    bocksPerHour,
    droneBocksPerHour,
    giftBocksPerHour,
    siloMinutes,
    offlineMinutes,
    offlineBocks,
    balance,
    age,
    totem,
    totemSetting,
    cube,
    cubeFactor,
    gear,
    farm,
  } = model;
  const artifact = away ? totem : cube;
  const assumption = artifact
    ? `<span class="enlightenment-artifact">${image(artifact)}<span>${esc(artifact.family)}</span></span>`
    : `<span>${away ? "No active Totem" : "No active Cube"}</span>`;
  const checkIn = away && !siloMinutes ? "Build a silo for offline income" : "";
  const researchNote =
    cubeFactor < 1
      ? `${away ? "Use Puzzle Cube for research" : "Puzzle Cube discount"} (${bonusPercent(cubeFactor)})`
      : "";
  const balanceNote = age
    ? `${budget(balance)} estimated · +${budget(offlineBocks)} offline${offlineMinutes > 0 ? " (" + time(offlineMinutes) + ")" : ""}${siloMinutes && age > siloMinutes ? " · Silos empty" : ""}`
    : "";
  const notes = [
    totemSetting ? totemSettingText(totemSetting) : "",
    checkIn,
    researchNote,
    farm.equipmentKnown ? "" : "Saved artifacts unavailable",
  ].filter(Boolean);
  const rewards = [
    ...(droneBocksPerHour
      ? ["Drones +" + budget(droneBocksPerHour) + "/hr"]
      : []),
    ...(giftBocksPerHour
      ? ["Bock gifts +" + budget(giftBocksPerHour) + "/hr"]
      : []),
  ];
  return `<div class="enlightenment-income"><strong>${esc(budget(bocksPerHour))}<small>/hr</small></strong>${assumption}</div>
    ${balanceNote ? `<p class="enlightenment-note">${esc(balanceNote)}</p>` : ""}
    ${rewards.length ? `<p class="enlightenment-note">${esc(rewards.join(" · "))}</p>` : ""}
    ${notes.length ? `<p class="enlightenment-note">${esc(notes.join(" · "))}</p>` : ""}
    ${
      gear.length
        ? `<details class="enlightenment-gear"><summary>Forecast set</summary><ul class="growth-set-list">${gear
            .map(
              (a) =>
                `<li>${image(a)}<span><b>T${a.tier} ${esc(a.family)}</b>${a.stones.length ? `<small>${a.stones.map((s) => esc("T" + s.tier + " " + s.family)).join(" · ")}</small>` : ""}</span></li>`,
            )
            .join("")}</ul></details>`
        : ""
    }`;
}

function purchasesHtml(model, expanded) {
  return purchaseGroups
    .map(([key, name, glyph, empty]) => {
      const rows = model.purchases[key];
      const displayRows =
        key === "research"
          ? rows.toSorted(
              (a, b) =>
                Number(b.id === "neural_linking") -
                Number(a.id === "neural_linking"),
            )
          : rows;
      const soonest =
        rows.find(
          (r) => r.minutesToBuy > 0 && Number.isFinite(r.minutesToBuy),
        ) ||
        rows.filter((r) => r.minutesToBuy === 0).at(-1) ||
        rows[0];
      const ready = rows.filter((r) => r.minutesToBuy === 0).length;
      const title = `<span class="section-glyph">${statIcon(glyph)}</span><strong>${name}</strong>`;
      if (!soonest)
        return `<div class="enlightenment-shop unavailable"><div class="enlightenment-category">${title}</div><p>${empty}</p></div>`;
      return `<details class="enlightenment-shop" data-enlightenment-shop="${key}"${expanded.has(key) ? " open" : ""}>
      <summary><span class="enlightenment-category">${title}<span class="enlightenment-soonest">${esc(time(soonest.minutesToBuy))}</span></span><span class="enlightenment-next">${esc(purchaseName(soonest))} · ${esc(budget(soonest.price))}${ready && soonest.minutesToBuy > 0 ? " · " + ready + " ready" : ""}</span></summary>
      <div class="enlightenment-shop-list"><table aria-label="${name} prices and wait times"><thead><tr><th scope="col">Upgrade</th><th scope="col">Price</th><th scope="col">Wait</th></tr></thead><tbody>
      ${displayRows.map((item) => `<tr><th scope="row">${esc(purchaseName(item))}${item.levels ? ` <span class="enlightenment-levels">${esc(item.levels)}</span>` : ""}${key === "ships" ? "" : `<small>${esc(purchaseDetail(item))}</small>`}</th><td>${esc(budget(item.price))}</td><td>${esc(Number.isFinite(item.minutesToBuy) ? time(item.minutesToBuy) : "No income")}</td></tr>`).join("")}
      </tbody></table></div>
    </details>`;
    })
    .join("");
}

function growthEta(minutes, now) {
  const duration = esc(growthTime(minutes));
  if (!(minutes > 0)) return duration;
  const finish = new Date(now + minutes * 60000);
  if (!Number.isFinite(finish.getTime())) return duration;
  const date = finish.toLocaleString("en-US", {
    hour12: true,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return duration + "<small>" + esc(date) + "</small>";
}
function swapHtml(schedule, now) {
  if (!schedule) return "";
  return `<table class="gusset-swaps">
    <caption>Gusset swaps</caption>
    <thead><tr><th scope="col">Equip</th><th scope="col">Population</th><th scope="col">Equip by</th></tr></thead>
    <tbody>${schedule.rows
      .map(
        (row) => `<tr>
      <th scope="row">${esc(row.code)}<small>${esc(row.stones.join("/"))} Clarity</small></th>
      <td>${displayNumber(row.limit)}</td>
      <td>${row.minutes ? milestoneEta(row.minutes, now) : "Now"}</td>
    </tr>`,
      )
      .join("")}</tbody></table>
    <p class="growth-plan-note">Assumes four Chicken Universes, WD ${schedule.wd} and all other hab research maxed.${schedule.rows.length > 1 ? " Clarity stones can be reused." : ""}</p>`;
}

function trophyHtml(rows, now) {
  return `<ol class="enlightenment-trophy-list">${rows
    .map(
      (row) =>
        `<li><div><span><b>${row.name}</b><small>${displayNumber(row.target)} chickens</small></span>
      <strong class="enlightenment-trophy-eta${row.claimed || !row.minutes ? " reached" : ""}">${row.claimed ? "Claimed" : growthEta(row.minutes, now)}</strong></div></li>`,
    )
    .join("")}</ol>`;
}

function capacityHtml(plans) {
  return `<ol class="enlightenment-trophy-list enlightenment-purchase-list">${plans
    .map((plan) => {
      const {
        name,
        room,
        price,
        habPrice,
        researchPrice,
        habs,
        research,
        prerequisites,
        minutes,
      } = plan;
      const affordable = room
        ? "Enough space"
        : price === undefined
          ? "No capacity route"
          : minutes === 0
            ? "Ready"
            : Number.isFinite(minutes)
              ? time(minutes) + " to afford"
              : "No away income";
      const habLine = habs?.length
        ? habs.join(" · ") + " · " + budget(habPrice)
        : "";
      const researchLine = research?.length
        ? research.join(" · ") +
          " · " +
          budget(researchPrice) +
          (prerequisites
            ? " including " + displayNumber(prerequisites) + " unlock levels"
            : "")
        : "";
      const total =
        habLine && researchLine
          ? "<small>" + esc(budget(price)) + " total</small>"
          : "";
      return `<li><div><b>${esc(name)}</b><strong class="enlightenment-trophy-eta">${esc(affordable)}</strong></div>${total}
      ${habLine ? `<small>${esc(habLine)}</small>` : ""}
      ${researchLine ? `<small>${esc(researchLine)}</small>` : ""}</li>`;
    })
    .join("")}</ol>`;
}

export function mountEnlightenmentPlanner(panel, dialog) {
  const progress = panel.ownerDocument.getElementById("enlightenment-progress");
  let plan, planMinute;
  const overview = panel.querySelector("#enlightenment-overview");
  const shops = panel.querySelector("#enlightenment-shops");
  const input = (name) =>
    panel.querySelector("[data-enlightenment-" + name + "]");
  const rcb = input("rcb"),
    catches = input("catch"),
    droneEvent = input("drone-event"),
    video = input("video"),
    gifts = input("gifts"),
    habQuantity = input("hab-quantity"),
    vehicleQuantity = input("vehicle-quantity"),
    researchQuantity = input("research-quantity"),
    researchMax = input("research-max");
  const sales = [...panel.querySelectorAll("[data-enlightenment-sale]")];
  const mode = [panel, dialog].map((root) =>
    root.querySelector("[data-enlightenment-away]"),
  );
  const incomeAssumptions = panel.querySelector(
    "#enlightenment-income-assumptions",
  );
  const start = dialog.querySelector("#enlightenment-trophy-start");
  const main = dialog.querySelector("#enlightenment-diamond");
  const results = dialog.querySelector("#enlightenment-trophies");
  const note = dialog.querySelector("#enlightenment-trophy-note");
  const gussetSelection = dialog.querySelector("#enlightenment-gusset");
  const capacityNote = dialog.querySelector("#enlightenment-capacity-note");
  const capacityResults = dialog.querySelector("#enlightenment-capacity-plans");
  const prefKey = "bock-enlightenment-away";
  try {
    if (localStorage.getItem(prefKey) === "false") mode[0].checked = false;
  } catch {}
  let farm, profile, model, options, runningBonus;
  let capacityKey;
  function renderCapacity() {
    const selection = gussetSelection.value;
    const key = [
      selection,
      model.offlineMinutes,
      options.video,
      ...options.sales,
    ].join("|");
    if (key === capacityKey) return;
    capacityKey = key;
    const away = model.away
      ? model
      : enlightenmentForecast(farm, profile, { ...options, away: true });
    const { gusset, bonus, capacity, plans } = enlightenmentCapacity(
      away,
      profile,
      enlightenmentTrophies(model),
      selection,
    );
    const details = [
      "Away earnings · " + displayNumber(capacity) + " spaces with this setup",
    ];
    if (gusset.hypothetical)
      details.push("Assumes T4L with three T3 Clarity Stones");
    else if (gusset.item)
      details.push(
        "T" +
          gusset.item.tier +
          " " +
          RARITIES[gusset.item.rarity] +
          " Gusset (" +
          bonusPercent(bonus) +
          " space)",
      );
    if (gusset.added.length) {
      const fees = gusset.added.map((s) => stoneSettingCost(gusset.item, s));
      const quantities = new Map();
      for (const { tier } of gusset.added)
        quantities.set(tier, (quantities.get(tier) || 0) + 1);
      details.push(
        "Set " +
          [...quantities]
            .map(
              ([tier, count]) =>
                (count > 1 ? count + " × " : "") + "T" + tier + " Clarity",
            )
            .join(" + ") +
          (fees.every(Number.isFinite)
            ? " (" +
              displayNumber(fees.reduce((sum, fee) => sum + fee, 0)) +
              " GE)"
            : ""),
      );
    }
    capacityNote.textContent = details.join(" · ") + ".";
    capacityResults.innerHTML = capacityHtml(plans);
  }
  function renderTrophies() {
    const trophies = enlightenmentTrophies(model);
    const diamond = trophies.at(-1);
    const now = Date.now();
    start.textContent = displayNumber(model.stats.population) + " chickens now";
    const gap = diamond.target - model.growthCapacity;
    main.innerHTML = `<div><b>Diamond</b><small>10B chickens</small>${gap > 0 && !diamond.claimed && diamond.minutes ? `<small>Need ${displayNumber(gap)} more hab space</small>` : ""}</div><strong>${diamond.claimed ? "Claimed" : growthEta(diamond.minutes, now)}</strong>
      <div class="enlightenment-hatch-rates">
        <small>${esc(displayNumber(model.growthRate * 60))} chickens/hr</small>
        <small>${esc(displayNumber(model.growthRate * 1440))} chickens/day</small>
      </div>`;
    dialog.querySelector("#enlightenment-swaps").innerHTML = swapHtml(
      gussetSchedule(profile, model, plan),
      now,
    );
    results.innerHTML = trophyHtml(trophies.slice(0, -1), now);
    const noteParts = [
      `Hatchery bonuses · ${displayNumber(model.truthHatch)}× from ${displayNumber(model.truthEggs)} TE · ${displayNumber(model.colleggtibleHatch)}× from Colleggtibles.`,
      model.away
        ? model.siloMinutes
          ? "Refill silos every " + time(model.siloMinutes) + "."
          : "Offline growth requires a silo."
        : "",
    ].filter(Boolean);
    note.textContent = noteParts.join(" ");
    renderCapacity();
  }
  function quantity(field) {
    const count = Math.max(
      1,
      Math.min(Number(field.max), Math.floor(field.valueAsNumber) || 1),
    );
    field.value = count;
    return count;
  }
  function refresh() {
    const away = mode[0].checked;
    mode[1].checked = away;
    rcb.disabled = catches.disabled = gifts.disabled = away;
    droneEvent.disabled = away || !Number(catches.value);
    researchQuantity.disabled = researchMax.checked;
    options = {
      away,
      now: Date.now() / 1000,
      rcb: runningBonus,
      catchFraction: Number(catches.value),
      droneEvent: droneEvent.checked,
      video: video.checked,
      giftFraction: Number(gifts.value),
      sales: sales
        .filter((box) => box.checked)
        .map((box) => box.dataset.enlightenmentSale),
      habQuantity: quantity(habQuantity),
      vehicleQuantity: quantity(vehicleQuantity),
      researchQuantity: researchMax.checked
        ? Number(researchQuantity.max)
        : quantity(researchQuantity),
    };
    model = enlightenmentForecast(farm, profile, options);
    if (!model) return;
    const minute = Math.floor(options.now / 60);
    if (!plan || minute !== planMinute) {
      plan = progressPlan(profile, model, options.now * 1000);
      planMinute = minute;
    }
    progress.innerHTML = progressHtml(model, plan, options.now * 1000);
    rcb.max = model.maxRunning;
    rcb.value = model.runningBonus;
    rcb.title = "Saved maximum " + model.maxRunning + "×. Use 1× for idle.";
    const expanded = new Set(
      [...shops.querySelectorAll("[open]")].map(
        (d) => d.dataset.enlightenmentShop,
      ),
    );
    const scroll = new Map(
      Array.from(shops.querySelectorAll("[open]"), (d) => [
        d.dataset.enlightenmentShop,
        d.querySelector(".enlightenment-shop-list").scrollTop,
      ]),
    );
    const setOpen = overview.querySelector("details")?.open;
    overview.innerHTML = overviewHtml(model);
    if (setOpen) overview.querySelector("details")?.setAttribute("open", "");
    shops.innerHTML = purchasesHtml(model, expanded);
    for (const d of shops.querySelectorAll("[open]"))
      d.querySelector(".enlightenment-shop-list").scrollTop =
        scroll.get(d.dataset.enlightenmentShop) || 0;
    const multiplier = !away
      ? model.currentRCB !== model.runningBonus
        ? displayNumber(model.currentRCB) + "× effective running bonus"
        : ""
      : model.awayMultiplier === model.lunarMultiplier
        ? displayNumber(model.awayMultiplier) + "× away earnings"
        : `${displayNumber(model.awayMultiplier)}× away earnings (${displayNumber(model.lunarMultiplier)}× lunar set · ${displayNumber(model.awayCollectible)}× collectibles${profile.slots === 2 ? " · 0.5× Standard Permit" : ""})`;
    const limits = [
      [model.shippingCapMinutes, "Shipping capped", "Shipping caps in "],
      [model.fullHabMinutes, "Habs full", "Habs fill in "],
    ].flatMap(([minutes, now, later]) =>
      !Number.isFinite(minutes)
        ? []
        : minutes
          ? [later + time(minutes)]
          : [now],
    );
    incomeAssumptions.textContent = [
      multiplier,
      away && model.siloMinutes
        ? "Refill silos every " + time(model.siloMinutes)
        : "",
      displayNumber(model.incomeGrowth * 60) + " chickens/hr",
      ...limits,
    ]
      .filter(Boolean)
      .join(" · ");
    if (dialog.open) renderTrophies();
  }
  for (const control of mode)
    control.onchange = () => {
      mode[0].checked = control.checked;
      try {
        localStorage.setItem(prefKey, String(control.checked));
      } catch {}
      refresh();
    };
  for (const control of [
    catches,
    droneEvent,
    video,
    gifts,
    habQuantity,
    vehicleQuantity,
    researchQuantity,
    researchMax,
    ...sales,
  ])
    control.onchange = refresh;
  rcb.onchange = () => {
    runningBonus = rcb.valueAsNumber;
    refresh();
  };
  gussetSelection.onchange = renderCapacity;
  return {
    render(nextFarm, nextProfile) {
      progress.hidden = panel.hidden = nextFarm?.eggId !== ENLIGHTENMENT_EGG;
      if (panel.hidden || (nextFarm === farm && nextProfile === profile))
        return;
      plan = undefined;
      runningBonus = undefined;
      farm = nextFarm;
      profile = nextProfile;
      capacityKey = undefined;
      refresh();
    },
    update() {
      if (panel.hidden || !farm?.savedAt || !model?.siloMinutes) return;
      const age = (Date.now() / 1000 - farm.savedAt) / 60;
      if (
        (Math.min(age, model.siloMinutes) <= model.offlineMinutes &&
          !(age > model.siloMinutes && model.age <= model.siloMinutes)) ||
        progress.contains(panel.ownerDocument.activeElement) ||
        overview.contains(panel.ownerDocument.activeElement) ||
        shops.contains(panel.ownerDocument.activeElement)
      )
        return;
      refresh();
    },
    open() {
      if (!model) return;
      refresh();
      renderTrophies();
      dialog.showModal();
    },
  };
}
