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
  assert.equal(a.childElementCount, 2);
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
  show(a, false);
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
