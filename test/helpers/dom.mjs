import { Window } from "happy-dom";
export function setupDom(
  html,
  storage = new Map(),
  url = "https://example.test/",
  installGlobals = true,
) {
  const window = new Window({
    url,
    settings: {
      enableJavaScriptEvaluation: true,
      suppressInsecureJavaScriptEnvironmentWarning: true,
      disableJavaScriptFileLoading: true,
      disableCSSFileLoading: true,
    },
  });
  window.document.write(html.replace(/<script>[\s\S]*?<\/script>/g, ""));
  const localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key),
  };
  Object.defineProperty(window, "localStorage", { value: localStorage });
  window.setInterval = () => 0;
  window.setTimeout = () => 0;
  if (installGlobals)
    for (const key of [
      "document",
      "localStorage",
      "navigator",
      "location",
      "setInterval",
      "setTimeout",
      "clearTimeout",
    ])
      Object.defineProperty(globalThis, key, {
        configurable: true,
        writable: true,
        value:
          typeof window[key] === "function"
            ? window[key].bind(window)
            : window[key],
      });
  return { window, storage };
}
