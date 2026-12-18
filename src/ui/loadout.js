import { GOALS } from "../domain/catalog.js";
import { ENLIGHTENMENT_EGG } from "../domain/shared.js";
import { isPov } from "../domain/pov.js";
import { esc } from "./display.js";
import { card } from "./inventory.js";
export function loadoutHtml(
  state,
  { current, selected, slotIds, differences },
) {
  if (current && !selected?.equipmentKnown && !slotIds.some(Boolean))
    return '<div class="empty-state loadout-empty">Equipped artifacts unavailable.</div>';
  const emptyCard = (i, text) =>
    '<article class="artifact empty-artifact"><div class="art-tier">Slot ' +
    (i + 1) +
    '</div><div class="empty-state">' +
    text +
    "</div></article>";
  return current
    ? state.result.slotItems
        .map((a, i) =>
          a
            ? card(a)
            : emptyCard(
                i,
                slotIds[i]
                  ? "Artifact unavailable"
                  : selected?.equipmentKnown
                    ? "Empty slot"
                    : "Equipment unavailable",
              ),
        )
        .join("")
    : state.result.items
        .map((a, i) =>
          card(
            a,
            differences?.unchanged &&
              !(a.id === 8 && state.params.requiredGussets)
              ? null
              : differences?.cards[i],
          ),
        )
        .join("") +
        Array.from(
          {
            length: Math.max(0, state.params.slots - state.result.items.length),
          },
          (_, i) => emptyCard(i + state.result.items.length, "Empty slot"),
        ).join("");
}

export function goalAvailable(key, farm) {
  if (key === "delivery") return !farm?.snapshotOnly;
  if (key === "duration" || key === "prestige")
    return !isPov(farm) && farm?.eggId !== ENLIGHTENMENT_EGG;
  return true;
}

const mobileGoals = {
  wealth: "Cash",
  growth: "Growth",
  duration: "Duration",
};

function goalLabel(key) {
  const label = GOALS[key].short;
  return mobileGoals[key]
    ? `<span class="goal-full">${label}</span><span class="goal-short">${mobileGoals[key]}</span>`
    : label;
}

export function renderGoals(container, active, farm) {
  const keys = Object.keys(GOALS).filter((key) => goalAvailable(key, farm));
  // Keep keyboard focus when only the active goal changes.
  if (
    container.children.length !== keys.length ||
    keys.some((key, i) => container.children[i].dataset.goal !== key)
  ) {
    container.innerHTML = keys
      .map(
        (key) =>
          `<button type="button" class="goal" data-goal="${key}" title="${GOALS[key].name}">${goalLabel(key)}</button>`,
      )
      .join("");
  }
  for (const button of container.children) {
    const pressed = button.dataset.goal === active;
    button.classList.toggle("active", pressed);
    button.setAttribute("aria-pressed", String(pressed));
  }
}

export function durationSummary(items, { stonePool, resocket }) {
  const groups = new Map();
  for (const { stones } of items) {
    for (const stone of stones) {
      if (stone.id !== 31) continue;
      const group = groups.get(stone.key) ?? { stone, count: 0 };
      group.count++;
      groups.set(stone.key, group);
    }
  }
  if (!groups.size) {
    if (!stonePool.some((s) => s.id === 31 && s.quantity >= 1))
      return "No usable dilithium stones in this backup.";
    return resocket
      ? "No available sockets."
      : "Enable Optimize stones to place your dilithium.";
  }
  return [...groups.values()]
    .map(
      ({ count, stone }) =>
        `<b>${count} × T${stone.tier} dilithium</b> (${esc(stone.effect)} each)`,
    )
    .join(" · ");
}
