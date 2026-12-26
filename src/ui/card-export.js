import {
  bindExportName,
  defaultCardName,
  exportCardName,
} from "./export-name.js";

// Each dialog remembers its name only while the same profile is open.
export function bindCardExport(
  dialog,
  trigger,
  { prefix, getProfile, prepare, save },
) {
  const form = dialog.querySelector("form");
  const name = dialog.querySelector(`#${prefix}-export-name`);
  const error = dialog.querySelector('[role="alert"]');
  const submit = dialog.querySelector('[type="submit"]');
  const cancel = dialog.querySelector(`.${prefix}-export-cancel`);
  const sync = bindExportName(
    name,
    dialog.querySelector(`.${prefix}-export-clear`),
    dialog.querySelectorAll(`.${prefix}-export-presets button`),
  );
  let lastProfile;
  let exportName;

  trigger.onclick = () => {
    const profile = getProfile();
    if (!profile) return;
    if (profile !== lastProfile) {
      lastProfile = profile;
      exportName = defaultCardName(profile);
    }
    name.value = exportName;
    prepare?.();
    error.textContent = "";
    sync();
    dialog.showModal();
    name.focus();
    name.select();
  };
  cancel.onclick = () => dialog.close();
  dialog.onclick = (event) => {
    if (event.target === dialog && !submit.disabled) dialog.close();
  };
  dialog.oncancel = (event) => {
    if (submit.disabled) event.preventDefault();
  };
  function setBusy(busy) {
    for (const control of form.elements) control.disabled = busy;
    submit.textContent = busy ? "Saving…" : "Download PNG";
  }
  form.onsubmit = async (event) => {
    event.preventDefault();
    const profile = getProfile();
    if (!profile || submit.disabled) return;
    exportName = exportCardName(name.value);
    error.textContent = "";
    setBusy(true);
    try {
      await save(profile, exportName);
      dialog.close();
    } catch {
      error.textContent = "Couldn’t save the PNG. Please try again.";
    } finally {
      setBusy(false);
    }
  };
}
