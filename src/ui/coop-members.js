import { BOOST_MAP } from "../domain/boosts.js";
import { rewardIcon, words } from "./contract-rewards.js";
import { memberRateDetails } from "./member-rate-details.js";
import { refreshJoke } from "./tooltip-humor.js";
import { memberEarningsDetails } from "./member-eb.js";
import { memberShippedDetails } from "./member-shipped.js";
import {
  checkedInAfterFinish,
  nonnegative,
  contractComplete,
  estimateBacklog,
  teamShipping,
} from "../domain/contract-shipping.js";
import { resolveMemberArtifact } from "../domain/member-progress.js";
import { RARITIES } from "../domain/catalog.js";
import { image, esc, displayNumber, relativeAge } from "./display.js";
import { artifactHeader, stoneDetails } from "./inventory.js";

const number = (value, suffix = "") =>
  Number.isFinite(value) ? esc(displayNumber(value)) + suffix : "—";
function memberBoosts(boosts) {
  if (!boosts) return "";
  const groups = new Map();
  for (const { boostId } of boosts) {
    const name =
      BOOST_MAP.get(boostId)?.name.split(" · ")[0] ||
      words(boostId) ||
      "Unknown boost";
    const multiplier = /^(\d+)× (.+)$/.exec(name);
    const key = multiplier ? multiplier[2] : name;
    if (!groups.has(key))
      groups.set(key, {
        name: key,
        icons: [],
        multiplier: multiplier ? 0 : null,
      });
    const group = groups.get(key);
    group.icons.push(rewardIcon({ rewardType: 9, rewardSubType: boostId }));
    if (multiplier) group.multiplier += Number(multiplier[1]);
  }
  const list = Array.from(groups.values(), (g) => {
    const count = g.icons.length;
    const label = g.multiplier != null ? `${g.multiplier}× ${g.name}` : g.name;
    return `<span>${g.icons.join("")}${esc(label)}${g.multiplier == null && count > 1 ? ` <b>×${count}</b>` : ""}</span>`;
  }).join("");
  return list ? `<div class="member-boosts">${list}</div>` : "";
}
function miniGear(items) {
  return items
    .map((a) =>
      a
        ? '<span class="member-mini rarity-' +
          a.rarity +
          '" title="' +
          esc("T" + a.tier + " " + RARITIES[a.rarity] + " " + a.family) +
          '">' +
          image(a) +
          "</span>"
        : '<span class="member-mini member-unknown">?</span>',
    )
    .join("");
}
export function memberRates(member) {
  const known = member.hasProductionParams !== false;
  const production =
    known && nonnegative(member.lay) && nonnegative(member.population)
      ? member.lay * member.population * 3600
      : null;
  const shipping =
    known && nonnegative(member.ship) ? member.ship * 3600 : null;
  const comparable = production !== null && shipping !== null;
  const tolerance = comparable ? Math.max(1, production, shipping) * 1e-6 : 0;
  return {
    production,
    shipping,
    balanced: comparable && Math.abs(production - shipping) <= tolerance,
    productionDelivered: comparable && production <= shipping + tolerance,
    shippingDelivered: comparable && shipping <= production + tolerance,
  };
}
function rateCell(value, delivered, key, tooltipId, suffix = "") {
  const classes = "member-rate" + (delivered ? " is-delivered" : "");
  return `<td>${value === null ? `<span class="${classes}">—</span>` : `<button type="button" class="${classes}" data-rate-tip="${key}" aria-describedby="${tooltipId}">${number(value, suffix)}</button>`}</td>`;
}
const validTime = (time) => Number.isFinite(time) && time > 0 && time < 8.64e12;
const memberName = (member) => member.name || "Player " + (member.index + 1);
const columns = [
  { key: "player", label: "Player", value: memberName, direction: "ascending" },
  {
    key: "checked-in",
    label: "Checked in",
    direction: "ascending",
    value: (m) => (validTime(m.lastFarmSaveAt) ? -m.lastFarmSaveAt : null),
  },
  { key: "shipped", label: "Shipped", value: (m) => m.shipped },
  { key: "delivered", label: "Rate/hr", value: (m) => m.rate },
  { key: "lay", label: "Laying/hr", value: (m) => memberRates(m).production },
  { key: "ship", label: "Shipping/hr", value: (m) => memberRates(m).shipping },
  { key: "eb", label: "EB", value: (m) => m.eb },
];
function memberGearDetails(a) {
  return (
    '<div class="member-gear-tip">' +
    artifactHeader(a) +
    '<div class="art-effect">' +
    esc(a.effect) +
    "</div>" +
    (a.slots > 0
      ? '<div class="stone-slots">' +
        stoneDetails(a.stones) +
        Array.from(
          { length: Math.max(0, a.slots - a.stones.length) },
          () =>
            '<div class="stone-box empty"><div class="stone-name">Empty slot</div></div>',
        ).join("") +
        "</div>"
      : "") +
    "</div>"
  );
}
export function gearCards(items, slots = items.length, tipOptions = null) {
  return (
    '<div class="member-loadout">' +
    Array.from({ length: Math.max(items.length, slots) }, (_, i) => {
      if (i >= items.length)
        return '<article class="artifact empty-artifact"><div class="empty-state">Empty slot</div></article>';
      const a = items[i];
      if (!a)
        return '<article class="artifact"><div class="empty-state">Unknown artifact</div></article>';
      const tipAttrs = tipOptions
        ? ` data-gear-tip="${esc(tipOptions.prefix + "-" + i)}" tabindex="0" aria-describedby="${esc(tipOptions.tooltipId)}"`
        : "";
      return (
        '<article class="artifact rarity-' +
        a.rarity +
        '"' +
        tipAttrs +
        ">" +
        artifactHeader(a) +
        '<div class="art-effect">' +
        esc(a.effect) +
        "</div>" +
        '<div class="stone-slots">' +
        stoneDetails(a.stones) +
        Array.from(
          { length: Math.max(0, a.slots - a.stones.length) },
          () =>
            '<div class="stone-box empty"><div class="stone-name">Empty slot</div></div>',
        ).join("") +
        "</div></article>"
      );
    }).join("") +
    "</div>"
  );
}
export function createCoopMemberView(container) {
  let source = null,
    contract = null,
    rows = [],
    sortKey = "shipped",
    sortDirection = "descending";
  const tips = new Map();
  const tipJokes = new Map();
  const tooltipId = container.id + "-rate-tip";
  let activeRate = null,
    pinnedTip = null,
    hideTimer;
  const isCompactGear = () =>
    !!container.ownerDocument.defaultView.matchMedia?.("(max-width: 700px)")
      ?.matches;
  const tipTrigger = (target) => {
    const rate = target.closest?.("[data-rate-tip]");
    if (rate) return rate;
    const gear = target.closest?.("[data-gear-tip]");
    return gear && isCompactGear() ? gear : null;
  };
  const tipKey = (trigger) =>
    trigger?.dataset.rateTip || trigger?.dataset.gearTip || "";
  const hideTip = () => {
    container.ownerDocument.defaultView.clearTimeout(hideTimer);
    const tip = container.querySelector(".member-rate-tip");
    if (tip) tip.hidden = true;
    activeRate = null;
    pinnedTip = null;
  };
  function showTip(trigger, { pin = false } = {}) {
    container.ownerDocument.defaultView.clearTimeout(hideTimer);
    const tip = container.querySelector(".member-rate-tip");
    const key = tipKey(trigger);
    const content = tips.get(key);
    if (!tip || !content) return;
    const oldJoke =
      activeRate === trigger && !tip.hidden
        ? tip.querySelector(".tooltip-joke")
        : null;
    activeRate = trigger;
    if (pin) pinnedTip = trigger;
    else if (pinnedTip && pinnedTip !== trigger) pinnedTip = null;
    tip.innerHTML = content();
    const jokeKey = tipJokes.get(key) || null;
    if (jokeKey) {
      if (oldJoke) tip.append(oldJoke);
      else refreshJoke(tip, jokeKey);
    }
    tip.hidden = false;
    const rect = trigger.getBoundingClientRect();
    const view = container.ownerDocument.defaultView;
    const width = tip.offsetWidth,
      height = tip.offsetHeight;
    tip.style.left =
      Math.max(
        12,
        Math.min(
          rect.left + rect.width / 2 - width / 2,
          view.innerWidth - width - 12,
        ),
      ) + "px";
    tip.style.top =
      Math.max(
        12,
        rect.top >= height + 20
          ? rect.top - height - 8
          : Math.min(rect.bottom + 8, view.innerHeight - height - 12),
      ) + "px";
  }
  container.addEventListener("mouseover", (event) => {
    if (event.target.closest(".member-rate-tip"))
      container.ownerDocument.defaultView.clearTimeout(hideTimer);
    const trigger = tipTrigger(event.target);
    if (trigger && trigger !== activeRate) showTip(trigger);
  });
  container.addEventListener("mouseout", (event) => {
    if (!activeRate || pinnedTip === activeRate) return;
    const next = event.relatedTarget;
    if (
      !next ||
      (!activeRate.contains(next) &&
        !container.querySelector(".member-rate-tip")?.contains(next))
    )
      hideTimer = container.ownerDocument.defaultView.setTimeout(hideTip, 120);
  });
  container.addEventListener("focusin", (event) => {
    const trigger = tipTrigger(event.target);
    if (trigger) showTip(trigger);
  });
  container.addEventListener("focusout", (event) => {
    const trigger = tipTrigger(event.target);
    if (trigger && pinnedTip !== trigger) hideTip();
  });
  container.ownerDocument.addEventListener("click", (event) => {
    if (
      activeRate &&
      !event.target.closest(
        "[data-rate-tip], [data-gear-tip], .member-rate-tip",
      )
    )
      hideTip();
  });
  container.ownerDocument.addEventListener("keydown", (event) => {
    if (event.key === "Escape") hideTip();
  });
  container.ownerDocument.addEventListener(
    "scroll",
    (event) => {
      if (!event.target.closest?.(".member-rate-tip")) hideTip();
    },
    true,
  );
  container.ownerDocument.defaultView.addEventListener("resize", hideTip);
  const updateAges = (now = Date.now() / 1000) => {
    for (const time of container.querySelectorAll("time[data-check-in]"))
      time.textContent = relativeAge(Number(time.dataset.checkIn), now);
    const updated = container.querySelector("time[data-team-updated]");
    if (updated) updated.textContent = relativeAge(source.observedAt, now);
    if (!source?.production) return;
    const team = teamShipping(source, now);
    const summary = container.querySelector(".member-shipping-summary");
    if (summary) {
      summary.hidden = !team.complete && (!team.known || team.pending === 0);
      summary.textContent = team.complete
        ? team.checkedIn +
          "/" +
          source.production.length +
          " checked in after finish"
        : "≈" + displayNumber(team.pending) + " awaiting check-in";
    }
    for (const button of container.querySelectorAll(
      '[data-rate-tip$="-shipped"]',
    )) {
      const member = source.production[parseInt(button.dataset.rateTip, 10)];
      button.classList.toggle(
        "has-backlog",
        !team.complete && estimateBacklog(member, source, now).pending > 0,
      );
    }
    if (activeRate?.dataset.rateTip.endsWith("-shipped")) showTip(activeRate);
  };
  function sortRows() {
    const column = columns.find((c) => c.key === sortKey);
    const value = (m) => {
      const v = column.value(m);
      return typeof v === "string" || Number.isFinite(v) ? v : null;
    };
    const sorted = [...rows].sort((a, b) => {
      const av = value(a),
        bv = value(b);
      // Unknown data stays last in either direction. Ties keep server order.
      if (av === null || bv === null)
        return av === bv ? a.index - b.index : av === null ? 1 : -1;
      const order =
        typeof av === "string"
          ? av.localeCompare(bv, undefined, {
              numeric: true,
              sensitivity: "base",
            })
          : av - bv;
      return (
        (sortDirection === "ascending" ? order : -order) || a.index - b.index
      );
    });
    const body = container.querySelector("tbody");
    const existing = new Map(
      [...body.querySelectorAll(".member-row")].map((row) => [
        Number(row.dataset.memberIndex),
        row,
      ]),
    );
    const fragment = container.ownerDocument.createDocumentFragment();
    for (const member of sorted) {
      const row = existing.get(member.index);
      const details = row.getAttribute("aria-controls");
      fragment.append(row);
      if (details) fragment.append(container.querySelector("#" + details));
    }
    body.append(fragment);
    for (const heading of container.querySelectorAll("th[data-member-sort]")) {
      const key = heading.dataset.memberSort;
      const active = key === sortKey;
      if (active) heading.setAttribute("aria-sort", sortDirection);
      else heading.removeAttribute("aria-sort");
      const next = active
        ? sortDirection === "ascending"
          ? "descending"
          : "ascending"
        : columns.find((c) => c.key === key).direction || "descending";
      heading
        .querySelector("button")
        .setAttribute(
          "aria-label",
          "Sort " + columns.find((c) => c.key === key).label + " " + next,
        );
    }
  }
  function toggle(row) {
    const details = container.querySelector(
      "#" + row.getAttribute("aria-controls"),
    );
    details.hidden = !details.hidden;
    const expanded = String(!details.hidden);
    row.setAttribute("aria-expanded", expanded);
    row
      .querySelector("[data-member-gear]")
      .setAttribute("aria-expanded", expanded);
  }
  container.addEventListener("click", (event) => {
    const sort = event.target.closest("button[data-member-sort]");
    if (sort) {
      hideTip();
      const key = sort.dataset.memberSort;
      sortDirection =
        key === sortKey
          ? sortDirection === "ascending"
            ? "descending"
            : "ascending"
          : columns.find((c) => c.key === key).direction || "descending";
      sortKey = key;
      sortRows();
      return;
    }
    const trigger = tipTrigger(event.target);
    if (trigger) {
      const tip = container.querySelector(".member-rate-tip");
      if (
        trigger.hasAttribute("data-gear-tip") &&
        pinnedTip === trigger &&
        tip &&
        !tip.hidden
      )
        hideTip();
      else showTip(trigger, { pin: true });
      return;
    }
    const row = event.target.closest(".member-row[data-member-row]");
    if (row && container.contains(row)) toggle(row);
  });
  container.addEventListener("keydown", (event) => {
    if (
      event.target.matches("[data-gear-tip]") &&
      isCompactGear() &&
      ["Enter", " "].includes(event.key)
    ) {
      event.preventDefault();
      const tip = container.querySelector(".member-rate-tip");
      if (pinnedTip === event.target && tip && !tip.hidden) hideTip();
      else showTip(event.target, { pin: true });
      return;
    }
    if (
      event.target.matches(".member-row[data-member-row]") &&
      ["Enter", " "].includes(event.key)
    ) {
      event.preventDefault();
      toggle(event.target);
    }
  });
  function render(farm) {
    const next = farm?.type === 3 ? farm.contractForecast : null;
    const members = next?.production;
    if (source === next && contract === farm?.contractId) {
      updateAges();
      return;
    }
    hideTip();
    tips.clear();
    tipJokes.clear();
    source = next;
    contract = farm?.contractId;
    container.hidden = !members?.length;
    if (container.hidden) {
      container.innerHTML = "";
      return;
    }
    const finished = contractComplete(next);
    rows = members.map((m, index) => ({ ...m, index }));
    const maxSize =
      Number.isFinite(next.maxCoopSize) && next.maxCoopSize > 0
        ? next.maxCoopSize
        : null;
    const memberCount = maxSize
      ? `${rows.length}/${maxSize} members`
      : `${rows.length} ${rows.length === 1 ? "member" : "members"}`;
    container.innerHTML =
      '<div class="member-heading">Coop <span>' +
      memberCount +
      '</span><span class="member-shipping-summary" hidden></span>' +
      (validTime(next.observedAt)
        ? '<span class="member-updated">Updated <time data-team-updated datetime="' +
          new Date(next.observedAt * 1000).toISOString() +
          '" title="' +
          esc(
            "Team data retrieved " +
              new Date(next.observedAt * 1000).toLocaleString(),
          ) +
          '"></time></span>'
        : "") +
      '</div><div class="member-table-scroll"><table class="member-table"><caption class="sr-only">Contract members</caption><thead><tr>' +
      columns
        .map(
          (column) =>
            '<th scope="col" data-member-sort="' +
            column.key +
            '"><button type="button" class="member-sort" data-member-sort="' +
            column.key +
            '">' +
            column.label +
            "</button></th>",
        )
        .join("") +
      '<th scope="col">Artifacts</th></tr></thead><tbody>' +
      rows
        .map((m) => {
          const name = memberName(m);
          const items = m.artifacts?.map(resolveMemberArtifact);
          const boosts = m.activeBoosts?.filter(
            (b) => b.timeRemaining == null || b.timeRemaining > 0,
          );
          const expandable = items?.length || boosts?.length;
          const rowId = "member-gear-" + m.index;
          const rates = memberRates(m);
          const rateJoke =
            rates.productionDelivered && rates.shippingDelivered
              ? "contractConnection"
              : rates.shippingDelivered
                ? "shippingLimited"
                : rates.productionDelivered
                  ? Number.isFinite(m.population) &&
                    m.capacity > 0 &&
                    m.population >= m.capacity * 0.999
                    ? "habitatsFull"
                    : "layingLimited"
                  : null;
          for (const kind of ["lay", "ship", "delivered"]) {
            tips.set(m.index + "-" + kind, () =>
              memberRateDetails(m, items, farm, kind, rates),
            );
            if (rateJoke) tipJokes.set(m.index + "-" + kind, rateJoke);
          }
          tips.set(m.index + "-eb", () => memberEarningsDetails(m, items));
          tipJokes.set(m.index + "-eb", "earningsBonus");
          tips.set(m.index + "-shipped", () => memberShippedDetails(m, next));
          tipJokes.set(m.index + "-shipped", "teamContribution");
          const hasCheckInTime = validTime(m.lastFarmSaveAt);
          const finalCheckIn = finished
            ? checkedInAfterFinish(m, next)
              ? { icon: "✓", label: "Final check-in complete" }
              : { icon: "×", label: "Awaiting final check-in" }
            : null;
          if (items?.length)
            items.forEach((a, i) => {
              if (a)
                tips.set(m.index + "-gear-" + i, () => memberGearDetails(a));
            });
          return (
            '<tr class="member-row' +
            (m.isOwn ? " member-own" : "") +
            '" data-member-index="' +
            m.index +
            '"' +
            (expandable
              ? ' data-member-row tabindex="0" aria-expanded="false" aria-controls="' +
                rowId +
                '"'
              : "") +
            '><th scope="row"><span class="member-name">' +
            esc(name) +
            "</span>" +
            (m.isOwn ? '<span class="member-you">You</span>' : "") +
            "</th><td>" +
            (hasCheckInTime
              ? '<time data-check-in="' +
                m.lastFarmSaveAt +
                '" datetime="' +
                new Date(m.lastFarmSaveAt * 1000).toISOString() +
                '">' +
                relativeAge(m.lastFarmSaveAt) +
                "</time>"
              : "—") +
            (finalCheckIn
              ? '<span class="member-final-check-in" role="img" aria-label="' +
                finalCheckIn.label +
                '" title="' +
                finalCheckIn.label +
                '">' +
                finalCheckIn.icon +
                "</span>"
              : "") +
            "</td>" +
            rateCell(m.shipped, false, m.index + "-shipped", tooltipId) +
            rateCell(
              m.rate == null ? null : m.rate * 3600,
              false,
              m.index + "-delivered",
              tooltipId,
            ) +
            rateCell(
              rates.production,
              rates.productionDelivered,
              m.index + "-lay",
              tooltipId,
            ) +
            rateCell(
              rates.shipping,
              rates.shippingDelivered,
              m.index + "-ship",
              tooltipId,
            ) +
            rateCell(m.eb, false, m.index + "-eb", tooltipId, "%") +
            "<td>" +
            (expandable
              ? '<button type="button" class="member-gear-toggle" data-member-gear tabindex="-1" aria-label="' +
                esc("Artifacts, stones and boosts for " + name) +
                '" aria-expanded="false" aria-controls="' +
                rowId +
                '">' +
                (items?.length ? miniGear(items) : "Boosts") +
                '<span class="member-chevron" aria-hidden="true">⌄</span></button>'
              : '<span class="member-unshared">' +
                (items ? "None" : "Not shared") +
                "</span>") +
            "</td></tr>" +
            (expandable
              ? '<tr id="' +
                rowId +
                '" class="member-gear-row" hidden><td colspan="8">' +
                (items?.length
                  ? gearCards(items, m.artifactSlots || items.length, {
                      prefix: m.index + "-gear",
                      tooltipId,
                    })
                  : "") +
                memberBoosts(boosts) +
                "</td></tr>"
              : "")
          );
        })
        .join("") +
      `</tbody></table></div><div id="${tooltipId}" class="member-rate-tip" role="tooltip" hidden></div>`;
    sortRows();
    updateAges();
  }
  return { render, updateAges };
}
