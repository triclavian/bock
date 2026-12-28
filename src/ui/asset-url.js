import { assetName } from "../asset-name.js";
import ASSET_VERSIONS from "../../build/asset-versions.js";

// Keep an image's URL stable until its actual bytes change.
export function assetUrl(path) {
  const name = path?.startsWith("/assets/") ? assetName(path.slice(8)) : null;
  const version =
    name && Object.hasOwn(ASSET_VERSIONS, name) ? ASSET_VERSIONS[name] : null;
  return version ? `/assets/${name}?v=${version}` : path;
}
