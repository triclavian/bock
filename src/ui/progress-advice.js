import { RARITIES } from "../domain/catalog.js";
import { farmStats, read, FARM_FACTS } from "../domain/farm.js";
import { COMPLETION_FACTS, shipStarProgress } from "../domain/completion.js";
import { TANK_CAPACITIES } from "../domain/fuel-tank.js";
import { POV_FACTS, isPov, pendingTruthEggs } from "../domain/pov.js";
import { earningsBonus } from "../domain/shared.js";
import { displayNumber } from "./display.js";

const number = (value) =>
  Number.isFinite(value) ? displayNumber(value) : "unknown";
const artifactLabel = (item) =>
  `T${item.tier} ${RARITIES[item.rarity]} ${item.family}` +
  (item.stones.length
    ? " with " +
      item.stones.map((stone) => `T${stone.tier} ${stone.family}`).join(", ")
    : "");

export function progressAdvice(profile, snapshots) {
  const latest = snapshots.at(-1);
  const sample = profile.demo ? latest : null;
  const savedTruthEggs = read(profile.virtue, "eovEarned", "eov_earned", null);
  const truthEggs = sample?.te ?? savedTruthEggs;
  const delivered = read(
    profile.virtue,
    "eggsDelivered",
    "eggs_delivered",
    null,
  );
  const locked = sample?.teTotal ?? profile.te;
  const lines = [
    "I play Egg, Inc. Based on this save, what should I focus on next?",
    "Give me three priorities with tradeoffs. Say what I can do now and what can wait. Ask about any missing details that would change your advice.",
    "",
    profile.demo ? "Sample profile" : "Current save",
    `Soul Eggs (SE): ${number(sample?.se ?? profile.se)} | Prophecy Eggs (PE): ${number(sample?.pe ?? profile.pe)} | Truth Eggs (TE): ${number(locked)}`,
    `Base earnings bonus: ${number(sample?.eb ?? earningsBonus(profile))}% | Golden Eggs: ${number(sample?.ge ?? profile.gold)} | Prestiges: ${number(sample?.prestiges ?? profile.prestiges)}`,
    `Permit: ${profile.slots === 4 ? "Pro Permit" : "Standard Permit (free)"} | Artifact slots: ${profile.slots} | Hyperloop unlocked: ${profile.hyperloop ? "yes" : "no"}`,
  ];
  lines.push(`Crafting level: ${profile.craftingLevel ?? "unknown"}`);
  const tank = profile.fuelTanks?.normal;
  const tankLevel = TANK_CAPACITIES.indexOf(tank?.capacity);
  lines.push(
    tankLevel < 0
      ? "Fuel tank level: unknown"
      : `Fuel tank upgrade level: ${tankLevel}${tankLevel === 0 ? " (base)" : ""} | Capacity: ${number(tank.capacity)} eggs`,
  );
  if (tank?.fuels.length)
    lines.push(
      "Stored fuel: " +
        tank.fuels
          .map((fuel) => `${fuel.name} ${number(fuel.amount)}`)
          .join(", "),
    );

  const ships = profile.shipProgress?.length
    ? profile.shipProgress.flatMap((entry) => {
        const ship = COMPLETION_FACTS.ships.find(
          (fact) => fact.id === Number(entry.ship) || fact.enum === entry.ship,
        );
        return ship ? [[ship.name, shipStarProgress(ship, entry).stars]] : [];
      })
    : Object.entries(latest?.ships || {});
  lines.push(
    "",
    "Ships",
    ...COMPLETION_FACTS.ships.map(({ name }) => {
      const stars = ships.find(([ship]) => ship === name)?.[1];
      return `- ${name}: ${stars == null ? "no saved progress" : stars + (stars === 1 ? " star" : " stars")}`;
    }),
  );

  const research = new Map(
    (profile.epic || []).map((entry) => [entry.id, entry.level]),
  );
  lines.push(
    "",
    "Epic Research",
    ...COMPLETION_FACTS.epic.map(
      ({ id, name, max }) => `- ${name}: ${research.get(id) ?? 0}/${max}`,
    ),
  );

  const trophies = profile.completion?.trophyLevels;
  const trophyNames = [
    "None",
    "Bronze",
    "Silver",
    "Gold",
    "Platinum",
    "Diamond",
  ];
  lines.push("", "Trophies");
  if (trophies) {
    for (const egg of FARM_FACTS.eggs.filter(({ id }) => id >= 1 && id <= 19))
      lines.push(
        `- ${egg.name}: ${trophyNames[trophies[egg.id - 1]] ?? "unknown"}`,
      );
  } else lines.push("Trophy data unavailable.");

  const colleggtibles = profile.completion?.colleggtibleTiers;
  lines.push("", "Colleggtibles");
  if (colleggtibles) {
    for (const { name, tier } of colleggtibles)
      lines.push(`- ${name}: ${tier == null ? "unknown" : `tier ${tier}/4`}`);
  } else lines.push("Colleggtible data unavailable.");

  const farm = profile.farms?.find(
    (entry) => entry.index === profile.currentFarm,
  );
  const stats = farmStats(farm, profile);
  const farmLines = [];
  if (stats) {
    farmLines.push(
      "",
      `Current farm: ${farm.type === 3 ? "Contract" : farm.name} · ${farm.eggName}`,
    );
    farmLines.push(
      `Chickens: ${number(stats.population)} / ${number(stats.capacity)} capacity`,
    );
    farmLines.push(
      `Eggs per hour: ${number(stats.laying * 60)} laid, ${number(stats.shipping * 60)} shipping capacity, ${number(stats.delivery * 60)} delivered`,
    );
    if (farm.equipmentKnown)
      farmLines.push(
        "Equipped: " + (stats.equipped.map(artifactLabel).join("; ") || "none"),
      );
  }

  const best = new Map();
  const ranked = [...(profile.items || [])].sort(
    (a, b) =>
      b.tier - a.tier ||
      b.rarity - a.rarity ||
      b.stones.length - a.stones.length,
  );
  for (const item of ranked) {
    const key = `${item.domain || "normal"}:${item.family}`;
    if (!best.has(key)) best.set(key, item);
  }
  function appendArtifacts(domain, title) {
    const items = [...best.values()].filter(
      (item) => (item.domain || "normal") === domain,
    );
    if (items.length)
      lines.push(
        "",
        `${title} (one representative per family${items.length > 22 ? ", top 22 shown" : ""}):`,
        ...items.slice(0, 22).map((item) => "- " + artifactLabel(item)),
      );
  }

  if (!isPov(farm)) lines.push(...farmLines);
  appendArtifacts("normal", "Home artifacts");
  lines.push("", "Path of Virtue");
  const shifts = read(
    profile.virtue,
    "shiftCount",
    "shift_count",
    latest?.povShifts ?? null,
  );
  if (Number.isFinite(shifts)) lines.push(`Shifts: ${number(shifts)}`);
  if (Array.isArray(truthEggs) && truthEggs.length)
    lines.push(
      "Locked TE by virtue: " +
        POV_FACTS.eggs
          .map((egg, index) => `${egg.name} ${number(truthEggs[index])}`)
          .join(", "),
    );
  if (
    !sample &&
    Array.isArray(delivered) &&
    Array.isArray(savedTruthEggs) &&
    POV_FACTS.eggs.every(
      (_, i) =>
        Number.isFinite(delivered[i]) && Number.isFinite(savedTruthEggs[i]),
    )
  ) {
    const pending = POV_FACTS.eggs.reduce(
      (total, _, i) =>
        total + pendingTruthEggs(delivered[i], savedTruthEggs[i]),
      0,
    );
    lines.push(`TE to claim on PoV prestige: ${number(pending)}`);
  }
  if (isPov(farm)) lines.push(...farmLines);
  const virtueTank = profile.fuelTanks?.virtue;
  if (virtueTank?.fuels.length)
    lines.push(
      "Virtue fuel: " +
        virtueTank.fuels
          .map((fuel) => `${fuel.name} ${number(fuel.amount)}`)
          .join(", "),
    );
  appendArtifacts("virtue", "Virtue artifacts");
  return lines.join("\n");
}
