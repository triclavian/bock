// Each calculator compares only its own inputs with the loaded farm.
export function farmSource(scope, loaded, matches) {
  const active = loaded && matches;
  const control = active
    ? ""
    : loaded
      ? `<button type="button" data-farm-reset="${scope}">Restore farm</button>`
      : '<button type="button" data-farm-connect>Enter Egg ID</button>';
  return `<div class="farm-source" role="status"><span class="${active ? "is-farm" : ""}">${active ? "Using farm data" : "Not using farm data"}</span>${control}</div>`;
}
