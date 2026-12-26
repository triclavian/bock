// Exercise the real session controller in its own window. Consent and bookmark
// tests need the loaded profile, but no inventory, optimizer or chart renders.
import { createSession } from "../../src/browser/session.js";
import { setState } from "../../src/browser/state.js";

createSession({
  setProfile: (profile) => setState({ profile }),
  showMessage: (message) => {
    document.getElementById("message").textContent = message;
  },
  toast() {},
}).restoreAccount();
