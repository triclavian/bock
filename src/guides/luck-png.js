import { comparisonBars, tickStride } from "./luck-chart.js";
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

// Keep each tier distinct. Balance the rows so a fifth item doesn't
// get a whole row to itself, even for collections with many duplicates.
export function collectionRows(rows) {
  const owned = rows
    .filter((r) => r.owned > 0)
    .sort((a, b) => b.owned - a.owned);
  const lines = [];
  for (let n = Math.ceil(owned.length / 4); n > 0; n--) {
    lines.push(owned.splice(0, Math.ceil(owned.length / n)));
  }
  return lines;
}

export function craftMisses(rows, minimum = 10) {
  if (!minimum) return [];
  return rows
    .filter(
      (r) =>
        !r.owned && !r.excluded && r.crafts >= minimum && r.craftChance > 0,
    )
    .sort((a, b) => b.craftChance - a.craftChance || b.crafts - a.crafts);
}

export async function downloadLuck(summary, playerName = "", minimum = 10) {
  const { ranked: rows, highlights } = summary;
  const name = String(playerName || "").trim();
  const lines = collectionRows(rows),
    items = lines.flat();
  const misses = craftMisses(rows, minimum);
  const icons = [
    ...new Set([...items, ...highlights, ...misses].map((item) => item.icon)),
  ];
  const [logo, ...images] = await Promise.all([
    loadImage(
      document.querySelector('link[rel="icon"]')?.href || "/favicon.svg",
    ).catch(() => null),
    ...icons.map((icon) => loadImage(assetUrl("/assets/" + icon))),
  ]);
  await document.fonts?.ready;
  const width = 720,
    pad = 32,
    inner = width - pad * 2;
  const chartY = 368,
    chartH = 192;
  const afterStats = summary.percentile ? chartY + chartH : 256;
  const highlightH = 88,
    highlightGap = 10;
  const headerH =
    afterStats +
    (highlights.length
      ? 16 +
        highlights.length * highlightH +
        (highlights.length - 1) * highlightGap
      : 0) +
    26;
  const gridY = headerH + 74,
    stride = 176,
    gridH = items.length ? lines.length * stride : 148;
  const missesY = gridY + gridH,
    missStride = 58;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height =
    missesY + (misses.length ? 100 + misses.length * missStride : 0) + 52;
  const ctx = canvas.getContext("2d");
  function box(x, y, w, h, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }
  const font = '"Google Sans Flex", ui-sans-serif, system-ui, sans-serif';
  function label(
    value,
    x,
    y,
    size,
    color = white,
    weight = 600,
    align = "left",
    limit = width,
  ) {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, y, limit);
  }
  const background = ctx.createLinearGradient(0, 0, width, headerH);
  background.addColorStop(0, "#15142c");
  background.addColorStop(1, "#373278");
  box(0, 0, width, canvas.height, 0, "#f6f6fb");
  box(0, 0, width, headerH, 0, background);
  if (logo) ctx.drawImage(logo, pad, 26, 54, 54);
  const titleX = logo ? pad + 68 : pad;
  label("Legendary Luck", titleX, 55, 33, white, 650);
  if (name) {
    ctx.font = `650 20px ${font}`;
    const nameW = Math.min(264, ctx.measureText(name).width);
    const pillW = nameW + 26,
      pillX = width - pad - pillW;
    box(pillX, 27, pillW, 34, 17, "#ffffff16");
    label(name, pillX + pillW / 2, 51, 20, muted, 650, "center", 264);
  }
  label(
    (summary.distinct ? "Unique artifacts" : "All copies") +
      " · " +
      summary.meta,
    titleX,
    79,
    17,
    muted,
    500,
    "left",
    width - pad - titleX,
  );
  box(pad, 100, inner, 1, 0, "#ffffff30");
  const accent =
    summary.tone === "good"
      ? "#86ebba"
      : summary.tone === "bad"
        ? "#ffa5ae"
        : white;
  if (summary.percentile) {
    label(summary.verdict, pad, 144, 30, accent, 650, "left", 380);
    label(summary.percentile, width - pad, 144, 23, white, 600, "right", 250);
    const { ownedWidth, expectedWidth, craftShare } = comparisonBars(summary);
    const barX = pad + 128,
      barW = width - pad - barX,
      barH = 62;
    const metricSize = Math.min(
      44,
      184 / Math.max(summary.expected.length, String(summary.owned).length),
    );
    for (const [y, title, value, fraction, color] of [
      [168, "Owned", summary.owned, ownedWidth, gold],
      [252, "Expected", summary.expected, expectedWidth, white],
    ]) {
      label(title, pad, y + 17, 20, muted);
      label(value, pad, y + barH, metricSize, color, 650, "left", 118);
      const filled = barW * fraction;
      if (title === "Owned") {
        box(barX, y, filled, barH, 0, gold);
      } else {
        box(barX, y, filled, barH, 0, "#bdb8fa");
        box(barX, y, filled * craftShare, barH, 0, "#7770eb");
      }
      const gap = barW - filled;
      if (gap < 6 || summary.difference === "0.0") continue;
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(barX + filled + 1, y + 1, gap - 2, barH - 2);
      ctx.restore();
      ctx.font = `650 ${metricSize}px ${font}`;
      if (gap >= ctx.measureText(summary.difference).width + 20) {
        const center = barX + filled + gap / 2;
        label(
          summary.difference,
          center,
          y + (barH + metricSize * 0.72) / 2,
          metricSize,
          accent,
          650,
          "center",
        );
      }
    }
    if (summary.distinct) {
      label(
        `Each tier counts once · ${summary.copies} ${summary.copies === 1 ? "copy" : "copies"}`,
        barX,
        345,
        18,
        muted,
        600,
        "left",
        barW,
      );
    } else {
      box(barX, 332, 14, 14, 2, "#7770eb");
      label(
        "Crafting " + summary.craftLabel,
        barX + 21,
        345,
        18,
        muted,
        600,
        "left",
        236,
      );
      box(width - pad - 14, 332, 14, 14, 2, "#bdb8fa");
      label(
        "Ships " + summary.shipLabel,
        width - pad - 21,
        345,
        18,
        muted,
        600,
        "right",
        236,
      );
    }
    const plotX = pad + 14,
      plotW = inner - 28;
    const tickEvery = tickStride(summary.bins, plotW, 16);
    const w = plotW / summary.bins.length;
    box(pad, chartY, inner, chartH, 16, "#11112b65");
    const marker = summary.bins.findIndex((b) => b.here);
    const point = plotX + w * (marker + 0.5);
    const step = summary.bins[0].step,
      low = summary.bins[0].i;
    const expPoint = Math.max(
      plotX + 2,
      Math.min(
        plotX + plotW - 2,
        plotX + ((summary.mean - low + 0.5) / step) * w,
      ),
    );
    const expText = "Expected · " + summary.expected;
    ctx.font = `600 17px ${font}`;
    const expHalf = Math.min(180, ctx.measureText(expText).width) / 2;
    const youText = "You · " + summary.owned;
    ctx.font = `650 18px ${font}`;
    const youHalf = Math.min(140, ctx.measureText(youText).width) / 2;
    const markers = [
      {
        text: expText,
        anchor: expPoint,
        half: expHalf,
        color: "#e1dbff",
        size: 17,
        weight: 600,
        limit: 180,
      },
      {
        text: youText,
        anchor: point,
        half: youHalf,
        color: gold,
        size: 18,
        weight: 650,
        limit: 140,
      },
    ].sort((a, b) => a.anchor - b.anchor);
    const [left, right] = markers;
    const gap = 18;
    left.x = Math.max(
      plotX + left.half,
      Math.min(plotX + plotW - left.half, left.anchor),
    );
    right.x = Math.max(
      plotX + right.half,
      Math.min(plotX + plotW - right.half, right.anchor),
    );
    if (right.x - right.half < left.x + left.half + gap) {
      const mid = (left.anchor + right.anchor) / 2;
      left.x = mid - gap / 2 - left.half;
      right.x = mid + gap / 2 + right.half;
      if (left.x - left.half < plotX) {
        const shift = plotX - (left.x - left.half);
        left.x += shift;
        right.x += shift;
      }
      if (right.x + right.half > plotX + plotW) {
        const shift = right.x + right.half - (plotX + plotW);
        left.x -= shift;
        right.x -= shift;
      }
    }
    for (const item of markers) {
      label(
        item.text,
        item.x,
        chartY + 32,
        item.size,
        item.color,
        item.weight,
        "center",
        item.limit,
      );
    }
    const barBottom = chartY + 148;
    for (let i = 0; i < summary.bins.length; i++) {
      const b = summary.bins[i],
        x = plotX + i * w,
        h = Math.max(2, b.relative * 94);
      if (b.here)
        for (let y = chartY + 41; y + 3 <= barBottom - h - 2; y += 6)
          box(point - 1, y, 2, 3, 0, gold);
      box(
        x + 1,
        barBottom - h,
        Math.max(1, w - 2),
        h,
        2,
        b.here ? gold : "#8984ef",
      );
      if (i % tickEvery === 0)
        label(b.i, x + w / 2, chartY + 174, 16, muted, 500, "center");
    }
    box(
      expPoint - 2,
      chartY + 41,
      4,
      barBottom - (chartY + 41),
      0,
      "#15142c70",
    );
    for (let y = chartY + 41; y + 3 <= barBottom; y += 9) {
      box(expPoint - 1, y, 2, Math.min(5, barBottom - y), 1, "#e1dbff");
    }
  } else {
    for (const [x, align, title, value, color] of [
      [pad, "left", "Owned", summary.owned, gold],
      [width / 2, "center", "Expected", summary.expected, white],
      [width - pad, "right", "Difference", summary.difference, accent],
    ]) {
      label(title, x, 134, 20, muted, 600, align);
      label(value, x, 192, 52, color, 750, align, 200);
    }
    label(summary.emptyMessage, pad, 238, 20, muted, 500, "left", inner);
  }
  highlights.forEach((h, i) => {
    const hy = afterStats + 16 + i * (highlightH + highlightGap);
    box(pad, hy, inner, highlightH, 16, "#ffffff10");
    box(pad + 14, hy + 14, 60, 60, 30, "#fff4db");
    ctx.drawImage(images[icons.indexOf(h.icon)], pad + 19, hy + 19, 50, 50);
    label(
      h.title.toUpperCase() +
        (h.percentile ? "  ·  " + h.percentile + " percentile" : ""),
      pad + 88,
      hy + 25,
      14,
      muted,
      750,
      "left",
      inner - 230,
    );
    label(h.name, pad + 88, hy + 53, 22, white, 750, "left", inner - 230);
    label(h.comparison, pad + 88, hy + 76, 16, muted, 500, "left", inner - 230);
    label(
      h.gap,
      pad + inner - 16,
      hy + 52,
      20,
      h.ahead ? "#86ebba" : "#ffa5ae",
      700,
      "right",
      130,
    );
  });
  label("My collection", pad, headerH + 52, 28, ink, 750);
  label(
    `${items.length} of ${rows.length} legendaries`,
    width - pad,
    headerH + 50,
    19,
    "#595974",
    600,
    "right",
  );

  lines.forEach((line, j) => {
    const cardW = Math.min(222, (inner + 10) / line.length),
      y = gridY + j * stride;
    line.forEach((item, i) => {
      const center = width / 2 + (i - (line.length - 1) / 2) * cardW;
      box(center - cardW / 2 + 5, y, cardW - 10, stride - 12, 18, "#e5e5f0");
      box(center - cardW / 2 + 6, y + 1, cardW - 12, stride - 15, 17, white);
      box(center - 41, y + 10, 82, 82, 41, "#fff4db");
      ctx.drawImage(
        images[icons.indexOf(item.icon)],
        center - 35,
        y + 16,
        70,
        70,
      );
      const badge = item.owned > 99 ? 60 : item.owned > 9 ? 48 : 40;
      box(center + 62 - badge, y + 8, badge, 28, 14, "#252342");
      label(
        "×" + item.owned,
        center + 62 - badge / 2,
        y + 28,
        17,
        gold,
        750,
        "center",
        badge - 6,
      );
      label(item.name, center, y + 114, 18, ink, 700, "center", cardW - 22);
      const tier = "T" + item.tier + "L";
      if (item.excluded || item.percentile == null) {
        label(tier, center, y + 140, 15, "#906009", 700, "center");
        return;
      }
      const color =
        item.tone === "good"
          ? "#17754a"
          : item.tone === "bad"
            ? "#b53a30"
            : "#60607a";
      label(tier, center - 9, y + 135, 15, "#906009", 700, "right");
      label("·", center, y + 135, 15, "#85859b", 600, "center");
      label(item.percentile, center + 9, y + 135, 15, color, 700);
      box(center - 48, y + 147, 96, 4, 2, "#e4e4ef");
      box(center - 1, y + 144, 2, 10, 1, "#b4b4ca");
      box(center - 53 + item.rank * 0.96, y + 144, 10, 10, 5, color);
    });
  });
  if (!items.length) {
    box(pad, gridY, inner, 136, 18, "#e5e5f0");
    box(pad + 1, gridY + 1, inner - 2, 133, 17, white);
    label(
      "Still hunting for my first legendary",
      width / 2,
      gridY + 76,
      24,
      ink,
      650,
      "center",
      inner - 32,
    );
  }
  if (misses.length) {
    label("Still hunting", pad, missesY + 42, 28, ink, 750);
    label(
      "Estimated chance of at least one legendary from crafts alone",
      pad,
      missesY + 72,
      19,
      "#595974",
      500,
      "left",
      inner,
    );
    misses.forEach((item, i) => {
      const y = missesY + 90 + missStride * i;
      box(pad, y, inner, missStride - 4, 12, white);
      ctx.drawImage(images[icons.indexOf(item.icon)], pad + 10, y + 7, 40, 40);
      label(
        `T${item.tier}L ${item.name}`,
        pad + 60,
        y + 34,
        19,
        ink,
        700,
        "left",
        220,
      );
      label(
        `${item.crafts.toLocaleString("en-US")} ${item.crafts === 1 ? "craft" : "crafts"}`,
        pad + 402,
        y + 34,
        18,
        "#595974",
        600,
        "right",
        116,
      );
      const pct = item.craftChance * 100;
      const chance =
        pct < 0.1 ? "<0.1%" : pct > 99.9 ? ">99.9%" : pct.toFixed(1) + "%";
      box(pad + 424, y + 23, 124, 8, 4, "#e4e4ef");
      box(pad + 424, y + 23, 124 * item.craftChance, 8, 4, "#7770eb");
      label(chance, width - pad - 14, y + 34, 19, ink, 700, "right", 86);
    });
  }
  label("The Bock Stops Here", pad, canvas.height - 20, 18, "#514fc0", 750);
  label(
    "bock.triclavian.workers.dev",
    width - pad,
    canvas.height - 20,
    17,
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
