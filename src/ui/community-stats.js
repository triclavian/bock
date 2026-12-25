import { $, displayNumber, esc } from "./display.js";
import { assetUrl } from "./asset-url.js";
import { refreshJoke } from "./tooltip-humor.js";

const charts = [
  ["eb", "Base earnings bonus (%)", "afx_book_of_basan_4"],
  ["se", "Soul Eggs", "egg_soul"],
  ["te", "Truth Eggs", "egg_truth"],
  ["ge", "Golden Eggs", "icon_golden_egg"],
  ["legendaries", "Legendary artifacts", "afx_tungsten_ankh_4"],
  ["prestiges", "Prestiges", "r_icon_prestige_bonus"],
  ["crafts", "Lifetime crafts", "afx_gold_meteorite_3"],
  ["missions", "Completed missions", "afx_ship_atreggies"],
];

function icon(name) {
  return `<img alt="" src="${name ? assetUrl("/assets/" + name + ".png") : "/favicon.svg"}">`;
}

function share(value) {
  if (value == null) return null;
  return value === 0 ? "<1%" : value === 100 ? ">99%" : value + "%";
}

function highlight(image, value, label) {
  if (value == null) return "";
  return `<div>${icon(image)}<div><b>${esc(value)}</b><span>${label}</span></div></div>`;
}

function formatBound(n, whole) {
  if (!whole && n >= 1000 && n < 1e6 && n % 1000 === 0) return n / 1000 + "k";
  return displayNumber(n).replace(" ", "");
}

function rangeLabel(start, end, whole) {
  const format = (n) => formatBound(n, whole);
  if (end == null) return format(start) + "+";
  if (whole)
    return end === start + 1
      ? format(start)
      : format(start) + "–" + format(end - 1);
  return (start ? format(start) + " to " : "") + "<" + format(end);
}

function renderStats(stats) {
  const available = charts.filter(([key]) => stats[key]?.length);
  const scale = Math.max(
    1,
    ...available.flatMap(([key]) => stats[key].map((row) => row.percent)),
  );
  const chartsHtml = available
    .map(([key, title, image]) => {
      const whole = key !== "eb" && key !== "se" && key !== "ge";
      const rows = stats[key]
        .map(({ start, percent }, i, groups) => {
          const label = rangeLabel(start, groups[i + 1]?.start, whole);
          return `<li><span>${esc(label)}</span>
        <span class="community-bar" aria-hidden="true"><span style="width:${(100 * Math.max(0.5, percent)) / scale}%"></span></span>
        <b>${esc(share(percent))}</b></li>`;
        })
        .join("");
      return `<section><h3>${icon(image)}${title}</h3><ul>${rows}</ul></section>`;
    })
    .join("");
  const summary = [
    highlight(null, stats.tracked?.toLocaleString("en-US"), "Tracked farms"),
    highlight("egg_truth", share(stats.truth), "With Truth Eggs"),
    highlight("egg_of_prophecy", share(stats.prophecy), "With 200+ PE"),
  ].join("");
  return `${summary ? `<div class="community-summary">${summary}</div>` : ""}
    ${chartsHtml ? `<div class="community-charts">${chartsHtml}</div>` : ""}
    <p class="community-note">${chartsHtml ? "Updated daily. Figures are rounded and small groups are combined for privacy." : "We need more tracked saves to show a breakdown while keeping farms private."}</p>`;
}

export function mountCommunityStats() {
  const dialog = $("community-dialog");
  const content = $("community-content");
  if (!dialog || !content) return () => {};
  let loading = false;
  async function open() {
    if (!dialog.open) dialog.showModal();
    content.scrollTop = 0;
    if (loading) return;
    loading = true;
    if (!content.childElementCount)
      content.textContent = "Loading community stats…";
    try {
      const response = await fetch("/api/community-stats");
      if (!response.ok) throw Error();
      content.innerHTML = renderStats(await response.json());
      refreshJoke(content.querySelector(".community-note"), "communityStats");
    } catch {
      content.textContent =
        "Community stats are unavailable. Please try again later.";
    } finally {
      loading = false;
    }
  }
  const footerBtn = $("community-btn");
  if (footerBtn) footerBtn.onclick = open;
  for (const trigger of document.querySelectorAll("[data-community-stats]")) {
    trigger.addEventListener("click", open);
  }
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
  return open;
}
