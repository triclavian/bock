// Both bars share a scale. Only the shorter one has a gap, so a surplus
// sits beside Expected and a shortfall sits beside Owned.
export function comparisonBars({ owned, mean, craft, distinct }) {
  const scale = Math.max(owned, mean);
  return {
    ownedWidth: scale ? owned / scale : 0,
    expectedWidth: scale ? mean / scale : 0,
    craftShare: mean && !distinct ? craft / mean : 0,
  };
}

// Leave space between adjacent labels even at the widest tick.
export function tickStride(bins, plotWidth, fontSize) {
  const digits = String(bins.at(-1).i).length;
  return Math.ceil(
    ((digits * 0.66 + 0.4) * fontSize * bins.length) / plotWidth,
  );
}
