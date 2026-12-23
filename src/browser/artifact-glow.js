// One pair of animated layers per visible rarity, at 2x the largest icon.
const SIZE = 104;
const TAU = Math.PI * 2;
const palettes = {
  1: [47, 111, 208],
  2: [138, 79, 224],
  3: [212, 150, 34],
};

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
  const x = Math.abs(2 * u - 1);
  const y = Math.abs(2 * v - 1);
  const halo = Math.exp(-6 * (x * x + y * y));
  const star = Math.exp(-2 * (x + y) ** 2 - 24 * x * y);
  return halo * 0.18 + 2.1 * star;
}

// Draw directly on the hovered icon so its neighbors keep their normal loop.
function burst(ctx, spark, progress) {
  ctx.save();
  for (let i = 0; i < 9; i++) {
    const t = Math.max(0, (progress - 0.08 * (i % 3)) / 0.84);
    const angle = (TAU * i) / 9 + 0.4 * t;
    const distance =
      SIZE * (0.14 + (0.31 - 0.05 * (i % 2)) * (1 - (1 - t) ** 3));
    const size = SIZE * (i % 2 ? 0.24 : 0.32) * (1 - t * 0.55);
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

function makeFrame(doc, rarity) {
  const color = palettes[rarity];
  const back = layer(doc);
  const front = layer(doc);
  const beam = sprite(doc, color, plume);
  const spark = sprite(doc, color, flare);
  back.fillStyle = "white";

  function draw(time) {
    const phase = time + 1.75 * rarity;
    back.fillRect(0, 0, SIZE, SIZE);
    const count = 9 + 2 * rarity;
    for (let i = 0; i < count; i++) {
      const wave = Math.sin(phase * (2 + (i % 3)) + i * 2.4);
      const drift = Math.sin(phase + i) * (i % 2 ? 0.12 : -0.14);
      const length = SIZE * (0.455 - (i % 3) * 0.018 + 0.025 * wave);
      const width = length * (0.78 + 0.13 * Math.cos(i * 4));
      back.save();
      back.translate(SIZE / 2, SIZE / 2);
      back.rotate((i * TAU) / count + drift + 0.07 * wave);
      back.globalAlpha = 0.39 + 0.09 * wave;
      back.drawImage(beam, 0, -width / 2, length, width);
      back.restore();
    }

    front.clearRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 4 + 2 * rarity; i++) {
      const life = ((phase / TAU) * (5 + (i % 4)) + i * 0.618) % 1;
      const angle = 2.4 * i + 0.75 * Math.sin(phase * 2 + i);
      const distance = SIZE * (0.14 + 0.3 * (1 - (1 - life) ** 1.65));
      const light = Math.sin(life * Math.PI) ** 1.35;
      const size = SIZE * (i % 3 ? 0.29 : 0.18) * (0.4 + 0.6 * light);
      const start = (SIZE - size) / 2;
      const x = start + Math.cos(angle) * distance;
      const y = start + Math.sin(angle) * distance;
      front.globalAlpha = light * 0.97;
      front.drawImage(spark, x, y, size, size);
    }
  }
  return { back, front, draw, spark };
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
      for (const icon of visible) {
        const rarity = icon.dataset.rarity;
        if (!frames.has(rarity)) frames.set(rarity, makeFrame(doc, rarity));
        const frame = frames.get(rarity);
        if (frame.last !== ms) {
          frame.draw((ms * TAU) / 30000);
          frame.last = ms;
        }
        icon.back.drawImage(frame.back.canvas, 0, 0);
        icon.front.clearRect(0, 0, SIZE, SIZE);
        icon.front.drawImage(frame.front.canvas, 0, 0);
        if (icon.burstStart != null) {
          const progress = (ms - icon.burstStart) / 650;
          if (progress >= 1) icon.burstStart = null;
          else if (progress >= 0) burst(icon.front, frame.spark, progress);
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
    icon.back = icon.front = null;
  }

  const observer = new view.IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || !target.isConnected) {
        release(target);
      } else if (!visible.has(target)) {
        target.back = layer(doc);
        target.front = layer(doc);
        if (!target.back || !target.front) continue;
        for (const ctx of [target.back, target.front]) {
          ctx.translate(SIZE / 2, SIZE / 2);
          ctx.rotate(target.turn);
          ctx.translate(-SIZE / 2, -SIZE / 2);
        }
        target.append(target.back.canvas, target.front.canvas);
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
        if (!img || !Object.hasOwn(palettes, this.dataset.rarity)) return;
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
