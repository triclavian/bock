import { $, displayNumber } from "../ui/display.js";
import { state } from "./state.js";
import { normalize } from "../domain/profile.js";
import { validPlayerId } from "../domain/shared.js";
import { ProgressView } from "../ui/progress.js";
import { refreshJoke } from "../ui/tooltip-humor.js";
import {
  ACTIVE_EID_KEY,
  activateSavedAccount,
  loadFarmButtonLabel,
  normalizePlayerId,
  updateSavedAccountName,
} from "../ui/saved-accounts.js";
// Own network cancellation, per-ID preferences and account event handlers.
// UI orchestration enters through callbacks; this module never imports app.js.
export function createSession({
  setProfile,
  showMessage,
  toast,
  onAccountsChange,
  onLoadStart,
  onLoadError,
}) {
  const trackingChoices = new Map();
  // A remembered "on" is not a new opt-in: the database record may be deleted.
  // Only a manual first load or an explicit selection may start tracking.
  const pendingChoices = new Map();
  // A guide or another dashboard tab can change consent while this tab is open.
  globalThis.addEventListener?.("storage", ({ key, newValue }) => {
    const prefix = "egg-forge-tracking:";
    if (!key?.startsWith(prefix)) return;
    const id = key.slice(prefix.length);
    trackingChoices.delete(id);
    pendingChoices.delete(id);
    if (activeTrackingId === id && newValue !== "true") activeTrackingId = null;
    if (id === normalizePlayerId($("eid").value)) {
      trackingPreferenceSeq++;
      $("track-progress").checked = newValue === "true";
    }
    ProgressView.invalidate(id);
  });
  function trackingChoice(id) {
    if (trackingChoices.has(id)) return trackingChoices.get(id);
    try {
      const value = localStorage.getItem("egg-forge-tracking:" + id);
      if (value === "false") return false;
      if (value === "true") return true;
    } catch {}
  }
  function rememberTrackingChoice(id, enabled) {
    trackingChoices.set(id, enabled);
    try {
      localStorage.setItem("egg-forge-tracking:" + id, String(enabled));
    } catch {}
  }
  let trackingPreferenceSeq = 0;
  let newFarmChoice = true;
  let activeTrackingId = null;
  let pausedHistoryId = null;
  $("track-progress").checked = true;
  function syncPausedHistory(id = normalizePlayerId($("eid").value)) {
    const row = $("paused-history-row");
    if (row) row.hidden = !id || pausedHistoryId !== id;
  }
  async function readTrackingChoice() {
    const id = normalizePlayerId($("eid").value),
      seq = ++trackingPreferenceSeq;
    activeTrackingId = null;
    pausedHistoryId = null;
    syncPausedHistory(id);
    $("track-progress").checked =
      pendingChoices.get(id) ?? trackingChoice(id) ?? newFarmChoice;
    if (
      !validPlayerId(id) ||
      trackingChoice(id) !== undefined ||
      pendingChoices.has(id)
    )
      return;
    try {
      const res = await fetch("/api/tracking", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ eid: id, readOnly: true }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (
        seq === trackingPreferenceSeq &&
        trackingChoice(id) === undefined &&
        data.known &&
        typeof data.enabled === "boolean"
      ) {
        activeTrackingId = data.enabled ? id : null;
        pausedHistoryId = !data.enabled && data.hasHistory ? id : null;
        $("track-progress").checked = data.enabled;
        syncPausedHistory(id);
      }
    } catch {}
  }
  function confirmHistoryDeletion(id) {
    const dialog = $("delete-history-dialog");
    if (dialog.open) return Promise.resolve(false);
    $("delete-history-id").textContent = id;
    // Escape must cancel even after an earlier confirmed deletion.
    dialog.returnValue = "cancel";
    refreshJoke($("delete-history-description"), "deleteHistory");
    return new Promise((resolve) => {
      dialog.onclose = () => resolve(dialog.returnValue === "delete");
      dialog.showModal();
    });
  }
  if ($("delete-paused-history")) {
    $("delete-paused-history").onclick = async () => {
      const id = normalizePlayerId($("eid").value);
      if (!validPlayerId(id) || pausedHistoryId !== id) return;
      if (
        !(await confirmHistoryDeletion(id)) ||
        normalizePlayerId($("eid").value) !== id
      )
        return;
      trackingPreferenceSeq++;
      pendingChoices.delete(id);
      $("track-progress").disabled = true;
      $("delete-paused-history").disabled = true;
      try {
        const res = await fetch("/api/tracking", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ eid: id, enabled: false }),
        });
        let data = null;
        try {
          data = await res.json();
        } catch {}
        if (!res.ok || !data)
          throw Error(data?.error || "Could not delete saved history.");
        pausedHistoryId = null;
        rememberTrackingChoice(id, false);
        if (normalizePlayerId($("eid").value) === id) {
          $("track-progress").checked = false;
          syncPausedHistory(id);
        }
        ProgressView.invalidate(id);
        toast("Saved history deleted");
      } catch (error) {
        showMessage(error.message);
      } finally {
        $("track-progress").disabled = false;
        $("delete-paused-history").disabled = false;
      }
    };
  }
  $("track-progress").onchange = async () => {
    const id = normalizePlayerId($("eid").value),
      enabled = $("track-progress").checked;
    if (!validPlayerId(id)) {
      newFarmChoice = enabled;
      return;
    }
    trackingPreferenceSeq++;
    // Unchecking a first load only declines enrollment. No deletion request.
    if (
      activeTrackingId !== id &&
      trackingChoice(id) !== true &&
      (state.profile.sourceEid !== id || trackingChoice(id) === undefined)
    ) {
      pendingChoices.set(id, enabled);
      return;
    }
    if (!enabled) {
      $("track-progress").checked = true;
      if (
        !(await confirmHistoryDeletion(id)) ||
        normalizePlayerId($("eid").value) !== id
      )
        return;
      $("track-progress").checked = false;
    }
    // Notify other tabs only after the write, so they cannot re-fetch
    // the old history while a deletion is pending.
    pendingChoices.delete(id);
    $("track-progress").disabled = true;
    try {
      const res = await fetch("/api/tracking", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          eid: id,
          enabled,
        }),
      });
      let data = null;
      try {
        data = await res.json();
      } catch {}
      if (!res.ok || !data)
        throw Error(data?.error || "Could not update progress tracking.");
      if (activeTrackingId === id && !data.enabled) activeTrackingId = null;
      if (pausedHistoryId === id && (data.enabled || !data.hasHistory))
        pausedHistoryId = null;
      rememberTrackingChoice(id, data.enabled);
      if (normalizePlayerId($("eid").value) === id) {
        $("track-progress").checked = data.enabled;
        syncPausedHistory(id);
      }
      ProgressView.invalidate(id);
    } catch (error) {
      trackingChoices.delete(id);
      try {
        localStorage.removeItem("egg-forge-tracking:" + id);
      } catch {}
      await readTrackingChoice();
      showMessage(error.message);
    } finally {
      $("track-progress").disabled = false;
    }
  };
  let requestSeq = 0,
    loadController,
    lastAttemptedEid = null;
  function bookmarkedPlayerId() {
    // Fragments stay out of the page request; query links work too.
    for (const params of [
      globalThis.location?.hash?.slice(1),
      globalThis.location?.search,
    ]) {
      if (!params) continue;
      const id = normalizePlayerId(
        new URLSearchParams(params).get("eid") || "",
      );
      if (validPlayerId(id)) return id;
    }
    return null;
  }
  async function loadProfile(
    id,
    { auto = false, manual = false, switchAccount = false } = {},
  ) {
    id = normalizePlayerId(id);
    if (!validPlayerId(id))
      return showMessage("Enter EI followed by 16 digits.");
    const startTracking =
      manual &&
      $("track-progress").checked &&
      activeTrackingId !== id &&
      (pendingChoices.get(id) === true || trackingChoice(id) === undefined);
    trackingPreferenceSeq++;
    $("eid").value = id;
    $("track-progress").checked =
      startTracking || (trackingChoice(id) ?? activeTrackingId === id);
    pendingChoices.delete(id);
    const seq = ++requestSeq;
    loadController?.abort();
    loadController = new AbortController();
    lastAttemptedEid = id;
    onLoadStart?.();
    $("refresh-btn").disabled = true;
    $("track-progress").disabled = true;
    $("load-btn").disabled = true;
    $("load-btn").textContent = "Loading…";
    showMessage(
      auto
        ? "Loading your remembered farm…"
        : switchAccount
          ? "Switching farm…"
          : "",
    );
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          eid: id,
          // A remembered opt-out must never delete a newer enrollment.
          trackProgress: startTracking ? true : undefined,
        }),
        signal: loadController.signal,
      });
      let data = null;
      try {
        data = await res.json();
      } catch {}
      if (!res.ok || !data)
        throw Error(data?.error || "Could not load your farm.");
      if (seq !== requestSeq) return;
      const p = normalize(data);
      p.sourceEid = id;
      if (data.tracking?.available && !data.tracking.enabled)
        ProgressView.clearHistory(id);
      setProfile(p);
      // Restoring or refreshing a prior farm must not override a switch
      // made elsewhere while its request was in flight.
      if (manual || switchAccount || (auto && bookmarkedPlayerId() === id)) {
        activateSavedAccount(id, p.name);
      } else {
        updateSavedAccountName(id, p.name);
      }
      onAccountsChange?.();
      if (
        data.tracking?.available &&
        typeof data.tracking.enabled === "boolean"
      ) {
        rememberTrackingChoice(id, data.tracking.enabled);
        if (normalizePlayerId($("eid").value) === id)
          $("track-progress").checked = data.tracking.enabled;
      }
      if ((manual || switchAccount) && $("settings-dialog")?.open)
        $("settings-dialog").close();
      showMessage(
        data.tracking?.available === false
          ? "Farm loaded. Progress tracking is temporarily unavailable."
          : "",
      );
      if (!auto)
        toast(
          "Farm loaded · " +
            displayNumber(p.items.reduce((n, a) => n + a.quantity, 0)) +
            " artifacts",
        );
    } catch (err) {
      if (seq === requestSeq && err.name !== "AbortError") {
        showMessage(err.message);
        onLoadError?.(err.message);
      }
    } finally {
      if (seq === requestSeq) {
        $("refresh-btn").disabled = false;
        $("track-progress").disabled = false;
        $("load-btn").disabled = false;
        syncLoadButton();
      }
    }
  }
  function syncLoadButton() {
    if (!$("load-btn").disabled)
      $("load-btn").textContent = loadFarmButtonLabel($("eid").value);
  }
  $("refresh-btn").onclick = () => {
    const target = state.profile.sourceEid || lastAttemptedEid;
    if (target) void loadProfile(target);
  };
  $("connect-form").onsubmit = (e) => {
    e.preventDefault();
    return loadProfile($("eid").value, { manual: true });
  };

  $("eid").oninput = () => {
    $("eid").value = normalizePlayerId($("eid").value);
    syncLoadButton();
    void readTrackingChoice();
  };

  function startupPlayerId() {
    let startupId = bookmarkedPlayerId();
    if (!startupId) {
      try {
        startupId = normalizePlayerId(localStorage.getItem(ACTIVE_EID_KEY));
      } catch {}
    }
    return validPlayerId(startupId) ? startupId : null;
  }

  function restoreAccount() {
    const startupId = startupPlayerId();
    if (startupId) {
      lastAttemptedEid = startupId;
      $("eid").value = startupId;
      $("refresh-btn").classList.remove("hidden");
      void loadProfile(startupId, { auto: true });
    }
    syncLoadButton();
    return startupId;
  }
  return {
    startupPlayerId,
    restoreAccount,
    switchAccount: (id) => loadProfile(id, { switchAccount: true }),
    syncLoadButton,
    syncTrackingInput: () => {
      syncLoadButton();
      return readTrackingChoice();
    },
  };
}
