// One pair of animated layers per visible rarity, at 2x the largest icon.
const SIZE = 104;
const TAU = Math.PI * 2;
const palettes = {
  1: [30, 158, 255],
  2: [226, 62, 255],
  3: [255, 188, 12],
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
      const [alpha, white] = paint(u, v);
      const offset = 4 * (y * SIZE + x);
      for (let i = 0; i < 3; i++)
        pixels.data[offset + i] = color[i] + (255 - color[i]) * white;
      pixels.data[offset + 3] = 255 * alpha;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return ctx.canvas;
}

function plume(u, v) {
  const d = (v - 0.5) / (0.035 + u * 0.38);
  const shaft = Math.exp(-5 * d * d);
  const mist = Math.exp(-1.9 * d * d);
  const light = (0.66 * shaft + 0.34 * mist) * (1 - u * u) ** 2;
  return [light, Math.max(0, 0.54 - u) * shaft];
}

function flare(u, v) {
  const x = (2 * u - 1) ** 2;
  const y = (2 * v - 1) ** 2;
  const halo = Math.exp(-6 * (x + y));
  const core = Math.exp(-55 * (x + y));
  const arms = Math.exp(-125 * x - 5 * y) + Math.exp(-125 * y - 5 * x);
  return [halo * 0.45 + core + arms, Math.min(1, core + arms)];
}

function makeFrame(doc, rarity) {
  const color = palettes[rarity];
  const back = layer(doc);
  const front = layer(doc);
  const beam = sprite(doc, color, plume);
  const spark = sprite(doc, color, flare);
  const h = SIZE / 2;
  const aura = back.createRadialGradient(h, h, 0, h, h, h);
  aura.addColorStop(0, "white");
  aura.addColorStop(0.35, `rgba(${color},0.64)`);
  aura.addColorStop(0.7, `rgba(${color},0.13)`);
  aura.addColorStop(1, `rgba(${color},0)`);

  function draw(time) {
    const phase = time + 1.75 * rarity;
    back.globalCompositeOperation = "source-over";
    back.fillStyle = "#121214";
    back.fillRect(0, 0, SIZE, SIZE);
    back.globalCompositeOperation = "lighter";
    back.fillStyle = aura;
    back.fillRect(0, 0, SIZE, SIZE);
    const count = 12 + 3 * rarity;
    for (let i = 0; i < count; i++) {
      const wave = Math.sin(phase * (2 + (i % 3)) + i * 2.4);
      const drift = Math.sin(phase + i) * (i % 2 ? 0.46 : -0.58);
      const length = SIZE * (0.8 - (i % 3) * 0.16 + 0.1 * wave);
      const width = length * (0.62 + 0.23 * Math.cos(i * 4));
      back.save();
      back.translate(SIZE / 2, SIZE / 2);
      back.rotate((i * TAU) / count + drift + 0.07 * wave);
      back.globalAlpha = 0.43 + 0.16 * wave;
      back.drawImage(beam, 0, -width / 2, length, width);
      back.globalAlpha *= 0.54;
      back.drawImage(beam, 0, -width / 8, length, width / 4);
      back.restore();
    }

    front.clearRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 4 + 2 * rarity; i++) {
      const life = ((phase / TAU) * (5 + (i % 4)) + i * 0.618) % 1;
      const angle = 2.4 * i + 0.75 * Math.sin(phase * 2 + i);
      const distance = SIZE * (0.11 + 0.4 * (1 - (1 - life) ** 1.65));
      const light = Math.sin(life * Math.PI) ** 1.35;
      const size = SIZE * (i % 3 ? 0.23 : 0.11) * (0.4 + 0.6 * light);
      const start = (SIZE - size) / 2;
      const x = start + Math.cos(angle) * distance;
      const y = start + Math.sin(angle) * distance;
      front.globalAlpha = light * 0.87;
      front.drawImage(spark, x, y, size, size);
    }
  }
  return { back, front, draw };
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
      handleEvent() {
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
