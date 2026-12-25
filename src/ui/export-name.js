export const FUN_NAMES = [
  "Cluck Norris",
  "Hen Solo",
  "Egg Sheeran",
  "Chick Jagger",
  "Attila the Hen",
  "Shellvis",
];

// Shareable images should never include an Egg ID, even in a pasted name.
export function exportCardName(value) {
  return typeof value === "string"
    ? value.replace(/EI\d{16}/gi, "").trim()
    : "";
}

export function defaultCardName(profile) {
  const raw = exportCardName(profile?.name);
  return raw && raw !== "Your farm" ? raw : "";
}

export function bindExportName(nameInput, clearName, presets) {
  function syncExportName() {
    const val = nameInput.value.trim();
    clearName.hidden = !nameInput.value;
    presets.forEach((chip) =>
      chip.setAttribute("aria-pressed", String(chip.textContent === val)),
    );
  }
  nameInput.oninput = syncExportName;
  clearName.onclick = () => {
    nameInput.value = "";
    syncExportName();
    nameInput.focus();
  };
  presets.forEach((chip) => {
    chip.onclick = () => {
      nameInput.value = chip.textContent;
      syncExportName();
    };
  });
  return syncExportName;
}
