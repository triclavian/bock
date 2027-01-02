import { openInventoryExport } from "./inventory-export.js";
import { stoneChanges } from "../domain/plan-effort.js";
import { CRAFTING_FACTS, nextCraftCost } from "../domain/crafting.js";
import { stoneSettingCost } from "../domain/stone-setting.js";
import { image, esc, displayNumber, fmt, $ } from "./display.js";
import {
  CATALOG,
  RARITIES,
  STONE_FAMILIES,
  materialNames,
  catalogMap,
} from "../domain/catalog.js";
import { state } from "../browser/state.js";
import { farmItems, chosenFarm } from "../browser/selectors.js";
import { isPov } from "../domain/pov.js";
import { hideArtifactDetailTip } from "./artifact-detail-tip.js";
function stoneDetails(stones) {
  return stones
    .map(
      (s) =>
        '<div class="stone-box">' +
        image(s, true) +
        '<div><div class="stone-name">T' +
        s.tier +
        " " +
        esc(s.family) +
        '</div><div class="stone-effect">' +
        esc(s.effect) +
        "</div></div></div>",
    )
    .join("");
}
function grade({ tier, rarity }) {
  const name = RARITIES[rarity];
  const label = `Tier ${tier} ${name}`;
  return `<abbr class="art-grade rarity rarity-${rarity}" title="${label}" aria-label="${label}">T${tier}${name[0]}</abbr>`;
}

function craftLabel(craft, context) {
  const badge = craft && craftBadge(craft, context);
  return badge ? ` <span class="tier-craft">· ${badge}</span>` : "";
}

function artifactHeader(a, craft = null, change = null, badges = "") {
  return (
    '<div class="artifact-header rarity-' +
    a.rarity +
    '">' +
    image(a) +
    '<div><div class="art-name">' +
    esc(a.family) +
    '</div><div class="art-tier">' +
    grade(a) +
    craftLabel(craft, "card") +
    "</div></div>" +
    (change
      ? '<span class="loadout-change ' +
        change.kind +
        '" data-symbol="' +
        esc(change.label[0] || "") +
        '" title="' +
        esc(change.title) +
        '">' +
        change.label +
        "</span>"
      : "") +
    badges +
    "</div>"
  );
}

function socketFeeTooltip(artifact, id) {
  const examples = ["1:1:0", "31:2:0", "39:2:0"].map((key) =>
    catalogMap.get(key),
  );
  return (
    '<span class="socket-fee-tip" role="tooltip" id="' +
    esc(id) +
    '"><span class="craft-tip-title">Stone setting fees</span>' +
    '<span class="craft-tip-heading">Per stone in this artifact</span>' +
    examples
      .map((stone) => {
        const cost = stoneSettingCost(artifact, stone);
        return (
          '<span class="socket-fee-row"><span>T' +
          stone.tier +
          " " +
          esc(stone.family) +
          "</span><b>" +
          (cost === null ? "Unknown" : cost.toLocaleString("en-US") + " GE") +
          "</b></span>"
        );
      })
      .join("") +
    "</span>"
  );
}
function slotsHtml(a, context = "loadout") {
  return a.slots
    ? '<div class="stone-slots">' +
        stoneDetails(a.stones) +
        Array.from(
          { length: Math.max(0, a.slots - a.stones.length) },
          (_, i) => {
            const id =
              "socket-fee-" + context + "-" + (a.uid || a.key) + "-" + i;
            return (
              '<div class="stone-box empty socket-fee" data-joke="stoneFees" tabindex="0" aria-label="Empty slot" aria-describedby="' +
              esc(id) +
              '"><span class="stone-code" aria-hidden="true"></span><div><div class="stone-name">Empty slot</div></div>' +
              socketFeeTooltip(a, id) +
              "</div>"
            );
          },
        ).join("") +
        "</div>"
    : "";
}
function card(a, change = null) {
  return (
    '<article class="artifact rarity-' +
    a.rarity +
    '" data-card-tip tabindex="0" aria-describedby="artifact-detail-tip">' +
    artifactHeader(a, null, change) +
    '<div class="art-effect">' +
    esc(a.effect) +
    "</div>" +
    slotsHtml(a) +
    "</article>"
  );
}
function compareLoadout(equipped, recommended, available, resocket) {
  const countLabel = (n, noun) =>
    n ? `${n} ${noun}${n === 1 ? "" : "s"}` : "";
  let swaps = 0,
    stones = 0;
  const cards = recommended.map((a) => {
    const old = equipped.find((x) => x.id === a.id),
      sameArtifact =
        old?.key === a.key &&
        (old.uid === a.uid || !stoneChanges(old.stones, a.stones)),
      baseline = sameArtifact ? old : available.find((x) => x.uid === a.uid),
      changes =
        resocket && baseline ? stoneChanges(baseline.stones, a.stones) : 0;
    stones += changes;
    if (!sameArtifact) {
      swaps++;
      return {
        kind: "swap",
        label: "↔ Swap in",
        title:
          (old
            ? "Current: T" +
              old.tier +
              " " +
              RARITIES[old.rarity] +
              " " +
              old.family
            : "Not currently equipped") +
          (changes ? " · " + countLabel(changes, "stone change") : ""),
      };
    }
    return changes
      ? {
          kind: "stones",
          label: "◇ Change stones",
          title: countLabel(changes, "stone change"),
        }
      : {
          kind: "equipped",
          label: "✓ Equipped",
          title: "Matches your current artifact and stones",
        };
  });
  const removals = Math.max(0, equipped.length - recommended.length);
  const summary = [
    countLabel(swaps, "swap"),
    countLabel(removals, "removal"),
    countLabel(stones, "stone change"),
  ]
    .filter(Boolean)
    .join(" · ");
  return { cards, unchanged: !summary, summary: summary || "Already equipped" };
}

// Display-only grouping: never merge the source inventory used by loadout math.
function combineInventory(items) {
  const groups = new Map();
  for (const a of items) {
    const stones = a.stones
      .map((s) => s.key || [s.id, s.tier, s.rarity || 0].join(":"))
      .sort();
    const key = JSON.stringify([
      a.domain || "normal",
      a.id,
      a.tier,
      a.rarity,
      a.slots,
      stones,
    ]);
    let g = groups.get(key);
    if (!g) {
      g = { ...a, quantity: 0, memberUids: [] };
      groups.set(key, g);
    }
    g.quantity += a.quantity;
    g.memberUids.push(a.uid);
  }
  return [...groups.values()];
}
const ownedCount = (items) => items.reduce((n, a) => n + a.quantity, 0);
const fragmentNames = new Map(
  STONE_FAMILIES.map((family) => [
    family.tiers[0].key,
    family.name + " fragment",
  ]),
);
function ingredientName(key) {
  const item = catalogMap.get(key);
  if (item) return "T" + item.tier + " " + item.family;
  if (fragmentNames.has(key)) return fragmentNames.get(key);
  const [id, level] = key.split(":").map(Number);
  return materialNames[id] ? "T" + (level + 1) + " " + materialNames[id] : key;
}
function craftRecipe(ingredients) {
  if (!ingredients?.length) return "";
  return (
    '<span class="craft-tip-section"><span class="craft-tip-heading">Ingredients for one craft</span>' +
    ingredients
      .map(
        ({ key, count }) =>
          '<span class="craft-tip-row"><span>' +
          esc(ingredientName(key)) +
          "</span><b>×" +
          displayNumber(count) +
          "</b></span>",
      )
      .join("") +
    "</span>"
  );
}
const recipes = new Map(
  CRAFTING_FACTS.tiers.map((t) => [t.key, t.ingredients]),
);
const baseTiers = CATALOG.filter((a) => a.type === 0 && a.rarity === 0);

// Catalog entries are display-only. Never add them to the optimizer's inventory.
function inventoryTiers(domain) {
  const craftable = (state.profile.crafts || [])
    .filter((c) => c.domain === domain)
    .map((c) => ($("craft-sale").checked ? { ...c, cost: c.saleCost } : c));
  if (!$("show-all-tiers").checked) return craftable;
  const available = new Map(craftable.map((c) => [c.key, c]));
  return baseTiers.map(
    (a) =>
      available.get(a.key) ?? {
        ...a,
        domain,
        count: 0,
        ingredients: recipes.get(a.key),
        previousCrafts: state.profile.craftCounts?.[a.key],
      },
  );
}

function craftBadge(c, context) {
  const hasRecipe = Boolean(c.count || c.ingredients?.length);
  if (!hasRecipe && !c.shipDrops) return "";
  const sale = $("craft-sale").checked;
  const cost = !hasRecipe
    ? null
    : c.count
      ? c.cost
      : nextCraftCost(c.key, c.previousCrafts, sale);

  const outcomes = c.odds?.outcomes || [],
    recipe = craftRecipe(c.ingredients),
    crafted = Number.isFinite(c.previousCrafts)
      ? '<span class="craft-tip-row"><span>Already crafted</span><b>' +
        c.previousCrafts.toLocaleString("en-US") +
        "</b></span>"
      : "",
    hasCraftSection = Boolean(
      hasRecipe && (crafted || recipe || cost || outcomes.length > 1),
    ),
    shipDropsHtml = c.shipDrops
      ? '<span class="craft-tip-heading">' +
        c.shipDrops.stars +
        "★ Ext. Henliner" +
        (context === "stone" ? "" : " · any rarity") +
        "</span>" +
        c.shipDrops.rows
          .map(
            (row) =>
              '<span class="craft-tip-row"><span>' +
              (row.mode === "targeted" ? "Targeted" : "Untargeted") +
              "</span><b>" +
              fmt(row.percent) +
              "%</b></span>",
          )
          .join("")
      : "",
    tip = !!(hasCraftSection || c.shipDrops),
    id = "craft-" + c.domain + "-" + c.key.replaceAll(":", "-") + "-" + context;
  return (
    (c.count
      ? '<span class="artifact-craft"'
      : '<span class="artifact-craft recipe-only"') +
    (tip
      ? ' data-joke="' +
        (hasCraftSection ? "craftTip" : "shipFlights") +
        '" tabindex="0" aria-describedby="' +
        id +
        '"'
      : "") +
    (c.count
      ? ">Can craft " + displayNumber(c.count)
      : hasRecipe
        ? ">Recipe"
        : context === "stone"
          ? ' aria-label="Ship drop odds"><span aria-hidden="true">ⓘ</span>'
          : ">Drops") +
    (tip
      ? '<span class="artifact-craft-tip" role="tooltip" id="' +
        id +
        '"><span class="craft-tip-title">T' +
        c.tier +
        " " +
        esc(c.family) +
        "</span>" +
        (hasCraftSection
          ? '<span class="craft-tip-heading">Craft' +
            (c.odds ? " · Level " + c.odds.level : "") +
            "</span>" +
            crafted +
            recipe +
            (cost
              ? '<span class="craft-tip-section"><span class="craft-tip-heading">Cost · ' +
                (sale ? "30% off" : "no sale") +
                "</span>" +
                '<span class="craft-tip-row"><span>Item craft</span><b>' +
                cost.item.toLocaleString("en-US") +
                " GE</b></span>" +
                (cost.ingredients > 0
                  ? '<span class="craft-tip-row"><span>With ingredients</span><b>' +
                    cost.total.toLocaleString("en-US") +
                    " GE</b></span>"
                  : "") +
                "</span>"
              : "") +
            (c.count > c.directCount
              ? '<span class="craft-tip-heading">' +
                displayNumber(c.directCount) +
                " direct · " +
                displayNumber(c.count - c.directCount) +
                " via ingredients</span>"
              : "") +
            (outcomes.length > 1 ? outcomes : [])
              .map(
                (o) =>
                  '<span class="craft-tip-row"><span class="rarity rarity-' +
                  o.rarity +
                  '">' +
                  (o.rarity === 0 ? "Normal" : RARITIES[o.rarity]) +
                  "</span><b>" +
                  fmt(o.percent) +
                  "%</b></span>",
              )
              .join("")
          : "") +
        (shipDropsHtml
          ? hasCraftSection
            ? '<span class="craft-tip-section">' + shipDropsHtml + "</span>"
            : shipDropsHtml
          : "") +
        "</span>"
      : "") +
    "</span>"
  );
}
function inventoryBadges(quantity, selected) {
  const count =
    quantity > 1
      ? `<span class="owned-count" title="${quantity.toLocaleString("en")} owned · identical artifacts combined">×${displayNumber(quantity)}</span>`
      : "";
  const mark = selected
    ? '<span class="selected-mark" role="img" aria-label="In selected set" title="Includes an artifact in this set">✓</span>'
    : "";
  return count || mark
    ? `<span class="inventory-badges">${count}${mark}</span>`
    : "";
}
function inventoryCard(a, i, sel, craft) {
  const selected = a.memberUids.some((id) => sel.has(id));
  return (
    '<article class="inventory-card rarity-' +
    a.rarity +
    " " +
    (selected ? "selected " : "") +
    (i < 12 ? "card-enter" : "") +
    '" style="--order:' +
    Math.min(i, 8) +
    '" data-entry="' +
    esc(a.uid) +
    '" data-family="' +
    a.id +
    '" data-card-tip tabindex="0" aria-describedby="artifact-detail-tip"><div class="inventory-main">' +
    artifactHeader(a, craft, null, inventoryBadges(a.quantity, selected)) +
    '<div class="art-effect">' +
    esc(a.effect) +
    '</div><div class="inventory-slots">' +
    slotsHtml(a, "inventory") +
    "</div></div></article>"
  );
}
function craftPreviewCard(a, i) {
  return (
    '<article class="inventory-card craft-preview ' +
    (i < 12 ? "card-enter" : "") +
    '" style="--order:' +
    Math.min(i, 8) +
    '" data-craft-preview="' +
    a.key +
    '" data-family="' +
    a.id +
    '" data-card-tip tabindex="0" aria-describedby="artifact-detail-tip"><div class="inventory-main"><div class="artifact-header">' +
    image(a) +
    '<div><div class="art-name">' +
    esc(a.family) +
    '</div><div class="art-tier">T' +
    a.tier +
    '<span class="tier-not-owned"> · <span class="not-owned">Not owned</span></span>' +
    craftLabel(a, "preview") +
    '</div></div></div><div class="art-effect">' +
    esc(a.effect) +
    '</div><div class="inventory-slots"></div></div></article>'
  );
}
function inventoryCards(items, sel, key, crafts = []) {
  const limit = state.inventoryLimits.get(key) || state.INVENTORY_PAGE,
    first = new Set(),
    hasCommon = new Set(
      items.filter((a) => a.rarity === 0).map((a) => a.id + ":" + a.level),
    );
  return (
    items
      .slice(0, limit)
      .map((a, i) => {
        if (a.craftPreview) return craftPreviewCard(a, i);
        const tier = a.id + ":" + a.level,
          craft =
            first.has(tier) || (a.rarity !== 0 && hasCommon.has(tier))
              ? null
              : crafts.find((c) => c.id === a.id && c.level === a.level);
        if (craft) first.add(tier);
        return inventoryCard(a, i, sel, craft);
      })
      .join("") +
    (items.length > limit
      ? '<div class="inventory-more"><button type="button" class="text-button" data-inventory-more="' +
        key +
        '">Show ' +
        Math.min(state.INVENTORY_PAGE, items.length - limit) +
        " more</button><span>" +
        displayNumber(items.length - limit) +
        " remaining</span></div>"
      : "")
  );
}
function inventoryFamily(items, sel, crafts = []) {
  const a = items[0],
    id = a.id,
    open = state.expandedFamilies.has(id),
    tiers = new Map(),
    owned = items.filter((x) => !x.craftPreview),
    familyCrafts = crafts.filter((c) => c.id === id),
    craftShown = new Set();
  for (const x of owned) {
    const key = x.tier + ":" + x.rarity,
      g = tiers.get(key) || { tier: x.tier, rarity: x.rarity, quantity: 0 };
    g.quantity += x.quantity;
    tiers.set(key, g);
  }
  const variants = [...tiers.values()].sort(
    (left, b) => b.rarity - left.rarity || b.tier - left.tier,
  );
  // Include missing tiers in the same reading order as owned variants.
  const ownedTiers = new Set(variants.map((t) => t.tier));
  for (const preview of familyCrafts)
    if (!ownedTiers.has(preview.tier))
      variants.push({ tier: preview.tier, preview });
  const catalog = $("show-all-tiers").checked;
  if (catalog)
    variants.sort((left, b) => left.tier - b.tier || b.rarity - left.rarity);
  const renderVariant = (t) => {
    if (t.preview) {
      const badge =
        t.preview.ingredients?.length || t.preview.count
          ? craftBadge(t.preview, "family")
          : '<span class="not-owned">Not owned</span>';
      return `<span class="family-variant">T${t.tier} · ${badge}</span>`;
    }
    const craft =
      craftShown.has(t.tier) || (t.rarity !== 0 && tiers.has(t.tier + ":0"))
        ? null
        : familyCrafts.find((c) => c.tier === t.tier);
    if (craft) craftShown.add(t.tier);
    return (
      '<span class="family-variant">' +
      grade(t) +
      (t.quantity > 1 && tiers.size > 1
        ? " <b>×" + displayNumber(t.quantity) + "</b>"
        : "") +
      craftLabel(craft, "family") +
      "</span>"
    );
  };
  const byTier = new Map([
    [1, []],
    [2, []],
    [3, []],
    [4, []],
  ]);
  for (const v of variants) {
    if (!byTier.has(v.tier)) byTier.set(v.tier, []);
    byTier.get(v.tier).push(v);
  }
  const tierCols = [1, 2, 3, 4]
    .map((tier) => {
      const list = (byTier.get(tier) || []).sort(
        (left, right) => (left.rarity ?? -1) - (right.rarity ?? -1),
      );
      return (
        '<span class="family-tier-col" data-tier="' +
        tier +
        '">' +
        list.map(renderVariant).join("") +
        "</span>"
      );
    })
    .join("");
  const slotted = owned.reduce((n, x) => n + x.stones.length * x.quantity, 0),
    empty = owned.reduce(
      (n, x) => n + (x.slots - x.stones.length) * x.quantity,
      0,
    );
  const totalSockets = slotted + empty,
    sockets = totalSockets
      ? displayNumber(totalSockets) +
        (totalSockets === 1 ? " slot" : " slots") +
        " · " +
        displayNumber(empty) +
        " empty"
      : "";
  const inSet = owned.some((x) => x.memberUids.some((uid) => sel.has(uid)));
  return (
    '<article class="inventory-family ' +
    (open ? "expanded " : "") +
    (inSet ? "has-selected" : "") +
    '"><div class="family-overview"><div class="family-expand" data-family-expand="' +
    id +
    '"><div class="family-identity">' +
    image(a) +
    '<div class="family-meta"><span class="family-title"><button class="family-title-button" type="button" data-family-expand="' +
    id +
    '" aria-expanded="' +
    open +
    '" aria-controls="family-cards-' +
    id +
    '">' +
    esc(a.family) +
    "</button>" +
    (inSet ? '<span class="family-in-set">✓ In set</span>' : "") +
    "</span>" +
    (sockets ? '<span class="family-sockets">' + sockets + "</span>" : "") +
    '</div></div><span class="family-variants">' +
    tierCols +
    '</span><span class="family-total-wrap"><span class="family-total">' +
    displayNumber(ownedCount(owned)) +
    '</span><svg class="family-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></span></div>' +
    '</div><div id="family-cards-' +
    id +
    '" class="inventory-grid family-cards"' +
    (open ? "" : " hidden") +
    ">" +
    (open ? inventoryCards(items, sel, "family-" + id, crafts) : "") +
    "</div></article>"
  );
}
function renderFilter(input, value, options, items, matches) {
  input.innerHTML = options
    .map(
      ([v, label]) =>
        '<option value="' +
        v +
        '">' +
        label +
        " (" +
        displayNumber(ownedCount(items.filter((a) => matches(a, v)))) +
        ")</option>",
    )
    .join("");
  input.value = value;
}

function renderInventory() {
  hideArtifactDetailTip();
  const term = $("search").value.trim().toLowerCase(),
    rar = $("rarity-filter").value,
    tier = $("tier-filter").value,
    slot = $("slot-filter").value,
    sort = $("inventory-sort").value,
    sel = new Set(state.result.items.map((a) => a.uid)),
    all = farmItems();
  const searchMatch = (a) =>
      !term ||
      (a.name + " " + a.family).toLowerCase().includes(term) ||
      a.stones?.some((stone) =>
        (stone.name + " T" + stone.tier + " " + stone.family)
          .toLowerCase()
          .includes(term),
      ),
    rarityMatch = (a, v) => v === "all" || a.rarity === +v,
    tierMatch = (a, v) => v === "all" || a.tier === +v,
    slotMatch = (a, v) =>
      v === "all" || (v === "0" ? a.slots === 0 : a.slots >= +v);
  const searched = all.filter(searchMatch);
  renderFilter(
    $("rarity-filter"),
    rar,
    [
      ["all", "All rarities"],
      ["3", "Legendary"],
      ["2", "Epic"],
      ["1", "Rare"],
      ["0", "Common"],
    ],
    searched.filter((a) => tierMatch(a, tier) && slotMatch(a, slot)),
    rarityMatch,
  );
  renderFilter(
    $("tier-filter"),
    tier,
    [
      ["all", "All tiers"],
      ["1", "T1"],
      ["2", "T2"],
      ["3", "T3"],
      ["4", "T4"],
    ],
    searched.filter((a) => rarityMatch(a, rar) && slotMatch(a, slot)),
    tierMatch,
  );
  renderFilter(
    $("slot-filter"),
    slot,
    [
      ["all", "Any slots"],
      ["1", "1+ slots"],
      ["2", "2+ slots"],
      ["3", "3 slots"],
      ["0", "No slots"],
    ],
    searched.filter((a) => rarityMatch(a, rar) && tierMatch(a, tier)),
    slotMatch,
  );
  const filtered = searched.filter(
    (a) => rarityMatch(a, rar) && tierMatch(a, tier) && slotMatch(a, slot),
  );
  const items = combineInventory(filtered);
  const craftDomain = isPov(chosenFarm()) ? "virtue" : "normal";
  const crafts =
    rar === "all" && slot === "all"
      ? inventoryTiers(craftDomain).filter(
          (c) => searchMatch(c) && tierMatch(c, tier),
        )
      : [];
  const arrangements = items.length;
  for (const c of crafts)
    if (!items.some((a) => a.id === c.id && a.level === c.level))
      items.push({
        ...c,
        craftPreview: true,
        quantity: 0,
        stones: [],
        memberUids: [],
      });
  items.sort((a, b) => {
    const rank =
      (b.craftPreview ? -1 : b.rarity) - (a.craftPreview ? -1 : a.rarity) ||
      b.tier - a.tier;
    if (rank) return rank;
    if (sort === "inventory") return 0;
    const diff =
      sort === "slots-asc"
        ? a.slots - b.slots
        : sort === "empty-desc"
          ? b.slots - b.stones.length - (a.slots - a.stones.length)
          : sort === "slots-desc"
            ? b.slots - a.slots
            : 0;
    return diff || a.family.localeCompare(b.family);
  });
  const save = $("save-inventory");
  if (save) {
    save.disabled = !arrangements;
    save.onclick = () => {
      const equipped = new Set(
        state.profile.farms?.flatMap((f) => f.equippedIds || []) || [],
      );
      const stacks = filtered.map((a) => ({
        key: a.key,
        farm: craftDomain === "virtue" ? "Virtue" : "Home",
        quantity: a.quantity,
        equipped: equipped.has(a.uid),
        stones: a.stones.map((stone) => stone.key),
      }));
      openInventoryExport(stacks, state.profile);
    };
  }
  const shown = ownedCount(items),
    total = ownedCount(all);
  $("inventory-count").textContent =
    "(" +
    displayNumber(shown) +
    (shown !== total ? " / " + displayNumber(total) : "") +
    ")";
  $("clear-inventory-filters").hidden =
    !term && rar === "all" && tier === "all" && slot === "all";
  $("inventory-caption").hidden = !items.length;
  const mode = $("inventory-view").value,
    overview =
      mode === "overview" ||
      (mode !== "cards" && items.length > state.AUTO_CARD_LIMIT);
  const grid = $("inventory-grid");
  grid.classList.toggle("inventory-overview", overview);
  const activeTier = overview && tier !== "all" ? tier : "";
  if (activeTier) grid.dataset.activeTier = activeTier;
  else delete grid.dataset.activeTier;
  const empty =
    '<div class="empty-state">' +
    (all.length ? "No matches" : "No artifacts in this inventory.") +
    "</div>";
  if (overview) {
    const families = new Map();
    for (const a of items) {
      if (!families.has(a.id)) families.set(a.id, []);
      families.get(a.id).push(a);
    }
    const tierHeads = (activeTier ? [Number(activeTier)] : [1, 2, 3, 4])
      .map((t) => `<span>T${t}</span>`)
      .join("");
    const overviewHead = families.size
      ? '<div class="inventory-overview-head" aria-hidden="true"><span>Artifact</span><div class="overview-head-tiers">' +
        tierHeads +
        '</div><span class="overview-head-total">Owned</span></div>'
      : "";
    grid.innerHTML =
      overviewHead +
        [...families.values()]
          .map((g) => inventoryFamily(g, sel, crafts))
          .join("") || empty;
  } else grid.innerHTML = inventoryCards(items, sel, "cards", crafts) || empty;
}

export {
  stoneDetails,
  artifactHeader,
  slotsHtml,
  card,
  compareLoadout,
  combineInventory,
  craftBadge,
  inventoryFamily,
  renderInventory,
};
