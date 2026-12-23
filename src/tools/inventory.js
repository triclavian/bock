import {
  CATALOG,
  STONE_FAMILIES,
  materialNames,
  RARITIES,
  gearCode,
} from "../domain/catalog.js";
import facts from "../data/consumption-facts.json" with { type: "json" };
import { assetUrl } from "../ui/asset-url.js";
import { glowIcon } from "../ui/artifact-glow.js";
import { $, esc } from "../ui/display.js";
import { group, showDetails } from "./details.js";
import { metric, number } from "./grid.js";

const catalog = new Map(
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
export const icon = (a, size = 36) =>
  glowIcon(
    `<img loading="lazy" width="${size}" height="${size}" alt="" src="${esc(assetUrl(a.image))}">`,
    a.rarity,
  );
const title = (a) => gearCode(a) + " · " + a.name;
const precise = (n) =>
  n.toLocaleString(undefined, { maximumFractionDigits: 4 });
const payout = (r) =>
  Object.entries(r)
    .map(([type, n]) => precise(n) + (type === "2" ? " GE" : " piggy"))
    .join(" · ");
export function equipmentRows(items = []) {
  return items
    .map((item) => {
      const a = catalog.get(item.key);
      if (!a) return "";
      const sockets = item.stones.map((k) => catalog.get(k)).filter(Boolean);
      return `<div class="product equipment">${icon(a, 40)}<div><b class="${RARITIES[a.rarity]}">${esc(title(a))}</b><small>${esc(a.effect)}</small></div><div>${sockets.map((t) => `<span title="${esc(title(t))}" aria-label="${esc(title(t))}" role="img">${icon(t, 22)}</span>`).join("")}</div></div>`;
    })
    .join("");
}

export function outcomes(key) {
  const f = facts[key];
  if (!f) return "";
  if (f.demote != null)
    return (
      group("Demotion", { "Golden Eggs": f.demote, Result: "Common copy" }) +
      "<small>Direct consumption data unavailable for this rarity.</small>"
    );
  return (
    group("Expected per item", {
      "Immediate reward": payout(f.direct),
      "Full consumption": payout(f.full),
    }) +
    Object.entries(f.products)
      .map(
        ([k, n]) =>
          `<div class="product">${icon(catalog.get(k), 28)}${esc(title(catalog.get(k)))}<b>× ${precise(n)}</b></div>`,
      )
      .join("")
  );
}
export function itemDetails(item) {
  const a = catalog.get(item.key);
  if (!a) return;
  showDetails(
    a.name,
    [gearCode(a), RARITIES[a.rarity], item.farm].filter(Boolean).join(" · "),
    `<div class="product">${icon(a, 56)}<strong>${esc(a.effect || a.kind)}</strong></div>` +
      group("Inventory", {
        Copies: item.quantity,
        Equipped: item.equipped,
        "Stone slots": a.slots || null,
      }) +
      (item.stones || [])
        .map((k) => catalog.get(k))
        .filter(Boolean)
        .map(
          (t) =>
            `<div class="product">${icon(t, 26)}${esc(title(t))}<b>${esc(t.effect)}</b></div>`,
        )
        .join("") +
      outcomes(item.key),
  );
}

async function download(items) {
  const images = new Map();
  for (const item of items)
    for (const key of [item.key, ...item.stones]) {
      if (images.has(key) || !catalog.has(key)) continue;
      const img = new Image();
      img.src = assetUrl(catalog.get(key).image);
      images.set(key, img);
    }
  await Promise.all([...images.values()].map((img) => img.decode()));
  const style = getComputedStyle(document.body);
  const color = (name) => style.getPropertyValue("--" + name).trim();
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 68 + Math.ceil(items.length / 8) * 146;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error();
  ctx.fillStyle = color("panel");
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = color("ink");
  ctx.font = "bold 24px sans-serif";
  ctx.fillText("Bock  /  " + items[0].farm + " inventory", 20, 40);
  items.forEach((item, i) => {
    const a = catalog.get(item.key),
      x = 150 * (i % 8),
      y = 64 + 146 * Math.floor(i / 8);
    ctx.strokeStyle = color(["line", "rare", "epic", "legendary"][a.rarity]);
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 6, y + 3, 138, 135);
    ctx.drawImage(images.get(a.key), x + 36, y + 8, 78, 78);
    item.stones.forEach((k, j) => {
      if (images.has(k))
        ctx.drawImage(images.get(k), x + 29 + 32 * j, y + 82, 27, 27);
    });
    ctx.font = "bold 16px sans-serif";
    ctx.fillText(
      gearCode(a) + "   ×" + number(item.quantity),
      x + 17,
      y + 128,
      116,
    );
  });
  const blob = await new Promise((resolve) => canvas.toBlob(resolve));
  if (!blob) throw Error();
  const a = document.createElement("a");
  a.download = "inventory.png";
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function inventoryView({ items }) {
  const supported = items.filter((x) => catalog.has(x.key));
  $("report").innerHTML = `<div id="totals" class="metrics"></div><section>
 <div class="bar"><h2>Inventory</h2><select aria-label="Farm" id="farm-filter"><option>Home</option><option>Virtue</option></select><button id="download">Save visible PNG</button></div>
 <div class="filters"><input type="search" id="search" aria-label="Search inventory" placeholder="Item, tier or effect">
 <select id="kind" aria-label="Item type"><option value="">All types</option><option>Artifact</option><option>Stone</option><option>Fragment</option><option>Material</option></select>
 <select id="rarity" aria-label="Rarity"><option value="">All rarities</option>${RARITIES.map((r) => `<option>${r}</option>`).join("")}</select>
 <select id="order" aria-label="Inventory order"><option>Catalog order</option><option>Rarest first</option><option>Most copies</option><option>Equipped only</option></select></div>
 <p class="note" id="inventory-note" role="status"></p><div id="inventory-grid"></div></section>`;
  let visible;
  const order = new Map([...catalog.keys()].map((key, i) => [key, i]));
  function render() {
    const farm = $("farm-filter").value;
    const stored = supported.filter((i) => i.farm === farm);
    const sum = (fn) =>
      stored.reduce(
        (n, x) => n + (fn(catalog.get(x.key), x) ? x.quantity : 0),
        0,
      );
    $("totals").innerHTML =
      metric(
        "Artifacts",
        sum((a) => a.kind === "Artifact"),
      ) +
      metric(
        "Legendary",
        sum((a) => a.rarity === 3),
      ) +
      metric(
        "Loose stones",
        sum((a) => a.kind === "Stone"),
      ) +
      metric(
        "Materials & fragments",
        sum((a) => ["Material", "Fragment"].includes(a.kind)),
      );
    const sort = $("order").selectedIndex;
    visible = stored
      .filter((x) => {
        const a = catalog.get(x.key);
        return (
          (sort !== 3 || x.equipped) &&
          (!$("kind").value || a.kind === $("kind").value) &&
          (!$("rarity").value || RARITIES[a.rarity] === $("rarity").value) &&
          (title(a) + " " + (a.effect || ""))
            .toLowerCase()
            .includes($("search").value.trim().toLowerCase())
        );
      })
      .sort(
        (a, b) =>
          (sort === 1
            ? catalog.get(b.key).rarity - catalog.get(a.key).rarity
            : sort === 2
              ? b.quantity - a.quantity
              : 0) || order.get(a.key) - order.get(b.key),
      );
    $("download").disabled = !visible.length;
    const unknown = items.filter(
      (i) => i.farm === farm && !catalog.has(i.key),
    ).length;
    $("inventory-note").textContent =
      visible.length +
      (visible.length === 1 ? " stack" : " stacks") +
      " · PNG excludes farm name and ID" +
      (unknown ? " · " + unknown + " unsupported stacks" : "");
    $("inventory-grid").innerHTML =
      visible
        .map((x, i) => {
          const a = catalog.get(x.key);
          return `<button data-stack="${i}" aria-label="${esc(title(a))}, ${RARITIES[a.rarity]}, ${number(x.quantity)}"><span class="${RARITIES[a.rarity]}">${gearCode(a)}${x.equipped ? " ✓" : ""}</span>${icon(a, 50)}<b>×${number(x.quantity)}</b><span>${x.stones
            .map((k) => catalog.get(k))
            .filter(Boolean)
            .map((t) => icon(t, 18))
            .join("")}</span><small>${esc(a.name)}</small></button>`;
        })
        .join("") || '<p class="empty">No matching items.</p>';
  }
  $("inventory-grid").onclick = (e) => {
    const b = e.target.closest("[data-stack]");
    if (b) itemDetails(visible[b.dataset.stack]);
  };
  $("download").onclick = async () => {
    try {
      await download(visible);
    } catch {
      $("inventory-note").textContent =
        "PNG unavailable. Try fewer items or check that images loaded.";
    }
  };
  for (const id of ["search", "farm-filter", "order", "kind", "rarity"])
    $(id).oninput = render;
  render();
}

export function consumptionView() {
  const products = [
    ...new Set(
      Object.values(facts).flatMap((f) => Object.keys(f.products || {})),
    ),
  ].sort((a, b) => title(catalog.get(a)).localeCompare(title(catalog.get(b))));
  $("report").innerHTML =
    `<section><div class="bar"><h2>Expected yields</h2><span id="count"></span></div>
 <div class="filters"><input type="search" placeholder="Search items" aria-label="Search items" id="search">
 <select id="product" aria-label="Find sources"><option value="">All products</option>${products.map((k) => `<option value="${k}">Yields ${esc(title(catalog.get(k)))}</option>`).join("")}</select>
 <select id="rarity" aria-label="Rarity"><option value="">All rarities</option>${RARITIES.map((r) => `<option>${r}</option>`).join("")}</select>
 <select id="order" aria-label="Order"><option>Catalog order</option><option>Highest GE</option><option>Highest piggy</option><option>Demotion GE</option></select></div>
 <p class="note">Wasmegg sample averages per item. Full yields include consuming the resulting stones and fragments. GE = Golden Eggs. Demotion keeps a common copy.</p>
 <div class="yield-line columns"><span>Item</span><span id="output">Direct</span><span>Full yield</span></div><div id="yields"></div></section>`;
  let visible;
  function render() {
    const product = $("product").value,
      sort = $("order").selectedIndex;
    const amount = (f) =>
      [product ? f.products?.[product] : 0, f.full?.[2], f.full?.[6], f.demote][
        sort
      ] ?? -1;
    visible = [...catalog.values()]
      .filter(
        (a) =>
          facts[a.key] &&
          (!product || facts[a.key].products?.[product]) &&
          (!$("rarity").value || RARITIES[a.rarity] === $("rarity").value) &&
          title(a)
            .toLowerCase()
            .includes($("search").value.trim().toLowerCase()),
      )
      .sort((a, b) => amount(facts[b.key]) - amount(facts[a.key]));
    $("count").textContent = visible.length + " items";
    $("output").textContent = product ? "Expected units" : "Direct";
    $("yields").innerHTML =
      visible
        .map((a) => {
          const f = facts[a.key];
          return `<button class="yield-line line" data-key="${a.key}"><span class="item">${icon(a, 30)}<b>${esc(a.name)}<small class="${RARITIES[a.rarity]}">${gearCode(a)} · ${RARITIES[a.rarity]}</small></b></span>
 <span>${product ? "× " + precise(f.products[product]) : f.demote != null ? "Demote · " + number(f.demote) + " GE" : payout(f.direct) || Object.keys(f.products).length + " products"}</span><b>${f.full ? payout(f.full) : "—"}</b></button>`;
        })
        .join("") || '<p class="empty">No matching items.</p>';
  }
  $("yields").onclick = (e) => {
    const b = e.target.closest("[data-key]");
    if (b) itemDetails(b.dataset);
  };
  for (const id of ["product", "search", "order", "rarity"])
    $(id).oninput = render;
  render();
}
