import { gearCode, RARITIES } from "../domain/catalog.js";
import { assetUrl } from "../ui/asset-url.js";
import { number } from "./grid.js";

// Each loadout keeps its own tile. Pool images across rarities and sockets.
export async function inventoryPng(items, catalog) {
  const images = new Map();
  function preload(path) {
    if (images.has(path)) return;
    const img = new Image();
    img.src = assetUrl(path);
    images.set(path, img);
  }
  preload("/favicon.svg");
  const groups = new Map();
  for (const item of items) {
    const a = catalog.get(item.key);
    const sectionTitle =
      a.kind === "Artifact"
        ? RARITIES[a.rarity] + " artifacts"
        : a.kind === "Stone"
          ? "Loose stones"
          : a.kind === "Fragment"
            ? "Stone fragments"
            : "Ingredients";
    if (!groups.has(sectionTitle)) groups.set(sectionTitle, []);
    groups.get(sectionTitle).push(item);
    for (const key of [item.key, ...item.stones])
      if (catalog.has(key)) preload(catalog.get(key).image);
  }
  await Promise.all([...images.values()].map((img) => img.decode()));
  const sections = [...groups].sort(
    ([, a], [, b]) =>
      catalog.get(b[0].key).rarity - catalog.get(a[0].key).rarity,
  );
  const compact = items.length <= 4;
  const cols = Math.max(
    3,
    Math.min(items.length, Math.ceil(Math.sqrt(items.length * 0.65)), 7),
  );
  const step = 148,
    pad = 26,
    width = compact ? 620 : cols * step + pad * 2 - 10;
  const height = compact
    ? 122 + items.length * step
    : 132 +
      sections.reduce(
        (sum, [, list]) => sum + 62 + Math.ceil(list.length / cols) * step,
        0,
      );
  const canvas = document.createElement("canvas");
  // Keep the bitmap below mobile canvas limits even with many socket layouts.
  const scale = Math.min(2, 16380 / height, Math.sqrt(9e6 / (width * height)));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error();
  ctx.scale(scale, scale);
  const style = getComputedStyle(document.body);
  const color = (k) => style.getPropertyValue("--" + k).trim();
  function box(x, y, w, h, r, fill) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function label(text, x, y, size, fill, align = "left", max = width) {
    ctx.font = "bold " + size + "px system-ui, sans-serif";
    ctx.fillStyle = color(fill);
    ctx.textAlign = align;
    ctx.fillText(text, x, y, max);
  }
  function tile(item, x, y) {
    const a = catalog.get(item.key);
    const tone = RARITIES[a.rarity].toLowerCase();
    let fill = color("common-bg");
    if (a.rarity) {
      const glow = ctx.createRadialGradient(
        x + 69,
        y + 65,
        5,
        x + 69,
        y + 65,
        98,
      );
      glow.addColorStop(0, color(tone + "-soft"));
      glow.addColorStop(1, color("panel"));
      fill = glow;
    }
    box(x, y, 138, 138, 20, fill);
    label(gearCode(a), x + 9, y + 24, 21, a.rarity ? tone : "muted");
    if (item.equipped) {
      box(x + 106, y + 6, 26, 26, 13, color("truth-deep"));
      label("✓", x + 119, y + 26, 19, "panel", "center");
    }
    const stones = item.stones.map((k) => catalog.get(k)).filter(Boolean);
    const size = stones.length ? 82 : 94;
    ctx.drawImage(images.get(a.image), x + 69 - size / 2, y + 13, size, size);
    stones.forEach((s, i) => {
      const center = x + 69 + (i - (stones.length - 1) / 2) * 32;
      box(center - 16, y + 77, 32, 32, 16, color("panel"));
      ctx.drawImage(images.get(s.image), center - 14, y + 79, 28, 28);
    });
    label(
      "×" + number(item.quantity),
      x + 69,
      y + 130,
      24,
      "ink",
      "center",
      124,
    );
  }
  box(0, 0, width, height, 0, color("panel"));
  ctx.drawImage(images.get("/favicon.svg"), pad, 24, 64, 64);
  label(items[0].farm + " inventory", pad + 80, 54, 34, "ink");
  const count = (list) =>
    number(list.reduce((sum, item) => sum + item.quantity, 0));
  label(
    "Bock  ·  " + count(items) + (count(items) === "1" ? " item" : " items"),
    pad + 80,
    82,
    20,
    "accent",
  );
  let y = 105;
  if (compact) {
    for (const item of items) {
      const a = catalog.get(item.key);
      const x = pad + 160,
        remaining = width - x - pad;
      const rarity = RARITIES[a.rarity];
      tile(item, pad, y);
      const heading = a.kind === "Artifact" ? rarity : a.kind;
      label(
        heading + (item.equipped ? " · Equipped" : ""),
        x,
        y + 29,
        18,
        a.rarity ? rarity.toLowerCase() : "accent",
      );
      label(a.name, x, y + 62, 26, "ink", "left", remaining);
      if (a.effect) label(a.effect, x, y + 91, 19, "muted", "left", remaining);
      const sockets = item.stones.map((k) => catalog.get(k)).filter(Boolean);
      let offset = x;
      for (const stone of sockets) {
        ctx.drawImage(images.get(stone.image), offset, y + 99, 32, 32);
        label("T" + stone.tier, offset + 36, y + 122, 17, "ink");
        offset += 82;
      }
      if (a.slots > sockets.length)
        label(
          a.slots - sockets.length + " empty",
          offset,
          y + 122,
          17,
          "muted",
        );
      y += step;
    }
    return canvas;
  }
  for (const [title, list] of sections) {
    const rarity = catalog.get(list[0].key).rarity;
    const tone = rarity ? RARITIES[rarity].toLowerCase() : "ink";
    label(title, pad, y + 34, 26, tone);
    label(count(list), width - pad, y + 34, 24, tone, "right");
    y += 50;
    list.forEach((item, i) =>
      tile(item, pad + (i % cols) * step, y + Math.floor(i / cols) * step),
    );
    y += Math.ceil(list.length / cols) * step + 12;
  }
  if (items.some((i) => i.equipped))
    label("✓ Equipped", pad, y + 4, 19, "truth-deep");
  return canvas;
}
