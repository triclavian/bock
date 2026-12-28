import {
  catalog,
  openInventoryExport,
  groupTitle,
} from "../ui/inventory-export.js";
import { CATALOG, RARITIES, gearCode } from "../domain/catalog.js";
import facts from "../data/consumption-facts.json" with { type: "json" };
import { assetUrl } from "../ui/asset-url.js";
import { glowIcon } from "../ui/artifact-glow.js";
import { $, esc } from "../ui/display.js";
import { nextJoke } from "../ui/tooltip-jokes.js";
import { group, showDetails } from "./details.js";
import { metric, number } from "./grid.js";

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

export function outcomes(key, count = 1) {
  const f = facts[key];
  if (!f) return "";
  const scale = Math.max(1, Math.floor(Number(count) || 1));
  const scaled = (obj) =>
    Object.fromEntries(Object.entries(obj).map(([k, n]) => [k, n * scale]));
  const heading =
    scale === 1 ? "Expected per item" : `Expected for ${number(scale)} items`;
  if (f.demote != null)
    return (
      group("Demotion", {
        "Golden Eggs": number(f.demote * scale),
        Result: scale === 1 ? "Common copy" : number(scale) + " common copies",
      }) + "<small>Direct consumption data unavailable for this rarity.</small>"
    );
  return (
    group(heading, {
      "Immediate reward": payout(scaled(f.direct)),
      "Full consumption": payout(scaled(f.full)),
    }) +
    Object.entries(f.products)
      .map(([k, n]) => {
        const a = catalog.get(k);
        return a
          ? `<div class="product">${icon(a, 28)}${esc(title(a))}<b>× ${precise(n * scale)}</b></div>`
          : "";
      })
      .join("")
  );
}
function itemDetails(item) {
  const a = catalog.get(item.key);
  if (!a) return;
  const initialQty = item.quantity > 1 ? item.quantity : 1;
  const hasFacts = !!facts[item.key];
  const dialog = showDetails(
    a.name,
    [gearCode(a), RARITIES[a.rarity], item.farm].filter(Boolean).join(" · "),
    `<div class="product">${icon(a, 56)}<strong>${esc(a.effect || a.kind)}</strong></div>` +
      group(item.quantity == null ? "Item" : "Inventory", {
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
      (hasFacts
        ? `<div class="batch-bar"><label for="batch-qty">Batch estimate</label><input type="number" id="batch-qty" min="1" max="1000000" value="${initialQty}"></div><div id="batch-outcomes">${outcomes(item.key, initialQty)}</div>`
        : ""),
  );
  const input = dialog.querySelector("#batch-qty");
  if (input) {
    input.oninput = () => {
      const n = Math.max(
        1,
        Math.min(1e6, Math.floor(Number(input.value) || 1)),
      );
      dialog.querySelector("#batch-outcomes").innerHTML = outcomes(item.key, n);
    };
  }
}

function tierSummary(t, variants, counts, compact = false) {
  const shiny = variants
    .filter((a) => a.rarity && (counts.has(a.key) || a.rarity === 3))
    .sort((a, b) => b.rarity - a.rarity)
    .map((a, _, rarities) => {
      const n = counts.get(a.key) ?? 0;
      const label = RARITIES[a.rarity];
      return `<span class="${n ? label : "tier-zero"}">${number(n)} ${compact && rarities.length > 1 ? label[0] : label}</span>`;
    });
  const crafts = [];
  if (t.crafts != null || t.directCraftable != null)
    crafts.push(`<span>Crafted ${number(t.crafts)}</span>`);
  if (t.directCraftable != null)
    crafts.push(
      `<span class="${t.directCraftable > 0 ? "earned" : ""}">Can craft ${number(t.directCraftable)}</span>`,
    );
  return `<span class="tier-icon${t.directCraftable > 0 ? " craftable" : ""}">${icon(compact ? t : variants.find((a) => !a.rarity), compact ? 36 : 56)}</span>
    <span class="tier-info">
      <strong>T${t.tier}${compact ? "" : " " + esc(t.family)} × ${number(t.quantity)}${!t.quantity && t.found ? " ✓" : ""}</strong>
      <span>${shiny.join(" · ") || (t.quantity ? "Common" : t.found ? "Discovered" : "Missing")}</span>
      ${crafts.length ? `<span class="tier-crafts">${crafts.join(" ")}</span>` : ""}
    </span>`;
}

function mountCollection(data) {
  const selector = $("farm-filter");
  let tiers, copies, counts;
  const variantsFor = (t) => CATALOG.filter((a) => a.image === t.image);
  function tile(t) {
    const rarity = RARITIES[t.rarity] || "";
    return `<button aria-haspopup="dialog" data-tier="${esc(t.key)}" class="tier ${rarity}">
      <span class="sr-only">${esc(t.family)}</span>
      ${tierSummary(t, variantsFor(t), counts, true)}
    </button>`;
  }
  function renderCollection() {
    tiers = selector.value === "Virtue" ? data.virtueTiers : data.tiers;
    if (!tiers?.length) {
      $("collection-totals").textContent =
        "No collection records for this farm.";
      document.querySelector(".collection").replaceChildren();
      return;
    }
    copies = data.items.filter((x) => x.farm === selector.value);
    counts = new Map();
    for (const x of copies)
      counts.set(x.key, (counts.get(x.key) ?? 0) + x.quantity);
    const families = new Map();
    for (const t of tiers) {
      if (!families.has(t.family)) families.set(t.family, []);
      families.get(t.family).push(t);
    }
    const owned = tiers.filter((t) => t.quantity).length;
    const found = tiers.filter((t) => t.found).length;
    const shinyTiers = [3, 2, 1]
      .map((r) => {
        const count = tiers.filter((t) => t.rarity === r).length;
        return count
          ? `<b class="${RARITIES[r]}">${count} ${RARITIES[r]}</b>`
          : "";
      })
      .filter(Boolean)
      .join(" · ");
    $("collection-totals").innerHTML =
      `<b>${selector.value} · ${owned}/${tiers.length} tiers</b> · ${found} found · ${number(tiers.reduce((n, t) => n + t.quantity, 0))} total${shinyTiers ? " · " + shinyTiers : ""}<progress aria-label="Tiers owned" value="${owned}" max="${tiers.length}"></progress>`;
    document.querySelector(".collection").innerHTML = [...families]
      .map(
        ([family, items]) =>
          `<div class="family" role="group" aria-label="${esc(family)}"><b>${esc(family)}</b>${items.map(tile).join("")}</div>`,
      )
      .join("");
  }

  document.querySelector(".collection").onclick = (e) => {
    const button = e.target.closest("[data-tier]");
    if (!button) return;
    const tier = tiers.find((t) => t.key === button.dataset.tier);
    if (!tier) return;
    const variants = variantsFor(tier);
    const base = variants.find((a) => !a.rarity);
    if (!base) return;
    const recipeHtml = tier.ingredients?.length
      ? `<div class="detail-group"><h3>Direct recipe</h3>` +
        tier.ingredients
          .map(({ key, count, have }) => {
            const ing = catalog.get(key);
            const enough = have >= count;
            return `<div class="product">${ing ? icon(ing, 28) : "<span></span>"}<span>${esc(ing ? title(ing) : key)}</span><b class="${enough ? "earned" : ""}">${number(have)} / ${number(count)}</b></div>`;
          })
          .join("") +
        "</div>"
      : "";
    showDetails(
      base.name,
      selector.value,
      `<div class="tier-summary">${tierSummary(tier, variants, counts)}</div>` +
        group("Collection", {
          Discovered: tier.found,
          "Next craft GE": tier.nextCost != null ? number(tier.nextCost) : null,
          "Recipe discovered": tier.recipeDiscovered,
        }) +
        `<div class="detail-group"><h3>Rarities</h3>` +
        variants
          .map((a) => {
            const odds = tier.odds?.find((o) => o.rarity === a.rarity);
            const n = counts.get(a.key) ?? 0;
            return `<div class="product">${icon(a, 40)}<div><b class="${RARITIES[a.rarity]}">${RARITIES[a.rarity]}</b> · ${esc(a.effect)}<small>${a.slots} stone slot${a.slots === 1 ? "" : "s"}${odds ? " · Next craft " + Number(odds.percent.toPrecision(4)) + "%" : ""}</small></div><b>${number(n)} owned</b></div>`;
          })
          .join("") +
        "</div>" +
        recipeHtml +
        equipmentRows(
          copies.filter(
            (x) => x.stones.length && variants.some((a) => a.key === x.key),
          ),
        ) +
        outcomes(base.key),
    );
  };
  return renderCollection;
}

export function inventoryView(data) {
  const { items } = data;
  const collection = data.tiers?.length
    ? `  <section id="collection-view">
    <div class="bar"><h2>Artifact collection</h2><span>${data.craftingLevel ? "Level " + data.craftingLevel + " · " : ""}${number(data.craftingXp)} crafting XP</span></div>
    <div id="collection-totals" aria-live="polite"></div>
    <p class="note">Owned now · ✓ Discovered · <b class="Legendary">L Legendary</b> / <b class="Epic">E Epic</b> / <b class="Rare">R Rare</b> · Lifetime crafts · Can craft with current ingredients</p>
    <div class="collection"></div>
  </section>`
    : "";
  const supported = items.filter((x) => catalog.has(x.key));
  $("report").innerHTML =
    `<div class="inventory-bar"><select aria-label="Farm" id="farm-filter"><option>Home</option><option>Virtue</option></select>${collection ? `<select id="inventory-mode" aria-label="Inventory view"><option>Collection</option><option>Items &amp; stones</option></select>` : ""}<a class="inventory-link" href="/guides/legendary-luck">Legendary luck ›</a><button id="download" aria-haspopup="dialog">Save PNG</button></div><div id="totals" class="metrics"></div>${collection}<section id="items-view">
 <div class="bar"><h2>Items &amp; stones</h2></div>
 <div class="filters"><input type="search" id="search" aria-label="Search inventory" placeholder="Item, tier, effect or slot">
 <select id="kind" aria-label="Item type"><option value="">All types</option><option>Artifact</option><option>Stone</option><option>Fragment</option><option>Material</option></select>
 <select id="rarity" aria-label="Rarity"><option value="">All rarities</option><option value="shiny">Rare or better</option>${RARITIES.map((r) => `<option>${r}</option>`).join("")}</select>
 <select id="order" aria-label="Inventory order"><option>By rarity</option><option>Catalog order</option><option>Most copies</option><option>Equipped only</option></select></div>
 <p class="note" id="inventory-note" role="status"></p><div id="inventory-grid"></div></section>`;
  const renderCollection = collection ? mountCollection(data) : null;
  let visible;
  const hasArtifacts = (list) =>
    list.some((x) => catalog.get(x.key)?.kind === "Artifact");
  const order = new Map([...catalog.keys()].map((key, i) => [key, i]));
  function render() {
    const farm = $("farm-filter").value;
    const stored = supported.filter((i) => i.farm === farm);
    const sum = (fn) =>
      stored.reduce(
        (n, x) => n + (fn(catalog.get(x.key), x) ? x.quantity : 0),
        0,
      );
    if ($("totals").dataset.farm !== farm) {
      $("totals").dataset.farm = farm;
      $("totals").innerHTML =
        metric(
          "Artifacts",
          sum((a) => a.kind === "Artifact"),
        ) +
        `<div class="shiny-totals">${[3, 2, 1].map((i) => `<button data-rarity-filter="${RARITIES[i]}" class="${RARITIES[i]}">${RARITIES[i]}<b>${number(sum((a) => a.rarity === i))} ›</b></button>`).join("")}</div>` +
        metric(
          "Loose stones",
          sum((a) => a.kind === "Stone"),
        ) +
        metric(
          "Materials & fragments",
          sum((a) => ["Material", "Fragment"].includes(a.kind)),
        );
    }
    const overview = renderCollection && !$("inventory-mode").selectedIndex;
    $("items-view").hidden = !!overview;
    if (renderCollection) {
      $("collection-view").hidden = !overview;
      if (overview) {
        renderCollection();
        visible = stored;
        $("download").disabled = !hasArtifacts(visible);
        return;
      }
    }
    const sort = $("order").selectedIndex;
    const query = $("search").value.trim().toLowerCase();
    visible = stored
      .filter((x) => {
        const a = catalog.get(x.key);
        return (
          (sort !== 3 || x.equipped) &&
          (!$("kind").value || a.kind === $("kind").value) &&
          (!$("rarity").value ||
            ($("rarity").value === "shiny" && a.rarity > 0) ||
            RARITIES[a.rarity] === $("rarity").value) &&
          (!query ||
            (title(a) + " " + (a.effect || "")).toLowerCase().includes(query) ||
            x.stones.some(
              (k) =>
                catalog.has(k) &&
                title(catalog.get(k)).toLowerCase().includes(query),
            ))
        );
      })
      .sort(
        (a, b) =>
          (sort === 0 || sort === 3
            ? catalog.get(b.key).rarity - catalog.get(a.key).rarity ||
              catalog.get(b.key).tier - catalog.get(a.key).tier
            : sort === 2
              ? b.quantity - a.quantity
              : 0) || order.get(a.key) - order.get(b.key),
      );
    $("download").disabled = !hasArtifacts(visible);

    const unknown = items.filter(
      (i) => i.farm === farm && !catalog.has(i.key),
    ).length;
    $("inventory-note").textContent =
      visible.length +
      (visible.length === 1 ? " stack" : " stacks") +
      " · " +
      number(visible.reduce((n, x) => n + x.quantity * x.stones.length, 0)) +
      " slotted stones · ✓ Equipped" +
      (unknown ? " · " + unknown + " unsupported stacks" : "");
    const groups = new Map();
    visible.forEach((x, i) => {
      const label =
        sort === 0 || sort === 3 ? groupTitle(catalog.get(x.key)) : "";
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(i);
    });
    $("inventory-grid").innerHTML =
      [...groups]
        .map(([label, indices]) => {
          return (
            (label
              ? `<h3>${label} · ${number(indices.reduce((n, i) => n + visible[i].quantity, 0))}</h3>`
              : "") +
            indices
              .map((i) => {
                const x = visible[i];
                const a = catalog.get(x.key);
                return `<button aria-haspopup="dialog" data-stack="${i}" aria-label="${esc(title(a))}, ${RARITIES[a.rarity]}, ${number(x.quantity)}${x.equipped ? ", equipped" : ""}"><span class="${RARITIES[a.rarity]}">${gearCode(a)}${x.equipped ? " ✓" : ""}</span>${icon(a, 50)}<b>×${number(x.quantity)}</b><span>${x.stones
                  .map((k) => catalog.get(k))
                  .filter(Boolean)
                  .map((t) => icon(t, 18))
                  .join("")}</span><small>${esc(a.name)}</small></button>`;
              })
              .join("")
          );
        })
        .join("") || '<p class="empty">No matching items.</p>';
  }
  $("totals").onclick = (e) => {
    const button = e.target.closest("[data-rarity-filter]");
    if (!button) return;
    if (renderCollection) $("inventory-mode").selectedIndex = 1;
    $("search").value = $("kind").value = "";
    $("order").selectedIndex = 0;
    $("rarity").value = button.dataset.rarityFilter;
    render();
    $("rarity").focus({ preventScroll: true });
  };
  $("inventory-grid").onclick = (e) => {
    const b = e.target.closest("[data-stack]");
    if (b) itemDetails(visible[b.dataset.stack]);
  };
  $("download").onclick = () => openInventoryExport(visible, data);
  $("farm-filter").onchange = render;
  if (renderCollection) $("inventory-mode").onchange = render;
  for (const id of ["search", "order", "kind", "rarity"])
    $(id).oninput = render;
  render();
}

function yieldAmounts(amounts) {
  return Object.entries(amounts)
    .map(([type, n]) => {
      const ge = type === "2";
      return `<span class="yield-amount">${precise(n)} <img alt="${ge ? "GE" : "piggy"}" title="${ge ? "Golden Eggs" : "Piggy fill"}" width="18" height="18" src="${assetUrl(ge ? "/assets/icon_golden_egg.png" : "/assets/icon_piggy.png")}"></span>`;
    })
    .join("");
}
function productsView(f, filter) {
  if (f.demote != null)
    return "<small>Demote</small>" + yieldAmounts({ 2: f.demote });
  const rows = Object.entries(f.products).filter(
    ([key]) => !filter || key === filter,
  );
  return (
    (filter ? "" : yieldAmounts(f.direct)) +
    rows
      .map(([key, n]) => {
        const a = catalog.get(key);
        return a
          ? `<span class="yield-product" title="${esc(title(a))}">${icon(a, 24)}<span aria-label="${esc(title(a))}">×${precise(n)}</span></span>`
          : "";
      })
      .join("")
  );
}
export function consumptionView() {
  const products = [
    ...new Set(
      Object.values(facts).flatMap((f) => Object.keys(f.products || {})),
    ),
  ]
    .filter((k) => catalog.has(k))
    .sort((a, b) => title(catalog.get(a)).localeCompare(title(catalog.get(b))));
  $("report").innerHTML =
    `<section><div class="bar"><h2>Expected yields</h2><span id="count" role="status"></span></div>
 <div class="filters"><input type="search" placeholder="Search items" aria-label="Search items" id="search">
 <select id="product" aria-label="Find sources"><option value="">All products</option>${products.map((k) => `<option value="${k}">Yields ${esc(title(catalog.get(k)))}</option>`).join("")}</select>
 <select id="rarity" aria-label="Rarity"><option value="">All rarities</option>${RARITIES.map((r) => `<option>${r}</option>`).join("")}</select>
 <select id="order" aria-label="Order"><option>Catalog order</option><option>Highest GE</option><option>Highest piggy</option><option>Demotion GE</option></select></div>
 <p class="note">Estimates per item · Full yield includes consuming all drops. Demotion keeps a common copy.<em class="tooltip-joke">${esc(nextJoke("consumption"))}</em></p>
 <div class="yield-line columns"><span>Item</span><span id="output">Direct</span><span>Full yield</span></div><div id="yields"></div></section>`;
  let visible;
  function render() {
    const product = $("product").value,
      sort = $("order").selectedIndex;
    const query = $("search").value.trim().toLowerCase();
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
          title(a).toLowerCase().includes(query),
      )
      .sort((a, b) => amount(facts[b.key]) - amount(facts[a.key]));
    $("order").options[0].textContent = product
      ? "Most units"
      : "Catalog order";
    $("count").textContent =
      visible.length + (visible.length === 1 ? " item" : " items");
    $("output").textContent = product ? "Expected units" : "Direct";
    $("yields").innerHTML =
      visible
        .map((a) => {
          const f = facts[a.key];
          return `<button aria-haspopup="dialog" class="yield-line line" data-key="${a.key}"><span class="item">${icon(a, 30)}<b>${esc(a.name)}<small class="${RARITIES[a.rarity]}">${gearCode(a)} · ${RARITIES[a.rarity]}</small></b></span>
 <span>${productsView(f, product)}</span><b>${f.full ? yieldAmounts(f.full) : "—"}</b></button>`;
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
