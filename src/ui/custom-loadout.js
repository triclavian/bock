import { card } from "./inventory.js";
import { esc, displayNumber, bonusPercent, fmt } from "./display.js";
import { artifactTitle } from "./artifact-picker.js";
import { meaningfulChange } from "../domain/comparison.js";

export function customSetKey(farm) {
  const domain = farm?.eggId >= 50 && farm?.eggId <= 54 ? "virtue:" : "normal:";
  return (
    domain +
    (farm?.snapshotOnly
      ? "progress"
      : farm?.contractId
        ? "contract:" + farm.contractId
        : "farm:" + (farm?.index ?? "none"))
  );
}

export function customSlotItems(state, available, actualSlots, farm) {
  const key = customSetKey(farm);
  const saved = Object.hasOwn(state.customSets, key)
    ? state.customSets[key]
    : actualSlots.map((a) => a?.uid || null);
  const families = new Set();
  const owned = new Map(available.map((a) => [a.uid, a]));
  const count = Math.min(state.params.slots, state.profile.slots);
  const slots = Array.from({ length: count }, (_, i) => {
    const a = owned.get(saved[i]);
    if (!a || families.has(a.id)) return null;
    families.add(a.id);
    return a;
  });
  state.customSets[key] = slots.map((a) => a?.uid || null);
  return slots;
}

export function selectCustomArtifact(
  state,
  available,
  actualSlots,
  farm,
  slot,
  uid,
) {
  const slots = customSlotItems(state, available, actualSlots, farm);
  if (!Number.isInteger(slot) || slot < 0 || slot >= slots.length) return false;
  const artifact = uid ? available.find((a) => a.uid === uid) : null;
  if (uid && !artifact) return false;
  if (artifact && slots.some((a, i) => i !== slot && a?.id === artifact.id))
    return false;
  state.customSets[customSetKey(farm)][slot] = artifact?.uid || null;
  return true;
}

export function customLoadoutHtml(slots) {
  return slots
    .map((selected, i) => {
      const title = selected ? artifactTitle(selected) : "Search artifacts…";
      return (
        '<div class="custom-slot"><span class="custom-slot-label">Slot ' +
        (i + 1) +
        '</span><div class="custom-picker"><button type="button" class="custom-picker-trigger" id="custom-slot-' +
        i +
        '" data-custom-slot="' +
        i +
        '" aria-haspopup="listbox" aria-expanded="false" aria-controls="custom-results-' +
        i +
        '" aria-label="Choose artifact for slot ' +
        (i + 1) +
        ": " +
        esc(title) +
        '" title="' +
        esc(title) +
        '"><span>' +
        esc(title) +
        '</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg></button>' +
        '<div class="custom-picker-popup" id="custom-popup-' +
        i +
        '" hidden><input type="search" id="custom-search-' +
        i +
        '" data-custom-search="' +
        i +
        '" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="custom-results-' +
        i +
        '" aria-label="Search artifacts for slot ' +
        (i + 1) +
        '" placeholder="Name, tier, rarity, stone, effect…" autocomplete="off" autocapitalize="off" spellcheck="false" />' +
        '<p class="custom-picker-count" id="custom-count-' +
        i +
        '" role="status" aria-live="polite"></p><div class="custom-picker-results" id="custom-results-' +
        i +
        '" role="listbox" aria-label="Artifacts for slot ' +
        (i + 1) +
        '"></div></div></div>' +
        (selected
          ? card(selected)
          : '<article class="artifact empty-artifact"><div class="empty-state">Choose an artifact above</div></article>') +
        "</div>"
      );
    })
    .join("");
}

function metricValue(n, format) {
  if (!Number.isFinite(n)) return "—";
  if (format === "multiplier") return displayNumber(n) + "×";
  if (format === "percent") return fmt(n * 100) + "%";
  return displayNumber(n) + (format === "eb" ? "%" : "");
}

export function customDelta(value, baseline, lowerBetter = false) {
  if (!Number.isFinite(value) || !Number.isFinite(baseline))
    return { text: "—", kind: "" };
  if (!meaningfulChange(baseline, value)) return { text: "0%", kind: "" };
  const better = lowerBetter ? value < baseline : value > baseline;
  return {
    text: baseline === 0 ? "From 0" : bonusPercent(value / baseline),
    kind: better ? "gain" : "loss",
  };
}

export function customComparisonHtml(
  { rows, exceedsCapacity },
  { equipmentKnown, normal, droneBase, droneEvent, prestigeEvent },
) {
  let group = null;
  const body = rows
    .map((row) => {
      const heading =
        row.group !== group
          ? '<tr class="custom-stat-group"><th colspan="6" scope="colgroup">' +
            esc(row.group) +
            "</th></tr>"
          : "";
      group = row.group;
      const deltas = row.values
        .slice(1)
        .map((base) => customDelta(row.values[0], base, row.lowerBetter));
      return (
        heading +
        '<tr data-custom-stat="' +
        row.key +
        '"><th scope="row">' +
        esc(row.label) +
        "</th>" +
        row.values
          .map((n) => "<td>" + esc(metricValue(n, row.format)) + "</td>")
          .join("") +
        deltas
          .map(
            (d) =>
              '<td class="custom-delta ' +
              d.kind +
              '">' +
              esc(d.text) +
              "</td>",
          )
          .join("") +
        "</tr>"
      );
    })
    .join("");
  return (
    '<div class="custom-comparison-heading"><h3>Set comparison</h3><span>Same farm, population & research</span></div>' +
    (!equipmentKnown
      ? '<p class="custom-notice">Equipped gear is missing from this save; that comparison is unavailable.</p>'
      : "") +
    (exceedsCapacity
      ? '<p class="custom-notice">This set cannot hold the farm’s current population. Production rates are theoretical until you add enough habitat space.</p>'
      : "") +
    '<p class="custom-table-note">× values are multipliers over no artifacts. Lower research cost is better.</p>' +
    '<div class="custom-table-scroll" role="region" aria-label="Custom artifact stat comparison" tabindex="0"><table class="custom-stat-table"><caption class="sr-only">Custom set compared with currently equipped gear and no artifacts</caption><thead><tr><th scope="col">Stat</th><th scope="col">Custom</th><th scope="col">Equipped</th><th scope="col">No artifacts</th><th scope="col">Δ vs. equipped</th><th scope="col">Δ vs. none</th></tr></thead><tbody>' +
    body +
    "</tbody></table></div>" +
    '<details class="custom-assumptions"><summary>Comparison assumptions</summary><div>' +
    (normal
      ? '<label>Prestige event <select data-custom-prestige-event aria-label="Custom prestige event">' +
        [1, 2, 3, 4]
          .map(
            (n) =>
              '<option value="' +
              n +
              '"' +
              (n === prestigeEvent ? " selected" : "") +
              ">" +
              n +
              "×</option>",
          )
          .join("") +
        "</select></label>"
      : "") +
    (droneBase !== null
      ? '<label>Base drone gold <select data-custom-drone-base aria-label="Custom base drone gold">' +
        [3, 6, 12, 24]
          .map(
            (n) =>
              '<option value="' +
              n +
              '"' +
              (n === droneBase ? " selected" : "") +
              ">" +
              n +
              " GE</option>",
          )
          .join("") +
        '</select></label><label>Drone reward event <select data-custom-drone-event aria-label="Custom drone reward event">' +
        [1, 2, 3, 4]
          .map(
            (n) =>
              '<option value="' +
              n +
              '"' +
              (n === droneEvent ? " selected" : "") +
              ">" +
              n +
              "×</option>",
          )
          .join("") +
        "</select></label>"
      : "") +
    "</div><p>Artifact stones stay as saved. Farm rates include current active boosts and hold population fixed. Earnings and buying power use the Boosts setting." +
    (normal
      ? " Preload rows assume Bird Feed + Soul Beacon and use your prestige calibration."
      : "") +
    (droneBase === null
      ? " PoV drone rewards are relative; drop sizes are unknown."
      : " Drone estimates use the same arrival assumptions as the Drones tab.") +
    "</p></details>"
  );
}
