// Display significance, separate from calculation and stored-value precision.
const MIN_RELATIVE_CHANGE = 0.0001; // 0.01%

function meaningfulChange(before, after) {
  if (!Number.isFinite(before) || !Number.isFinite(after) || before === after)
    return false;
  if (before === 0) return true;
  const difference = Math.abs(after - before);
  const rounding =
    Number.EPSILON * Math.max(Math.abs(before), Math.abs(after)) * 4;
  return difference + rounding >= Math.abs(before) * MIN_RELATIVE_CHANGE;
}

const meaningfulGain = (after, before) =>
  after > before && meaningfulChange(before, after);

// Whole eggs and other discrete milestones remain meaningful one at a time.
function progressChanged(key, before, after) {
  if (!Number.isFinite(before) || !Number.isFinite(after)) return false;
  if (["eb", "se", "ge", "completion"].includes(key)) {
    if (key === "completion" && Math.abs(after - before) < 0.05) return false;
    return meaningfulChange(before, after);
  }
  return before !== after;
}

export {
  MIN_RELATIVE_CHANGE,
  meaningfulChange,
  meaningfulGain,
  progressChanged,
};
