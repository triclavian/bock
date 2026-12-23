import { FARM_FACTS, earningsBonus } from "../domain/index.js";
import { assetUrl } from "./asset-url.js";
import { displayNumber } from "./display.js";
import { eggIcon } from "./eggs.js";

const PRESTIGE_ORDER = [
  "Book of Basan",
  "Tachyon deflector",
  "Light of Eggendil",
  "Ship in a bottle",
  "Phoenix feather",
  "Gusset",
  "Quantum metronome",
  "Interstellar compass",
  "The chalice",
  "Dilithium monocle",
  "Titanium actuator",
  "Carved rainstick",
  "Puzzle cube",
  "Vial of Martian dust",
  "Tungsten ankh",
  "Demeters necklace",
  "Lunar totem",
  "Neodymium medallion",
  "Aurelian brooch",
  "Mercury's lens",
  "Beak of Midas",
];

const MEDAL_META = [
  { name: "None", icon: null },
  { name: "Bronze", icon: "/assets/icon_trophy_bronze.png" },
  { name: "Silver", icon: "/assets/icon_trophy_silver.png" },
  { name: "Gold", icon: "/assets/icon_trophy_gold.png" },
  { name: "Platinum", icon: "/assets/icon_trophy_plat.png" },
  { name: "Diamond", icon: "/assets/icon_trophy_diamond.png" },
];

const POV_EMPTY_LINE = "Virtue-ally untouched. Still living on the dark side.";

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const fmtInt = (n) => (Number.isFinite(n) ? whole.format(n) : "—");
const fmtPct = (v) => {
  const pct = v * 100;
  return pct >= 99.95 ? "100%" : pct.toFixed(1) + "%";
};

function prestigeRank(name) {
  const idx = PRESTIGE_ORDER.indexOf(name);
  return idx === -1 ? PRESTIGE_ORDER.length : idx;
}

export function balanceRows(items, maxPerRow = 8) {
  const copy = [...items];
  const lines = [];
  for (let n = Math.ceil(copy.length / maxPerRow); n > 0; n--) {
    lines.push(copy.splice(0, Math.ceil(copy.length / n)));
  }
  return lines;
}

export function featuredArtifacts(families) {
  const byPrestige = (a, b) => prestigeRank(a.name) - prestigeRank(b.name);
  const legendaries = families
    .filter((a) => a.bestTier === 4 && a.rarity === 3)
    .sort(byPrestige);
  if (legendaries.length >= 8) return legendaries;
  const shinies = families
    .filter((a) => a.bestTier === 4 && (a.rarity === 2 || a.rarity === 1))
    .sort((a, b) => b.rarity - a.rarity || byPrestige(a, b));
  return [...legendaries, ...shinies.slice(0, 8 - legendaries.length)];
}

export function defaultCardName(profile) {
  const raw = typeof profile?.name === "string" ? profile.name.trim() : "";
  return raw && raw !== "Your farm" ? raw : "";
}

export function completionCardData(profile, options = {}) {
  const c = profile?.completion;
  if (!c) return null;
  const row = (key) => c.rows.find((r) => r.key === key);
  const artRow = row("artifacts"),
    trRow = row("trophies"),
    povRow = row("truth"),
    shipRow = row("ships"),
    peRow = row("prophecy"),
    erRow = row("research"),
    stRow = row("stones"),
    coRow = row("colleggtibles");

  const customName =
    options.name !== undefined
      ? String(options.name).trim()
      : defaultCardName(profile);
  const metaParts = [];
  if (profile.craftingLevel != null)
    metaParts.push(`Craft Lv. ${profile.craftingLevel}`);
  if (Number.isFinite(profile.prestiges))
    metaParts.push(
      `${fmtInt(profile.prestiges)} ${profile.prestiges === 1 ? "prestige" : "prestiges"}`,
    );

  const eb = earningsBonus(profile);
  const artifactShowcase = balanceRows(
    featuredArtifacts(c.artifactFamilies || []),
    8,
  );

  const trophyLevels = c.trophyLevels;
  const homeEggs = FARM_FACTS.eggs
    .filter((e) => e.id >= 1 && e.id <= 19)
    .map((e, i) => ({
      id: e.id,
      name: e.name,
      icon: eggIcon(e.id),
      level: trophyLevels ? (trophyLevels[i] ?? 0) : null,
    }));

  const virtueEggs = (c.virtueEggs || []).map((v) => ({
    ...v,
    icon: eggIcon(v.id),
  }));
  const tePending = virtueEggs.reduce((n, v) => n + v.pending, 0);

  const shipStars = c.shipStars || null;
  const henliner = shipStars?.find((s) => s.id === 10) || null;
  const henerprise = shipStars?.find((s) => s.id === 9) || null;
  const others = shipStars?.filter((s) => s.id !== 9 && s.id !== 10) || [];
  const otherMax = others.reduce((n, s) => n + s.max, 0);
  const otherShips = shipStars
    ? {
        stars: others.reduce((n, s) => n + s.stars, 0),
        max: otherMax,
        progress: otherMax
          ? others.reduce((n, s) => n + s.progress, 0) / otherMax
          : 0,
        maxedCount: others.filter((s) => s.stars === s.max).length,
        totalCount: others.length,
      }
    : null;

  const stoneTiers = (c.stoneTiers || []).map((s) => ({
    ...s,
    icon: s.image ? assetUrl(s.image) : null,
  }));

  const colleggtibles = (
    c.colleggtibleTiers ||
    FARM_FACTS.customEggs.map((e) => ({ id: e.id, name: e.name, tier: null }))
  ).map((egg) => ({
    ...egg,
    icon: eggIcon(200, egg.id),
  }));

  const maxedCount = c.rows.filter((r) => r.known && r.done === r.total).length;
  return {
    name: customName,
    score: c.score,
    scoreText: c.complete ? "100%" : c.score.toFixed(1) + "%",
    complete: c.complete,
    maxedCount,
    totalCategories: c.rows.length,
    enDiamond: homeEggs[18]?.level === 5,
    meta: metaParts.join("  ·  "),
    stats: {
      eb: displayNumber(eb) + "%",
      se: displayNumber(profile.se),
      pe: peRow?.known ? `${fmtInt(peRow.done)} / ${fmtInt(peRow.total)}` : "—",
      te: `${fmtInt(povRow.done)} / ${fmtInt(povRow.total)}`,
      hasTe: povRow.done > 0 || tePending > 0,
      crafts: profile.totalCrafts == null ? "—" : fmtInt(profile.totalCrafts),
      missions:
        profile.totalMissions == null ? "—" : fmtInt(profile.totalMissions),
    },
    artifacts: {
      row: artRow,
      pct: fmtPct(artRow.progress),
      sub: `${artRow.done} / ${artRow.total} T4 Legendaries`,
      rows: artifactShowcase,
    },
    trophies: {
      row: trRow,
      pct: trRow.known ? fmtPct(trRow.progress) : "—",
      sub: trRow.known ? `${trRow.done} / ${trRow.total}` : "Unavailable",
      normalEggs: homeEggs.slice(0, 18),
      enlightenment: homeEggs[18],
    },
    virtue: {
      row: povRow,
      pct: fmtPct(povRow.progress),
      sub: `${fmtInt(povRow.done)} / ${fmtInt(povRow.total)} Truth Eggs`,
      empty: povRow.done === 0 && tePending === 0,
      emptyLine: POV_EMPTY_LINE,
      eggs: virtueEggs,
    },
    ships: {
      row: shipRow,
      pct: shipRow.known ? fmtPct(shipRow.progress) : "—",
      sub: shipRow.known
        ? `${shipRow.done} / ${shipRow.total} stars`
        : "Unavailable",
      henliner,
      henerprise,
      other: otherShips,
    },
    prophecy: {
      row: peRow,
      pct: peRow.known ? fmtPct(peRow.progress) : "—",
      sub: peRow.known
        ? `${fmtInt(peRow.done)} / ${fmtInt(peRow.total)} PEs`
        : "Unavailable",
    },
    research: {
      row: erRow,
      pct: erRow.known ? fmtPct(erRow.progress) : "—",
      sub: erRow.known ? `${erRow.done} / ${erRow.total} maxed` : "Unavailable",
    },
    stones: {
      row: stRow,
      pct: fmtPct(stRow.progress),
      sub: `${stRow.done} / ${stRow.total} T4 stones`,
      items: stoneTiers,
    },
    colleggtibles: {
      row: coRow,
      pct: (coRow.known ? "" : "≥") + fmtPct(coRow.progress),
      sub: `${coRow.done} / ${coRow.total} maxed`,
      items: colleggtibles,
    },
  };
}

async function loadImage(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

function toGrayscaleCanvas(img) {
  const off = document.createElement("canvas");
  const w = img.naturalWidth || 64,
    h = img.naturalHeight || 64;
  off.width = w;
  off.height = h;
  const octx = off.getContext("2d");
  octx.drawImage(img, 0, 0, w, h);
  const frame = octx.getImageData(0, 0, w, h);
  const d = frame.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    d[i] = d[i + 1] = d[i + 2] = lum;
  }
  octx.putImageData(frame, 0, 0);
  return off;
}

// Draw crisp 24x24 vector icons directly on Canvas 2D (matches statIcon in display.js, CSP-safe).
function drawVectorIcon(ctx, kind, x, y, size, color) {
  const s = size / 24;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (kind === "eb") {
    ctx.moveTo(4, 6);
    ctx.lineTo(4, 18);
    ctx.lineTo(20, 18);
    ctx.moveTo(7, 14);
    ctx.lineTo(11, 10);
    ctx.lineTo(15, 12);
    ctx.lineTo(20, 5);
    ctx.moveTo(15, 5);
    ctx.lineTo(20, 5);
    ctx.lineTo(20, 10);
  } else if (kind === "crafts") {
    ctx.moveTo(12, 3);
    ctx.lineTo(20, 8);
    ctx.lineTo(20, 17);
    ctx.lineTo(12, 21);
    ctx.lineTo(4, 17);
    ctx.lineTo(4, 8);
    ctx.closePath();
    ctx.moveTo(4, 8);
    ctx.lineTo(12, 13);
    ctx.lineTo(20, 8);
    ctx.moveTo(12, 13);
    ctx.lineTo(12, 21);
    ctx.moveTo(8, 5.5);
    ctx.lineTo(16, 10.5);
  } else if (kind === "missions") {
    ctx.moveTo(8, 15);
    ctx.quadraticCurveTo(9, 5, 20, 4);
    ctx.quadraticCurveTo(19, 15, 9, 16);
    ctx.closePath();
    ctx.moveTo(8, 10);
    ctx.lineTo(4, 13);
    ctx.lineTo(4, 16);
    ctx.lineTo(8, 15);
    ctx.moveTo(14, 16);
    ctx.lineTo(11, 20);
    ctx.lineTo(8, 20);
    ctx.lineTo(9, 16);
    ctx.moveTo(3, 21);
    ctx.lineTo(6, 18);
  }
  ctx.stroke();
  if (kind === "missions") {
    ctx.beginPath();
    ctx.arc(15, 9, 1.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStar(ctx, cx, cy, r, fill, partial = null, bgFill = "#dfdfe9") {
  function starPath() {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r : r * 0.44;
      const x = cx + Math.cos(ang) * rad;
      const y = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
  if (partial != null && partial > 0 && partial < 1) {
    starPath();
    ctx.fillStyle = bgFill;
    ctx.fill();
    ctx.save();
    starPath();
    ctx.clip();
    ctx.fillStyle = fill;
    ctx.fillRect(cx - r, cy - r, r * 2 * partial, r * 2);
    ctx.restore();
    return;
  }
  starPath();
  ctx.fillStyle = fill;
  ctx.fill();
}

// Match src/styles/theme.css --legendary-bg / --epic-bg / --rare-bg tiles.
function drawRarityTile(ctx, x, y, size, radius, rarity) {
  const cx = x + size * 0.5;
  const cy = y + size * 0.45;
  const r = size * 0.72;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, radius);
  if (rarity === 3) {
    const g = ctx.createRadialGradient(cx, cy, size * 0.12, cx, cy, r);
    g.addColorStop(0, "#fff5da");
    g.addColorStop(0.45, "#fff5da");
    g.addColorStop(1, "#f5db93");
    ctx.fillStyle = g;
  } else if (rarity === 2) {
    const g = ctx.createRadialGradient(cx, cy, size * 0.12, cx, cy, r);
    g.addColorStop(0, "#f2eaff");
    g.addColorStop(0.45, "#f2eaff");
    g.addColorStop(1, "#e0cff9");
    ctx.fillStyle = g;
  } else if (rarity === 1) {
    const g = ctx.createRadialGradient(cx, cy, size * 0.12, cx, cy, r);
    g.addColorStop(0, "#e7f0ff");
    g.addColorStop(0.45, "#e7f0ff");
    g.addColorStop(1, "#cbdffc");
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = "#f1f1f5";
  }
  ctx.fill();
  ctx.restore();
}

export async function downloadCompletionPng(profile, options = {}) {
  const data = completionCardData(profile, options);
  if (!data) throw Error("No completion data available");

  const urls = new Set([
    assetUrl("/assets/egg_soul.png"),
    assetUrl("/assets/egg_of_prophecy.png"),
    assetUrl("/assets/egg_truth.png"),
    assetUrl("/assets/r_icon_lab_upgrade.png"),
    assetUrl("/assets/afx_ship_atreggies.png"),
    assetUrl("/assets/afx_ship_henerprise.png"),
    ...MEDAL_META.filter((m) => m.icon).map((m) => assetUrl(m.icon)),
    ...data.artifacts.rows
      .flat()
      .filter((a) => a.image)
      .map((a) => assetUrl(a.image)),
    ...data.trophies.normalEggs.map((e) => e.icon).filter(Boolean),
    ...(data.trophies.enlightenment?.icon
      ? [data.trophies.enlightenment.icon]
      : []),
    ...data.virtue.eggs.map((v) => v.icon).filter(Boolean),
    ...data.stones.items.map((s) => s.icon).filter(Boolean),
    ...data.colleggtibles.items.map((c) => c.icon).filter(Boolean),
  ]);

  const urlList = [...urls];
  const [logo, ...loaded] = await Promise.all([
    loadImage(
      document.querySelector('link[rel="icon"]')?.href || "/favicon.svg",
    ).catch(() => null),
    ...urlList.map((u) => loadImage(u).catch(() => null)),
  ]);
  const imgs = new Map(urlList.map((u, i) => [u, loaded[i]]));

  const W = 960;
  const M = 40;
  const CW = W - M * 2;
  const GAP = 16;

  const artRowCount = Math.max(1, data.artifacts.rows.length);
  const heroH = 338;
  const artH = data.artifacts.rows.length ? 72 + artRowCount * 92 + 16 : 120;
  const trophyH = data.trophies.row.known ? 154 : 110;
  const povH = data.virtue.empty ? 112 : 142;
  const shipH = data.ships.row.known ? 152 : 110;
  const pairH = 104;
  const stoneH = 136;
  const collH = 198;
  const footerH = 52;

  const H =
    heroH +
    18 +
    artH +
    GAP +
    trophyH +
    GAP +
    povH +
    GAP +
    shipH +
    GAP +
    pairH +
    GAP +
    stoneH +
    GAP +
    collH +
    footerH;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const gold = "#ffda80",
    muted = "#cbc9ef",
    white = "#ffffff",
    ink = "#202039",
    subtle = "#60607a",
    accent = "#5654d7",
    emerald = "#17754a",
    teal = "#1f8d7c";

  function box(x, y, w, h, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }
  function strokeBox(x, y, w, h, r, color, lw = 1) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.stroke();
    ctx.restore();
  }
  function drawCard(x, y, w, h) {
    box(x, y, w, h, 20, "#e2e2ef");
    box(x + 1, y + 1, w - 2, h - 3, 19, white);
  }
  function label(
    text,
    x,
    y,
    size,
    color = ink,
    weight = 600,
    align = "left",
    limit = W,
  ) {
    ctx.font = `${weight} ${size}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(String(text), x, y, limit);
  }
  function drawImg(url, x, y, w, h, alpha = 1) {
    const im = imgs.get(url);
    if (!im) return;
    if (alpha === 1) {
      ctx.drawImage(im, x, y, w, h);
      return;
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, x, y, w, h);
    ctx.restore();
  }
  function cardHeader(x, y, w, title, sub, pctStr, isMaxed) {
    label(title, x + 24, y + 36, 22, ink, 700);
    ctx.font = "700 22px system-ui, -apple-system, sans-serif";
    const tw = ctx.measureText(title).width;
    label(
      "·  " + sub,
      x + 24 + tw + 11,
      y + 35,
      16,
      subtle,
      500,
      "left",
      w - tw - 150,
    );
    label(
      pctStr,
      x + w - 24,
      y + 37,
      23,
      isMaxed ? emerald : accent,
      700,
      "right",
    );
  }

  // Page canvas background
  box(0, 0, W, H, 0, "#f6f6fb");

  // ================= HERO HEADER =================
  const bg = ctx.createLinearGradient(0, 0, W, heroH);
  if (data.complete) {
    bg.addColorStop(0, "#191532");
    bg.addColorStop(0.55, "#312966");
    bg.addColorStop(1, "#4d396e");
  } else {
    bg.addColorStop(0, "#15142c");
    bg.addColorStop(1, "#373278");
  }
  box(0, 0, W, heroH, 0, bg);

  const glow = ctx.createRadialGradient(180, 145, 10, 180, 145, 240);
  glow.addColorStop(
    0,
    data.complete ? "rgba(255,218,128,0.22)" : "rgba(139,124,247,0.22)",
  );
  glow.addColorStop(1, "rgba(0,0,0,0)");
  box(0, 0, W, heroH, 0, glow);

  if (logo) ctx.drawImage(logo, M, 22, 54, 54);
  const titleX = logo ? M + 68 : M;
  label("Game Completion", titleX, 51, 33, white, 750);
  if (data.name) {
    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    const nameW = Math.min(280, ctx.measureText(data.name).width);
    const pillW = nameW + 26,
      pillX = W - M - pillW;
    box(pillX, 24, pillW, 34, 17, "#ffffff16");
    label(data.name, pillX + pillW / 2, 48, 20, gold, 700, "center", 280);
  }
  if (data.meta)
    label(data.meta, titleX, 75, 17, muted, 500, "left", W - M - titleX);
  box(M, 92, CW, 1, 0, "rgba(255,255,255,0.18)");

  label(data.scoreText, M, 156, 68, data.complete ? gold : white, 700);
  if (data.complete) {
    box(W - M - 188, 114, 188, 36, 18, "rgba(255,218,128,0.20)");
    strokeBox(W - M - 188, 114, 188, 36, 18, "rgba(255,218,128,0.55)", 1);
    label("★  ALL MAXED", W - M - 94, 138, 15.5, gold, 700, "center");
  } else {
    let rx = W - M;
    if (data.enDiamond) {
      const w = 152;
      rx -= w;
      box(rx, 117, w, 32, 16, "rgba(123,223,176,0.16)");
      label("EnD Diamond ✓", rx + w / 2, 138, 14.5, "#86ebba", 600, "center");
      rx -= 10;
    }
    const pillW = 142;
    rx -= pillW;
    box(rx, 117, pillW, 32, 16, "rgba(255,255,255,0.12)");
    label(
      `${data.maxedCount} of ${data.totalCategories} maxed`,
      rx + pillW / 2,
      138,
      14.5,
      "#e6e4ff",
      600,
      "center",
    );
  }

  // Single clean hero progress bar
  const barY = 174;
  box(M, barY, CW, 12, 6, "rgba(255,255,255,0.16)");
  if (data.score > 0) {
    const fillW = Math.max(12, (CW * data.score) / 100);
    const barGrad = ctx.createLinearGradient(M, barY, M + fillW, barY);
    if (data.complete) {
      barGrad.addColorStop(0, "#f0c24b");
      barGrad.addColorStop(1, "#ffe69c");
    } else {
      barGrad.addColorStop(0, "#7b74f5");
      barGrad.addColorStop(1, "#b7a5ff");
    }
    box(M, barY, fillW, 12, 6, barGrad);
  }

  // Account Snapshot 2x3 dark glass strip
  const snapY = 202,
    snapH = 114;
  box(M, snapY, CW, snapH, 16, "rgba(15, 14, 40, 0.44)");
  strokeBox(M, snapY, CW, snapH, 16, "rgba(255, 255, 255, 0.13)", 1);
  const colW = CW / 3;
  box(M + colW, snapY + 14, 1, snapH - 28, 0, "rgba(255,255,255,0.10)");
  box(M + colW * 2, snapY + 14, 1, snapH - 28, 0, "rgba(255,255,255,0.10)");
  box(M + 18, snapY + snapH / 2, CW - 36, 1, 0, "rgba(255,255,255,0.10)");

  const stats = [
    {
      c: 0,
      r: 0,
      lbl: "BASE EB",
      val: data.stats.eb,
      color: white,
      vector: "eb",
    },
    {
      c: 1,
      r: 0,
      lbl: "SOUL EGGS",
      val: data.stats.se,
      color: "#d8c8ff",
      img: assetUrl("/assets/egg_soul.png"),
    },
    {
      c: 2,
      r: 0,
      lbl: "PROPHECY EGGS",
      val: data.stats.pe,
      color: gold,
      img: assetUrl("/assets/egg_of_prophecy.png"),
    },
    {
      c: 0,
      r: 1,
      lbl: "TRUTH EGGS",
      val: data.stats.te,
      color: data.stats.hasTe ? "#7bdfb0" : "#b8b6da",
      img: assetUrl("/assets/egg_truth.png"),
    },
    {
      c: 1,
      r: 1,
      lbl: "CRAFTS",
      val: data.stats.crafts,
      color: white,
      vector: "crafts",
    },
    {
      c: 2,
      r: 1,
      lbl: "MISSIONS",
      val: data.stats.missions,
      color: white,
      vector: "missions",
    },
  ];
  for (const st of stats) {
    const sx = M + st.c * colW + 20;
    const sy = snapY + st.r * (snapH / 2) + 9;
    label(st.lbl, sx, sy + 11, 11.5, muted, 700);
    if (st.vector) drawVectorIcon(ctx, st.vector, sx, sy + 17, 23, "#c4bcff");
    else drawImg(st.img, sx, sy + 17, 23, 23);
    label(st.val, sx + 31, sy + 36, 23, st.color, 700, "left", colW - 60);
  }

  let y = heroH + 18;

  // ================= 1. ARTIFACT COLLECTION =================
  drawCard(ctx, M, y, CW, artH);
  cardHeader(
    M,
    y,
    CW,
    "Artifact Collection",
    data.artifacts.sub,
    data.artifacts.pct,
    data.artifacts.row.done === data.artifacts.row.total,
  );
  if (!data.artifacts.rows.length) {
    label(
      "Still hunting for shiny Tier 4 artifacts",
      W / 2,
      y + 84,
      17,
      subtle,
      500,
      "center",
    );
  } else {
    data.artifacts.rows.forEach((rowItems, rIdx) => {
      const tileSz = 78,
        cellW = 100;
      const rowW = rowItems.length * cellW;
      const startX = W / 2 - rowW / 2 + cellW / 2;
      const cy = y + 104 + rIdx * 92;
      rowItems.forEach((item, cIdx) => {
        const cx = startX + cIdx * cellW;
        drawRarityTile(
          ctx,
          cx - tileSz / 2,
          cy - tileSz / 2,
          tileSz,
          18,
          item.rarity,
        );
        if (item.image) drawImg(assetUrl(item.image), cx - 29, cy - 29, 58, 58);
      });
    });
  }
  y += artH + GAP;

  // ================= 2. TROPHIES =================
  drawCard(ctx, M, y, CW, trophyH);
  cardHeader(
    M,
    y,
    CW,
    "Trophies",
    data.trophies.sub,
    data.trophies.pct,
    data.trophies.row.known &&
      data.trophies.row.done === data.trophies.row.total,
  );
  if (!data.trophies.row.known) {
    label(
      "Trophy data unavailable in this save",
      W / 2,
      y + 78,
      16,
      subtle,
      500,
      "center",
    );
  } else {
    const enEgg = data.trophies.enlightenment;
    const enMeta = MEDAL_META[enEgg.level ?? 0] || MEDAL_META[0];
    const enX = M + 24,
      enY = y + 54,
      enW = 248,
      enH = 78;
    box(enX, enY, enW, enH, 14, enEgg.level === 5 ? "#f2f1fe" : "#f5f5fa");
    strokeBox(
      enX,
      enY,
      enW,
      enH,
      14,
      enEgg.level === 5 ? "#d8d5fa" : "#e5e5ef",
      1,
    );
    drawImg(enEgg.icon, enX + 14, enY + 13, 52, 52, enEgg.level > 0 ? 1 : 0.35);
    if (enMeta.icon) drawImg(assetUrl(enMeta.icon), enX + 46, enY + 38, 30, 30);
    label("ENLIGHTENMENT", enX + 86, enY + 31, 11.5, subtle, 700);
    label(
      enMeta.name,
      enX + 86,
      enY + 57,
      21,
      enEgg.level === 5 ? accent : ink,
      700,
    );

    data.trophies.normalEggs.forEach((egg, i) => {
      const col = i % 9,
        row = Math.floor(i / 9);
      const cx = M + 318 + col * 62,
        cy = y + 73 + row * 42;
      const lvl = egg.level ?? 0;
      const mm = MEDAL_META[lvl] || MEDAL_META[0];
      const alpha = lvl === 5 ? 1 : lvl >= 3 ? 0.78 : lvl > 0 ? 0.55 : 0.22;
      drawImg(egg.icon, cx - 16, cy - 16, 32, 32, alpha);
      if (mm.icon) drawImg(assetUrl(mm.icon), cx + 5, cy + 2, 16, 16);
    });
  }
  y += trophyH + GAP;

  // ================= 3. PATH OF VIRTUE =================
  drawCard(ctx, M, y, CW, povH);
  cardHeader(
    M,
    y,
    CW,
    "Path of Virtue",
    data.virtue.sub,
    data.virtue.pct,
    data.virtue.row.done === data.virtue.row.total,
  );
  if (data.virtue.empty) {
    const startX = M + 28;
    data.virtue.eggs.forEach((v, i) => {
      drawImg(v.icon, startX + i * 38, y + 58, 30, 30, 0.34);
    });
    label(data.virtue.emptyLine, M + 234, y + 79, 17, subtle, 500, "left", 615);
  } else {
    const colGap = 14;
    const cW = (CW - 48 - colGap * 4) / 5;
    data.virtue.eggs.forEach((v, i) => {
      const cx = M + 24 + i * (cW + colGap),
        cy = y + 56;
      box(cx, cy, cW, 66, 12, "#f6fbfa");
      strokeBox(cx, cy, cW, 66, 12, "#dfeee9", 1);
      drawImg(v.icon, cx + 10, cy + 10, 26, 26);
      label(v.name, cx + 42, cy + 22, 13.5, ink, 700, "left", cW - 50);
      const countTxt =
        v.pending > 0
          ? `${v.earned}/${v.cap} +${v.pending}`
          : `${v.earned} / ${v.cap}`;
      label(
        countTxt,
        cx + 42,
        cy + 38,
        12.5,
        v.earned === v.cap ? emerald : subtle,
        600,
        "left",
        cW - 50,
      );
      const bx = cx + 10,
        by = cy + 49,
        bw = cW - 20,
        bh = 7;
      box(bx, by, bw, bh, 3.5, "#dff1ec");
      if (v.pending > 0) {
        box(
          bx,
          by,
          Math.min(bw, (bw * (v.earned + v.pending)) / v.cap),
          bh,
          3.5,
          "#9fe2d4",
        );
      }
      if (v.earned > 0) {
        box(
          bx,
          by,
          Math.max(6, (bw * v.earned) / v.cap),
          bh,
          3.5,
          v.earned === v.cap ? emerald : teal,
        );
      }
    });
  }
  y += povH + GAP;

  // ================= 4. SHIP STARS =================
  drawCard(ctx, M, y, CW, shipH);
  cardHeader(
    M,
    y,
    CW,
    "Ship Stars",
    data.ships.sub,
    data.ships.pct,
    data.ships.row.known && data.ships.row.done === data.ships.row.total,
  );
  if (!data.ships.row.known) {
    label(
      "Ship mission data unavailable in this save",
      W / 2,
      y + 78,
      16,
      subtle,
      500,
      "center",
    );
  } else {
    const drawShipTile = (sx, sy, sw, sh, ship, title, iconUrl) => {
      const unlocked = ship.launched;
      const maxed = ship.stars === ship.max;
      box(sx, sy, sw, sh, 14, unlocked ? "#f6f6fb" : "#f4f4f7");
      strokeBox(sx, sy, sw, sh, 14, "#e6e6f0", 1);

      const im = imgs.get(iconUrl);
      if (im) {
        if (unlocked) {
          ctx.drawImage(im, sx + 12, sy + 11, 56, 56);
        } else {
          ctx.save();
          ctx.globalAlpha = 0.35;
          ctx.drawImage(toGrayscaleCanvas(im), sx + 12, sy + 11, 56, 56);
          ctx.restore();
        }
      }
      label(title, sx + 78, sy + 30, 16.5, unlocked ? ink : subtle, 700);
      label(
        `${ship.stars} / ${ship.max}`,
        sx + sw - 14,
        sy + 30,
        14.5,
        maxed ? emerald : subtle,
        700,
        "right",
      );
      const starX0 = sx + 84;
      for (let k = 0; k < ship.max; k++) {
        const cx = starX0 + k * 21.5;
        if (k < ship.stars) drawStar(ctx, cx, sy + 53, 8, "#e6a71a");
        else if (unlocked && k === ship.stars && ship.next > 0.05)
          drawStar(ctx, cx, sy + 53, 8, "#e6a71a", ship.next, "#dfdfe9");
        else drawStar(ctx, cx, sy + 53, 8, "#dfdfe9");
      }
    };

    const shipTileY = y + 54,
      shipTileH = 78;
    drawShipTile(
      M + 24,
      shipTileY,
      274,
      shipTileH,
      data.ships.henliner,
      "Henliner",
      assetUrl("/assets/afx_ship_atreggies.png"),
    );
    drawShipTile(
      M + 312,
      shipTileY,
      274,
      shipTileH,
      data.ships.henerprise,
      "Henerprise",
      assetUrl("/assets/afx_ship_henerprise.png"),
    );

    const otX = M + 600,
      otW = 256,
      ot = data.ships.other;
    const otMaxed = ot.stars === ot.max;
    box(otX, shipTileY, otW, shipTileH, 14, "#f6f6fb");
    strokeBox(otX, shipTileY, otW, shipTileH, 14, "#e6e6f0", 1);
    label("Other 8 ships", otX + 16, shipTileY + 28, 15.5, ink, 700);
    label(
      `${ot.stars} / ${ot.max} ★`,
      otX + otW - 16,
      shipTileY + 28,
      15.5,
      otMaxed ? emerald : "#b07b0d",
      700,
      "right",
    );
    box(otX + 16, shipTileY + 42, otW - 32, 8, 4, "#e6e6f0");
    if (ot.progress > 0) {
      box(
        otX + 16,
        shipTileY + 42,
        Math.max(8, (otW - 32) * ot.progress),
        8,
        4,
        otMaxed ? emerald : "#e6a71a",
      );
    }
    label(
      otMaxed
        ? "All 8 ships maxed"
        : `${ot.maxedCount} of ${ot.totalCount} maxed`,
      otX + 16,
      shipTileY + 67,
      13,
      subtle,
      500,
    );
  }
  y += shipH + GAP;

  // ================= 5. PROPHECY EGGS + EPIC RESEARCH =================
  const halfW = (CW - GAP) / 2;

  drawCard(ctx, M, y, halfW, pairH);
  const peDone =
    data.prophecy.row.known &&
    data.prophecy.row.done === data.prophecy.row.total;
  box(M + 20, y + 17, 48, 48, 14, "#fff5da");
  drawImg(assetUrl("/assets/egg_of_prophecy.png"), M + 27, y + 24, 34, 34);
  label("Prophecy Eggs", M + 80, y + 37, 19, ink, 700);
  label(data.prophecy.sub, M + 80, y + 58, 15, subtle, 500);
  label(
    data.prophecy.pct,
    M + halfW - 22,
    y + 40,
    22,
    peDone ? emerald : "#a66c08",
    700,
    "right",
  );
  box(M + 20, y + 79, halfW - 40, 9, 4.5, "#f3ebd4");
  if (data.prophecy.row.known && data.prophecy.row.progress > 0) {
    box(
      M + 20,
      y + 79,
      Math.max(9, (halfW - 40) * data.prophecy.row.progress),
      9,
      4.5,
      peDone ? emerald : "#dfab2c",
    );
  }

  const erX = M + halfW + GAP;
  drawCard(ctx, erX, y, halfW, pairH);
  const erDone =
    data.research.row.known &&
    data.research.row.done === data.research.row.total;
  box(erX + 20, y + 17, 48, 48, 14, "#efedff");
  drawImg(assetUrl("/assets/r_icon_lab_upgrade.png"), erX + 27, y + 24, 34, 34);
  label("Epic Research", erX + 80, y + 37, 19, ink, 700);
  label(data.research.sub, erX + 80, y + 58, 15, subtle, 500);
  label(
    data.research.pct,
    erX + halfW - 22,
    y + 40,
    22,
    erDone ? emerald : accent,
    700,
    "right",
  );
  box(erX + 20, y + 79, halfW - 40, 9, 4.5, "#eae9f6");
  if (data.research.row.known && data.research.row.progress > 0) {
    box(
      erX + 20,
      y + 79,
      Math.max(9, (halfW - 40) * data.research.row.progress),
      9,
      4.5,
      erDone ? emerald : accent,
    );
  }
  y += pairH + GAP;

  // ================= 6. STONE COLLECTION =================
  drawCard(ctx, M, y, CW, stoneH);
  cardHeader(
    M,
    y,
    CW,
    "Stone Collection",
    data.stones.sub,
    data.stones.pct,
    data.stones.row.done === data.stones.row.total,
  );
  data.stones.items.forEach((st, i) => {
    const cx = M + 66 + i * 83,
      cy = y + 86,
      sq = 58;
    box(cx - sq / 2, cy - sq / 2, sq, sq, 15, st.done ? "#f1f0fb" : "#f4f4f8");
    drawImg(st.icon, cx - 22, cy - 22, 44, 44, st.done ? 1 : 0.32);
    if (!st.done) {
      box(cx + 9, cy + 11, 24, 17, 6, "#7c7d94");
      label("T" + st.tier, cx + 21, cy + 23.5, 11, white, 700, "center");
    }
  });
  y += stoneH + GAP;

  // ================= 7. COLLEGGTIBLES =================
  drawCard(ctx, M, y, CW, collH);
  cardHeader(
    M,
    y,
    CW,
    "Colleggtibles",
    data.colleggtibles.sub,
    data.colleggtibles.pct,
    data.colleggtibles.row.known &&
      data.colleggtibles.row.done === data.colleggtibles.row.total,
  );
  const collRows = balanceRows(data.colleggtibles.items, 8);
  collRows.forEach((rowItems, rIdx) => {
    const cellW = 102;
    const rowW = rowItems.length * cellW;
    const startX = W / 2 - rowW / 2 + cellW / 2;
    const cy = y + 84 + rIdx * 66;
    rowItems.forEach((c, cIdx) => {
      const cx = startX + cIdx * cellW;
      const maxed = c.tier === 4,
        unknown = c.tier === null;
      drawImg(
        c.icon,
        cx - 21,
        cy - 25,
        42,
        42,
        unknown ? 0.34 : c.tier === 0 ? 0.26 : 1,
      );
      const pipW = 10,
        pipH = 5,
        pipGap = 4;
      const pipsW = 4 * pipW + 3 * pipGap;
      const px0 = cx - pipsW / 2,
        py = cy + 21;
      if (unknown) {
        label("?", cx, py + 7, 13, subtle, 700, "center");
      } else {
        for (let t = 0; t < 4; t++) {
          const filled = t < c.tier;
          const col = filled ? (maxed ? "#d9a226" : accent) : "#e2e2ee";
          box(px0 + t * (pipW + pipGap), py, pipW, pipH, 2.5, col);
        }
      }
    });
  });

  // ================= FOOTER =================
  label("The Bock Stops Here", M, H - 19, 19, "#514fc0", 700);
  label("No Egg ID included", W / 2, H - 19, 15, "#85859b", 500, "center");
  label(
    "bock.triclavian.workers.dev",
    W - M,
    H - 19,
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
  link.download = "Bock-Game-Completion.png";
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}

export function mountCompletionExport(
  dialog,
  trigger,
  getProfile,
  saveImage = downloadCompletionPng,
) {
  if (!dialog || !trigger) return;
  const form = dialog.querySelector("form"),
    nameInput = dialog.querySelector("#completion-export-name"),
    clearName = dialog.querySelector(".completion-export-clear"),
    presets = dialog.querySelectorAll(".completion-export-presets button"),
    exportError = dialog.querySelector(".completion-export-error"),
    exportCancel = dialog.querySelector(".completion-export-cancel"),
    exportSubmit = dialog.querySelector(".completion-export-submit");

  let lastProfile = null;
  let exportName = "";

  function syncExportName() {
    const val = nameInput.value.trim();
    clearName.hidden = !nameInput.value;
    presets.forEach((chip) =>
      chip.setAttribute("aria-pressed", String(chip.textContent === val)),
    );
  }
  function setExportBusy(busy) {
    nameInput.disabled = busy;
    clearName.disabled = busy;
    exportCancel.disabled = busy;
    exportSubmit.disabled = busy;
    presets.forEach((chip) => (chip.disabled = busy));
    exportSubmit.textContent = busy ? "Saving…" : "Download PNG";
  }

  trigger.onclick = () => {
    const profile = getProfile();
    if (!profile?.completion) return;
    if (profile !== lastProfile) {
      lastProfile = profile;
      exportName = defaultCardName(profile);
    }
    nameInput.value = exportName;
    exportError.textContent = "";
    syncExportName();
    dialog.showModal();
    nameInput.focus();
    nameInput.select();
  };
  nameInput.oninput = syncExportName;
  clearName.onclick = () => {
    nameInput.value = "";
    syncExportName();
    nameInput.focus();
  };
  presets.forEach((chip) => {
    chip.onclick = () => {
      nameInput.value = chip.textContent;
      syncExportName();
    };
  });
  exportCancel.onclick = () => dialog.close();
  dialog.onclick = (event) => {
    if (event.target === dialog && !exportSubmit.disabled) dialog.close();
  };
  dialog.oncancel = (event) => {
    if (exportSubmit.disabled) event.preventDefault();
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    const profile = getProfile();
    if (!profile?.completion) return;
    exportName = nameInput.value.trim();
    exportError.textContent = "";
    setExportBusy(true);
    try {
      await saveImage(profile, { name: exportName });
      dialog.close();
    } catch {
      exportError.textContent = "Couldn’t save the PNG. Please try again.";
    } finally {
      setExportBusy(false);
    }
  };
}
