const React = require('react');
const { render, fireEvent, cleanup } = require('@testing-library/react-native');
const { SharingHelp } = require('../features/sharing/SharingHelp');
const { recordKey } = require('../features/sharing/records');
const { sharedImportedPlanId, sharedEventToPersonalPlan } = require('../features/sharing/sharedEventImport');
const { sameSharingZone, sharingGroupAccess, sharingGroupColor, sharingGroupSyncLabel, sharingMembershipCount, sharingOwnedCount, sharingAdmissionDecision, scopedSharingMemberKey, sharingGroupMemberOptions, integratedSharingItems, sharedTodoIsNow } = require('../features/sharing/sharedGroupModel');
const root = (zoneName, scope = 'private', ownerName = 'owner') => ({ scope, ownerName, zoneName, recordName: 'group', type: 'FamilyGroup', fields: { name: '同名グループ', isDeleted: 0 } });
const a = root('rhythm-family-a'), b = root('rhythm-family-b', 'shared', 'other');
const access = (group, permission = 'readWrite') => ({ group, role: group.scope === 'private' ? 'owner' : 'participant', status: 'accepted', permission, verified: true, checkedAt: 1 });
const item = (group, extra = {}) => ({ ...group, recordName: 'same-id', type: 'SharedTodo', fields: { title: '同名', creatorId: 'same-user', done: 0, isDeleted: 0 }, ...extra });
const make = (extra = {}) => ({ userId: 'me', records: [a, b, item(a), item(b)], access: [access(a), access(b, 'readOnly')], pendingCount: 0, syncStates: [], ...extra });
afterEach(cleanup);

test('グループ名やrecordNameが同じでもscope・owner・zoneで別物として扱う', () => {
  expect(sameSharingZone(a, b)).toBe(false);
  expect(sameSharingZone(a, { ...a, scope: 'shared' })).toBe(false);
  expect(sameSharingZone(a, { ...a, ownerName: 'other' })).toBe(false);
  expect(integratedSharingItems(make())).toHaveLength(2);
  expect(integratedSharingItems(make(), { group: b })).toEqual([item(b)]);
  expect(integratedSharingItems(make(), 'personal')).toEqual([]);
});
test('Aのowner権限をBの閲覧専用権限へ流用しない', () => {
  expect(sharingGroupAccess(make(), a, true)?.role).toBe('owner');
  expect(sharingGroupAccess(make(), b, true)).toBeUndefined();
  expect(sharingGroupAccess(make(), b)?.permission).toBe('readOnly');
});
test.each(['left', 'revoked', 'stopped'])('%sのグループ・レコードは統合一覧に出さない', status => {
  const snapshot = make({ access: [access(a), { ...access(b), status }] });
  expect(integratedSharingItems(snapshot)).toEqual([item(a)]);
  expect(sharingGroupAccess(snapshot, b)).toBeUndefined();
});
test('未検証権限・削除済み・孤立レコードは統合表示しない', () => {
  expect(integratedSharingItems(make({ access: [{ ...access(a), verified: false }] }))).toEqual([]);
  expect(integratedSharingItems(make({ records: [a, { ...item(a), fields: { ...item(a).fields, isDeleted: 1 } }, item(b)] }))).toEqual([]);
});
test('重複したレコードは全CloudKitアドレス単位で一度だけ表示する', () => {
  expect(integratedSharingItems(make({ records: [a, b, item(a), item(a), item(b)] }))).toHaveLength(2);
});
test('同名・同一IDメンバーもグループ別に識別し、招待中を除く', () => {
  expect(scopedSharingMemberKey({ group: a, userId: 'same-user' })).not.toBe(scopedSharingMemberKey({ group: b, userId: 'same-user' }));
  const accepted = { id: 'same-user', status: 'accepted', displayName: '同名', isSelf: false };
  expect(sharingGroupMemberOptions(a, [accepted, accepted, { ...accepted, id: 'pending', status: 'pending' }, { ...accepted, id: null }])).toHaveLength(1);
  expect(integratedSharingItems(make(), 'all', { group: b, userId: 'same-user' })).toEqual([item(b)]);
});
test('同期失敗・待ちは別グループへ波及表示しない', () => {
  const snapshot = make({ pendingCount: 2, syncStates: [{ record: item(a), state: 'failed' }, { record: item(b), state: 'pending' }] });
  expect(sharingGroupSyncLabel(snapshot, a)).toBe('同期失敗');
  expect(sharingGroupSyncLabel(snapshot, b)).toBe('同期待ち');
  expect(sharingGroupSyncLabel(make(), b)).toBe('同期済み');
});
test('旧グループ色のfallbackは所有・参加端末で同じ、メンバーカラーとは独立', () => {
  expect(sharingGroupColor(a)).toBe(sharingGroupColor({ ...a, scope: 'shared', ownerName: 'another-alias' }));
  expect(sharingGroupColor({ ...a, fields: { ...a.fields, groupColor: '#83B5F4', color: '#000000' } })).toBe(sharingGroupColor(a));
  expect(sharingGroupColor({ ...a, fields: { ...a.fields, groupColor: 'invalid' } })).toMatch(/^#[0-9A-F]{6}$/);
});
test('所属数はowner・閲覧専用も合算し、再受信と招待のみは重複計上しない', () => {
  expect(sharingMembershipCount(make({ access: [access(a), access(a), access(b, 'readOnly'), { ...access(root('pending')), status: 'pending' }] }))).toBe(2);
});
test('新仕様：Free所有1・Premium所有5、全員所属5。参加にPremiumは不要', () => {
  const empty = make({ records: [], access: [] });
  expect(sharingAdmissionDecision(empty, { resolved: false, premium: true })).toBe('allowed'); // 最初の所有はFree枠で作成できる
  expect(sharingAdmissionDecision(empty, { resolved: true, premium: false })).toBe('allowed');
  expect(sharingAdmissionDecision(make({ access: [access(a)] }), { resolved: true, premium: false })).toBe('premiumRequired');
  expect(sharingAdmissionDecision(make(), { resolved: true, premium: true })).toBe('allowed');
  expect(sharingAdmissionDecision(make(), { resolved: false, premium: false }, undefined, 'join')).toBe('allowed');
  expect(sharingOwnedCount(make())).toBe(1);
  expect(sharingAdmissionDecision(make({ access: [access(b)] }), { resolved: true, premium: false })).toBe('allowed');
  const full = make({ access: Array.from({ length: 5 }, (_, i) => access(root(`rhythm-family-${i}`))) });
  expect(sharingAdmissionDecision(full, { resolved: true, premium: true })).toBe('limitReached');
  expect(sharingAdmissionDecision(full, { resolved: true, premium: false }, full.access[0].group)).toBe('existing');
  expect(sharingAdmissionDecision(full, { resolved: false, premium: false }, undefined, 'join')).toBe('limitReached');
});
test('退出・停止の同期待ちは空き枠として先行利用しない', () => {
  expect(sharingAdmissionDecision(make({ access: [], syncStates: [{ record: a, state: 'pending' }] }), { resolved: true, premium: true })).toBe('checking');
});
test('別グループの同名・同日時取り込みは独立IDでメモも独立コピー', () => {
  const fields = { title: '同名', note: '原本メモ', allDay: 1, startDate: '2026-11-29', endDateExclusive: '2026-11-30' };
  const first = item(a, { type: 'SharedEvent', fields: { ...fields } }), second = item(b, { type: 'SharedEvent', fields: { ...fields } });
  expect(sharedImportedPlanId(first)).not.toBe(sharedImportedPlanId(second));
  const copy = sharedEventToPersonalPlan(first); first.fields.note = '変更';
  expect(copy.note).toBe('原本メモ');
  expect(recordKey(first)).not.toBe(recordKey(second));
});
test.each([
  [undefined, 0, true], [new Date(2026, 10, 28, 12).getTime(), 0, true],
  [new Date(2026, 10, 29, 23).getTime(), 0, true], [new Date(2026, 10, 30, 0).getTime(), 0, false],
  [undefined, 1, false], ['bad', 0, false],
])('共有ToDoの今の対象条件 due=%s done=%s', (dueAt, done, expected) => {
  const record = item(a, { fields: { ...item(a).fields, done, ...(dueAt === undefined ? {} : { dueAt }) } });
  expect(sharedTodoIsNow(record, new Date(2026, 10, 29, 12))).toBe(expected);
});
test('招待手順は開閉だけで副作用がなく、限定招待と実際のApple操作を案内する', () => {
  const view = render(<SharingHelp textColor="#111111" mutedColor="#555555" accentColor="#4455cc" />);
  expect(view.queryByText('招待する方（オーナー）')).toBeNull();
  fireEvent.press(view.getByLabelText('招待・参加方法'));
  expect(view.getByText(/「参加者を追加」/)).toBeTruthy();
  expect(view.getByText(/選択した人/)).toBeTruthy();
  expect(view.getByText(/招待されていない方は参加できません/)).toBeTruthy();
  fireEvent.press(view.getByLabelText('招待・参加方法'));
  expect(view.queryByText('招待する方（オーナー）')).toBeNull();
});
