import { displayNumber } from "./display.js";
import { duration } from "./duration.js";
import versions from "../../build/asset-versions.js";
import { BOOST_MAP } from "../domain/boosts.js";
import { FARM_FACTS } from "../domain/farm.js";
import boosts from "../data/growth-boost-facts.json" with { type: "json" };
import { assetUrl } from "../ui/asset-url.js";
const rewards = [
  "",
  "Bocks",
  "Golden Eggs",
  "Soul Eggs",
  "Prophecy Eggs",
  "Epic Research",
  "Piggy fill",
  "Piggy multiplier",
  "Piggy levels",
  "Boost",
  "Boost tokens",
  "Artifact",
  "artifacts in case",
  "Chickens",
  "Shell tickets",
  "Virtue gems",
];
export const words = (s) =>
  s
    ?.replaceAll("_", " ")
    .replaceAll("-", " ")
    .replace(/^afx /, "")
    .replace(/^./, (c) => c.toUpperCase());

const aliases = new Map(
  Object.entries({
    epic_internal_incubators: "epic_internal_hatchery",
    cheaper_research: "lab_upgrade",
    int_hatch_sharing: "internal_hatchery_sharing",
    int_hatch_calm: "internal_hatchery_calm",
    soul_eggs: "soul_food",
    afx_mission_time: "afx_mission_duration",
  }),
);
const names = new Map(
  Object.entries({
    afx_mission_time: "FTL Drive Upgrades",
    afx_mission_capacity: "Zero-G Quantum Containment",
    epic_egg_laying: "Epic Comfy Nests",
  }),
);
export function reward(g) {
  const boost =
    Object.hasOwn(FARM_FACTS.boosts, g.rewardSubType) &&
    FARM_FACTS.boosts[g.rewardSubType];
  if (boost)
    return `${g.rewardAmount != null ? g.rewardAmount + " × " : ""}${boost.value}× ${boost.type === "prism" ? "Tachyon Prism" : "Boost Beacon"} · ${duration(boosts.seconds[g.rewardSubType])}`;
  const id = g.rewardSubType;
  if (id && g.rewardType === 9 && BOOST_MAP.has(id))
    return (
      (g.rewardAmount != null ? g.rewardAmount + " × " : "") +
      BOOST_MAP.get(id).name
    );
  if (id && [5, 9].includes(g.rewardType))
    return (
      (g.rewardAmount != null ? g.rewardAmount + " × " : "") +
      (names.get(id) || words(aliases.get(id) || id))
    );
  const kind =
    (g.rewardType === 4 && g.rewardAmount === 1
      ? "Prophecy Egg"
      : rewards[g.rewardType]) ||
    (g.rewardType != null ? "Reward " + g.rewardType : "");
  const subtype =
    g.rewardSubType &&
    g.rewardSubType !== "subtype" &&
    !/^\d+$/.test(g.rewardSubType)
      ? words(g.rewardSubType)
      : "";
  return (
    [
      g.rewardAmount != null ? displayNumber(g.rewardAmount) : "",
      kind,
      subtype && "· " + subtype,
    ]
      .filter(Boolean)
      .join(" ") || "—"
  );
}
export function rewardIcon(g) {
  const id = g.rewardSubType || "";
  const icon = {
    1: "b_icon_money_printer",
    2: "icon_golden_egg",
    3: "egg_soul",
    4: "egg_of_prophecy",
    5: "r_icon_" + (aliases.get(id) || id),
    6: "icon_piggy_golden_egg",
    7: "icon_piggy_multiply",
    8: "icon_piggy_level_up",
    9: "b_icon_" + id.replace(/_v2$/, ""),
    10: "b_icon_token",
    11: "icon_afx_chest_3",
    12: "icon_afx_chest_3",
    13: "r_icon_hold_to_hatch",
    14: "icon_shell_script_colored",
    15: "egg_truth",
  }[g.rewardType];
  const file = icon + ".webp";
  return Object.hasOwn(versions, file)
    ? `<img width="32" height="32" alt="" src="${assetUrl("/assets/" + file)}">`
    : '<span class="unknown-reward" aria-hidden="true">?</span>';
}
