import { assetUrl } from "../ui/asset-url.js";

const gold = "#ffda80",
  muted = "#cbc9ef",
  white = "#fff",
  ink = "#202039";

async function loadImage(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

// Keep each tier distinct. Balance the rows so a seventh item doesn't
// get a whole row to itself, even for collections with many duplicates.
export function collectionRows(rows) {
  const owned = rows
    .filter((r) => r.owned > 0)
    .sort((a, b) => b.owned - a.owned);
  const lines = [];
  for (let n = Math.ceil(owned.length / 6); n > 0; n--) {
    lines.push(owned.splice(0, Math.ceil(owned.length / n)));
  }
  return lines;
}

export async function downloadLuck(summary) {
  const { ranked: rows, highlights } = summary;
  const extra = highlights.length ? 124 : 0;
  const lines = collectionRows(rows),
    items = lines.flat();
  const icons = [
    ...new Set([...items, ...highlights].map((item) => item.icon)),
  ];
  const [logo, ...images] = await Promise.all([
    loadImage(
      document.querySelector('link[rel="icon"]')?.href || "/favicon.svg",
    ).catch(() => null),
    ...icons.map((icon) => loadImage(assetUrl("/assets/" + icon))),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  const stride = 186;
  canvas.height = 480 + extra + Math.max(1, lines.length) * stride;
  const ctx = canvas.getContext("2d");
  function box(x, y, w, h, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }
  function label(
    value,
    x,
    y,
    size,
    color = white,
    weight = 600,
    align = "left",
    limit = 1080,
  ) {
    ctx.font = `${weight} ${size}px system-ui, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, y, limit);
  }
  const background = ctx.createLinearGradient(0, 0, 1080, 350);
  background.addColorStop(0, "#15142c");
  background.addColorStop(1, "#373278");
  box(0, 0, 1080, canvas.height, 0, "#f6f6fb");
  box(0, 0, 1080, 344 + extra, 0, background);
  if (logo) ctx.drawImage(logo, 42, 31, 54, 54);
  label("Legendary Luck", logo ? 112 : 44, 71, 39, white, 750);
  label(summary.meta, 1036, 65, 21, muted, 500, "right", 540);
  box(44, 109, 992, 1, 0, "#ffffff30");
  const accent =
    summary.tone === "good"
      ? "#86ebba"
      : summary.tone === "bad"
        ? "#ffa5ae"
        : white;
  for (const [x, title, value, color] of [
    [44, "Owned", summary.owned, gold],
    [204, "Expected", summary.expected, white],
    [397, "Difference", summary.difference, accent],
  ]) {
    label(title, x, 159, 22, muted);
    label(value, x, 226, 54, color, 750, "left", 164);
  }
  if (summary.percentile) {
    label(summary.verdict, 44, 275, 25, accent, 700, "left", 264);
    label(summary.percentile, 555, 275, 24, white, 550, "right", 212);
    label(
      "Crafting " + summary.craftLabel,
      44,
      318,
      17,
      muted,
      600,
      "left",
      136,
    );
    label("Ships " + summary.shipLabel, 555, 318, 17, muted, 600, "right", 108);
    box(188, 306, 252, 9, 4, "#bdb8fa");
    if (summary.craft > 0)
      box(188, 306, (252 * summary.craft) / summary.mean, 9, 4, "#7770eb");
    const w = 425 / summary.bins.length;
    box(596, 130, 440, 189, 18, "#11112b65");
    const marker = summary.bins.findIndex((b) => b.here);
    const point = 604 + w * (marker + 0.5);
    // Put the key opposite the marker even when the two counts coincide.
    const keyX = point < 816 ? 846 : 614;
    box(keyX, 148, 10, 14, 2, "#e1dbff");
    label(
      "Expected " + summary.expected,
      keyX + 16,
      161,
      17,
      "#e1dbff",
      600,
      "left",
      154,
    );
    label(
      "You · " + summary.owned,
      point < 816
        ? Math.max(664, Math.min(780, point))
        : Math.min(964, Math.max(850, point)),
      162,
      19,
      gold,
      700,
      "center",
      115,
    );
    for (let i = 0; i < summary.bins.length; i++) {
      const b = summary.bins[i],
        x = 604 + i * w,
        h = Math.max(2, b.relative * 100);
      if (b.here)
        for (let y = 171; y < 276 - h; y += 6) box(point - 1, y, 2, 3, 0, gold);
      box(
        x + 1,
        276 - h,
        w - 2,
        h,
        2,
        b.here ? gold : b.expected ? "#e1dbff" : "#8984ef",
      );
      if (b.tick) label(b.i, x + w / 2, 302, 16, muted, 500, "center");
    }
  } else {
    label(summary.emptyMessage, 44, 293, 21, muted);
  }
  highlights.forEach((h, i) => {
    const x = 44 + i * 504,
      w = highlights.length === 1 ? 992 : 488;
    box(x, 346, w, 98, 16, "#ffffff10");
    box(x + 16, 363, 64, 64, 32, "#fff4db");
    ctx.drawImage(images[icons.indexOf(h.icon)], x + 21, 368, 54, 54);
    label(
      h.title.toUpperCase() + "  ·  " + h.percentile + " percentile",
      x + 96,
      372,
      15,
      muted,
      750,
    );
    label(h.name, x + 96, 403, 24, white, 750, "left", w - 244);
    label(h.comparison, x + 96, 429, 18, muted, 500);
    label(
      h.gap,
      x + w - 16,
      402,
      21,
      h.ahead ? "#86ebba" : "#ffa5ae",
      700,
      "right",
      124,
    );
  });
  ctx.translate(0, extra);
  label("My collection", 44, 400, 31, ink, 750);
  label(
    `${items.length} of ${rows.length} variants` +
      (summary.excludedCount ? ` · ${summary.excludedCount} excluded` : ""),
    1036,
    398,
    22,
    "#595974",
    600,
    "right",
  );

  lines.forEach((line, j) => {
    const width = Math.min(214, 1000 / line.length),
      y = 428 + j * stride;
    line.forEach((item, i) => {
      const center = 540 + (i - (line.length - 1) / 2) * width;
      box(center - width / 2 + 5, y, width - 10, stride - 14, 18, "#e5e5f0");
      box(center - width / 2 + 6, y + 1, width - 12, stride - 17, 17, white);
      ctx.globalAlpha = item.excluded ? 0.5 : 1;
      box(center - 44, y + 10, 88, 88, 44, "#fff4db");
      ctx.drawImage(
        images[icons.indexOf(item.icon)],
        center - 38,
        y + 16,
        76,
        76,
      );
      const badge = item.owned > 99 ? 64 : item.owned > 9 ? 52 : 42;
      box(center + 65 - badge, y + 9, badge, 30, 15, "#252342");
      label(
        "×" + item.owned,
        center + 65 - badge / 2,
        y + 31,
        18,
        gold,
        750,
        "center",
        badge - 6,
      );
      label(item.name, center, y + 121, 19, ink, 700, "center", width - 22);
      const tier = "T" + item.tier + "L";
      ctx.globalAlpha = 1;
      if (item.excluded) {
        box(center - 64, y + 130, 128, 28, 14, "#efedff");
        label(
          tier + " · Excluded",
          center,
          y + 150,
          16,
          "#514fc0",
          700,
          "center",
          118,
        );
        return;
      }
      if (item.percentile == null) {
        label(tier, center, y + 148, 16, "#906009", 700, "center");
        return;
      }
      const color =
        item.tone === "good"
          ? "#17754a"
          : item.tone === "bad"
            ? "#b53a30"
            : "#60607a";
      label(tier, center - 10, y + 143, 16, "#906009", 700, "right");
      label("·", center, y + 143, 16, "#85859b", 600, "center");
      label(item.percentile, center + 10, y + 143, 16, color, 700);
      box(center - 50, y + 155, 100, 4, 2, "#e4e4ef");
      box(center - 1, y + 152, 2, 10, 1, "#b4b4ca");
      box(center - 55 + item.rank, y + 152, 10, 10, 5, color);
    });
  });
  if (!items.length) {
    box(44, 428, 992, 150, 18, white);
    label(
      "Still hunting for my first legendary",
      540,
      512,
      29,
      ink,
      650,
      "center",
    );
  }
  ctx.translate(0, -extra);
  label("The Bock Stops Here", 44, canvas.height - 23, 19, "#514fc0", 750);
  label(
    "bock.triclavian.workers.dev",
    1036,
    canvas.height - 23,
    18,
    "#61617b",
    500,
    "right",
  );
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw Error("PNG export failed");
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = "Bock-Legendary-Luck.png";
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}
