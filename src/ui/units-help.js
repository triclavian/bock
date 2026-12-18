import { EGG_SUFFIXES, esc } from "./display.js";
import { refreshJoke } from "./tooltip-humor.js";

const NAMES = [
  "Thousand",
  "Million",
  "Billion",
  "Trillion",
  "Quadrillion",
  "Quintillion",
  "Sextillion",
  "Septillion",
  "Octillion",
  "Nonillion",
  "Decillion",
  "Undecillion",
  "Duodecillion",
  "Tredecillion",
  "Quattuordecillion",
  "Quindecillion",
  "Sexdecillion",
  "Septendecillion",
  "Octodecillion",
  "Novemdecillion",
  "Vigintillion",
  "Unvigintillion",
  "Duovigintillion",
  "Tresvigintillion",
  "Quattuorvigintillion",
  "Quinvigintillion",
  "Sesvigintillion",
  "Septemvigintillion",
  "Octovigintillion",
  "Novemvigintillion",
];

export function mountUnitsHelp(root) {
  const trigger = root.querySelector("button");
  const panel = root.querySelector('[role="tooltip"]');
  panel.innerHTML =
    '<div class="units-title">Number shortcuts</div>' +
    '<p class="units-intro">Small → big · each step ×1,000</p>' +
    '<ol class="units-grid">' +
    EGG_SUFFIXES.slice(1, -1)
      .map(
        (suffix, i) =>
          "<li><b>" +
          esc(suffix) +
          '</b><span class="units-power">10<sup>' +
          (i + 1) * 3 +
          '</sup></span><span class="units-name">' +
          esc(NAMES[i]) +
          "</span></li>",
      )
      .join("") +
    "</ol>";
  let pinned = false;
  const show = () => {
    if (panel.hidden) refreshJoke(panel, "numberUnits");
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
  };
  const hide = () => {
    pinned = false;
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
  };
  root.addEventListener("mouseenter", show);
  root.addEventListener("mouseleave", () => {
    if (!pinned && !root.contains(document.activeElement)) hide();
  });
  root.addEventListener("focusin", show);
  root.addEventListener("focusout", (event) => {
    if (!root.contains(event.relatedTarget)) hide();
  });
  trigger.addEventListener("click", () => {
    if (pinned) hide();
    else {
      pinned = true;
      show();
    }
  });
  document.addEventListener("pointerdown", (event) => {
    if (!root.contains(event.target)) hide();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      if (root.contains(document.activeElement)) trigger.focus();
      hide();
    }
  });
}
