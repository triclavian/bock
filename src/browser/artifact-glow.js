// One shared background per visible rarity, at 2x the largest icon.
const SIZE = 104;
const TAU = Math.PI * 2;
const lightPalettes = {
  1: [47, 111, 208],
  2: [138, 79, 224],
  3: [212, 150, 34],
};
const darkBeamPalettes = {
  1: [110, 168, 254],
  2: [192, 132, 252],
  3: [242, 190, 92],
};
const darkSparkPalettes = {
  1: [158, 197, 254],
  2: [216, 180, 254],
  3: [245, 211, 128],
};

function isDarkTheme(view, doc) {
  const theme = doc.documentElement?.dataset?.theme;
  if (theme === "dark") return true;
  if (theme === "light") return false;
  return Boolean(view.matchMedia?.("(prefers-color-scheme: dark)")?.matches);
}

function layer(doc) {
  const canvas = doc.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  return canvas.getContext("2d");
}

// Bake the soft edges into small sprites once. No per-frame blur filters.
function sprite(doc, color, paint) {
  const ctx = layer(doc);
  const pixels = ctx.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = (x + 0.5) / SIZE;
      const v = (y + 0.5) / SIZE;
      const alpha = paint(u, v);
      const offset = 4 * (y * SIZE + x);
      for (let i = 0; i < 3; i++) pixels.data[offset + i] = color[i];
      pixels.data[offset + 3] = 255 * alpha;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return ctx.canvas;
}

function plume(u, v) {
  const d = (v - 0.5) / (0.085 + u * 0.32);
  return Math.exp(-3 * d * d) * (1 - u ** 4) ** 2;
}

function flare(u, v) {
  // Cross two soft Gaussian streaks inside a diffuse halo.
  const x = (2 * u - 1) ** 2;
  const y = (2 * v - 1) ** 2;
  const halo = Math.exp(-5 * (x + y));
  const arms = Math.exp(-3.5 * x - 32 * y) + Math.exp(-32 * x - 3.5 * y);
  return 0.36 * halo + 0.36 * arms;
}

// Draw directly on the hovered icon so its neighbors keep their normal loop.
function burst(ctx, spark, progress, dark) {
  ctx.save();
  if (dark) ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 11; i++) {
    const t = Math.max(0, (progress - 0.07 * (i % 3)) / 0.86);
    const angle = (TAU * i) / 11 + 0.55 * t;
    const distance =
      SIZE * (0.18 + (0.27 - 0.04 * (i % 2)) * (1 - (1 - t) ** 3));
    const size = SIZE * (i % 2 ? 0.22 : 0.29) * (1 - t * 0.5);
    const start = (SIZE - size) / 2;
    ctx.globalAlpha = Math.sin(t * Math.PI);
    ctx.drawImage(
      spark,
      start + Math.cos(angle) * distance,
      start + Math.sin(angle) * distance,
      size,
      size,
    );
  }
  ctx.restore();
}

function makeFrame(doc, rarity, dark) {
  const level = Number(rarity);
  const beamColor = (dark ? darkBeamPalettes : lightPalettes)[rarity];
  const sparkColor = (dark ? darkSparkPalettes : lightPalettes)[rarity];
  const back = layer(doc);
  const beam = sprite(doc, beamColor, plume);
  const spark = sprite(doc, sparkColor, flare);
  back.fillStyle = dark ? "black" : "white";

  function draw(time) {
    const phase = time + 1.75 * level;
    back.fillRect(0, 0, SIZE, SIZE);
    const count = 9 + 2 * level;
    const spin = phase * (1.2 + 0.15 * level);
    for (let i = 0; i < count; i++) {
      const wave = Math.sin(phase * (2 + (i % 3)) + i * 2.4);
      const drift = Math.sin(phase + i) * (i % 2 ? 0.09 : -0.1);
      const length =
        SIZE * (0.5 + 0.008 * level - (i % 3) * 0.024 + 0.025 * wave);
      const width = length * (0.72 + 0.12 * Math.cos(i * 4));
      back.save();
      back.translate(SIZE / 2, SIZE / 2);
      back.rotate((i * TAU) / count + spin + drift + 0.06 * wave);
      back.globalAlpha = 0.42 + 0.02 * level + 0.1 * wave;
      back.drawImage(beam, 0, -width / 2, length, width);
      back.restore();
    }

    back.save();
    if (dark) back.globalCompositeOperation = "lighter";
    for (let i = 0; i < 6 + 3 * level; i++) {
      const life = ((phase / TAU) * (5 + (i % 4)) + i * 0.618) % 1;
      const angle =
        2.4 * i +
        phase * (0.85 + 0.15 * (i % 3)) +
        0.35 * Math.sin(phase * 2 + i);
      const distance = SIZE * (0.17 + 0.275 * (1 - (1 - life) ** 1.85));
      const light = Math.sin(life * Math.PI) ** 1.25;
      const size =
        SIZE *
        (i % 3 === 0 ? 0.29 : i % 3 === 1 ? 0.23 : 0.16) *
        (0.42 + 0.58 * light);
      const start = (SIZE - size) / 2;
      const x = start + Math.cos(angle) * distance;
      const y = start + Math.sin(angle) * distance;
      back.globalAlpha = light * 0.98;
      back.drawImage(spark, x, y, size, size);
    }
    back.restore();
  }
  return { back, draw, spark };
}

export function mountArtifactGlow(view) {
  if (!view?.customElements || !view.IntersectionObserver) return;
  const doc = view.document;
  const visible = new Set();
  const frames = new Map();
  let pending = null;
  let last = -Infinity;
  let orientation = 0;

  function tick(ms) {
    pending = null;
    if (ms - last >= 1000 / 24) {
      last = ms;
      const dark = isDarkTheme(view, doc);
      for (const icon of visible) {
        const rarity = icon.dataset.rarity;
        const key = (dark ? "d" : "l") + rarity;
        if (!frames.has(key)) frames.set(key, makeFrame(doc, rarity, dark));
        const frame = frames.get(key);
        if (frame.last !== ms) {
          frame.draw((ms * TAU) / 30000);
          frame.last = ms;
        }
        icon.back.drawImage(frame.back.canvas, 0, 0);
        if (icon.burstStart != null) {
          const progress = (ms - icon.burstStart) / 650;
          if (progress >= 1) icon.burstStart = null;
          else if (progress >= 0) burst(icon.back, frame.spark, progress, dark);
        }
      }
    }
    schedule();
  }

  function schedule() {
    if (doc.hidden || !visible.size) {
      if (pending !== null) view.cancelAnimationFrame(pending);
      pending = null;
    } else if (pending === null) {
      pending = view.requestAnimationFrame(tick);
    }
  }

  function release(icon) {
    if (!visible.delete(icon)) return;
    icon.host.removeEventListener("pointerenter", icon);
    icon.host = null;
    icon.burstStart = null;
    icon.replaceChildren();
    icon.back = null;
  }

  const observer = new view.IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || !target.isConnected) {
        release(target);
      } else if (!visible.has(target)) {
        const ctx = layer(doc);
        if (!ctx) continue;
        ctx.translate(SIZE / 2, SIZE / 2);
        ctx.rotate(target.turn);
        ctx.translate(-SIZE / 2, -SIZE / 2);
        target.back = ctx;
        target.append(ctx.canvas);
        target.host = target.parentElement;
        target.host.addEventListener("pointerenter", target);
        visible.add(target);
      }
    }
    schedule();
  });
  doc.addEventListener("visibilitychange", schedule);

  view.customElements.define(
    "artifact-glow",
    class extends view.HTMLElement {
      connectedCallback() {
        const img = this.parentElement.querySelector("img");
        if (!img || !Object.hasOwn(lightPalettes, this.dataset.rarity)) return;
        this.turn = (orientation++ % 4) * (TAU / 4);
        if (img.naturalWidth) observer.observe(this);
        else img.addEventListener("load", this, { once: true });
      }
      handleEvent(event) {
        if (event.type === "pointerenter") {
          if (event.pointerType === "mouse")
            this.burstStart = view.performance.now();
          return;
        }
        if (this.isConnected) observer.observe(this);
      }
      disconnectedCallback() {
        observer.unobserve(this);
        release(this);
        schedule();
      }
    },
  );
}
