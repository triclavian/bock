export function duration(seconds) {
  if (!Number.isFinite(seconds)) return null;
  const n = Math.round(Math.abs(seconds));
  if (!n) return "0s";
  return (
    (seconds < 0 ? "−" : "") +
    [
      [Math.floor(n / 86400), "d"],
      [Math.floor(n / 3600) % 24, "h"],
      [Math.floor(n / 60) % 60, "m"],
      [n % 60, "s"],
    ]
      .filter(([x]) => x)
      .map(([x, u]) => x + u)
      .join(" ")
  );
}
