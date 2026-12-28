// Intentionally unmounted. Keep the preview and artwork out of public bundles
// until the manual calibration review in artwork/trophies/bock/README.md.
import { bockTrophies, trophyTiers } from "../domain/bock-trophies.js";
import { esc, displayNumber } from "../ui/display.js";
import { showDetails } from "./details.js";

export function mountBockTrophies(root, progress, imageUrl) {
  const badges = bockTrophies
    .map((item) => {
      const { value = null, level = null } =
        (progress || []).find((row) => row.id === item.id) || {};
      const tier = trophyTiers[(level || 1) - 1];
      const file = item.id + "-" + tier.toLowerCase() + ".webp";
      const art = `<img class="badge-art${level ? "" : " locked"}" src="${esc(imageUrl(file))}" alt="" width="90" height="144">`;
      const status =
        level == null
          ? "No record"
          : level
            ? tier
            : `${displayNumber(value)} / ${displayNumber(item.thresholds[0])}`;
      return { ...item, value, level, art, status };
    })
    .sort((a, b) => (b.level ?? -1) - (a.level ?? -1));
  const earned = badges.filter((b) => b.level).length;
  root.innerHTML = `<div class="bar"><h2>Bock trophies</h2><span class="trophy-count">${earned}/${badges.length}</span></div>
    <div class="badge-grid">${badges.map((b) => `<button type="button" aria-haspopup="dialog" data-badge="${esc(b.id)}" class="${b.level ? "held" : ""}">${b.art}<span><strong>${esc(b.name)}</strong><small>${b.level ? "✓ " : ""}${esc(b.status)}</small></span></button>`).join("")}</div>`;
  root.querySelectorAll("button").forEach((button, i) => {
    const b = badges[i];
    button.onclick = () => {
      const next =
        b.value != null && b.level < b.thresholds.length
          ? `<div class="badge-row"><span></span><span>To ${trophyTiers[b.level]}</span><b>${displayNumber(b.thresholds[b.level] - b.value)}</b></div>`
          : "";
      showDetails(
        b.name,
        b.status,
        `<div class="badge-info">${b.art}<p>${esc(b.metric)} · ${b.value == null ? "No record" : displayNumber(b.value)}</p>
       ${b.thresholds.map((target, index) => `<div class="badge-row"><span>${index < (b.level ?? 0) ? "✓" : ""}</span><span>${trophyTiers[index]}</span><b>${displayNumber(target)}</b></div>`).join("")}${next}</div>`,
      );
    };
  });
}
