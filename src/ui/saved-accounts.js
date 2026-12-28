import { validPlayerId } from "../domain/shared.js";

export const ACTIVE_EID_KEY = "egg-forge-eid";
export const SAVED_ACCOUNTS_KEY = "egg-forge-accounts";
export const TOOLS_EID_KEY = "bock-tools-eid";
const MAX_SAVED_ACCOUNTS = 25;

export function normalizePlayerId(value) {
  return String(value || "")
    .trim()
    .toUpperCase();
}

export function maskPlayerId(eid) {
  const id = normalizePlayerId(eid);
  return validPlayerId(id) ? "EI…" + id.slice(-4) : "";
}

function cleanName(name) {
  const trimmed = String(name || "")
    .trim()
    .slice(0, 64);
  if (!trimmed || trimmed === "Your farm" || trimmed === "My farm") return "";
  return trimmed;
}

function readLocal(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocal(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
}

function readSession(key) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSession(key, value) {
  try {
    if (value == null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {}
}

export function readSavedAccounts() {
  const list = [];
  const seen = new Set();
  const raw = readLocal(SAVED_ACCOUNTS_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const eid = normalizePlayerId(
            typeof item === "string" ? item : item?.eid,
          );
          if (!validPlayerId(eid) || seen.has(eid)) continue;
          seen.add(eid);
          list.push({
            eid,
            name: typeof item === "object" ? cleanName(item?.name) : "",
          });
          if (list.length >= MAX_SAVED_ACCOUNTS) break;
        }
      }
    } catch {}
  }
  const active = normalizePlayerId(readLocal(ACTIVE_EID_KEY));
  if (
    validPlayerId(active) &&
    !seen.has(active) &&
    list.length < MAX_SAVED_ACCOUNTS
  ) {
    list.push({ eid: active, name: "" });
  }
  return list;
}

function writeSavedAccounts(list) {
  writeLocal(
    SAVED_ACCOUNTS_KEY,
    JSON.stringify(
      list.slice(0, MAX_SAVED_ACCOUNTS).map(({ eid, name }) => ({
        eid,
        name: cleanName(name),
      })),
    ),
  );
}

export function rememberSavedAccount(eid, name = "") {
  const id = normalizePlayerId(eid);
  if (!validPlayerId(id)) return readSavedAccounts();
  const nextName = cleanName(name);
  const list = readSavedAccounts();
  const existing = list.find((a) => a.eid === id);
  if (existing) {
    if (nextName) existing.name = nextName;
  } else {
    if (list.length >= MAX_SAVED_ACCOUNTS) list.shift();
    list.push({ eid: id, name: nextName });
  }
  writeSavedAccounts(list);
  return list;
}

export function updateSavedAccountName(eid, name = "") {
  const id = normalizePlayerId(eid);
  if (!validPlayerId(id)) return readSavedAccounts();
  const list = readSavedAccounts();
  const existing = list.find((a) => a.eid === id);
  if (!existing) return list;
  const nextName = cleanName(name);
  if (nextName) existing.name = nextName;
  writeSavedAccounts(list);
  return list;
}

export function removeSavedAccount(eid) {
  const id = normalizePlayerId(eid);
  const list = readSavedAccounts().filter((a) => a.eid !== id);
  writeSavedAccounts(list);
  const active = normalizePlayerId(readLocal(ACTIVE_EID_KEY));
  if (active === id) {
    writeLocal(ACTIVE_EID_KEY, list[0]?.eid ?? null);
  }
  const toolsActive = normalizePlayerId(readSession(TOOLS_EID_KEY));
  if (toolsActive === id) {
    writeSession(TOOLS_EID_KEY, list[0]?.eid ?? null);
  }
  return list;
}

export function rememberActiveEid(eid) {
  const id = normalizePlayerId(eid);
  if (!validPlayerId(id)) return;
  writeLocal(ACTIVE_EID_KEY, id);
  writeSession(TOOLS_EID_KEY, id);
}

// Persist the account list before updating ACTIVE_EID_KEY so an unmigrated
// legacy egg-forge-eid is preserved instead of overwritten.
export function activateSavedAccount(eid, name = "") {
  const id = normalizePlayerId(eid);
  if (!validPlayerId(id)) return readSavedAccounts();
  const list = rememberSavedAccount(id, name);
  rememberActiveEid(id);
  return list;
}

export function reconcileToolsSession({ storageCleared = false } = {}) {
  const sessionVal = readSession(TOOLS_EID_KEY);
  // Preserve intentional Switch farm empty-string state and unset sessions.
  if (sessionVal == null || sessionVal === "") return sessionVal;
  const id = normalizePlayerId(sessionVal);
  if (!validPlayerId(id)) return sessionVal;
  const hasSavedList = readLocal(SAVED_ACCOUNTS_KEY) !== null;
  if (!hasSavedList && !storageCleared) return id;
  if (readSavedAccounts().some((a) => a.eid === id)) return id;
  writeSession(TOOLS_EID_KEY, null);
  return null;
}

export function resolveToolsStartupEid() {
  const sessionVal = reconcileToolsSession();
  if (sessionVal != null) return sessionVal;
  return readLocal(ACTIVE_EID_KEY);
}

export function accountDisplayName(account) {
  return account.name || maskPlayerId(account.eid);
}

export function loadFarmButtonLabel(inputValue) {
  const accounts = readSavedAccounts();
  if (!accounts.length) return "Load farm";
  const id = normalizePlayerId(inputValue);
  return !id || !accounts.some((a) => a.eid === id) ? "Add farm" : "Load farm";
}

// Mounts the header profile dropdown and any saved-account lists (in Settings
// or inline connect forms). Reuses the same patterns and styles across
// Dashboard, Tools, and Guides.
export function mountAccountSwitcher({
  trigger,
  menu,
  lists = [],
  getCurrentEid,
  isDisabled = () => false,
  onSelect,
  onAdd,
  onRemove,
  onOpenMenu,
}) {
  let menuOpen = false;
  const normalizedCurrent = () => normalizePlayerId(getCurrentEid?.());

  function hasDropdown(accounts) {
    if (isDisabled() || !menu) return false;
    const current = normalizedCurrent();
    return (
      accounts.length > 1 ||
      (accounts.length === 1 && current !== accounts[0].eid)
    );
  }

  function setMenuOpen(open, { focus = false } = {}) {
    if (!menu || !trigger) return;
    if (open && !hasDropdown(readSavedAccounts())) open = false;
    if (open) onOpenMenu?.();
    menuOpen = open;
    menu.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
    if (open && focus) menu.querySelector("button")?.focus();
  }

  function renderMenu(accounts, current) {
    if (!menu) return;
    const frag = document.createDocumentFragment();
    for (const account of accounts) {
      const active = current === account.eid;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("role", "menuitem");
      btn.className = "profile-menu-item" + (active ? " is-active" : "");
      btn.dataset.savedEid = account.eid;
      if (active) btn.setAttribute("aria-current", "true");

      const copy = document.createElement("span");
      copy.className = "profile-menu-copy";

      const title = document.createElement("span");
      title.className = "profile-menu-name";
      title.textContent = accountDisplayName(account);
      copy.append(title);

      if (account.name) {
        const sub = document.createElement("span");
        sub.className = "profile-menu-eid";
        sub.textContent = maskPlayerId(account.eid);
        copy.append(sub);
      }

      btn.append(copy);

      if (active) {
        const check = document.createElement("span");
        check.className = "profile-menu-check";
        check.setAttribute("aria-hidden", "true");
        check.textContent = "✓";
        btn.append(check);
      }
      frag.append(btn);
    }

    const divider = document.createElement("div");
    divider.className = "profile-menu-divider";
    divider.setAttribute("role", "separator");
    frag.append(divider);

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.setAttribute("role", "menuitem");
    addBtn.className = "profile-menu-action";
    addBtn.dataset.accountAdd = "";
    addBtn.textContent = "+ Add Egg ID";
    frag.append(addBtn);

    menu.replaceChildren(frag);
  }

  function renderList(container, accounts, current) {
    if (!container) return;
    if (isDisabled() || !accounts.length) {
      container.hidden = true;
      container.replaceChildren();
      return;
    }
    container.hidden = false;
    const frag = document.createDocumentFragment();
    for (const account of accounts) {
      const active = current === account.eid;
      const row = document.createElement("div");
      row.className = "saved-account-row" + (active ? " is-active" : "");

      const pick = document.createElement("button");
      pick.type = "button";
      pick.className = "saved-account-pick";
      pick.dataset.savedEid = account.eid;
      if (active) pick.setAttribute("aria-current", "true");

      const dot = document.createElement("span");
      dot.className = "saved-account-dot";
      dot.setAttribute("aria-hidden", "true");
      pick.append(dot);

      const label = document.createElement("span");
      label.className = "saved-account-name";
      label.textContent = accountDisplayName(account);
      pick.append(label);

      if (account.name) {
        const eidText = document.createElement("span");
        eidText.className = "saved-account-eid";
        eidText.textContent = maskPlayerId(account.eid);
        pick.append(eidText);
      }

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "saved-account-remove";
      remove.dataset.removeEid = account.eid;
      remove.setAttribute(
        "aria-label",
        "Remove " + accountDisplayName(account) + " from saved IDs",
      );
      remove.title = "Remove from browser";
      remove.textContent = "×";

      row.append(pick, remove);
      frag.append(row);
    }
    if (container.hasAttribute("data-show-add")) {
      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "saved-account-add";
      addBtn.dataset.accountAdd = "";
      addBtn.textContent = "+ Add another Egg ID";
      frag.append(addBtn);
    }
    container.replaceChildren(frag);
  }

  function render() {
    const accounts = readSavedAccounts();
    const current = normalizedCurrent();
    const dropdown = hasDropdown(accounts);
    if (trigger) {
      trigger.classList.toggle("has-switcher", dropdown);
      trigger.setAttribute("aria-haspopup", dropdown ? "menu" : "dialog");
      if (dropdown) {
        trigger.setAttribute("aria-controls", menu.id);
        trigger.setAttribute("aria-expanded", String(menuOpen));
      } else {
        trigger.removeAttribute("aria-expanded");
        if (trigger.dataset.dialogTarget)
          trigger.setAttribute("aria-controls", trigger.dataset.dialogTarget);
        else trigger.removeAttribute("aria-controls");
      }
    }
    if (!dropdown && menuOpen) setMenuOpen(false);
    if (dropdown) renderMenu(accounts, current);
    else if (menu) menu.replaceChildren();

    for (const container of lists) renderList(container, accounts, current);
  }

  function handleListClick(e) {
    if (e.target.closest?.("[data-account-add]")) {
      setMenuOpen(false);
      onAdd?.();
      return;
    }
    const removeBtn = e.target.closest?.("[data-remove-eid]");
    if (removeBtn) {
      const eid = removeBtn.dataset.removeEid;
      removeSavedAccount(eid);
      render();
      onRemove?.(eid);
      return;
    }
    const pickBtn = e.target.closest?.("[data-saved-eid]");
    if (pickBtn) {
      const eid = pickBtn.dataset.savedEid;
      setMenuOpen(false);
      onSelect?.(eid);
    }
  }

  if (trigger && menu) {
    trigger.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" && hasDropdown(readSavedAccounts())) {
        e.preventDefault();
        setMenuOpen(true, { focus: true });
      }
    });
    menu.addEventListener("click", (e) => {
      if (e.target.closest?.("[data-account-add]")) {
        setMenuOpen(false);
        onAdd?.();
        return;
      }
      const item = e.target.closest?.("[data-saved-eid]");
      if (!item) return;
      const eid = item.dataset.savedEid;
      setMenuOpen(false);
      if (eid !== normalizedCurrent()) onSelect?.(eid);
    });
    menu.addEventListener("keydown", (e) => {
      const items = [...menu.querySelectorAll("button")];
      const idx = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown") {
        e.preventDefault();
        items[(idx + 1) % items.length]?.focus();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        items[(idx - 1 + items.length) % items.length]?.focus();
      } else if (e.key === "Escape") {
        e.preventDefault();
        setMenuOpen(false);
        trigger.focus();
      }
    });
    document.addEventListener("click", (e) => {
      if (
        menuOpen &&
        !e.target.closest?.("#" + menu.id) &&
        !e.target.closest?.("#" + trigger.id)
      )
        setMenuOpen(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && menuOpen) {
        setMenuOpen(false);
        trigger.focus();
      }
    });
  }

  for (const container of lists) {
    container?.addEventListener("click", handleListClick);
  }

  globalThis.addEventListener?.("storage", ({ key }) => {
    if (key === SAVED_ACCOUNTS_KEY || key === ACTIVE_EID_KEY || key === null) {
      reconcileToolsSession({ storageCleared: key === null });
      render();
    }
  });

  render();

  return {
    render,
    close: () => setMenuOpen(false),
    toggle: () => {
      if (!hasDropdown(readSavedAccounts())) return false;
      setMenuOpen(!menuOpen);
      return true;
    },
    isOpen: () => menuOpen,
  };
}
