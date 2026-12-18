import { ProgressData } from "../domain/progress-data.js";

export function projectChart(snapshot) {
  const chart = ProgressData.fromSnapshot(snapshot);
  chart.v = 2; // Preserve the public response format.
  return chart;
}
