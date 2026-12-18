import { $, displayNumber } from "../ui/display.js";
import { state } from "./state.js";
import { normalize } from "../domain/profile.js";
import { validPlayerId } from "../domain/shared.js";
import { ProgressView } from "../ui/progress.js";
import { refreshJoke } from "../ui/tooltip-humor.js";
// Own network cancellation, per-ID preferences and account event handlers.
// UI orchestration enters through callbacks; this module never imports app.js.
export function createSession({ setProfile, showMessage, toast }) {
  const trackingChoices = new Map();
  // A remembered "on" is not a new opt-in: the database record may be deleted.
  // Only a checkbox action for an unloaded account may send true on its next load.
  const pendingOptIns = new Set();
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
  $("track-progress").checked = false;
  async function readTrackingChoice() {
    const id = normalizePlayerId($("eid").value),
      seq = ++trackingPreferenceSeq;
    $("track-progress").checked = trackingChoice(id) ?? false;
    if (!validPlayerId(id) || trackingChoice(id) !== undefined) return;
    try {
      const res = await fetch("/api/tracking?eid=" + encodeURIComponent(id));
      if (!res.ok) return;
      const data = await res.json();
      if (
        seq === trackingPreferenceSeq &&
        trackingChoice(id) === undefined &&
        data.known &&
        typeof data.enabled === "boolean"
      )
        $("track-progress").checked = data.enabled;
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
  $("track-progress").onchange = async () => {
    const id = normalizePlayerId($("eid").value),
      enabled = $("track-progress").checked;
    if (!validPlayerId(id)) return;
    trackingPreferenceSeq++;
    if (!enabled) {
      $("track-progress").checked = true;
      if (
        !(await confirmHistoryDeletion(id)) ||
        normalizePlayerId($("eid").value) !== id
      )
        return;
      $("track-progress").checked = false;
    }
    rememberTrackingChoice(id, enabled);
    // An opt-out deletes history even before this farm is loaded.
    if (enabled && state.profile.sourceEid !== id) {
      pendingOptIns.add(id);
      return;
    }
    pendingOptIns.delete(id);
    $("track-progress").disabled = true;
    try {
      const res = await fetch("/api/tracking", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          eid: id,
          enabled,
          communityContracts: usesCommunity(id),
        }),
      });
      const data = await res.json();
      if (!res.ok)
        throw Error(data.error || "Could not update progress tracking.");
      rememberTrackingChoice(id, data.enabled);
      if (normalizePlayerId($("eid").value) === id)
        $("track-progress").checked = data.enabled;
      if (state.profile.sourceEid === id) ProgressView.invalidate();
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
  const communityChoices = new Map();
  function usesCommunity(id) {
    if (communityChoices.has(id)) return communityChoices.get(id);
    try {
      return localStorage.getItem("egg-forge-community-eid") === id;
    } catch {
      return false;
    }
  }
  $("community-contracts").onchange = () => {
    const id = state.profile.sourceEid;
    if (!id) {
      $("community-contracts").checked = false;
      toast("Load a farm first");
      return;
    }
    communityChoices.set(id, $("community-contracts").checked);
    try {
      if ($("community-contracts").checked)
        localStorage.setItem("egg-forge-community-eid", id);
      else localStorage.removeItem("egg-forge-community-eid");
    } catch {}
    void loadProfile(id);
  };
  let requestSeq = 0,
    loadController;
  function normalizePlayerId(value) {
    return value.trim().toUpperCase();
  }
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
  async function loadProfile(id, { auto = false } = {}) {
    id = normalizePlayerId(id);
    if (!validPlayerId(id))
      return showMessage("Enter EI followed by 16 digits.");
    $("eid").value = id;
    $("track-progress").checked = trackingChoice(id) ?? false;
    try {
      localStorage.setItem("egg-forge-eid", id);
    } catch {}
    const explicitOptIn = pendingOptIns.delete(id);
    const seq = ++requestSeq;
    loadController?.abort();
    loadController = new AbortController();
    $("refresh-btn").disabled = true;
    $("track-progress").disabled = true;
    $("load-btn").disabled = true;
    $("load-btn").textContent = "Loading…";
    showMessage(auto ? "Loading your remembered farm…" : "");
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          eid: id,
          communityContracts: usesCommunity(id),
          trackProgress: explicitOptIn
            ? true
            : trackingChoice(id) === false
              ? false
              : undefined,
        }),
        signal: loadController.signal,
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error || "Could not load your farm.");
      if (seq !== requestSeq) return;
      const p = normalize(data);
      p.sourceEid = id;
      setProfile(p);
      $("community-contracts").checked = usesCommunity(id);
      if (
        data.tracking?.available &&
        typeof data.tracking.enabled === "boolean"
      ) {
        pendingOptIns.delete(id);
        rememberTrackingChoice(id, data.tracking.enabled);
        if (normalizePlayerId($("eid").value) === id)
          $("track-progress").checked = data.tracking.enabled;
      }
      $("profile-tag").textContent = "Connected";
      $("connect-drawer")?.classList.add("is-collapsed");
      $("connect-toggle")?.setAttribute("aria-expanded", "false");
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
      if (seq === requestSeq && err.name !== "AbortError")
        showMessage(err.message);
    } finally {
      if (seq === requestSeq) {
        $("refresh-btn").disabled = false;
        $("track-progress").disabled = false;
        $("load-btn").disabled = false;
        $("load-btn").textContent = "Load farm";
      }
    }
  }
  $("refresh-btn").onclick = () => {
    if (state.profile.sourceEid) void loadProfile(state.profile.sourceEid);
  };
  $("connect-form").onsubmit = (e) => {
    e.preventDefault();
    return loadProfile($("eid").value);
  };

  $("eid").oninput = () => {
    $("eid").value = normalizePlayerId($("eid").value);
    void readTrackingChoice();
  };

  function restoreAccount() {
    let startupId = bookmarkedPlayerId();
    if (!startupId) {
      try {
        startupId = localStorage.getItem("egg-forge-eid");
      } catch {}
    }
    if (validPlayerId(startupId)) {
      $("eid").value = startupId;
      void loadProfile(startupId, { auto: true });
    }
  }
  return { usesCommunity, restoreAccount };
}
