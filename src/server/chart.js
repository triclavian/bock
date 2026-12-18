import { ProgressData } from "../domain/progress-data.js";
export const CHART_VERSION = 2;
export function projectChart(snapshot) {
  return { ...ProgressData.fromSnapshot(snapshot), v: CHART_VERSION };
}
