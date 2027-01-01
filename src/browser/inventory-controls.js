import { $ } from "../ui/display.js";
import { renderInventory } from "../ui/inventory.js";
import { renderStones } from "../ui/stones.js";
import { state } from "./state.js";
import { rememberView } from "./view-storage.js";

export function selectInventoryTab(tab) {
  const isStones = tab === "stones";
  $("inv-tab-artifacts")?.setAttribute("aria-selected", String(!isStones));
  $("inv-tab-stones")?.setAttribute("aria-selected", String(isStones));
  if ($("inventory")) $("inventory").hidden = isStones;
  if ($("stone-inventory")) $("stone-inventory").hidden = !isStones;
}

export function clearInventoryFilters(term = "") {
  $("search").value = term;
  $("rarity-filter").value = "all";
  $("tier-filter").value = "all";
  $("slot-filter").value = "all";
  state.inventoryLimits.clear();
  renderInventory();
  rememberView();
}

export function bindInventoryControls() {
  $("clear-inventory-filters").onclick = () => clearInventoryFilters();
  if ($("inv-tab-artifacts"))
    $("inv-tab-artifacts").onclick = () => selectInventoryTab("artifacts");
  if ($("inv-tab-stones"))
    $("inv-tab-stones").onclick = () => selectInventoryTab("stones");
  $("inventory-grid").onclick = (e) => {
    if (e.target.closest(".artifact-craft")) return;
    const expand = e.target.closest("[data-family-expand]");
    if (expand) {
      const id = +expand.dataset.familyExpand;
      if (state.expandedFamilies.has(id)) state.expandedFamilies.delete(id);
      else state.expandedFamilies.add(id);
      renderInventory();
      rememberView();
      setTimeout(
        () =>
          document
            .querySelector('button[data-family-expand="' + id + '"]')
            ?.focus({ preventScroll: true }),
        0,
      );
      return;
    }
    const more = e.target.closest("[data-inventory-more]");
    if (more) {
      const key = more.dataset.inventoryMore;
      state.inventoryLimits.set(
        key,
        (state.inventoryLimits.get(key) || state.INVENTORY_PAGE) +
          state.INVENTORY_PAGE,
      );
      renderInventory();
      setTimeout(
        () =>
          document
            .querySelector('[data-inventory-more="' + key + '"]')
            ?.focus({ preventScroll: true }),
        0,
      );
    }
  };
  try {
    $("show-all-tiers").checked =
      localStorage.getItem("egg-show-all-tiers") !== "false";
  } catch {}
  for (const id of ["show-all-tiers", "craft-sale"]) {
    $(id).onchange = () => {
      if (id === "show-all-tiers") {
        state.inventoryLimits.clear();
        try {
          localStorage.setItem("egg-show-all-tiers", String($(id).checked));
        } catch {}
      }
      renderInventory();
      renderStones();
      rememberView();
    };
  }
  $("search").oninput = () => {
    state.inventoryLimits.clear();
    renderInventory();
    rememberView();
  };
  for (const id of [
    "rarity-filter",
    "tier-filter",
    "slot-filter",
    "inventory-sort",
    "inventory-view",
  ])
    $(id).onchange = () => {
      state.inventoryLimits.clear();
      renderInventory();
      rememberView();
    };
}
