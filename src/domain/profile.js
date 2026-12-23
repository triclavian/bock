import { ENUMS, STONE_FAMILIES, catalogMap } from "./catalog.js";
import { numeric, read, farmContext, researchRCB } from "./farm.js";
import {
  craftingExperienceLevel,
  savedArtifactCrafting,
  savedStoneCraftCounts,
  savedCraftCounts,
} from "./crafting.js";
import {
  completedMissionCount,
  completionProgress,
  completionShipProgress,
} from "./completion.js";
import { savedFuelTanks } from "./fuel-tank.js";
import { savedShipFlights } from "./ship-flights.js";
import { henlinerContext } from "./ship-drops.js";
function specKey(s) {
  return [s.name ?? 0, s.level ?? 0, s.rarity ?? 0]
    .map((x) => (typeof x === "string" ? (ENUMS[x] ?? Number(x)) : x))
    .join(":");
}
function savedStoneInventory(db, items) {
  const out = [];
  const slottedByDomain = new Map();
  for (const artifact of items) {
    if (!slottedByDomain.has(artifact.domain))
      slottedByDomain.set(artifact.domain, new Map());
    const counts = slottedByDomain.get(artifact.domain);
    for (const stone of artifact.stones)
      counts.set(stone.key, (counts.get(stone.key) || 0) + artifact.quantity);
  }
  for (const [inventory, domain] of [
    [db, "normal"],
    [db.virtueAfxDb || db.virtue_afx_db, "virtue"],
  ]) {
    if (!inventory) continue;
    const counts = new Map();
    for (const it of inventory.inventoryItems ||
      inventory.inventory_items ||
      []) {
      const key = specKey(it.artifact?.spec || {});
      counts.set(
        key,
        (counts.get(key) || 0) + Math.max(0, numeric(it.quantity)),
      );
    }
    for (const key of new Set([
      ...counts.keys(),
      ...STONE_FAMILIES.flatMap((f) => f.tiers.map((t) => t.key)),
    ])) {
      const slotted = slottedByDomain.get(domain)?.get(key) || 0;
      out.push({ key, domain, free: counts.get(key) || 0, slotted });
    }
  }
  return out;
}
function savedVirtueEquipment(db) {
  const v = db.virtueAfxDb || db.virtue_afx_db,
    set = read(v, "activeArtifacts", "active_artifacts", null),
    equipmentSlots = (set?.slots || []).map((s) =>
      s.occupied ? "v:" + String(read(s, "itemId", "item_id")) : null,
    );
  return {
    equipmentKnown: !!set,
    equipmentSlots,
    equippedIds: equipmentSlots.filter(Boolean),
  };
}
function normalize(raw) {
  const b = raw.backup || raw,
    db = b.artifactsDb || b.artifacts_db;
  if (!db)
    throw Error(
      "No artifact inventory found. Sync your farm in Egg, Inc. and reload it.",
    );
  const virtueDb = db.virtueAfxDb || db.virtue_afx_db;
  const inventories = [
    { db, domain: "normal", prefix: "" },
    ...(virtueDb ? [{ db: virtueDb, domain: "virtue", prefix: "v:" }] : []),
  ];
  const stonePool = [],
    items = [];
  for (const { db: inventory, domain, prefix } of inventories)
    for (const [i, it] of (
      inventory.inventoryItems ||
      inventory.inventory_items ||
      []
    ).entries()) {
      const a = it.artifact || {},
        c = catalogMap.get(specKey(a.spec || {})),
        q = Math.max(0, Number(it.quantity || 0));
      if (c?.type === 1) stonePool.push({ ...c, domain, quantity: q });
      for (const st of a.stones || []) {
        const sc = catalogMap.get(specKey(st));
        if (sc?.type === 1) stonePool.push({ ...sc, domain, quantity: q });
      }
      if (c?.type === 0 && q > 0)
        items.push({
          ...c,
          domain,
          uid: prefix + String(it.itemId ?? it.item_id ?? i),
          quantity: q,
          stones: (a.stones || [])
            .map((s) => catalogMap.get(specKey(s)))
            .filter(Boolean),
        });
    }
  const game = b.game || {},
    er = game.epicResearch || game.epic_research || [],
    proPermit = Number(game.permitLevel ?? game.permit_level ?? 0) > 0;
  const level = (id) => Number(er.find((r) => r.id === id)?.level || 0);
  const stoneInventory = savedStoneInventory(db, items);
  const te = (b.virtue?.eovEarned || b.virtue?.eov_earned || []).reduce(
    (n, x) => n + Math.max(0, numeric(x)),
    0,
  );
  const context = farmContext(b, items);
  const current =
    context.farms.find((f) => f.index === context.currentFarm) ??
    context.farms[0];
  const craftCountsMap = savedCraftCounts(b);
  const hasCraftStatus = Array.isArray(
    read(db, "artifactStatus", "artifact_status", null),
  );
  return {
    ...context,
    stonePool,
    stoneInventory,
    fuelTanks: savedFuelTanks(b),
    crafts: savedArtifactCrafting(b),
    craftCounts: Object.fromEntries(craftCountsMap),
    totalCrafts: hasCraftStatus
      ? [...craftCountsMap.values()].reduce((n, x) => n + x, 0)
      : null,
    totalMissions: completedMissionCount(db),
    craftingLevel:
      craftingExperienceLevel(
        read(b.artifacts, "craftingXp", "crafting_xp", null),
      )?.level ?? null,
    stoneCraftCounts: savedStoneCraftCounts(b),
    completion: completionProgress(b, items, stoneInventory),
    shipProgress: completionShipProgress(db),
    henliner: henlinerContext(b),
    shipFlights: savedShipFlights(
      db,
      read(b, "approxTime", "approx_time", 0),
      game,
    ),
    virtueEquipment: savedVirtueEquipment(db),
    te,
    virtue: b.virtue || null,
    ascensionShifts:
      Number.isSafeInteger(b.ascensionShifts) && b.ascensionShifts >= 0
        ? b.ascensionShifts
        : null,
    name: b.userName || b.user_name || "Your farm",
    items,
    pe: Number(game.eggsOfProphecy ?? game.eggs_of_prophecy ?? 0),
    se: Number(
      game.soulEggsD ??
        game.soul_eggs_d ??
        game.soulEggs ??
        game.soul_eggs ??
        0,
    ),
    slots: proPermit ? 4 : 2,
    boostSlots: proPermit ? 5 : 2,
    soulBase: 0.1 + 0.01 * level("soul_eggs"),
    prophecyBase: 0.05 + 0.01 * level("prophecy_bonus"),
    rcb: researchRCB(current, er),
    synced: Number(b.approxTime ?? b.approx_time ?? 0),
  };
}

export { specKey, normalize };
