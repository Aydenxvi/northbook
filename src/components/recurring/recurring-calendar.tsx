"use client";

import { useMemo, useState } from "react";
import { formatCurrency } from "@/lib/money";
import type { ProjectedOccurrence } from "@/lib/recurring-preview";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CalendarDays, ChevronLeft, ChevronRight, ArrowDownLeft, ArrowUpRight } from "lucide-react";

/** Visual-only calendar: it cannot post or modify financial transactions. */
type CalendarOccurrence = ProjectedOccurrence & { calendarDay: string };

export function RecurringCalendar({ entries, today }: { entries: CalendarOccurrence[]; today: string }) {
  const [week, setWeek] = useState(0);
  const current = new Date(`${today}T12:00:00Z`);
  const dateOf = (offset: number) => {
    const d = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth(), current.getUTCDate() + offset));
    return d.toISOString().slice(0, 10);
  };
  const startWeekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const days = Array.from({ length: 7 }, (_, i) => dateOf(week * 7 + i - startWeekday));
  const eventsByDay = useMemo(() => {
    const map = new Map<string, ProjectedOccurrence[]>();
    for (const entry of entries) {
      const date = entry.calendarDay;
      map.set(date, [...(map.get(date) ?? []), entry]);
    }
    return map;
  }, [entries]);
  const [selected, setSelected] = useState(today);
  const selectedEntries = eventsByDay.get(selected) ?? [];
  return (
    <Card className="nb-calendar-panel overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2"><CalendarDays className="size-4 text-primary" /> Payment calendar</CardTitle>
          <p className="mt-2 text-xs text-muted-foreground">Preview only · schedules are never posted by this calendar</p>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => { setWeek((n) => Math.max(0, n - 1)); setSelected(dateOf(Math.max(0, week - 1) * 7 - startWeekday)); }} disabled={week === 0} className="nb-calendar-arrow" aria-label="Previous week"><ChevronLeft className="size-4" /></button>
          <button type="button" onClick={() => { setWeek((n) => Math.min(4, n + 1)); setSelected(dateOf(Math.min(4, week + 1) * 7 - startWeekday)); }} disabled={week === 4} className="nb-calendar-arrow" aria-label="Next week"><ChevronRight className="size-4" /></button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="nb-calendar-week" role="group" aria-label="Scheduled payments by day">
          {days.map((day) => {
            const events = eventsByDay.get(day) ?? [];
            const instant = new Date(`${day}T12:00:00Z`);
            return <button key={day} type="button" onClick={() => setSelected(day)} aria-pressed={selected === day} className={`nb-calendar-day${selected === day ? " is-selected" : ""}${day === today ? " is-today" : ""}`}>
              <span>{instant.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}</span>
              <strong>{instant.getUTCDate()}</strong>
              <i aria-label={`${events.length} scheduled entries`} className={events.length ? "has-events" : ""} />
            </button>;
          })}
        </div>
        <div className="nb-calendar-events" aria-live="polite">
          <p className="nb-calendar-date-title">{selected} <span>· {selectedEntries.length} scheduled</span></p>
          {selectedEntries.length ? selectedEntries.map((entry, index) => (
            <div key={`${entry.ruleId}-${new Date(entry.date).toISOString()}-${index}`} className="nb-calendar-entry" style={{ animationDelay: `${index * 40}ms` }}>
              <div className={`nb-calendar-event-icon ${entry.type === "INCOME" ? "is-income" : "is-expense"}`}>{entry.type === "INCOME" ? <ArrowUpRight className="size-4" /> : <ArrowDownLeft className="size-4" />}</div>
              <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{entry.label}</div><p className="text-xs text-muted-foreground">{entry.accountName}</p></div>
              <strong className={`shrink-0 text-xs tabular-nums ${entry.type === "INCOME" ? "text-success" : "text-destructive"}`}>{entry.type === "INCOME" ? "+" : "−"}{formatCurrency(entry.amount, entry.currency, { signDisplay: "never" })}</strong>
            </div>
          )) : <p className="py-5 text-sm text-muted-foreground">No upcoming scheduled entries on this day.</p>}
        </div>
      </CardContent>
    </Card>
  );
}
