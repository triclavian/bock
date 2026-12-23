export function glowLayer(rarity) {
  return [1, 2, 3].includes(rarity)
    ? `<artifact-glow aria-hidden="true" data-rarity="${rarity}"></artifact-glow>`
    : "";
}

export function glowIcon(img, rarity) {
  const layer = glowLayer(rarity);
  return layer ? `<span class="glow-icon">${img}${layer}</span>` : img;
}

export function gearIcon(img, code) {
  const match = /^T[1-4]([REL])$/i.exec(code);
  return match ? glowIcon(img, "REL".indexOf(match[1].toUpperCase()) + 1) : img;
}
