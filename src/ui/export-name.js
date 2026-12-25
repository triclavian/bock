export const FUN_NAMES = [
  "Cluck Norris",
  "Hen Solo",
  "Egg Sheeran",
  "Chick Jagger",
  "Attila the Hen",
  "Shellvis",
];

export function defaultCardName(profile) {
  const raw = typeof profile?.name === "string" ? profile.name.trim() : "";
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
