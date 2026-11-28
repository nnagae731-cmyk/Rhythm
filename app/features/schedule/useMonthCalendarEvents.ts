import { useEffect, useState } from 'react';
import * as Calendar from 'expo-calendar';
import { monthCells, uniqueCalendarEvents } from './monthCalendar';

/** Read-only month cache, enabled only after the existing permission/load flow.
 * Does not change the existing 30-day import list or request permissions. */
export function useMonthCalendarEvents(enabled: boolean, calendarIds: string[], year: number, month: number) {
  const ids = JSON.stringify(calendarIds);
  const [result, setResult] = useState<{ key: string; events: Calendar.Event[]; error: boolean }>();
  const key = JSON.stringify([ids, year, month]);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const cells = monthCells(year, month);
    const start = new Date(`${cells[0]!.key}T00:00:00`);
    const end = new Date(`${cells[cells.length - 1]!.key}T00:00:00`);
    end.setDate(end.getDate() + 1);
    const selected: string[] = JSON.parse(ids);
    void (selected.length ? Calendar.getEventsAsync(selected, start, end) : Promise.resolve([])).then(events => {
      if (active) setResult({ key, events: uniqueCalendarEvents(events), error: false });
    }).catch(() => {
      if (active) setResult({ key, events: [], error: true });
    });
    return () => { active = false; };
  }, [enabled, ids, year, month, key]);
  return { events: enabled && result?.key === key ? result.events : [], loading: enabled && result?.key !== key, error: enabled && result?.key === key && result.error };
}
