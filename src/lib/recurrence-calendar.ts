import { addDays, addWeeks, addMonths, addYears, differenceInCalendarDays, differenceInCalendarMonths, differenceInCalendarYears } from "date-fns";

/** Preserve the original schedule day across short months and leap years. */
export function advanceByFrequency(date: Date, frequency: string, anchor = date): Date {
  switch (frequency) {
    case "DAILY": return addDays(date, 1);
    case "WEEKLY": return addWeeks(date, 1);
    case "YEARLY": {
      // Anchor to the original date, so leap-day schedules don't drift.
      let years = Math.max(1, differenceInCalendarYears(date, anchor) + 1);
      let next = addYears(anchor, years);
      if (next <= date) next = addYears(anchor, ++years);
      return next;
    }
    case "MONTHLY":
    default: {
      // Jan 31 -> Feb 28 -> Mar 31, not Mar 28.
      let months = Math.max(1, differenceInCalendarMonths(date, anchor) + 1);
      let next = addMonths(anchor, months);
      if (next <= date) next = addMonths(anchor, ++months);
      return next;
    }
  }
}


/**
 * First occurrence strictly after a posted date on the (possibly edited) schedule.
 * Uses the original anchor so Jan 31 -> Feb 28 -> Mar 31 remains stable.
 */
export function firstScheduledAfter(anchor: Date, posted: Date, frequency: string): Date {
  if (posted < anchor) return new Date(anchor);
  switch (frequency) {
    case "DAILY": return addDays(anchor, Math.max(0, differenceInCalendarDays(posted, anchor)) + 1);
    case "WEEKLY": return addWeeks(anchor, Math.floor(Math.max(0, differenceInCalendarDays(posted, anchor)) / 7) + 1);
    case "YEARLY": {
      let years = Math.max(0, differenceInCalendarYears(posted, anchor));
      let next = addYears(anchor, years);
      if (next <= posted) next = addYears(anchor, ++years);
      return next;
    }
    case "MONTHLY":
    default: {
      let months = Math.max(0, differenceInCalendarMonths(posted, anchor));
      let next = addMonths(anchor, months);
      if (next <= posted) next = addMonths(anchor, ++months);
      return next;
    }
  }
}
