// Shared site navigation: Tools dropdown, mobile drawer, Settings & Donate dialogs.
export function mountSiteNav({
  onSelectTab,
  onOpenSettings,
  onOpenDrawer,
} = {}) {
  const byId = (id) => document.getElementById(id);
  const toolsBtn = byId("tools-menu-btn");
  const toolsMenu = byId("tools-menu");
  const menuBtn = byId("site-menu-btn");
  const drawer = byId("site-drawer");
  const backdrop = byId("site-drawer-backdrop");
  const drawerClose = byId("site-drawer-close");
  const settingsBtn = byId("settings-btn");
  const drawerSettingsBtn = byId("drawer-settings-btn");
  const settingsDialog = byId("settings-dialog");
  const closeSettings = byId("close-settings");
  const headerDonate = byId("header-donate");
  const drawerDonate = byId("drawer-donate-btn");
  const footerDonate = byId("donate-btn");
  const donateDialog = byId("donate-dialog");
  const closeDonate = byId("close-donate");

  function setToolsOpen(open, { focus = false } = {}) {
    if (!toolsBtn || !toolsMenu) return;
    toolsMenu.hidden = !open;
    toolsBtn.setAttribute("aria-expanded", String(open));
    if (open && focus) toolsMenu.querySelector("a, button")?.focus();
  }

  function setDrawerOpen(open, { restoreFocus = false } = {}) {
    if (!drawer || !backdrop || !menuBtn) return;
    if (open) onOpenDrawer?.();
    drawer.hidden = !open;
    backdrop.hidden = !open;
    drawer.classList.toggle("is-open", open);
    backdrop.classList.toggle("is-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    document.body?.classList.toggle("drawer-open", open);
    if (open) drawerClose?.focus();
    else if (restoreFocus) menuBtn.focus();
  }

  function openSettings() {
    setToolsOpen(false);
    setDrawerOpen(false);
    onOpenSettings?.();
    if (settingsDialog && !settingsDialog.open) {
      settingsDialog.showModal();
      const body = settingsDialog.querySelector(".settings-dialog-body");
      if (body) body.scrollTop = 0;
    }
  }

  function openDonate() {
    setToolsOpen(false);
    setDrawerOpen(false);
    if (donateDialog && !donateDialog.open) donateDialog.showModal();
  }

  if (toolsBtn && toolsMenu) {
    toolsBtn.addEventListener("click", () => {
      setToolsOpen(toolsMenu.hidden);
    });
    toolsBtn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setToolsOpen(true, { focus: true });
      }
    });
    toolsMenu.addEventListener("click", (e) => {
      if (e.target.closest?.("button")) setToolsOpen(false);
    });
    toolsMenu.addEventListener("keydown", (e) => {
      const items = [...toolsMenu.querySelectorAll("a, button")];
      const idx = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown") {
        e.preventDefault();
        items[(idx + 1) % items.length]?.focus();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        items[(idx - 1 + items.length) % items.length]?.focus();
      } else if (e.key === "Escape") {
        e.preventDefault();
        setToolsOpen(false);
        toolsBtn.focus();
      }
    });
    document.addEventListener("click", (e) => {
      if (
        !toolsMenu.hidden &&
        !e.target.closest?.("#tools-menu") &&
        !e.target.closest?.("#tools-menu-btn")
      )
        setToolsOpen(false);
    });
  }

  menuBtn?.addEventListener("click", () => {
    setToolsOpen(false);
    setDrawerOpen(drawer?.hidden !== false);
  });
  drawerClose?.addEventListener("click", () =>
    setDrawerOpen(false, { restoreFocus: true }),
  );
  backdrop?.addEventListener("click", () =>
    setDrawerOpen(false, { restoreFocus: true }),
  );

  if (drawer) {
    drawer.addEventListener("click", (e) => {
      if (e.target.closest?.("[data-community-stats]")) {
        setDrawerOpen(false);
        return;
      }
      const btn = onSelectTab && e.target.closest?.("[data-drawer-tab]");
      if (!btn) return;
      onSelectTab(btn.dataset.drawerTab);
      setDrawerOpen(false);
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (toolsMenu && !toolsMenu.hidden) {
      setToolsOpen(false);
      toolsBtn?.focus();
    } else if (drawer && !drawer.hidden) {
      setDrawerOpen(false, { restoreFocus: true });
    }
  });

  settingsBtn?.addEventListener("click", openSettings);
  drawerSettingsBtn?.addEventListener("click", openSettings);
  closeSettings?.addEventListener("click", () => settingsDialog?.close());
  settingsDialog?.addEventListener("click", (e) => {
    if (e.target === settingsDialog) settingsDialog.close();
  });

  headerDonate?.addEventListener("click", openDonate);
  drawerDonate?.addEventListener("click", openDonate);
  footerDonate?.addEventListener("click", openDonate);
  closeDonate?.addEventListener("click", () => donateDialog?.close());
  donateDialog?.addEventListener("click", (e) => {
    if (e.target === donateDialog) donateDialog.close();
  });

  const themeSelect = byId("theme-select");
  const THEME_KEY = "bock-theme";
  const colorSchemeQuery =
    typeof globalThis.matchMedia === "function"
      ? globalThis.matchMedia("(prefers-color-scheme: dark)")
      : null;

  function readThemePreference() {
    try {
      const value = localStorage.getItem(THEME_KEY);
      if (value === "light" || value === "dark" || value === "system")
        return value;
    } catch {}
    return "system";
  }

  function applyTheme(pref = readThemePreference()) {
    const resolved =
      pref === "dark" || (pref === "system" && colorSchemeQuery?.matches)
        ? "dark"
        : "light";
    if (document.documentElement) {
      document.documentElement.dataset.theme = resolved;
      document.documentElement.dataset.themePreference = pref;
    }
    const metaTheme = document.querySelector?.('meta[name="theme-color"]');
    if (metaTheme)
      metaTheme.setAttribute(
        "content",
        resolved === "dark" ? "#151624" : "#5654d7",
      );
    if (themeSelect) themeSelect.value = pref;
    return resolved;
  }

  applyTheme();
  themeSelect?.addEventListener("change", () => {
    const pref =
      themeSelect.value === "light" || themeSelect.value === "dark"
        ? themeSelect.value
        : "system";
    try {
      localStorage.setItem(THEME_KEY, pref);
    } catch {}
    applyTheme(pref);
  });
  colorSchemeQuery?.addEventListener?.("change", () => {
    if (readThemePreference() === "system") applyTheme("system");
  });
  globalThis.addEventListener?.("storage", (e) => {
    if (e.key === THEME_KEY) applyTheme();
  });

  function syncActiveTab(tab) {
    if (!drawer) return;
    for (const btn of drawer.querySelectorAll("[data-drawer-tab]")) {
      const active = btn.dataset.drawerTab === tab;
      btn.setAttribute("aria-selected", String(active));
      btn.classList.toggle("is-active", active);
    }
  }

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.serviceWorker?.register === "function"
  ) {
    Promise.resolve(navigator.serviceWorker.register("/sw.js")).catch(() => {});
  }

  return {
    openSettings,
    openDonate,
    setDrawerOpen,
    syncActiveTab,
    applyTheme,
    closeTools: () => setToolsOpen(false),
  };
}
