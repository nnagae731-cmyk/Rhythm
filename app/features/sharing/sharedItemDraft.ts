import type { DeparturePlan } from '../../types';
import { dateKey, formatLiveTime } from '../schedule/dateTimeUtils';
import { isCalendarDate, validateEvent, validateTodo, type FamilyRecord, type SharedEventInput } from './records';

export function shiftSharedDate(key: string, days: number) {
  if (!isCalendarDate(key)) throw Error('日付を確認してください。');
  const date = new Date(`${key}T00:00:00Z`); date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
export function sharedEventPlan(record?: FamilyRecord, now = new Date()): DeparturePlan {
  const f = record?.fields;
  const start = typeof f?.startAt === 'number' ? new Date(f.startAt) : now;
  const end = typeof f?.endAt === 'number' ? new Date(f.endAt) : new Date(start.getTime() + 3600000);
  return { id: record?.recordName, title: String(f?.title ?? ''), destination: String(f?.location ?? ''),
    planMode: 'calendar_only', countdownEnabled: false, allDay: f?.allDay === 1,
    date: f?.allDay === 1 ? String(f.startDate) : dateKey(start),
    endDate: f?.allDay === 1 ? shiftSharedDate(String(f.endDateExclusive), -1) : dateKey(end),
    arrival: formatLiveTime(start), endAt: formatLiveTime(end), preparationMinutes: 0, travelMinutes: 0, bufferMinutes: 0 };
}
function localInstant(day: string, clock: string) {
  if (!isCalendarDate(day) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)) throw Error('日付と時刻を確認してください。');
  const value = new Date(`${day}T${clock}:00`);
  // Reject daylight-saving gaps rather than silently moving the selected time.
  if (!Number.isFinite(value.getTime()) || dateKey(value) !== day || formatLiveTime(value) !== clock) throw Error('この日時は利用できません。');
  return value.getTime();
}
export function sharedEventInput(plan: DeparturePlan, note: string, original?: FamilyRecord): SharedEventInput {
  const common = { ...(original ? { id: original.recordName } : {}), title: plan.title, location: plan.destination ?? '', note };
  if (plan.allDay) return validateEvent({ ...common, allDay: true, startDate: plan.date, endDateExclusive: shiftSharedDate(plan.endDate || plan.date, 1) });
  let startAt = localInstant(plan.date, plan.arrival), endAt = localInstant(plan.endDate || plan.date, plan.endAt || plan.arrival);
  const old = original?.fields;
  const originalPlan = original && old?.allDay !== 1 ? sharedEventPlan(original) : undefined;
  const unchangedStart = originalPlan?.date === plan.date && originalPlan.arrival === plan.arrival;
  const unchangedEnd = originalPlan?.endDate === (plan.endDate || plan.date) && originalPlan.endAt === (plan.endAt || plan.arrival);
  if (unchangedStart) startAt = Number(old!.startAt);
  if (unchangedEnd) endAt = Number(old!.endAt);
  const timeZoneID = unchangedStart && unchangedEnd ? String(old!.timeZoneID) : Intl.DateTimeFormat().resolvedOptions().timeZone;
  return validateEvent({ ...common, allDay: false, startAt, endAt, timeZoneID });
}
export function sharedTodoInput(title: string, dueDate: string, dueTime: string, original?: FamilyRecord) {
  if (!dueDate && dueTime) throw Error('期日の日付も入力してください。');
  let dueAt = dueDate ? localInstant(dueDate, dueTime || '23:59') : undefined;
  const previous = original?.fields.dueAt;
  if (typeof previous === 'number' && dateKey(new Date(previous)) === dueDate && formatLiveTime(new Date(previous)) === (dueTime || '23:59')) dueAt = previous;
  return validateTodo({ ...(original ? { id: original.recordName } : {}), title, done: original?.fields.done === 1, ...(dueAt === undefined ? {} : { dueAt }) });
}
export function unchangedSharedItem(original: FamilyRecord, latest?: FamilyRecord) {
  return Boolean(latest && latest.fields.isDeleted !== 1 && latest.type === original.type &&
    latest.scope === original.scope && latest.ownerName === original.ownerName && latest.zoneName === original.zoneName && latest.recordName === original.recordName &&
    JSON.stringify(Object.entries(latest.fields).sort()) === JSON.stringify(Object.entries(original.fields).sort()));
}
