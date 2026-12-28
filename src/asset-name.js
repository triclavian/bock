import ASSET_VERSIONS from "../build/asset-versions.js";

// Catalog data and older pages still refer to the original PNG filenames.
export function assetName(name) {
  if (name.endsWith(".png")) {
    const webp = name.slice(0, -4) + ".webp";
    if (Object.hasOwn(ASSET_VERSIONS, webp)) return webp;
  }
  return name;
}
