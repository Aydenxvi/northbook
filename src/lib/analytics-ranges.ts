import {
  startOfMonth,
  endOfMonth,
  startOfYear,
  subMonths,
  subYears,
} from "date-fns";

export const ANALYTICS_RANGES = ["3m", "6m", "12m", "ytd", "all"] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export const ANALYTICS_RANGE_LABELS: Record<AnalyticsRange, string> = {
  "3m": "3 months",
  "6m": "6 months",
  "12m": "12 months",
  ytd: "Year to date",
  all: "All time",
};

export function parseAnalyticsRange(value: string | undefined): AnalyticsRange {
  return (ANALYTICS_RANGES as readonly string[]).includes(value ?? "")
    ? (value as AnalyticsRange)
    : "6m";
}

export interface RangeBounds {
  start: Date;
  end: Date;
  /** Previous period of equal length, for comparison — null for "all time". */
  previous: { start: Date; end: Date } | null;
}

/**
 * Resolves a preset into concrete date bounds, plus the immediately
 * preceding period of the same length for a before/after comparison.
 * `earliestDate` anchors "all time" to the user's actual first transaction
 * rather than an arbitrary cutoff.
 */
export function resolveAnalyticsRange(
  range: AnalyticsRange,
  now: Date,
  earliestDate: Date | null
): RangeBounds {
  switch (range) {
    case "3m":
    case "6m":
    case "12m": {
      const months = range === "3m" ? 3 : range === "6m" ? 6 : 12;
      const start = startOfMonth(subMonths(now, months - 1));
      return {
        start,
        end: now,
        previous: {
          start: subMonths(start, months),
          end: subMonths(now, months),
        },
      };
    }
    case "ytd": {
      const start = startOfYear(now);
      return {
        start,
        end: now,
        previous: { start: subYears(start, 1), end: subYears(now, 1) },
      };
    }
    case "all": {
      const start = earliestDate ? startOfMonth(earliestDate) : startOfMonth(now);
      return { start, end: now, previous: null };
    }
  }
}

/** Month buckets (inclusive) spanning [start, end], each starting at month start. */
export function monthBucketsBetween(start: Date, end: Date): Date[] {
  const buckets: Date[] = [];
  let cursor = startOfMonth(start);
  const last = startOfMonth(end);
  while (cursor <= last) {
    buckets.push(cursor);
    cursor = startOfMonth(subMonths(cursor, -1));
  }
  return buckets;
}

export { endOfMonth };
