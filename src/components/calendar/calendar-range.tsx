"use client";

import { Fragment, useState, type ReactNode } from "react";
import { PencilRule } from "@/components/ui/sketch-accents";

type CalendarView = "agenda" | "grid";

type CalendarRenderContext = {
  dateKey: string;
  view: CalendarView;
};

type CalendarRangeProps<Item> = {
  id: string;
  items: readonly Item[];
  rangeStart: Date;
  rangeEnd: Date;
  timeZone: string;
  getItemDate: (item: Item) => Date;
  getItemKey: (item: Item) => string;
  renderItem: (item: Item, context: CalendarRenderContext) => ReactNode;
  emptyMonthLabel?: string;
  onSelectDate?: (dateKey: string) => void;
  drawnRules?: boolean;
};

type CalendarMonth<Item> = {
  key: string;
  label: string;
  year: number;
  month: number;
  days: Array<{ dateKey: string; day: number; items: Item[] }>;
};

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function zonedDateParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  return { year: value("year"), month: value("month"), day: value("day") };
}

function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function buildMonths<Item>({ items, rangeStart, rangeEnd, timeZone, getItemDate }: Pick<CalendarRangeProps<Item>, "items" | "rangeStart" | "rangeEnd" | "timeZone" | "getItemDate">) {
  const start = zonedDateParts(rangeStart, timeZone);
  const inclusiveEnd = new Date(Math.max(rangeStart.getTime(), rangeEnd.getTime() - 1));
  const end = zonedDateParts(inclusiveEnd, timeZone);
  const byDate = new Map<string, Item[]>();

  for (const item of items) {
    const itemDate = zonedDateParts(getItemDate(item), timeZone);
    const key = dateKey(itemDate.year, itemDate.month, itemDate.day);
    const dayItems = byDate.get(key);
    if (dayItems) dayItems.push(item);
    else byDate.set(key, [item]);
  }

  const months: CalendarMonth<Item>[] = [];
  let cursor = start.year * 12 + start.month - 1;
  const finalMonth = end.year * 12 + end.month - 1;
  while (cursor <= finalMonth) {
    const year = Math.floor(cursor / 12);
    const monthIndex = cursor % 12;
    const month = monthIndex + 1;
    const dayCount = new Date(Date.UTC(year, month, 0)).getUTCDate();
    months.push({
      key: `${year}-${String(month).padStart(2, "0")}`,
      label: new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, monthIndex, 1))),
      year,
      month,
      days: Array.from({ length: dayCount }, (_, index) => {
        const day = index + 1;
        const key = dateKey(year, month, day);
        return { dateKey: key, day, items: byDate.get(key) ?? [] };
      }),
    });
    cursor += 1;
  }
  return months;
}

export function CalendarRange<Item>({ id, items, rangeStart, rangeEnd, timeZone, getItemDate, getItemKey, renderItem, emptyMonthLabel = "No scheduled items", onSelectDate, drawnRules = false }: CalendarRangeProps<Item>) {
  const months = buildMonths({ items, rangeStart, rangeEnd, timeZone, getItemDate });
  const [visibleMonthIndex, setVisibleMonthIndex] = useState(0);
  const safeMonthIndex = Math.min(visibleMonthIndex, Math.max(months.length - 1, 0));
  const visibleMonths = months[safeMonthIndex] ? [months[safeMonthIndex]] : [];

  return <div>
    {months.length > 1 ? <><nav aria-label="Calendar month" className={`flex items-center justify-between pb-3 ${drawnRules ? "" : "border-b border-line"}`}>
      <button type="button" disabled={safeMonthIndex === 0} onClick={() => setVisibleMonthIndex((current) => Math.max(0, current - 1))} className="text-action text-sm text-muted enabled:hover:text-ink disabled:opacity-35">← Previous</button>
      <p className="text-sm text-brand">{months[safeMonthIndex]?.label}</p>
      <button type="button" disabled={safeMonthIndex === months.length - 1} onClick={() => setVisibleMonthIndex((current) => Math.min(months.length - 1, current + 1))} className="text-action text-sm text-muted enabled:hover:text-ink disabled:opacity-35">Next →</button>
    </nav>{drawnRules ? <PencilRule className="mb-5 h-3 w-full text-line" /> : <div className="mb-5" />}</> : null}
    <div>
    {visibleMonths.map((month) => {
      const firstWeekday = new Date(Date.UTC(month.year, month.month - 1, 1)).getUTCDay();
      const activeDays = month.days.filter((day) => day.items.length);
      return <section key={month.key} aria-labelledby={`${id}-${month.key}`} className="min-w-0">
        <h2 id={`${id}-${month.key}`} className={`pb-3 font-display text-3xl ${drawnRules ? "" : "border-b border-brand"}`}>{month.label}</h2>
        {drawnRules ? <PencilRule className="h-3 w-full text-brand" /> : null}

        <div className="sm:hidden">
          {activeDays.length ? <ol className={drawnRules ? "" : "divide-y divide-line"}>
            {activeDays.map((day, dayIndex) => <Fragment key={day.dateKey}><li className="grid grid-cols-[4.5rem_1fr] gap-4 py-4">
              <time dateTime={day.dateKey} className="text-sm text-muted">
                <span className="block text-xs">{WEEKDAYS[new Date(`${day.dateKey}T00:00:00Z`).getUTCDay()].slice(0, 3)}</span>
                <span className="mt-1 block font-display text-3xl text-ink">{day.day}</span>
                {onSelectDate ? <button type="button" onClick={() => onSelectDate(day.dateKey)} className="mt-2 text-[10px] text-brand">Add lesson</button> : null}
              </time>
              <div className="space-y-3">{day.items.map((item) => <div key={getItemKey(item)}>{renderItem(item, { dateKey: day.dateKey, view: "agenda" })}</div>)}</div>
            </li>{drawnRules && dayIndex < activeDays.length - 1 ? <PencilRule className="h-3 w-full text-line" /> : null}</Fragment>)}
          </ol> : <><p className="py-6 text-sm text-muted">{emptyMonthLabel}</p>{drawnRules ? <PencilRule className="h-3 w-full text-line" /> : null}</>}
        </div>

        <div className="hidden sm:block">
          <div className="grid grid-cols-7 border-b border-line" aria-hidden="true">
            {WEEKDAYS.map((weekday) => <div key={weekday} className="px-2 py-2 text-xs text-muted">{weekday.slice(0, 3)}</div>)}
          </div>
          <div className="grid grid-cols-7 border-l border-line">
            {Array.from({ length: firstWeekday }, (_, index) => <div key={`blank-${index}`} aria-hidden="true" className="min-h-28 border-r border-b border-line bg-surface/20" />)}
            {month.days.map((day) => <div key={day.dateKey} className="relative min-h-28 min-w-0 border-r border-b border-line p-2">
              {onSelectDate ? <button type="button" onClick={() => onSelectDate(day.dateKey)} aria-label={`Add a lesson on ${day.dateKey}`} className="absolute inset-0 z-0 text-left transition hover:bg-brand/5" /> : null}
              <time dateTime={day.dateKey} className="pointer-events-none relative z-[1] text-xs text-muted">{day.day}</time>
              <div className="relative z-[2] mt-2 space-y-2">{day.items.map((item) => <div key={getItemKey(item)}>{renderItem(item, { dateKey: day.dateKey, view: "grid" })}</div>)}</div>
            </div>)}
          </div>
        </div>
      </section>;
    })}
    </div>
  </div>;
}
