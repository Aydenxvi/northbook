// Validated 8-slot categorical palette (dataviz skill reference palette).
// Fixed hue order is the CVD-safety mechanism — never cycle or reorder.
// Values are CSS custom properties defined per-theme in globals.css.
export const SERIES_COLORS = [
  "var(--color-series-1)",
  "var(--color-series-2)",
  "var(--color-series-3)",
  "var(--color-series-4)",
  "var(--color-series-5)",
  "var(--color-series-6)",
  "var(--color-series-7)",
  "var(--color-series-8)",
] as const;

/** Neutral bucket for an aggregated "Other" slice — not a categorical hue. */
export const SERIES_OTHER_COLOR = "var(--color-series-other)";

export function getSeriesColor(index: number): string {
  return SERIES_COLORS[index % SERIES_COLORS.length];
}
