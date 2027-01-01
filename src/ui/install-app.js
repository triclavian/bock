function isStandalone(win) {
  return Boolean(
    win.matchMedia?.("(display-mode: standalone)")?.matches ||
    win.navigator?.standalone === true,
  );
}

function isIosSafari(win) {
  const ua = win.navigator?.userAgent || "";
  const ios =
    /iP(hone|ad|od)/i.test(ua) ||
    (/Macintosh/i.test(ua) && (win.navigator?.maxTouchPoints || 0) > 1);
  return ios && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
}

// Quiet, non-intrusive install control inside Settings: hidden when already
// installed or unsupported, uses the native prompt on Chromium and a brief
// Share-sheet hint on iOS Safari.
export function mountInstallApp(
  row,
  button,
  sub,
  win = row?.ownerDocument?.defaultView ||
    (typeof window !== "undefined" ? window : null),
) {
  if (!row || !button || !sub || !win || isStandalone(win)) return;

  let deferredPrompt = null;

  if (isIosSafari(win)) {
    sub.textContent = "Share → Add to Home Screen";
    button.hidden = true;
    row.hidden = false;
  }

  win.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    sub.textContent = "Open from your home screen";
    button.hidden = false;
    row.hidden = false;
  });

  button.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    const promptEvent = deferredPrompt;
    deferredPrompt = null;
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice?.outcome === "accepted") {
      row.hidden = true;
    } else {
      deferredPrompt = promptEvent;
    }
  });

  win.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    row.hidden = true;
  });
}
