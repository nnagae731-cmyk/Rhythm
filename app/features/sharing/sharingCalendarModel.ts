import { dateKey } from '../schedule/dateTimeUtils';
import { formatJapaneseDateKey } from '../schedule/dateDisplay';
import { recordKey, type FamilyRecord, type FamilySnapshot, type RecordAddress } from './records';
import { familySettingsGroups, type FamilySettingsMember } from './familySettingsModel';

export type SharingMemberFilter = 'all' | 'self' | `member:${string}`;
export function acceptedSharingMembers(members: FamilySettingsMember[]) {
  const seen = new Set<string>();
  return members.filter(member => {
    if (member.status !== 'accepted' || !member.id || seen.has(member.id)) return false;
    seen.add(member.id); return true;
  });
}
export function sharingItems(snapshot: FamilySnapshot | undefined, group: RecordAddress | undefined) {
  if (!snapshot || !group) return [];
  if (!familySettingsGroups(snapshot).some(root => recordKey(root) === recordKey(group))) return [];
  const seen = new Set<string>();
  return snapshot.records.filter(record => {
    if (!['SharedEvent', 'SharedTodo'].includes(record.type) || record.fields.isDeleted === 1 || record.scope !== group.scope || record.ownerName !== group.ownerName || record.zoneName !== group.zoneName) return false;
    const key = recordKey(record); if (seen.has(key)) return false; seen.add(key); return true;
  });
}
export function matchesSharingMember(record: FamilyRecord, filter: SharingMemberFilter, userId: string) {
  return filter === 'all' || record.fields.creatorId === (filter === 'self' ? userId : filter.slice('member:'.length));
}
export function sharingItemOnDate(record: FamilyRecord, key: string, today: string) {
  const f = record.fields;
  if (record.type === 'SharedTodo') return typeof f.dueAt === 'number' ? dateKey(new Date(f.dueAt)) === key : key === today && f.done !== 1;
  if (record.type !== 'SharedEvent') return false;
  if (f.allDay === 1) return typeof f.startDate === 'string' && typeof f.endDateExclusive === 'string' && key >= f.startDate && key < f.endDateExclusive;
  if (typeof f.startAt !== 'number' || typeof f.endAt !== 'number') return false;
  const start = new Date(`${key}T00:00:00`), end = new Date(start);
  end.setDate(end.getDate() + 1);
  return f.startAt < end.getTime() && (f.endAt > f.startAt ? f.endAt > start.getTime() : f.startAt >= start.getTime());
}
export function sharingAuthor(record: FamilyRecord, snapshot: FamilySnapshot | undefined, members: FamilySettingsMember[]) {
  const id = String(record.fields.creatorId ?? '');
  const member = members.find(candidate => candidate.status === 'accepted' && (candidate.id === id || (candidate.isSelf && id === snapshot?.userId)));
  return { name: member?.displayName?.trim() || (id === snapshot?.userId ? '自分' : '名前未設定'), color: member?.color ?? undefined };
}
export function sharingItemTime(record: FamilyRecord) {
  const f = record.fields;
  const clock = (value: number) => new Date(value).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
  if (record.type === 'SharedTodo') return typeof f.dueAt === 'number' ? `期日 ${formatJapaneseDateKey(dateKey(new Date(f.dueAt)))} ${clock(f.dueAt)}` : '期日なし';
  return f.allDay === 1 ? '終日' : typeof f.startAt === 'number' && typeof f.endAt === 'number' ? `${clock(f.startAt)}〜${clock(f.endAt)}` : '';
}
