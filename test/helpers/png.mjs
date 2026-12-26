import assert from "node:assert/strict";
import { Window } from "happy-dom";
import versions from "../../build/asset-versions.js";

// Record the renderer's output at the canvas boundary. No browser downloads,
// image requests or 30-second object URL timers should escape the test.
export function capturePng(t) {
  const win = new Window();
  const files = [];
  const previous = {
    document: globalThis.document,
    Image: globalThis.Image,
    getComputedStyle: globalThis.getComputedStyle,
  };
  Object.assign(globalThis, {
    document: win.document,
    getComputedStyle: win.getComputedStyle.bind(win),
    Image: class {
      async decode() {
        const path = this.src.split("?")[0];
        assert.ok(
          path === "/favicon.svg" ||
            Object.hasOwn(versions, path.replace(/^\/assets\//, "")),
          path,
        );
      }
    },
  });
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
    win.close();
  });
  const noop = () => {};
  const gradient = () => ({ addColorStop: noop });
  const labels = new WeakMap();
  const canvas = win.HTMLCanvasElement.prototype;
  t.mock.method(canvas, "getContext", function (type) {
    assert.equal(type, "2d");
    const text = [];
    labels.set(this, text);
    return {
      beginPath: noop,
      roundRect: noop,
      fill: noop,
      stroke: noop,
      save: noop,
      restore: noop,
      scale: noop,
      translate: noop,
      moveTo: noop,
      lineTo: noop,
      closePath: noop,
      clip: noop,
      arc: noop,
      quadraticCurveTo: noop,
      fillRect: noop,
      setLineDash: noop,
      strokeRect: noop,
      createLinearGradient: gradient,
      createRadialGradient: gradient,
      getImageData: () => ({ data: new Uint8ClampedArray(4) }),
      putImageData: noop,
      measureText: (value) => ({ width: String(value).length * 10 }),
      drawImage(image, ...coords) {
        assert.ok(image && coords.every(Number.isFinite));
      },
      fillText(value, x, y) {
        assert.ok(Number.isFinite(x) && Number.isFinite(y));
        text.push(String(value));
      },
    };
  });
  t.mock.method(canvas, "toBlob", function (done, type) {
    assert.equal(type, "image/png");
    files.push({
      canvas: this,
      width: this.width,
      height: this.height,
      labels: labels.get(this),
    });
    done(new Blob([], { type }));
  });
  t.mock.method(win.HTMLAnchorElement.prototype, "click", function () {
    files.at(-1).name = this.download;
  });
  t.mock.method(globalThis, "setTimeout", (fn) => fn());
  return files;
}
