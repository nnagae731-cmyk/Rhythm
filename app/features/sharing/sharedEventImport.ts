import { sha256 } from '@noble/hashes/sha256';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils';
import type { DeparturePlan } from '../../types';
import { dateKey, formatLiveTime } from '../schedule/dateTimeUtils';
import { recordKey, type FamilyRecord, type RecordAddress } from './records';

export type SharedImportRequest = { record: RecordAddress; group: RecordAddress; userId: string };
export function sharedImportedPlanId(record: RecordAddress) { return `shared-import:${bytesToHex(sha256(utf8ToBytes(recordKey(record))))}`; }
/** Independent one-way copy. No CloudKit edit link or personal notification settings. */
export function sharedEventToPersonalPlan(record: FamilyRecord): DeparturePlan {
  if (record.type !== 'SharedEvent' || record.fields.isDeleted === 1) throw Error('この共有予定は取り込めません。');
  const f = record.fields, allDay = f.allDay === 1;
  const start = !allDay ? new Date(Number(f.startAt)) : undefined;
  const end = !allDay ? new Date(Number(f.endAt)) : undefined;
  if (f.note !== undefined && (typeof f.note !== 'string' || f.note.length > 10000)) throw Error('メモを確認してください。');
  return { id: sharedImportedPlanId(record), title: String(f.title), destination: String(f.location ?? ''),
    ...(typeof f.note === 'string' ? { note: f.note } : {}),
    planMode: 'calendar_only', countdownEnabled: false, allDay,
    date: allDay ? String(f.startDate) : dateKey(start!), arrival: allDay ? '' : formatLiveTime(start!),
    endDate: allDay ? String(f.endDateExclusive) : dateKey(end!), endAt: allDay ? undefined : formatLiveTime(end!),
    preparationMinutes: 0, travelMinutes: 0, bufferMinutes: 0 };
}
