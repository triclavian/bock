import assert from "node:assert/strict";
import { Window } from "happy-dom";
import worker from "../../build/worker.js";

// Execute the script shipped on this route, with fixtures installed before startup.
export async function bootPage(
  path,
  { fetchImpl, storage = {}, session = {} } = {},
) {
  const url = "https://example.test" + path;
  const res = await worker.fetch(new Request(url));
  assert.equal(res.status, 200, path);
  const html = await res.text();
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0, path);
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
    win.document.write(html.replace(/<script>[\s\S]*?<\/script>/g, ""));
    win.setInterval = () => 0;
    win.scrollTo = () => {};
    win.fetch = fetchImpl ?? (async () => Response.json({}));
    for (const [key, value] of Object.entries(storage))
      win.localStorage.setItem(key, value);
    for (const [key, value] of Object.entries(session))
      win.sessionStorage.setItem(key, value);
    for (const [, code] of scripts) win.eval(code);
    return win;
  } catch (error) {
    await win.happyDOM.close();
    throw error;
  }
}
