import { dateKey } from './dateTimeUtils';

/** Calendar-only view models. Never normalize or write persisted dates here. */
export function monthCells(year: number, month: number) {
  const first = new Date(year, month, 1, 12);
  const count = Math.ceil((first.getDay() + new Date(year, month + 1, 0).getDate()) / 7) * 7;
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(year, month, 1 - first.getDay() + index, 12);
    return { key: dateKey(date), day: date.getDate(), inMonth: date.getMonth() === month, weekday: date.getDay() };
  });
}

export function externalEventOnDate(event: { startDate: string | Date; endDate: string | Date; allDay?: boolean }, key: string) {
  if (event.allDay) {
    // All-day calendar values are civil dates, not instants to shift into UTC.
    const start = typeof event.startDate === 'string' ? event.startDate.slice(0, 10) : dateKey(event.startDate);
    const end = typeof event.endDate === 'string' ? event.endDate.slice(0, 10) : dateKey(event.endDate);
    return key >= start && (end > start ? key < end : key === start);
  }
  const start = new Date(event.startDate).getTime(), end = new Date(event.endDate).getTime();
  const dayStart = new Date(`${key}T00:00:00`);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);
  return start < dayEnd.getTime() && (end > start ? end > dayStart.getTime() : start >= dayStart.getTime());
}

export function uniqueCalendarEvents<T extends { id: string; startDate: string | Date }>(events: T[]) {
  const seen = new Set<string>();
  return events.filter(event => {
    // A recurring calendar series may reuse its ID on different dates.
    const key = JSON.stringify([event.id, new Date(event.startDate).getTime()]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const MONTH_PERSONAL_DOT_LIMIT = 3;
