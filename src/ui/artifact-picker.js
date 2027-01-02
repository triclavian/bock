import { RARITIES } from "../domain/catalog.js";
import { esc, image } from "./display.js";

export const artifactTitle = (a) =>
  "T" + a.tier + " " + RARITIES[a.rarity] + " " + a.family;
const normalize = (text) =>
  String(text)
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[’']/g, "")
    .toLowerCase();
const tokens = (text) => normalize(text).trim().split(/\s+/).filter(Boolean);

export function customArtifactChoices(slots, available, slot) {
  const selectedUids = new Set(slots.filter(Boolean).map((a) => a.uid));
  const arrangements = new Map();
  for (const a of available) {
    const key = JSON.stringify([
      a.key,
      a.slots,
      a.stones.map((s) => s.key).sort(),
    ]);
    if (!arrangements.has(key) || selectedUids.has(a.uid))
      arrangements.set(key, a);
  }
  const sorted = [...arrangements.values()].sort(
    (a, b) =>
      a.family.localeCompare(b.family) ||
      b.tier - a.tier ||
      b.rarity - a.rarity ||
      String(a.uid).localeCompare(String(b.uid)),
  );
  return [
    {
      uid: "",
      artifact: null,
      blocked: false,
      searchText: "empty slot remove artifact clear slot",
    },
    ...sorted.map((a) => {
      const occupied = slots.findIndex((x, i) => i !== slot && x?.id === a.id);
      const empty = Math.max(0, a.slots - a.stones.length);
      return {
        uid: a.uid,
        artifact: a,
        blocked: occupied >= 0,
        occupied,
        searchText: normalize(
          [
            artifactTitle(a),
            a.name,
            a.effect,
            "tier " + a.tier,
            "T" + a.tier + RARITIES[a.rarity][0],
            a.slots + " slots sockets",
            empty + " empty slots sockets",
            a.quantity + " owned",
            a.stones.length ? "" : "no stones",
            ...a.stones.flatMap((s) => [
              s.name,
              s.family,
              s.effect,
              "T" + s.tier,
              "tier " + s.tier,
            ]),
            occupied >= 0
              ? "family already selected in slot " + (occupied + 1)
              : "",
          ]
            .filter(Boolean)
            .join(" "),
        ),
      };
    }),
  ];
}

export function searchCustomArtifacts(choices, query) {
  const terms = tokens(query);
  return choices.filter((choice) =>
    terms.every((term) => choice.searchText.includes(term)),
  );
}

function optionHtml(choice, slot, index, selectedUid) {
  const a = choice.artifact;
  const stones = a?.stones.length
    ? a.stones
        .map((s) => "T" + s.tier + " " + s.family + " · " + s.effect)
        .join("; ")
    : a
      ? "No stones · " + a.slots + (a.slots === 1 ? " slot" : " slots")
      : "Leave this slot empty";
  return (
    '<div class="custom-picker-option" role="option" id="custom-option-' +
    slot +
    "-" +
    index +
    '" data-custom-choice="' +
    esc(choice.uid) +
    '" aria-selected="' +
    (choice.uid === selectedUid) +
    '" aria-disabled="' +
    choice.blocked +
    '">' +
    (a
      ? image(a)
      : '<span class="custom-picker-empty" aria-hidden="true">×</span>') +
    "<div><strong>" +
    esc(a ? a.family : "Empty slot") +
    "</strong>" +
    (a
      ? "<span>T" +
        a.tier +
        " " +
        esc(RARITIES[a.rarity]) +
        " · " +
        esc(a.effect) +
        "</span>"
      : "") +
    "<small>" +
    esc(stones) +
    "</small>" +
    (choice.blocked
      ? '<small class="custom-picker-blocked">Family already in slot ' +
        (choice.occupied + 1) +
        "</small>"
      : "") +
    "</div></div>"
  );
}

// Delegated listeners survive loadout/table rerenders. Search changes only the
// popup; a selection invokes the existing loadout calculation once.
export function mountCustomArtifactPicker(root, { getContext, onSelect }) {
  const doc = root.ownerDocument;
  let activeSlot = null;
  let choices = [];
  let shown = [];
  let activeIndex = -1;
  const element = (prefix) => doc.getElementById(prefix + activeSlot);
  const activate = (index) => {
    activeIndex = index;
    const input = element("custom-search-");
    const options =
      element("custom-results-")?.querySelectorAll('[role="option"]') || [];
    options.forEach((option, i) =>
      option.classList.toggle("active", i === index),
    );
    if (options[index]) {
      input.setAttribute("aria-activedescendant", options[index].id);
      options[index].scrollIntoView?.({ block: "nearest" });
    } else input?.removeAttribute("aria-activedescendant");
  };
  const close = (restoreFocus = false) => {
    if (activeSlot === null) return;
    const button = element("custom-slot-");
    const popup = element("custom-popup-");
    if (popup) popup.hidden = true;
    button?.setAttribute("aria-expanded", "false");
    button?.closest(".custom-slot")?.classList.remove("picker-open");
    popup?.parentElement.classList.remove("opens-up");
    element("custom-search-")?.setAttribute("aria-expanded", "false");
    activeSlot = null;
    if (restoreFocus) button?.focus({ preventScroll: true });
  };
  const filter = (query, preferSelected = false) => {
    const matches = searchCustomArtifacts(choices, query);
    shown = matches.slice(0, 40);
    const selectedUid = getContext()?.slots[activeSlot]?.uid || "";
    element("custom-results-").innerHTML = shown.length
      ? shown
          .map((choice, i) => optionHtml(choice, activeSlot, i, selectedUid))
          .join("")
      : '<div class="custom-picker-no-results">No matches. Try another name, stone, or effect.</div>';
    element("custom-count-").textContent =
      matches.length > shown.length
        ? "Showing " +
          shown.length +
          " of " +
          matches.length +
          " matches · keep typing to narrow"
        : matches.length + (matches.length === 1 ? " match" : " matches");
    let first = preferSelected
      ? shown.findIndex(
          (choice) => choice.uid === selectedUid && !choice.blocked,
        )
      : -1;
    if (first < 0)
      first = shown.findIndex(
        (choice) => !choice.blocked && (!!query || !!choice.artifact),
      );
    if (first < 0) first = shown.findIndex((choice) => !choice.blocked);
    activate(first);
  };
  const open = (slot, query = "") => {
    const context = getContext();
    if (!context || slot < 0 || slot >= context.slots.length) return;
    close();
    activeSlot = slot;
    choices = customArtifactChoices(context.slots, context.available, slot);
    element("custom-popup-").hidden = false;
    element("custom-slot-").setAttribute("aria-expanded", "true");
    element("custom-slot-")
      .closest(".custom-slot")
      .classList.add("picker-open");
    const bounds = element("custom-slot-").getBoundingClientRect();
    const below = (doc.defaultView?.innerHeight || 800) - bounds.bottom - 12;
    const above = bounds.top - 12;
    const opensUp = below < 360 && above > below;
    const popup = element("custom-popup-");
    popup.parentElement.classList.toggle("opens-up", opensUp);
    popup.style.setProperty(
      "--custom-picker-room",
      Math.max(100, (opensUp ? above : below) - 105) + "px",
    );
    popup.style.setProperty("--picker-shift", "0px");
    const view = doc.defaultView;
    const viewWidth =
      view?.visualViewport?.width ||
      doc.documentElement?.clientWidth ||
      view?.innerWidth ||
      0;
    if (viewWidth) {
      const rect = popup.getBoundingClientRect();
      if (rect.width > 0) {
        const left = Math.max(
          12,
          Math.min(rect.left, viewWidth - rect.width - 12),
        );
        popup.style.setProperty("--picker-shift", left - rect.left + "px");
      }
    }
    const input = element("custom-search-");
    input.value = query;
    input.setAttribute("aria-expanded", "true");
    filter(query, !query);
    input.focus({ preventScroll: true });
  };
  const choose = (uid) => {
    const choice = shown.find((item) => item.uid === uid);
    if (!choice || choice.blocked) return;
    const slot = activeSlot;
    close();
    onSelect(slot, uid);
  };
  root.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-custom-slot]");
    if (trigger) {
      const slot = +trigger.dataset.customSlot;
      if (slot === activeSlot) close(true);
      else open(slot);
      return;
    }
    const option = event.target.closest("[data-custom-choice]");
    if (option && activeSlot !== null) choose(option.dataset.customChoice);
  });
  root.addEventListener("input", (event) => {
    if (event.target.matches("[data-custom-search]") && activeSlot !== null)
      filter(event.target.value);
  });
  root.addEventListener("keydown", (event) => {
    const trigger = event.target.closest("[data-custom-slot]");
    if (trigger) {
      if (["ArrowDown", "ArrowUp"].includes(event.key)) {
        event.preventDefault();
        open(+trigger.dataset.customSlot);
      } else if (
        event.key.length === 1 &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        event.key !== " "
      ) {
        event.preventDefault();
        open(+trigger.dataset.customSlot, event.key);
      }
      return;
    }
    if (!event.target.matches("[data-custom-search]") || activeSlot === null)
      return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    } else if (event.key === "Tab") close();
    else if (event.key === "Enter") {
      event.preventDefault();
      if (shown[activeIndex]) choose(shown[activeIndex].uid);
    } else if (["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      const indices = shown.flatMap((choice, i) => (choice.blocked ? [] : [i]));
      if (!indices.length) return;
      const position = indices.indexOf(activeIndex);
      const next =
        (position + (event.key === "ArrowDown" ? 1 : -1) + indices.length) %
        indices.length;
      activate(indices[next]);
    }
  });
  root.addEventListener("mousedown", (event) => {
    if (event.target.closest("[data-custom-choice]")) event.preventDefault();
  });
  doc.addEventListener("pointerdown", (event) => {
    if (
      activeSlot !== null &&
      !element("custom-popup-")?.parentElement.contains(event.target)
    )
      close();
  });
  doc.addEventListener("focusin", (event) => {
    if (
      activeSlot !== null &&
      !element("custom-popup-")?.parentElement.contains(event.target)
    )
      close();
  });
  return { close };
}
