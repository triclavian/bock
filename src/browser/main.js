import "./app.js";
import { mountTooltipBounds } from "./tooltip-bounds.js";
import { mountTooltipHumor } from "../ui/tooltip-humor.js";
import { mountArtifactGlow } from "./artifact-glow.js";
mountArtifactGlow(document.defaultView);
mountTooltipHumor(document);
mountTooltipBounds(document);
