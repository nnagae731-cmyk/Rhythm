import { canUseFamily, recordKey, type FamilySnapshot, type FamilyRecord, type FamilyMember, type RecordAddress } from './records';

export type FamilySettingsMember = FamilyMember & { isSelf: boolean };

/** Presentation only. CKShare may represent the private DB owner with an alias
 * instead of snapshot.userId. A verified private-owner role can identify that
 * unique owner row, but must never grant permissions or rewrite record IDs. */
export function familySettingsMembers(snapshot: FamilySnapshot, group: RecordAddress, members: FamilyMember[]): FamilySettingsMember[] {
  const access = snapshot.access.find(item => recordKey(item.group) === recordKey(group));
  const usable = Boolean(access && canUseFamily(access, 0));
  const ownerRowIsSelf = usable && group.scope === 'private' && access?.role === 'owner' && members.filter(member => member.role === 'owner' && member.status === 'accepted').length === 1;
  const profile = snapshot.records.find(record => record.type === 'FamilyMember' && record.fields.isDeleted !== 1 &&
    record.scope === group.scope && record.ownerName === group.ownerName && record.zoneName === group.zoneName && record.fields.userId === snapshot.userId);
  return members.map(member => {
    const isSelf = usable && member.status === 'accepted' && (member.id === snapshot.userId || (ownerRowIsSelf && member.role === 'owner'));
    return { ...member, isSelf,
      displayName: isSelf && profile && typeof profile.fields.displayName === 'string' ? profile.fields.displayName : member.displayName,
      color: isSelf && profile && typeof profile.fields.color === 'string' && /^#[0-9a-f]{6}$/i.test(profile.fields.color) ? profile.fields.color : member.color };
  });
}

/** Only verified, accepted roots may become a UI group. Never infer membership
 * from a profile record or an invitation being sent. */
export function familySettingsGroups(snapshot: FamilySnapshot): FamilyRecord[] {
  return snapshot.records.filter(record => record.type === 'FamilyGroup' && record.fields.isDeleted !== 1 &&
    snapshot.access.some(access => recordKey(access.group) === recordKey(record) && canUseFamily(access, Date.now())));
}

export function familySettingsSyncLabel(snapshot: FamilySnapshot) {
  if (snapshot.syncStates.some(state => state.state === 'failed')) return '同期失敗';
  if (snapshot.pendingCount > 0 || snapshot.syncStates.some(state => state.state === 'pending')) return '同期待ち';
  return '同期済み';
}

export function familyMemberStatusLabel(status: string) {
  return status === 'accepted' ? '参加済み' : status === 'pending' ? '招待中' : status === 'removed' ? '退出済み' : '確認中';
}
