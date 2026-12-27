import { nextJoke } from "./tooltip-jokes.js";

function setJoke(container, text) {
  if (!container) return;
  let line = container.querySelector(".tooltip-joke");
  if (!line) {
    line = container.ownerDocument.createElement("em");
    line.className = "tooltip-joke";
    container.append(line);
  }
  line.textContent = text;
}

// Keep flavor text available without adding lines to compact dashboard notes.
export function setJokeTip(container, id, text, info = "") {
  let tip = container.querySelector(".tracking-tooltip");
  if (!tip) {
    const doc = container.ownerDocument;
    const button = doc.createElement("button");
    button.type = "button";
    button.className = "tracking-help";
    button.textContent = "ⓘ";
    button.setAttribute("aria-label", info ? "Contract rules" : "Farm humor");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-describedby", id);
    tip = doc.createElement("span");
    tip.id = id;
    tip.className = "tracking-tooltip";
    tip.setAttribute("role", "tooltip");
    if (info) tip.textContent = info;
    button.append(tip);
    container.append(" ", button);
  }
  setJoke(tip, text);
}

export function refreshJoke(container, key) {
  if (container) setJoke(container, nextJoke(key));
}

// Owner is the current loaded profile/view, so ordinary redraws retain the line
// while a new farm load gets a fresh shuffle-bag entry.
const stableJokes = new WeakMap();
export function stableJoke(owner, scope, key) {
  let scopes = stableJokes.get(owner);
  if (!scopes) stableJokes.set(owner, (scopes = new Map()));
  let jokes = scopes.get(scope);
  if (!jokes) scopes.set(scope, (jokes = new Map()));
  if (!jokes.has(key)) jokes.set(key, nextJoke(key));
  return jokes.get(key);
}

export function mountTooltipHumor(doc) {
  const states = new WeakMap();
  function change(event, mode, entered) {
    const trigger = event.target.closest?.("[data-joke]");
    if (!trigger || trigger.contains(event.relatedTarget)) return;
    const state = states.get(trigger) || { hover: false, focus: false };
    const wasOpen = state.hover || state.focus;
    state[mode] = entered;
    states.set(trigger, state);
    if (!wasOpen && (state.hover || state.focus))
      refreshJoke(
        trigger.querySelector('[role="tooltip"]'),
        trigger.dataset.joke,
      );
  }
  doc.addEventListener("mouseover", (event) => change(event, "hover", true));
  doc.addEventListener("mouseout", (event) => change(event, "hover", false));
  doc.addEventListener("focusin", (event) => change(event, "focus", true));
  doc.addEventListener("focusout", (event) => change(event, "focus", false));
  doc.addEventListener(
    "click",
    (event) => {
      const trigger = event.target.closest?.(".tracking-help[data-joke]");
      if (!trigger || event.target.closest?.('[role="tooltip"]')) return;
      const state = states.get(trigger);
      if (!trigger.hasAttribute("data-open") && !state?.hover && !state?.focus)
        refreshJoke(
          trigger.querySelector('[role="tooltip"]'),
          trigger.dataset.joke,
        );
    },
    true,
  );
  doc.addEventListener(
    "toggle",
    (event) => {
      const details = event.target;
      if (details.matches?.("details[data-joke-details]") && details.open)
        refreshJoke(
          details.querySelector("[data-joke-target]") || details,
          details.dataset.jokeDetails,
        );
    },
    true,
  );
}
