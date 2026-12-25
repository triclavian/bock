import { farmItems, farmStones, chosenFarm } from "../browser/selectors.js";
import { $, displayNumber, esc, image } from "../ui/display.js";
import { state } from "../browser/state.js";
import { isPov } from "../domain/pov.js";

import { STONE_FAMILIES, materialNames } from "../domain/catalog.js";

import {
  STONE_AND_MATERIAL_RECIPES,
  craftableCount,
  craftingPlanCost,
} from "../domain/crafting.js";
import { henlinerDrops } from "../domain/ship-drops.js";
import { craftBadge } from "./inventory.js";

const materials = Object.entries(materialNames).map(([id, name]) => ({
  id,
  name,
  material: true,
  tiers: [1, 2, 3].map((tier) => ({
    key: id + ":" + (tier - 1) + ":0",
    tier,
    label: "Tier " + tier,
    image:
      "/assets/afx_" +
      name.toLowerCase().replaceAll(" ", "_") +
      "_" +
      tier +
      ".png",
  })),
}));

function renderStones() {
  const domain = isPov(chosenFarm()) ? "virtue" : "normal",
    counts = new Map();
  if (state.profile.stoneInventory) {
    for (const st of state.profile.stoneInventory.filter(
      (x) => x.domain === domain,
    ))
      counts.set(st.key, { free: st.free, slotted: st.slotted });
  } else {
    for (const st of farmStones()) {
      const c = counts.get(st.key) || { free: 0, slotted: 0 };
      c.free += st.quantity;
      counts.set(st.key, c);
    }
    for (const a of farmItems())
      for (const st of a.stones) {
        const c = counts.get(st.key) || { free: 0, slotted: 0 };
        c.slotted += a.quantity;
        counts.set(st.key, c);
      }
    for (const c of counts.values()) c.free = Math.max(0, c.free - c.slotted);
  }
  const freeStones = new Map([...counts].map(([key, c]) => [key, c.free]));
  const previous = new Map(
    Object.entries(state.profile.stoneCraftCounts || {}),
  );
  const showAll = $("show-all-tiers").checked;
  const families = [...STONE_FAMILIES, ...materials].filter(
    (f) =>
      showAll ||
      f.tiers.some((t) => {
        const c = counts.get(t.key);
        return c && c.free + c.slotted > 0;
      }),
  );
  $("stone-inventory-count").textContent =
    "(" +
    (isPov(chosenFarm()) ? "PoV · " : "") +
    displayNumber(
      families.reduce(
        (n, f) =>
          n +
          f.tiers.reduce((m, t) => {
            const c = counts.get(t.key);
            return m + (c ? c.free + c.slotted : 0);
          }, 0),
        0,
      ),
    ) +
    ")";
  $("stone-inventory-grid").innerHTML =
    families
      .map(
        (f) =>
          '<article class="stone-family"><h3>' +
          esc(f.name) +
          '</h3><div class="stone-tiers">' +
          f.tiers
            .map((t) => {
              const c = counts.get(t.key) || { free: 0, slotted: 0 },
                owned = c.free + c.slotted,
                recipe = STONE_AND_MATERIAL_RECIPES.get(t.key),
                craft = recipe
                  ? craftableCount(
                      recipe,
                      freeStones,
                      STONE_AND_MATERIAL_RECIPES,
                    )
                  : 0;
              if (!showAll && !owned && !craft) return "";
              const showRecipe = Boolean(recipe && (craft || showAll));
              const shipDrops =
                domain === "normal"
                  ? henlinerDrops(t.key, state.profile.henliner)
                  : null;
              const showBadge = showRecipe || Boolean(shipDrops);
              return (
                '<div class="stone-tier ' +
                (!owned ? "unowned" : "") +
                '"><span class="stone-portrait">' +
                (t.image
                  ? image({ ...t, id: f.id }, true)
                  : '<span class="fragment-symbol" aria-hidden="true">◆</span>') +
                '</span><div><div class="stone-tier-title">' +
                esc(t.label) +
                " <span>× " +
                displayNumber(owned) +
                (!f.material && t.tier > 1 && owned
                  ? " (" + displayNumber(c.free) + " free)"
                  : "") +
                "</span></div>" +
                (t.effect || showBadge
                  ? '<div class="stone-tier-effect">' +
                    esc(t.effect || "") +
                    (showBadge
                      ? (t.effect ? " · " : "") +
                        '<span class="stone-craft">' +
                        craftBadge(
                          {
                            key: t.key,
                            family: f.name,
                            tier: t.tier,
                            domain,
                            count: craft,
                            ingredients: showRecipe ? recipe.ingredients : null,
                            previousCrafts: showRecipe
                              ? previous.get(t.key) || 0
                              : undefined,
                            cost:
                              showRecipe && craft
                                ? craftingPlanCost(
                                    recipe,
                                    freeStones,
                                    STONE_AND_MATERIAL_RECIPES,
                                    previous,
                                    undefined,
                                    $("craft-sale").checked,
                                  )
                                : null,
                            shipDrops,
                          },
                          "stone",
                        ) +
                        "</span>"
                      : "") +
                    "</div>"
                  : "") +
                "</div></div>"
              );
            })
            .join("") +
          "</div></article>",
      )
      .join("") ||
    '<div class="empty-state">No stones or crafting materials in this inventory.</div>';
}
export { renderStones };
