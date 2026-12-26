import assert from "node:assert/strict";
import { Window } from "happy-dom";
import worker from "../../build/worker.js";

// Execute the script shipped on this route, with fixtures installed before startup.
export async function bootPage(path, { fetchImpl, storage = {} } = {}) {
  const url = "https://example.test" + path;
  const res = await worker.fetch(new Request(url));
  assert.equal(res.status, 200, path);
  const html = await res.text();
  const script = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(script, path);
  const win = new Window({
    url,
    settings: {
      enableJavaScriptEvaluation: true,
      suppressInsecureJavaScriptEnvironmentWarning: true,
      disableJavaScriptFileLoading: true,
      disableCSSFileLoading: true,
      disableComputedStyleRendering: true,
    },
  });
  try {
    win.document.write(html.replace(script[0], ""));
    win.setInterval = () => 0;
    win.scrollTo = () => {};
    win.fetch = fetchImpl ?? (async () => Response.json({}));
    for (const [key, value] of Object.entries(storage))
      win.localStorage.setItem(key, value);
    win.eval(script[1]);
    return win;
  } catch (error) {
    await win.happyDOM.close();
    throw error;
  }
}
