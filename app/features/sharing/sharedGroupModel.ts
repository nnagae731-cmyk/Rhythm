import { canUseFamily, recordKey, type FamilyRecord, type FamilySnapshot, type RecordAddress } from './records';
import { familySettingsGroups, type FamilySettingsMember } from './familySettingsModel';
import { dateKey } from '../schedule/dateTimeUtils';

export type SharingGroupFilter = 'all' | 'personal' | { group: RecordAddress };
export type ScopedSharingMember = { group: RecordAddress; userId: string };
const groupColors = ['#F3A4C0', '#83B5F4', '#7DCEA8', '#B29FE8', '#F3BC76', '#F58B8B'] as const;
export const SHARING_MEMBERSHIP_LIMIT = 5;
export const FREE_SHARING_OWNED_LIMIT = 1;
export const PREMIUM_SHARING_OWNED_LIMIT = 5;

/** Policy for NEW memberships only; never deletes or revokes an existing one.
 * premium must come from the existing StoreKit subscription entitlement, not a
 * design purchase/reward. Native admission still needs its own verified check. */
export function sharingAdmissionDecision(snapshot: FamilySnapshot, entitlement: { resolved: boolean; premium: boolean }, existingGroup?: RecordAddress, operation: 'create' | 'join' = 'create') {
  if (existingGroup && snapshot.access.some(access => access.status === 'accepted' && recordKey(access.group) === recordKey(existingGroup))) return 'existing' as const;
  // A queued leave/stop must not free a slot before server acknowledgement.
  if (snapshot.admissionPending || snapshot.syncStates.some(state => state.record.recordName === 'group' && state.state !== 'synced')) return 'checking' as const;
  if (sharingMembershipCount(snapshot) >= SHARING_MEMBERSHIP_LIMIT) return 'limitReached' as const;
  // Joining is free and does not wait for StoreKit resolution.
  if (operation === 'join') return 'allowed' as const;
  if (sharingOwnedCount(snapshot) < FREE_SHARING_OWNED_LIMIT) return 'allowed' as const;
  if (!entitlement.resolved) return 'checking' as const;
  if (sharingOwnedCount(snapshot) < (entitlement.premium ? PREMIUM_SHARING_OWNED_LIMIT : FREE_SHARING_OWNED_LIMIT)) return 'allowed' as const;
  return entitlement.premium ? 'limitReached' as const : 'premiumRequired' as const;
}

/** A record name, group title or creatorId alone is never an authority boundary. */
export function sameSharingZone(a: RecordAddress, b: RecordAddress) {
  return a.scope === b.scope && a.ownerName === b.ownerName && a.zoneName === b.zoneName;
}
export function sharedRecordGroup(snapshot: FamilySnapshot, record: RecordAddress) {
  return familySettingsGroups(snapshot).find(group => sameSharingZone(group, record));
}
export function sharingGroupAccess(snapshot: FamilySnapshot, group: RecordAddress, writing = false) {
  if (!familySettingsGroups(snapshot).some(root => recordKey(root) === recordKey(group))) return undefined;
  return snapshot.access.find(access => recordKey(access.group) === recordKey(group) && canUseFamily(access, 0, writing));
}
/** Stable display colour for every root; no CloudKit field/preference write.
 * zoneName is stable in the owner's private and participant's shared database. */
export function sharingGroupColor(group: FamilyRecord) {
  let hash = 0;
  for (const char of group.zoneName) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return groupColors[hash % groupColors.length]!;
}
/** Display-only suffix for duplicate names; never used as an ID or permission. */
export function sharingGroupLabel(group: FamilyRecord, groups: FamilyRecord[]) {
  const name = String(group.fields.name);
  const duplicates = groups.filter(item => item.fields.name === group.fields.name).sort((a, b) => a.zoneName.localeCompare(b.zoneName) || recordKey(a).localeCompare(recordKey(b)));
  const index = duplicates.findIndex(item => recordKey(item) === recordKey(group));
  return duplicates.length > 1 && index >= 0 ? `${name}（${index + 1}）` : name;
}
export function sharingGroupSyncLabel(snapshot: FamilySnapshot, group: RecordAddress) {
  const states = snapshot.syncStates.filter(state => sameSharingZone(state.record, group));
  return states.some(state => state.state === 'failed') ? '同期失敗' : states.some(state => state.state === 'pending') ? '同期待ち' : '同期済み';
}
/** Membership is deduplicated by full CloudKit address, never by name or role.
 * The caller must refresh Native membership before an admission decision. */
export function sharingMembershipCount(snapshot: FamilySnapshot) {
  return new Set(snapshot.access.filter(access => access.status === 'accepted').map(access => recordKey(access.group))).size;
}
export function sharingOwnedCount(snapshot: FamilySnapshot) {
  return new Set(snapshot.access.filter(access => access.status === 'accepted' && access.role === 'owner' && access.group.scope === 'private').map(access => recordKey(access.group))).size;
}
export function scopedSharingMemberKey(member: ScopedSharingMember) {
  return JSON.stringify([recordKey(member.group), member.userId]);
}
export function sharingGroupMemberOptions(group: RecordAddress, members: FamilySettingsMember[]) {
  const seen = new Set<string>();
  return members.filter(member => {
    if (member.status !== 'accepted' || !member.id || seen.has(member.id)) return false;
    seen.add(member.id); return true;
  }).map(member => ({ ...member, key: scopedSharingMemberKey({ group, userId: member.id! }), group }));
}
/** Read model only. It cannot publish personal data or mutate a shared record. */
export function integratedSharingItems(snapshot: FamilySnapshot | undefined, filter: SharingGroupFilter = 'all', member?: ScopedSharingMember) {
  if (!snapshot || filter === 'personal') return [];
  const groups = familySettingsGroups(snapshot).filter(group => filter === 'all' || recordKey(group) === recordKey(filter.group));
  const seen = new Set<string>();
  return snapshot.records.filter(record => {
    if (!['SharedEvent', 'SharedTodo'].includes(record.type) || record.fields.isDeleted === 1 || !groups.some(group => sameSharingZone(record, group))) return false;
    if (member && (!sameSharingZone(record, member.group) || record.fields.creatorId !== member.userId)) return false;
    const key = recordKey(record);
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
}
/** No bucket migration: undated/overdue/today are eligible, future due dates are
 * not. Completed items remain available to the list/undo flow, not "Now". */
export function sharedTodoIsNow(record: FamilyRecord, now: Date) {
  if (record.type !== 'SharedTodo' || record.fields.isDeleted === 1 || record.fields.done !== 0) return false;
  if (record.fields.dueAt === undefined) return true;
  const due = record.fields.dueAt;
  return typeof due === 'number' && Number.isFinite(due) && due >= 0 && Number.isFinite(new Date(due).getTime()) && dateKey(new Date(due)) <= dateKey(now);
}
