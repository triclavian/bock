import { COMPLETION_FACTS } from "../domain/completion.js";
import { assetUrl } from "./asset-url.js";
import { $, durationMinutes, esc, eventTime, statIcon } from "./display.js";

const count = (n) => n.toLocaleString();
const tipRow = (label, value) =>
  `<span class="craft-tip-row"><span>${esc(label)}</span><b>${esc(value)}</b></span>`;

function shipFlightTip(
  { launchStars, artifacts, milestones, zeroG, normalCapacity },
  id,
) {
  const rows = [
    tipRow("Stars at launch", launchStars == null ? "—" : launchStars + "★"),
    tipRow("Loot slots at launch", artifacts == null ? "—" : count(artifacts)),
  ];
  if (zeroG != null) rows.push(tipRow("Current Zero-G (Epic)", zeroG + "/10"));
  if (normalCapacity != null && normalCapacity !== artifacts)
    rows.push(tipRow("Regular slots at current Zero-G", count(normalCapacity)));
  if (milestones) {
    const { stars, max, next, maximum } = milestones;
    rows.push(tipRow("Unlocked stars", `${stars}/${max}★`));
    if (next && maximum) {
      const slots = milestones.slots ?? 1;
      const goal = (label, { level, flights, flightSeconds }) =>
        tipRow(
          `${label} (${level}★)`,
          `${count(flights)} ${flights === 1 ? "flight" : "flights"}` +
            (flightSeconds === null
              ? ""
              : " · " +
                (flightSeconds === 0
                  ? "Now"
                  : durationMinutes(flightSeconds / 60))),
        );
      rows.push(
        `<span class="craft-tip-section"><span class="craft-tip-heading">Same voyage · ${slots === 1 ? "1 ship at a time" : `${slots} ships at once`}</span>` +
          goal("Next star", next) +
          goal("Max stars", maximum) +
          "</span>",
      );
    } else if (stars === max)
      rows.push('<span class="craft-tip-heading">Max stars reached</span>');
  }
  return `<span class="ship-flight-tip" role="tooltip" id="${id}">${rows.join("")}</span>`;
}

const shipIcons = new Map([
  ["Chicken One", "chicken_1"],
  ["Chicken Nine", "chicken_9"],
  ["Chicken Heavy", "chicken_heavy"],
  ["Quintillion Chicken", "millenium_chicken"],
  ["Cornish-Hen Corvette", "corellihen_corvette"],
  ["Defihent", "defihent"],
  ["BCR", "bcr"],
  ["Galeggtica", "galeggtica"],
  ["Voyegger", "voyegger"],
  ["Henerprise", "henerprise"],
  ["Atreggies Henliner", "atreggies"],
]);

export function shipImage(name, size = 36) {
  const icon = shipIcons.get(name);
  return icon
    ? `<img width="${size}" height="${size}" alt="" src="${assetUrl("/assets/afx_ship_" + icon + ".png")}">`
    : `<span class="section-glyph" aria-hidden="true">${statIcon("rocket")}</span>`;
}

export function shipStars({ name, launchStars }) {
  if (!Number.isInteger(launchStars) || launchStars < 0) return "";
  const max = COMPLETION_FACTS.ships.find((ship) => ship.name === name)
    ?.requirements.length;
  if (!max || launchStars > max) return "";
  const filled = launchStars;
  return `<span class="ship-stars" role="img" aria-label="${launchStars} ${launchStars === 1 ? "star" : "stars"} at launch">${"★".repeat(filled)}<span>${"☆".repeat(max - filled)}</span></span>`;
}

export function shipRow(flight, index, showDetails = false) {
  const seconds = flight.durationSeconds;
  const { name, voyage, target, returnsAt, returned } = flight;
  const id = "ship-flight-tip-" + index;
  const arrival = Number.isFinite(returnsAt)
    ? new Date(returnsAt * 1000)
    : null;
  const timing =
    arrival && !returned
      ? `<span class="ship-flight-timing">
          <strong data-ship-return="${returnsAt}"></strong>
          ${seconds > 0 ? `<progress aria-label="Flight time remaining" max="${seconds}"></progress><b class="flight-percent"></b>` : ""}
          <time datetime="${arrival.toISOString()}"></time>
        </span>`
      : "";
  return `<li>
    <div class="ship-flight-info">
      ${shipImage(name, 42)}
      <span class="ship-flight-details" data-joke="shipFlights" tabindex="0" aria-describedby="${id}">
        <strong>${esc(name)}</strong>
        ${shipStars(flight)}
        ${shipFlightTip(flight, id)}
      </span>
      ${voyage ? `<span class="flight-voyage">${esc(voyage)}</span>` : ""}
      ${showDetails ? `<div class="ship-flight-meta">${flight.virtue ? "Virtue" : "Home"} · Loot slots <b>${flight.artifacts ?? "—"}</b> · Target <b>${esc(target || "None")}</b></div>` : target ? `<div class="ship-flight-meta">Target <b>${esc(target)}</b></div>` : ""}
    </div>
    ${timing}
    <strong class="ship-flight-ready"${returned ? "" : " hidden"}>Ready to collect</strong>
    ${!arrival && !returned ? '<span class="ship-flight-unknown">Return time unavailable</span>' : ""}
    ${showDetails ? `<button class="view-flight" aria-haspopup="dialog" data-flight="${index}">Mission details</button>` : ""}
  </li>`;
}

export function renderShipFlights(flights, onVirtue = false) {
  const panel = $("ship-flights");
  panel.hidden = !flights?.length;
  const icon = $("ship-flights-icon");
  if (!icon.firstChild) icon.innerHTML = statIcon("rocket");
  const home = [],
    virtue = [];
  (flights || []).forEach((flight, i) => {
    (flight.virtue ? virtue : home).push(shipRow(flight, i));
  });
  const group = (name, rows, iconName, showHeading) =>
    rows.length
      ? `<div class="ship-flight-group">${showHeading ? `<h3 class="flight-origin"><span class="section-glyph">${statIcon(iconName)}</span>${name}</h3>` : ""}<ul>${rows.join("")}</ul></div>`
      : "";
  const homeGroup = group(
    "Home Farm",
    home,
    "farm",
    onVirtue || virtue.length > 0,
  );
  const virtueGroup = group(
    "Virtue",
    virtue,
    "truth",
    !onVirtue || home.length > 0,
  );
  $("ship-flights-list").innerHTML = onVirtue
    ? virtueGroup + homeGroup
    : homeGroup + virtueGroup;
  updateShipCountdowns();
}

export function updateShipCountdowns(now = Date.now() / 1000) {
  const panel = $("ship-flights");
  if (panel.hidden) return;
  for (const countdown of panel.querySelectorAll("[data-ship-return]")) {
    const returnsAt = Number(countdown.dataset.shipReturn);
    const remaining = returnsAt - now;
    const ready = remaining <= 0;
    const timing = countdown.closest(".ship-flight-timing");
    timing.hidden = ready;
    countdown.closest("li").querySelector(".ship-flight-ready").hidden = !ready;
    if (!ready) {
      const remainingText = durationMinutes(remaining / 60) + " left";
      if (countdown.textContent !== remainingText)
        countdown.textContent = remainingText;
      const bar = timing.querySelector("progress");
      if (bar) {
        bar.value = Math.min(bar.max, remaining);
        const percent = timing.querySelector(".flight-percent");
        const label = Math.ceil((100 * bar.value) / bar.max) + "%";
        if (percent.textContent !== label) percent.textContent = label;
      }
      const arrival = timing.querySelector("time");
      const label = eventTime(returnsAt, now);
      if (arrival.textContent !== label) arrival.textContent = label;
    }
  }
  const total = panel.querySelectorAll("li").length;
  const ready = panel.querySelectorAll(
    ".ship-flight-ready:not([hidden])",
  ).length;
  const unknown = panel.querySelectorAll(".ship-flight-unknown").length;
  const flying = total - ready - unknown;
  const summary = [
    flying ? flying + " in flight" : "",
    ready ? ready + " ready" : "",
    unknown ? unknown + " ETA unknown" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const label = $("ship-flights-count");
  if (label.textContent !== summary) label.textContent = summary;
}
