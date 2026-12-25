import { validPlayerId } from "../domain/shared.js";
import { refreshJoke } from "../ui/tooltip-humor.js";

function stored(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
const accountKey = "egg-forge-eid";

export function guideConnection(onFarm, toast) {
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
  let id = stored(accountKey),
    checkedId = null,
    enabled = null,
    request = 0,
    preferenceRequest = 0,
    attempted = false,
    newFarmChoice = true,
    pendingPreference;
  const current = () => input.value.trim().toUpperCase();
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
      settingsConnect.textContent = connected ? "Switch ID" : "Connect ID";
  }
  function confirm() {
    const wasHidden = warning.hidden;
    warning.hidden = !(enabled && !track.checked);
    remove.checked = false;
    remove.required = !warning.hidden;
    if (wasHidden && !warning.hidden) refreshJoke(warning, "deleteHistory");
  }
  async function preference() {
    const eid = current(),
      seq = ++preferenceRequest;
    checkedId = null;
    enabled = null;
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
      track.disabled = false;
      // A remembered preference must never revive tracking deleted elsewhere.
      const fresh =
        !pref.known &&
        stored("egg-forge-tracking:" + eid) === null &&
        stored(accountKey) !== eid;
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
    save.textContent = value ? "Loading…" : "Load farm";
  }
  async function load(eid, { auto = false, refresh = false } = {}) {
    const seq = ++request;
    const change =
      !auto && !refresh && checkedId === eid && track.checked !== enabled;
    if (change && !track.checked && !remove.checked) return;
    if (refresh) {
      if (refreshBtn) refreshBtn.disabled = true;
    } else if (!auto) {
      preferenceRequest++;
      busy(true);
    } else setLabel("Loading…");
    try {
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
      if (auto && stored(accountKey) !== eid) {
        showStatus(false);
        return;
      }
      id = eid;
      if (!auto && !refresh) {
        try {
          sessionStorage.setItem("bock-tools-eid", id);
        } catch {}
      }
      try {
        if (!auto && !refresh) localStorage.setItem(accountKey, id);
        if (data.tracking?.available && (!auto || data.tracking.enabled))
          localStorage.setItem(
            "egg-forge-tracking:" + id,
            String(data.tracking.enabled),
          );
      } catch {}
      showStatus(true, data.name || data.guide.name);
      onFarm(data.guide);
      if (refresh) {
        toast("Farm refreshed");
      } else if (!auto) {
        if (dialog.open) dialog.close();
        toast(
          data.tracking?.available === false
            ? "Farm loaded. Check tracking on the dashboard."
            : "Farm loaded",
        );
      }
    } catch (err) {
      if (seq !== request) return;
      if (auto) {
        showStatus(false);
        toast("Could not load your saved farm.");
      } else if (refresh) {
        toast(err.message || "Could not refresh your farm.");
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
  if (validPlayerId(id)) setLabel("Load farm");
  button.onclick = () => {
    newFarmChoice = true;
    input.value = validPlayerId(id) ? id : "";
    refreshJoke(get("find-id"), "eggId");
    dialog.showModal();
    input.select();
    pendingPreference = preference();
  };
  if (refreshBtn)
    refreshBtn.onclick = () => {
      if (validPlayerId(id)) void load(id, { refresh: true });
    };
  if (settingsConnect)
    settingsConnect.onclick = () => {
      get("settings-dialog")?.close();
      button.click();
    };
  input.oninput = () => {
    input.value = current();
    pendingPreference = preference();
  };
  track.onchange = () => {
    if (!validPlayerId(current())) newFarmChoice = track.checked;
    confirm();
  };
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
  return function restore() {
    if (attempted) return;
    id = stored(accountKey);
    if (!validPlayerId(id)) return;
    attempted = true;
    void load(id, { auto: true });
  };
}
