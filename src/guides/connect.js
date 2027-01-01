import { validPlayerId } from "../domain/shared.js";
import { refreshJoke } from "../ui/tooltip-humor.js";
import {
  ACTIVE_EID_KEY,
  activateSavedAccount,
  loadFarmButtonLabel,
  mountAccountSwitcher,
  normalizePlayerId,
  updateSavedAccountName,
} from "../ui/saved-accounts.js";

function stored(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function guideConnection(onFarm, toast, { onOpenMenu } = {}) {
  const get = (id) => document.getElementById(id);
  const button = get("guide-connect"),
    pill = get("profile-pill"),
    nameEl = get("guide-profile-name"),
    refreshBtn = get("guide-refresh"),
    settingsFarm = get("guide-settings-farm"),
    settingsConnect = get("guide-settings-connect"),
    dialog = get("farm-dialog"),
    form = get("guide-farm-form"),
    input = get("guide-eid"),
    track = get("guide-track"),
    save = get("guide-load"),
    error = get("guide-error"),
    warning = get("guide-confirm"),
    remove = get("guide-delete");
  let id = stored(ACTIVE_EID_KEY),
    connectedId = null,
    checkedId = null,
    enabled = null,
    hasHistory = false,
    request = 0,
    preferenceRequest = 0,
    attempted = false,
    newFarmChoice = true,
    pendingPreference;
  const current = () => normalizePlayerId(input.value);
  function syncSaveButton() {
    if (!save.disabled)
      save.textContent =
        !enabled && hasHistory && !track.checked && remove.checked
          ? "Delete history"
          : loadFarmButtonLabel(input.value);
  }
  function setLabel(text) {
    if (nameEl) nameEl.textContent = text;
    else button.textContent = text;
  }
  function showStatus(connected, farmName) {
    const label = connected ? farmName || "My farm" : "Connect ID";
    setLabel(label);
    button.classList.toggle("connected", connected);
    pill?.classList.toggle("is-connected", connected);
    if (settingsFarm)
      settingsFarm.textContent = connected ? label : "Not connected";
    if (settingsConnect)
      settingsConnect.textContent = connected ? "+ Add Egg ID" : "Connect ID";
  }
  function confirm() {
    const wasHidden = warning.hidden;
    const deleting = Boolean((enabled || hasHistory) && !track.checked);
    warning.hidden = !deleting;
    remove.checked = false;
    remove.required = Boolean(enabled && !track.checked);
    if (wasHidden && !warning.hidden) refreshJoke(warning, "deleteHistory");
    syncSaveButton();
  }
  async function preference() {
    const eid = current(),
      seq = ++preferenceRequest;
    checkedId = null;
    enabled = null;
    hasHistory = false;
    track.disabled = validPlayerId(eid);
    track.checked = newFarmChoice;
    error.textContent = "";
    confirm();
    if (!validPlayerId(eid)) return;
    try {
      const res = await fetch("/api/tracking", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ eid, readOnly: true }),
      });
      let pref = null;
      try {
        pref = await res.json();
      } catch {}
      if (seq !== preferenceRequest || current() !== eid) return;
      if (!res.ok || !pref?.available) throw Error();
      checkedId = eid;
      enabled = pref.enabled;
      hasHistory = Boolean(pref.hasHistory);
      track.disabled = false;
      // A remembered preference must never revive tracking deleted elsewhere.
      const fresh =
        !pref.known &&
        stored("egg-forge-tracking:" + eid) === null &&
        stored(ACTIVE_EID_KEY) !== eid;
      track.checked = enabled || (fresh && newFarmChoice);
      confirm();
    } catch {
      if (seq === preferenceRequest && current() === eid) {
        track.checked = false;
        error.textContent =
          "Tracking unavailable. You can still load your farm.";
      }
    }
  }
  function busy(value) {
    get("guide-cancel").disabled = value;
    remove.disabled = value;
    input.disabled = value;
    save.disabled = value;
    if (refreshBtn) refreshBtn.disabled = value;
    track.disabled = value || checkedId !== current();
    save.textContent = value
      ? "Loading…"
      : !enabled && hasHistory && !track.checked && remove.checked
        ? "Delete history"
        : loadFarmButtonLabel(input.value);
  }
  async function load(
    eid,
    { auto = false, refresh = false, switchAccount = false } = {},
  ) {
    eid = normalizePlayerId(eid);
    const seq = ++request;
    const change =
      !auto &&
      !refresh &&
      !switchAccount &&
      checkedId === eid &&
      track.checked !== enabled;
    const deletePaused =
      !auto &&
      !refresh &&
      !switchAccount &&
      checkedId === eid &&
      !enabled &&
      hasHistory &&
      !track.checked &&
      remove.checked;
    if (change && !track.checked && !remove.checked) return;
    if (refresh) {
      if (refreshBtn) refreshBtn.disabled = true;
    } else if (!auto) {
      preferenceRequest++;
      busy(true);
    } else setLabel("Loading…");
    try {
      if (deletePaused) {
        const res = await fetch("/api/tracking", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ eid, enabled: false }),
        });
        let data = null;
        try {
          data = await res.json();
        } catch {}
        if (seq !== request) return;
        if (!res.ok || !data)
          throw Error(data?.error || "Could not delete saved history.");
        enabled = false;
        hasHistory = false;
        try {
          localStorage.setItem("egg-forge-tracking:" + eid, "false");
        } catch {}
        confirm();
        if (dialog.open) dialog.close();
        if (get("settings-dialog")?.open) get("settings-dialog").close();
        toast("Saved history deleted");
        return;
      }
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          eid,
          guidesOnly: true,
          trackProgress: change ? track.checked : undefined,
          confirmDeletion:
            (change && !track.checked && remove.checked) || undefined,
        }),
      });
      let data = null;
      try {
        data = await res.json();
      } catch {}
      if (seq !== request) return;
      if (!res.ok || !data?.guide)
        throw Error(data?.error || "Could not load your farm.");
      if (auto && stored(ACTIVE_EID_KEY) !== eid) {
        connectedId = null;
        showStatus(false);
        accountSwitcher.render();
        return;
      }
      id = eid;
      connectedId = eid;
      const farmName = data.name || data.guide.name || "";
      if (!auto && !refresh) {
        activateSavedAccount(id, farmName);
      } else {
        updateSavedAccountName(id, farmName);
      }
      try {
        if (data.tracking?.available && (!auto || data.tracking.enabled))
          localStorage.setItem(
            "egg-forge-tracking:" + id,
            String(data.tracking.enabled),
          );
      } catch {}
      showStatus(true, farmName);
      accountSwitcher.render();
      onFarm(data.guide, id);
      if (refresh) {
        toast("Farm refreshed");
      } else if (!auto) {
        if (dialog.open) dialog.close();
        if (get("settings-dialog")?.open) get("settings-dialog").close();
        toast(
          data.tracking?.available === false
            ? "Farm loaded. Check tracking on the dashboard."
            : "Farm loaded",
        );
      }
    } catch (err) {
      if (seq !== request) return;
      if (auto) {
        connectedId = null;
        showStatus(false);
        accountSwitcher.render();
        toast("Could not load your saved farm.");
      } else if (refresh || (switchAccount && !dialog.open)) {
        toast(err.message || "Could not load your farm.");
      } else error.textContent = err.message;
    } finally {
      if (seq === request) {
        if (refresh) {
          if (save.disabled) busy(false);
          else if (refreshBtn) refreshBtn.disabled = false;
        } else if (!auto) busy(false);
      }
    }
  }
  function openDialog({ blank = false } = {}) {
    accountSwitcher.close();
    newFarmChoice = true;
    input.value = !blank && validPlayerId(id) ? id : "";
    refreshJoke(get("find-id"), "eggId");
    accountSwitcher.render();
    syncSaveButton();
    if (!dialog.open) dialog.showModal();
    if (blank) input.focus();
    else input.select();
    pendingPreference = preference();
  }
  const accountSwitcher = mountAccountSwitcher({
    trigger: button,
    menu: get("profile-menu"),
    lists: [get("guide-saved-accounts"), get("guide-settings-saved-accounts")],
    getCurrentEid: () => connectedId,
    onOpenMenu,
    onSelect: (eid) => {
      if (eid === connectedId) {
        if (dialog.open) {
          input.value = eid;
          syncSaveButton();
          pendingPreference = preference();
        } else if (get("settings-dialog")?.open) {
          get("settings-dialog").close();
        }
        return;
      }
      attempted = true;
      void load(eid, { switchAccount: true });
    },
    onAdd: () => openDialog({ blank: true }),
    onRemove: syncSaveButton,
  });

  if (validPlayerId(id)) setLabel("Load farm");
  button.onclick = () => {
    if (accountSwitcher.toggle()) return;
    openDialog();
  };
  if (refreshBtn)
    refreshBtn.onclick = () => {
      if (validPlayerId(id)) void load(id, { refresh: true });
    };
  if (settingsConnect)
    settingsConnect.onclick = () => {
      get("settings-dialog")?.close();
      openDialog({ blank: Boolean(connectedId) });
    };
  input.oninput = () => {
    input.value = current();
    syncSaveButton();
    pendingPreference = preference();
  };
  track.onchange = () => {
    if (!validPlayerId(current())) newFarmChoice = track.checked;
    confirm();
  };
  remove.onchange = () => syncSaveButton();
  get("guide-cancel").onclick = () => dialog.close();
  dialog.oncancel = (e) => {
    if (save.disabled) e.preventDefault();
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const eid = current();
    if (!validPlayerId(eid)) {
      error.textContent = "Use EI followed by 16 digits.";
      return;
    }
    // Enter immediately after pasting must honor the same choice as a click.
    const lookup = pendingPreference;
    await lookup;
    if (
      lookup !== pendingPreference ||
      !dialog.open ||
      save.disabled ||
      current() !== eid
    )
      return;
    attempted = true;
    await load(eid);
  };
  function restore() {
    if (attempted) return;
    id = stored(ACTIVE_EID_KEY);
    if (!validPlayerId(id)) return;
    attempted = true;
    void load(id, { auto: true });
  }
  restore.openDialog = openDialog;
  restore.closeMenu = () => accountSwitcher.close();
  restore.renderAccounts = () => accountSwitcher.render();
  return restore;
}
