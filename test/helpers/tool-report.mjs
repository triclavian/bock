import { Window } from "happy-dom";
import { decodeBackup, field } from "../../src/server/protocol.js";

export function reportWindow(t) {
  const win = new Window();
  globalThis.document = win.document;
  t.after(() => {
    delete globalThis.document;
    win.close();
  });
  document.body.innerHTML = '<div id="report"></div>';
  return win;
}

export function mount(t) {
  const { document } = reportWindow(t);
  return (selector) => document.querySelector(selector);
}

export const baseBackup = () =>
  decodeBackup(Uint8Array.from(field(1, field(15, []))), "profile");
