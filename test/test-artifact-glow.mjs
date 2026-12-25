import assert from "node:assert/strict";
import { test } from "node:test";
import { image } from "../src/ui/display.js";
import { mountArtifactGlow } from "../src/browser/artifact-glow.js";
import { setupDom } from "./helpers/dom.mjs";

test("only illustrated rare, epic and legendary artifacts glow", () => {
  const item = { id: 8, image: "/assets/example.png" };
  for (const rarity of [1, 2, 3]) {
    const html = image({ ...item, rarity });
    assert.ok(html.includes(`data-rarity="${rarity}"`));
    assert.match(html, /<artifact-glow aria-hidden="true"/);
    assert.match(html, /<img [^>]+><span class="image-fallback/);
    assert.doesNotMatch(image({ ...item, rarity }, true), /artifact-glow/);
  }
  for (const rarity of [undefined, 0, 4, "2"])
    assert.doesNotMatch(image({ ...item, rarity }), /artifact-glow/);
  assert.doesNotMatch(image({ id: 8, rarity: 3 }), /artifact-glow/);
});

test("only visible, loaded artifacts keep the shared loop running", () => {
  const { window } = setupDom("<body></body>");
  const { document } = window;
  const observed = new Set();
  const frames = new Set();
  let intersect;
  window.IntersectionObserver = class {
    constructor(callback) {
      intersect = callback;
    }
    observe(node) {
      observed.add(node);
    }
    unobserve(node) {
      observed.delete(node);
    }
  };
  window.requestAnimationFrame = (fn) => {
    frames.add(fn);
    return fn;
  };
  window.cancelAnimationFrame = (fn) => frames.delete(fn);
  const backgrounds = [];
  const sprites = [];
  window.HTMLCanvasElement.prototype.getContext = function () {
    return {
      canvas: this,
      translate() {},
      rotate() {},
      save() {},
      restore() {},
      clearRect() {},
      draws: 0,
      drawImage() {
        this.draws++;
      },
      fillRect() {
        backgrounds.push(this.fillStyle);
      },
      createImageData(w, h) {
        return { data: new Uint8ClampedArray(w * h * 4) };
      },
      putImageData({ data }) {
        sprites.push(data);
      },
    };
  };
  mountArtifactGlow(window);
  const html = image({ id: 8, rarity: 3, image: "/assets/example.png" });
  document.body.innerHTML = html + html;
  for (const img of document.querySelectorAll("img"))
    img.dispatchEvent(new window.Event("load"));
  assert.equal(observed.size, 2);
  assert.equal(frames.size, 0);
  const [a, b] = observed;
  const show = (target, isIntersecting) =>
    intersect([{ target, isIntersecting }]);
  show(a, true);
  show(b, true);
  assert.equal(frames.size, 1);
  assert.equal(a.childElementCount, 1);
  const [tick] = frames;
  frames.delete(tick);
  tick(100);
  assert.deepEqual(backgrounds, ["white"]);
  // The most opaque part of the shared beam carries the legendary gold.
  const [beam] = sprites;
  let peak = 0;
  for (let i = 4; i < beam.length; i += 4)
    if (beam[i + 3] > beam[peak + 3]) peak = i;
  assert.deepEqual([...beam.slice(peak, peak + 3)], [212, 150, 34]);
  const spark = sprites[1];
  const center = 4 * (52 * 104 + 52);
  assert.deepEqual([...spark.slice(center, center + 4)], [212, 150, 34, 255]);
  // Halfway down an arm the sparkle has already faded to a soft tint.
  const armAlpha = spark[center + 4 * 26 + 3];
  assert.ok(armAlpha > 30 && armAlpha < 100);
  const enter = (type) =>
    a.parentElement.dispatchEvent(
      new window.PointerEvent("pointerenter", { pointerType: type }),
    );
  enter("touch");
  assert.equal(a.burstStart, undefined);
  enter("mouse");
  const start = a.burstStart;
  assert.ok(Number.isFinite(start));
  tick(start + 250);
  assert.ok(a.back.draws > b.back.draws);
  const extra = a.back.draws - b.back.draws;
  tick(start + 800);
  assert.equal(a.back.draws - b.back.draws, extra);
  assert.equal(a.burstStart, null);
  show(a, false);
  enter("mouse");
  assert.equal(a.burstStart, null);
  assert.equal(a.childElementCount, 0);
  assert.equal(frames.size, 1);
  b.remove();
  assert.equal(observed.size, 1);
  assert.equal(frames.size, 0);
  show(b, true);
  assert.equal(frames.size, 0);
  document.body.replaceChildren();
  assert.equal(observed.size, 0);
});

test("artifact glow spins continuously and scales beams and sparkles by rarity", () => {
  const { window } = setupDom("<body></body>");
  const { document } = window;
  const observed = [];
  let intersect;
  let tick;
  window.IntersectionObserver = class {
    constructor(callback) {
      intersect = callback;
    }
    observe(node) {
      observed.push(node);
    }
    unobserve() {}
  };
  window.requestAnimationFrame = (fn) => ((tick = fn), 1);
  window.cancelAnimationFrame = () => {};
  const contexts = [];
  window.HTMLCanvasElement.prototype.getContext = function () {
    const ctx = {
      canvas: this,
      rotations: [],
      draws: 0,
      translate() {},
      rotate(angle) {
        this.rotations.push(angle);
      },
      save() {},
      restore() {},
      clearRect() {},
      drawImage() {
        this.draws++;
      },
      fillRect() {},
      createImageData(w, h) {
        return { data: new Uint8ClampedArray(w * h * 4) };
      },
      putImageData() {},
    };
    contexts.push(ctx);
    return ctx;
  };
  mountArtifactGlow(window);
  document.body.innerHTML = [1, 2, 3]
    .map((rarity) => image({ id: 8, rarity, image: "/assets/example.png" }))
    .join("");
  for (const img of document.querySelectorAll("img"))
    img.dispatchEvent(new window.Event("load"));
  intersect(observed.map((target) => ({ target, isIntersecting: true })));
  tick(0);
  // Each rarity creates a shared back buffer before its two sprites.
  const shared = contexts.filter((ctx) => ctx.draws > 1);
  assert.equal(shared.length, 3);
  assert.ok(shared[0].draws < shared[1].draws);
  assert.ok(shared[1].draws < shared[2].draws);
  const firstAngle = shared[2].rotations[0];
  shared[2].rotations.length = 0;
  tick(15000);
  assert.ok(shared[2].rotations[0] - firstAngle > Math.PI);
});

test("artifact glow switches to black background and bright dark-mode palettes when dark theme is active", () => {
  const { window } = setupDom("<body></body>");
  const { document } = window;
  document.documentElement.dataset.theme = "dark";
  const observed = [];
  let intersect;
  let tick;
  window.IntersectionObserver = class {
    constructor(callback) {
      intersect = callback;
    }
    observe(node) {
      observed.push(node);
    }
    unobserve() {}
  };
  window.requestAnimationFrame = (fn) => ((tick = fn), 1);
  window.cancelAnimationFrame = () => {};
  const backgrounds = [];
  const sprites = [];
  window.HTMLCanvasElement.prototype.getContext = function () {
    return {
      canvas: this,
      translate() {},
      rotate() {},
      save() {},
      restore() {},
      clearRect() {},
      drawImage() {},
      fillRect() {
        backgrounds.push(this.fillStyle);
      },
      createImageData(w, h) {
        return { data: new Uint8ClampedArray(w * h * 4) };
      },
      putImageData({ data }) {
        sprites.push(data);
      },
    };
  };
  mountArtifactGlow(window);
  document.body.innerHTML = image({
    id: 8,
    rarity: 3,
    image: "/assets/example.png",
  });
  document.querySelector("img").dispatchEvent(new window.Event("load"));
  intersect([{ target: observed[0], isIntersecting: true }]);
  tick(100);
  assert.deepEqual(backgrounds, ["black"]);
  const [beam, spark] = sprites;
  let peak = 0;
  for (let i = 4; i < beam.length; i += 4)
    if (beam[i + 3] > beam[peak + 3]) peak = i;
  assert.deepEqual([...beam.slice(peak, peak + 3)], [242, 190, 92]);
  const center = 4 * (52 * 104 + 52);
  assert.deepEqual([...spark.slice(center, center + 4)], [245, 211, 128, 255]);
  // Toggling back to light mode switches the fill on the next frame.
  document.documentElement.dataset.theme = "light";
  tick(200);
  assert.deepEqual(backgrounds, ["black", "white"]);
});
