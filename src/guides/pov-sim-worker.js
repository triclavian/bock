import { povPaths } from "./content/pov-paths.js";
import {
  DEFAULT_PERSONAL_TRIALS,
  PLAYSTYLES,
  simulatePersonalPath,
} from "../domain/pov-sim.js";

self.onmessage = (event) => {
  const { requestId, farm, playstyle, seedBase, dayOfWeek, trials } =
    event.data || {};
  const idx = Math.max(0, PLAYSTYLES.indexOf(playstyle));
  const template = povPaths[idx] || povPaths[0];
  try {
    const result = simulatePersonalPath(template, idx, farm, {
      seedBase,
      dayOfWeek,
      trials: trials || DEFAULT_PERSONAL_TRIALS,
      onProgress(completed, total) {
        self.postMessage({ type: "progress", requestId, completed, total });
      },
    });
    self.postMessage({ type: "result", requestId, result });
  } catch (error) {
    self.postMessage({
      type: "error",
      requestId,
      message: error?.message || "Could not simulate your path.",
    });
  }
};
