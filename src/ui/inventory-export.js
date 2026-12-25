import { inventoryPng, groupTitle } from "./inventory-png.js";
import { CATALOG, STONE_FAMILIES, materialNames } from "../domain/catalog.js";
import { bindExportName, defaultCardName } from "./export-name.js";
export { groupTitle };
export const catalog = new Map(
  CATALOG.map((a) => [a.key, { ...a, kind: a.type ? "Stone" : "Artifact" }]),
);
for (const f of STONE_FAMILIES) {
  const t = f.tiers[0];
  catalog.set(t.key, {
    ...t,
    rarity: 0,
    name: f.name + " fragment",
    kind: "Fragment",
  });
}
for (const [id, name] of Object.entries(materialNames))
  for (let tier = 1; tier <= 3; tier++) {
    const key = [id, tier - 1, 0].join(":");
    catalog.set(key, {
      key,
      tier,
      name,
      rarity: 0,
      kind: "Material",
      image:
        "/assets/afx_" +
        name.toLowerCase().replaceAll(" ", "_") +
        "_" +
        tier +
        ".png",
    });
  }

// One bitmap at a time. Even the detailed layout stays legible for large farms.
const perPage = 500;
export function exportStacks(items, rarity, sockets) {
  const groups = new Map();
  for (const item of items) {
    const a = catalog.get(item.key);
    if (!a || a.kind !== "Artifact" || a.rarity < rarity || !item.quantity)
      continue;
    const stones = sockets ? item.stones.toSorted() : [];
    const key = JSON.stringify([item.key, stones, sockets && !!item.equipped]);
    if (!groups.has(key))
      groups.set(key, {
        ...item,
        stones,
        equipped: sockets && item.equipped,
        quantity: 0,
      });
    groups.get(key).quantity += item.quantity;
  }
  return [...groups.values()].sort((a, b) => {
    const x = catalog.get(a.key),
      y = catalog.get(b.key);
    return (
      y.rarity - x.rarity || y.tier - x.tier || x.name.localeCompare(y.name)
    );
  });
}

async function pngBlob(items, options) {
  const canvas = await inventoryPng(items, catalog, options);
  try {
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!blob) throw Error();
    return blob;
  } finally {
    canvas.width = canvas.height = 0;
  }
}

const names = new WeakMap();
export function openInventoryExport(items, profile) {
  if (!items.length) return;
  const dialog = document.createElement("dialog");
  dialog.className = "completion-export-dialog inventory-export";
  dialog.setAttribute("aria-labelledby", "inventory-export-title");
  dialog.innerHTML = `<form>
    <h2 id="inventory-export-title">Save inventory PNG</h2>
    <label for="inventory-name">Name on image</label>
    <div class="completion-export-field"><input id="inventory-name" maxlength="32" autocomplete="off" placeholder="Optional"><button type="button" class="completion-export-clear">Clear</button></div>
    <div class="completion-export-presets" role="group" aria-label="Fun names">
      <button type="button">Cluck Norris</button><button type="button">Pluck Norris</button><button type="button">Hen Solo</button><button type="button">Egg Sheeran</button><button type="button">Chick Jagger</button><button type="button">Shellvis</button>
    </div>
    <label>Include<select id="export-rarity"><option value="0">All artifacts</option><option value="1">Rare or better</option><option value="3">Legendaries only</option></select></label>
    <label>Layout<select id="export-layout"><option>Portrait</option><option>Square</option></select></label>
    <label><input type="checkbox" checked id="export-sockets"> Show stones and equipped markers</label>
    <label hidden>Image<select id="export-page"></select></label>
    <small aria-live="polite"></small><div class="completion-export-error" role="alert"></div>
    <div class="completion-export-actions"><button type="button" class="completion-export-cancel">Cancel</button><button type="submit" value="copy" hidden>Copy PNG</button><button class="completion-export-submit" type="submit">Save PNG</button></div>
  </form>`;
  document.body.append(dialog);
  const find = (selector) => dialog.querySelector(selector);
  const input = find("#inventory-name"),
    form = find("form"),
    error = find('[role="alert"]'),
    page = find("#export-page");
  // Enter in the name field should save, even when Copy PNG is available.
  input.onkeydown = (event) => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    const save = find(".completion-export-submit");
    if (!save.disabled) form.requestSubmit(save);
  };
  input.value = names.get(profile) ?? defaultCardName(profile).slice(0, 32);
  bindExportName(
    input,
    find(".completion-export-clear"),
    dialog.querySelectorAll(".completion-export-presets button"),
  )();
  find('[value="copy"]').hidden = !(
    globalThis.ClipboardItem && globalThis.navigator?.clipboard?.write
  );
  let stacks,
    busy = false;
  function update() {
    stacks = exportStacks(
      items,
      +find("#export-rarity").value,
      find("#export-sockets").checked,
    );
    const pages = Math.ceil(stacks.length / perPage);
    find("#export-layout").parentElement.hidden = stacks.length <= 4;
    page.parentElement.hidden = pages <= 1;
    page.innerHTML = Array.from(
      { length: pages },
      (_, i) => `<option>Part ${i + 1} of ${pages}</option>`,
    ).join("");
    const count = stacks.reduce((sum, x) => sum + x.quantity, 0);
    find("small").textContent =
      items[0].farm +
      " · " +
      count.toLocaleString() +
      (count === 1 ? " item · " : " items · ") +
      stacks.length +
      (stacks.length === 1 ? " stack" : " stacks") +
      (pages > 1 ? " · Save each part separately" : "");
    for (const b of dialog.querySelectorAll('[type="submit"]'))
      b.disabled = !stacks.length;
    error.textContent = "";
  }
  find("#export-rarity").onchange = find("#export-sockets").onchange = update;
  update();
  find(".completion-export-cancel").onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  dialog.oncancel = (e) => {
    if (busy) e.preventDefault();
  };
  dialog.onclick = (e) => {
    if (e.target === dialog && !busy) dialog.close();
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (busy || !stacks.length) return;
    busy = true;
    const part = page.selectedIndex,
      multiple = page.options.length > 1;
    const selection = stacks.slice(part * perPage, (part + 1) * perPage);
    const name = input.value
      .trim()
      .replace(/EI\d{16}/gi, "")
      .trim();
    names.set(profile, name);
    const button = e.submitter || find(".completion-export-submit");
    const original = button.textContent;
    button.textContent = "Saving…";
    for (const el of form.elements) el.disabled = true;
    error.textContent = "";
    try {
      const blob = pngBlob(selection, {
        name,
        details: find("#export-sockets").checked,
        square: find("#export-layout").selectedIndex === 1,
        page: multiple ? " · " + page.value : "",
      });
      if (button.value === "copy") {
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": blob }),
        ]);
      } else {
        const link = document.createElement("a");
        link.download =
          "bock-" +
          items[0].farm.toLowerCase() +
          "-inventory" +
          (multiple ? "-" + (part + 1) : "") +
          ".png";
        link.href = URL.createObjectURL(await blob);
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      }
      if (part + 1 < page.options.length) page.selectedIndex++;
      else dialog.close();
    } catch {
      error.textContent =
        button.value === "copy"
          ? "Couldn’t copy. Try Save PNG."
          : "Couldn’t save the PNG. Check that images loaded and try again.";
    } finally {
      for (const el of form.elements) el.disabled = false;
      button.textContent = original;
      busy = false;
    }
  };
  dialog.showModal();
  input.select();
}
