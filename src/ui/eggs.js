import { CUSTOM_EGG } from "../domain/shared.js";
import { FARM_FACTS } from "../domain/farm.js";
import { assetUrl } from "./asset-url.js";

// Icon names follow wasmegg-carpet/egg lib/eggs.ts. Files are served locally.
const specialIcons = { 3: "medical2", 8: "crispr", 17: "vision" };
function eggIcon(egg, customEggId = "") {
  if (egg === CUSTOM_EGG) {
    const custom = FARM_FACTS.customEggs.find((e) => e.id === customEggId);
    return custom
      ? assetUrl("/assets/egg_" + custom.id.replaceAll(/[-_]/g, "") + ".png")
      : null;
  }
  const fact = FARM_FACTS.eggs.find((e) => e.id === egg);
  return fact
    ? assetUrl(
        "/assets/egg_" +
          (specialIcons[egg] || fact.enum.toLowerCase().replaceAll("_", "")) +
          ".png",
      )
    : null;
}

export { eggIcon };
