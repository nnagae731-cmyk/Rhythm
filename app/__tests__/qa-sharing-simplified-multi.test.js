const React = require('react');
const { render, fireEvent, waitFor, act, cleanup, configure } = require('@testing-library/react-native');
const { Text, Modal, StyleSheet, Alert } = require('react-native');
const fs = require('fs'), path = require('path');
configure({ asyncUtilTimeout: 5000 });
const { FamilySharingProvider, FamilySettingsCard, useSharedUI } = require('../features/sharing/FamilySettingsCard');
const { SharedTodoSection, EveryoneTodayCard, ScheduleSharingView } = require('../features/sharing/SharingViews');
const { TaskModal } = require('../components/TaskModal');
const { TaskScheduleCalendar } = require('../components/ScheduleCalendar');
const { recordKey } = require('../features/sharing/records');
const { sharingGroupColor, sharingAdmissionDecision, integratedSharingItems } = require('../features/sharing/sharedGroupModel');
const { getChicThemePalette } = require('../theme');
const now = new Date(2026, 10, 29, 12), day = '2026-11-29', ok = value => ({ ok: true, value });
const group = (name, scope = 'shared') => ({ scope, zoneName: `rhythm-family-${name}`, ownerName: scope === 'private' ? 'owner' : `owner-${name}`, recordName: 'group', type: 'FamilyGroup', fields: { name, creatorId: 'not-authority', createdAt: 1, updatedAt: 1, mutationId: 'root', isDeleted: 0 } });
const a = group('A', 'private'), b = group('B'), c = group('C');
const access = (root, permission = 'readWrite') => ({ group: root, role: root.scope === 'private' ? 'owner' : 'participant', permission, status: 'accepted', verified: true, checkedAt: 1 });
const record = (root, title, type = 'SharedTodo', extra = {}) => ({ ...root, recordName: title, type, fields: { title, creatorId: 'same-peer', updatedAt: 1, mutationId: title, isDeleted: 0, ...(type === 'SharedTodo' ? { done: 0, dueAt: now.getTime() } : { allDay: 1, startDate: day, endDateExclusive: '2026-11-30' }), ...extra } });
const records = [a, b, c, record(a, 'A予定', 'SharedEvent'), record(b, 'B予定', 'SharedEvent'), record(a, 'AToDo'), record(b, 'BToDo'), record(c, 'C未来', 'SharedTodo', { dueAt: new Date(2026, 10, 30, 12).getTime() }), record(c, 'C完了', 'SharedTodo', { done: 1 })];
function fixture(extra = {}) {
  let snapshot = { userId: 'me', records: [...records], access: [access(a), access(b, 'readOnly'), access(c)], pendingCount: 0, syncStates: [], ...extra }, emit = () => {};
  const api = { availability: jest.fn(async () => ok({ available: true, localItemCommitVersion: 1, groupAdmissionVersion: 1, groupMetadataVersion: 1 })), snapshot: jest.fn(async () => ok(snapshot)), subscribe: jest.fn(callback => { emit = callback; return { remove() {} }; }),
    members: jest.fn(async root => ok([{ id: 'me', role: root.scope === 'private' ? 'owner' : 'participant', status: 'accepted', permission: root.zoneName === b.zoneName ? 'readOnly' : 'readWrite', displayName: `自分${root.fields.name}`, color: '#83B5F4' }, { id: 'same-peer', role: 'participant', status: 'accepted', permission: 'readWrite', displayName: `${root.fields.name}の人`, color: '#F58B8B' }, { id: 'pending', role: 'participant', status: 'pending', permission: 'readWrite', displayName: '招待中の人', color: '#7DCEA8' }])),
    createGroup: jest.fn(async () => ok(a)), acceptURL: jest.fn(async () => ok(true)), presentInvite: jest.fn(async () => ok(true)), stopGroup: jest.fn(async () => ok(true)), leaveGroup: jest.fn(async () => ok(true)), sync: jest.fn(async () => ok(true)), setProfile: jest.fn(async () => ok(a)), setMemberProfile: jest.fn(async () => ok(a)), setGroupName: jest.fn(async () => ok(a)),
    commitItem: jest.fn(async request => {
      const original = snapshot.records.find(item => request.original && recordKey(item) === recordKey(request.original));
      const next = request.kind === 'removeRecord' ? { ...original, fields: { ...original.fields, isDeleted: 1 } } : { ...(original ?? request.group), type: request.kind === 'saveEvent' ? 'SharedEvent' : 'SharedTodo', recordName: original?.recordName ?? `new-${api.commitItem.mock.calls.length}`, fields: { ...(original?.fields ?? {}), ...request.input, done: request.input.done ? 1 : 0, updatedAt: 2, mutationId: 'next-' + api.commitItem.mock.calls.length, creatorId: original?.fields.creatorId ?? 'me', isDeleted: 0 } };
      snapshot = { ...snapshot, records: [...snapshot.records.filter(item => recordKey(item) !== recordKey(next)), ...(next.fields.isDeleted === 1 ? [] : [next])], pendingCount: 1, syncStates: [{ record: next, state: 'pending' }] };
      return ok({ record: next, snapshot });
    }) };
  return { api, get snapshot() { return snapshot; }, replace(next) { snapshot = { ...snapshot, ...next }; emit(); } };
}
function Probe() { const sharing = useSharedUI(); return <><Text testID="group-count">{sharing.groups.length}</Text><Text testID="member-map-count">{Object.keys(sharing.membersByGroup).length}</Text></>; }
const themeProps = { designMode: 'minimal', chicPalette: getChicThemePalette('cool') };
function tree(f, children, props = {}) { return <FamilySharingProvider api={f.api} {...themeProps} {...props}><Probe />{children}</FamilySharingProvider>; }
async function ready(view, count = 3) { await waitFor(() => expect(view.getByTestId('member-map-count').props.children).toBe(count)); }
async function settings(view) { fireEvent.press(view.getByLabelText('共有設定を開く')); await waitFor(() => expect(view.getByText('参加中のグループ')).toBeTruthy()); }
const calendarProps = { tasks: [{ id: 'personal', title: '個人ToDo', scheduledDate: day, category: 'その他', priority: '中', done: false }], plans: [{ id: 'personal-plan', title: '個人予定', date: day, planMode: 'calendar_only', allDay: true }], externalEvents: [], now, designMode: 'minimal', chicPattern: 'plain', planTier: 'free', calendarMarks: {}, onSetCalendarMark() {}, onPremium() {}, onEditTask() {}, onDeleteTask() {}, onEditPlan() {}, onDeletePlan() {}, onOpenMap() {}, behaviorEvents: [], departureCheckIns: [], departurePreparationStatuses: {} };
afterEach(() => { cleanup(); jest.restoreAllMocks(); });

test('同名グループは表示を区別し、レコード識別を名称で代用しない', async () => {
  const roots = [a, b].map(root => ({ ...root, fields: { ...root.fields, name: '同名' } }));
  const f = fixture({ records: roots, access: [access(roots[0]), access(roots[1], 'readOnly')] });
  const view = render(tree(f, <FamilySettingsCard {...themeProps} />)); await ready(view, 2); await settings(view);
  expect(view.getByLabelText('グループ管理：同名（1）')).toBeTruthy(); expect(view.getByLabelText('グループ管理：同名（2）')).toBeTruthy();
  expect(new Set(roots.map(recordKey)).size).toBe(2); expect(f.api.stopGroup).not.toHaveBeenCalled();
});
test('個人の一括選択中は共有ToDoを変更しない', async () => {
  const f = fixture(), view = render(tree(f, <SharedTodoSection {...themeProps} now={now} mode="now" selectionMode />)); await ready(view);
  expect(view.getByText('個人の選択中です。共有ToDoは一括操作の対象外です。')).toBeTruthy();
  const checkbox = view.getByLabelText('共有ToDoの完了：AToDo'); expect(checkbox.props.accessibilityState.disabled).toBe(true); fireEvent.press(checkbox); expect(f.api.commitItem).not.toHaveBeenCalled();
});

test('owner・RO・RWの兼任を一覧化し、BにAのowner管理を流用しない', async () => {
  const f = fixture(), view = render(tree(f, <FamilySettingsCard {...themeProps} />)); await ready(view); await settings(view);
  expect(view.getAllByLabelText(/^グループ管理：/)).toHaveLength(3); expect(view.queryByText('共有を停止する')).toBeNull();
  fireEvent.press(view.getByLabelText('グループ管理：B')); expect(view.getByText('共有グループから退出する')).toBeTruthy(); expect(view.queryByText('メンバーを招待・管理')).toBeNull();
  fireEvent.press(view.getByText('自分のプロフィール')); expect(view.getByText(/名前・カラーの変更はオーナー/)).toBeTruthy();
  fireEvent.press(view.getByText('グループ一覧に戻る')); fireEvent.press(view.getByLabelText('グループ管理：A')); expect(view.getByText('メンバーを招待・管理')).toBeTruthy();
  fireEvent.press(view.getByText('メンバーを招待・管理')); expect(f.api.presentInvite).not.toHaveBeenCalled();
  act(() => view.UNSAFE_getByType(Modal).props.onDismiss()); await waitFor(() => expect(f.api.presentInvite).toHaveBeenCalledWith(a));
});
test('Free・StoreKit未解決でも招待参加はPremium不要', async () => {
  const f = fixture(), onPremium = jest.fn(), view = render(tree(f, <FamilySettingsCard {...themeProps} />, { entitlementsResolved: false, onPremium })); await ready(view); await settings(view);
  fireEvent.press(view.getByText('招待から参加')); fireEvent.changeText(view.getByLabelText('共有の招待リンク'), 'https://www.icloud.com/share/invited'); fireEvent.press(view.getByText('招待リンクから参加する'));
  await waitFor(() => expect(f.api.acceptURL).toHaveBeenCalledWith('https://www.icloud.com/share/invited')); expect(onPremium).not.toHaveBeenCalled();
});
test('Freeの2個目の所有だけPremium案内へ進み、既存データに触れない', async () => {
  const f = fixture(), onPremium = jest.fn(), before = JSON.stringify(f.snapshot), view = render(tree(f, <FamilySettingsCard {...themeProps} />, { onPremium })); await ready(view); await settings(view);
  fireEvent.press(view.getByText('グループを作成')); fireEvent.changeText(view.getByLabelText('共有のグループ名'), '追加'); fireEvent.changeText(view.getByLabelText('作成時の表示名'), '自分'); fireEvent.press(view.getByText('グループを作成する'));
  await waitFor(() => expect(view.UNSAFE_getByType(Modal).props.visible).toBe(false)); expect(f.api.createGroup).not.toHaveBeenCalled(); expect(onPremium).not.toHaveBeenCalled();
  act(() => view.UNSAFE_getByType(Modal).props.onDismiss()); await waitFor(() => expect(onPremium).toHaveBeenCalledTimes(1)); expect(JSON.stringify(f.snapshot)).toBe(before);
});
test.each([[false, [b, c], [access(b, 'readOnly'), access(c)], 1], [true, [a, b], [access(a), access(b, 'readOnly')], 5]])('所有の作成上限は既存Premium利用権だけ premium=%s', async (premiumCanCreate, roots, grants, limit) => {
  const f = fixture({ records: roots, access: grants }), view = render(tree(f, <FamilySettingsCard {...themeProps} />, { premiumCanCreate })); await ready(view, roots.length); await settings(view);
  fireEvent.press(view.getByText('グループを作成')); fireEvent.changeText(view.getByLabelText('共有のグループ名'), '追加'); fireEvent.changeText(view.getByLabelText('作成時の表示名'), '新しい表示名'); fireEvent.press(view.getByText('グループを作成する'));
  await waitFor(() => expect(f.api.createGroup).toHaveBeenCalledWith('追加', '新しい表示名', expect.any(String), { ownerLimit: limit }));
});
test('Premium終了後も全グループを表示・利用し、ロックや退会を実行しない', async () => {
  const f = fixture(), content = <EveryoneTodayCard now={now} {...themeProps} />, view = render(tree(f, content, { premiumCanCreate: true })); await ready(view);
  view.rerender(tree(f, content, { premiumCanCreate: false }));
  expect(view.getByText('A予定')).toBeTruthy(); expect(view.getByText('B予定')).toBeTruthy(); expect(view.getByText('C未来')).toBeTruthy();
  expect(f.api.stopGroup).not.toHaveBeenCalled(); expect(f.api.leaveGroup).not.toHaveBeenCalled(); expect(integratedSharingItems(f.snapshot)).toHaveLength(6);
});
test('上限5でも既受諾リンクの再取得をUIで妨げず、Nativeの新規参加拒否を表示する', async () => {
  const roots = [a, b, c, group('D'), group('E')], f = fixture({ records: roots, access: roots.map(root => access(root)) }), view = render(tree(f, <FamilySettingsCard {...themeProps} />)); await ready(view, 5); await settings(view);
  f.api.acceptURL.mockResolvedValueOnce(ok(true)).mockResolvedValueOnce({ ok: false, code: 'limitReached' });
  fireEvent.press(view.getByText('招待から参加')); fireEvent.changeText(view.getByLabelText('共有の招待リンク'), 'https://www.icloud.com/share/existing'); fireEvent.press(view.getByText('招待リンクから参加する'));
  await waitFor(() => expect(f.api.acceptURL).toHaveBeenCalledTimes(1));
  fireEvent.changeText(view.getByLabelText('共有の招待リンク'), 'https://www.icloud.com/share/new'); fireEvent.press(view.getByText('招待リンクから参加する'));
  await waitFor(() => expect(view.getByText(/所有・参加を合わせて最大5グループです/)).toBeTruthy()); expect(f.snapshot.records).toEqual(roots);
});
test.each(['すべて', '予定', 'やること'].flatMap(type => ['all', 'personal', 'A', 'B', 'C'].map(target => [type, target])))('種類%s × グループ%sで月と詳細の対象が一致', async (type, target) => {
  const f = fixture(), view = render(tree(f, <TaskScheduleCalendar {...calendarProps} />)); await ready(view);
  if (target !== 'all') fireEvent.press(view.getByLabelText(`表示グループ：${target === 'personal' ? '自分だけ' : target}`));
  if (type !== 'すべて') fireEvent.press(view.getByText(type));
  const privateVisible = target === 'all' || target === 'personal';
  expect(Boolean(view.queryByText('個人予定'))).toBe(privateVisible && type !== 'やること'); expect(Boolean(view.queryByText('個人ToDo'))).toBe(privateVisible && type !== '予定');
  for (const [title, name, kind] of [['A予定', 'A', '予定'], ['B予定', 'B', '予定'], ['AToDo', 'A', 'やること'], ['BToDo', 'B', 'やること']]) {
    expect(Boolean(view.queryByText(title))).toBe((target === 'all' || target === name) && (type === 'すべて' || type === kind));
  }
  expect(view.queryByText('C未来')).toBeNull();
});
test('全体ではメンバー横断filterを出さず、B選択時はBの同名IDだけを表示', async () => {
  const f = fixture(), view = render(tree(f, <TaskScheduleCalendar {...calendarProps} />)); await ready(view);
  expect(view.queryByTestId('sharing-member-filters')).toBeNull(); fireEvent.press(view.getByLabelText('表示グループ：B'));
  expect(view.getByLabelText('表示メンバー：Bの人')).toBeTruthy(); expect(view.queryByLabelText('表示メンバー：Cの人')).toBeNull(); expect(view.queryByLabelText('表示メンバー：招待中の人')).toBeNull();
  fireEvent.press(view.getByLabelText('表示メンバー：Bの人')); expect(view.getByText('B予定')).toBeTruthy(); expect(view.queryByText('A予定')).toBeNull();
});
test('単日ドットはメンバー色で表示し、別groupの独立した詳細を失わない', async () => {
  const f = fixture(), view = render(tree(f, <TaskScheduleCalendar {...calendarProps} />)); await ready(view);
  const dots=view.getAllByTestId(/^calendar-dot-2026-11-29-/);
  expect(dots).toHaveLength(3);expect(dots.map(n=>StyleSheet.flatten(n.props.style).backgroundColor)).toContain('#F58B8B');
  expect(view.queryAllByTestId(/^sharing-band-/)).toHaveLength(0);
  expect(view.getByText('＋4')).toBeTruthy(); expect(view.getByText('7件')).toBeTruthy();
});
test('今は対象日の共有ToDoだけ別件数で表示し、RO完了を拒否、完了取消は同じgroupへ', async () => {
  const f = fixture(), view = render(tree(f, <SharedTodoSection now={now} mode="now" {...themeProps} />)); await ready(view);
  expect(view.getByText('AToDo')).toBeTruthy(); expect(view.getByText('BToDo')).toBeTruthy(); expect(view.queryByText('C未来')).toBeNull();
  const readOnly = view.getByLabelText('共有ToDoの完了：BToDo'); expect(readOnly.props.accessibilityState.disabled).toBe(true); fireEvent.press(readOnly); expect(f.api.commitItem).not.toHaveBeenCalled();
  fireEvent.press(view.getByLabelText('共有ToDoの完了：AToDo')); await waitFor(() => expect(f.api.commitItem).toHaveBeenCalledTimes(1)); expect(f.api.commitItem.mock.calls[0][0].group).toEqual(a);
  await waitFor(() => expect(view.getByText(/^完了した共有ToDo（2件）/)).toBeTruthy()); fireEvent.press(view.getByText(/^完了した共有ToDo（2件）/));
  await waitFor(() => expect(view.getByLabelText('共有ToDoの完了：AToDo').props.accessibilityState.disabled).toBe(false)); fireEvent.press(view.getByLabelText('共有ToDoの完了：AToDo'));
  await waitFor(() => expect(f.api.commitItem).toHaveBeenCalledTimes(2)); expect(f.api.commitItem.mock.calls[1][0]).toMatchObject({ group: a, input: { done: false } });
  expect(f.snapshot.records.find(item => item.recordName === 'BToDo').fields.done).toBe(0);
});
test('一覧は未来の共有ToDoも表示し、今に対象がなければ空のsectionを出さない', async () => {
  const f = fixture({ records: [a, b, c, record(c, 'C未来', 'SharedTodo', { dueAt: new Date(2026, 10, 30).getTime() })] }), view = render(tree(f, <SharedTodoSection now={now} mode="now" {...themeProps} />)); await ready(view);
  expect(view.queryByTestId('shared-todo-section')).toBeNull(); view.rerender(tree(f, <SharedTodoSection now={now} mode="list" {...themeProps} />)); expect(view.getByText('C未来')).toBeTruthy();
});
test.each(['minimal', 'dark', 'chic', 'photo'])('統合表示と共有ToDoはテーマ%sの文字色を使用', async designMode => {
  const f = fixture(), view = render(tree(f, <SharedTodoSection now={now} mode="now" designMode={designMode} chicPalette={themeProps.chicPalette} />, { designMode })); await ready(view); expect(view.getByTestId('shared-todo-section')).toBeTruthy();
  const color = StyleSheet.flatten(view.getByText('共有ToDo').props.style).color; expect(color).toBe(require('../theme').getThemeTokens(designMode, themeProps.chicPalette.id).colors.primaryText);
});
test('Native source：作成前とOS受諾前に実所属確認、member cacheもscope含む（実行試験ではない）', () => {
  const source = fs.readFileSync(path.join(__dirname, '../modules/rhythm-family/ios/FamilyStore.swift'), 'utf8');
  const create = source.slice(source.indexOf('case "createGroup":'), source.indexOf('case "acceptURL":'));
  expect(create.indexOf('checkAdmission(ownerLimit: ownerLimit)')).toBeLessThan(create.indexOf('save(zone)'));
  const accept = source.slice(source.indexOf('func accept(_ metadata:'), source.indexOf('func invitation('));
  expect(accept).toContain('metadata.participantStatus != .accepted'); expect(accept).toContain('checkAdmission(existingGroup:'); expect(accept.indexOf('checkAdmission(existingGroup:')).toBeLessThan(accept.indexOf('container.accept(metadata)'));
  expect(source).toContain('allRecordZones()'); expect(source).toContain('total.count >= 5'); expect(source).toContain('source.sameZone(address)');
  expect(source).not.toContain('import StoreKit'); // reuse app StoreKit entitlement; no second purchase stack
});
test('個人Taskや成績の配列へ共有recordを混ぜず、価格・個人保存キーは変更しない', () => {
  const home = fs.readFileSync(path.join(__dirname, '../screens/HomeScreen.tsx'), 'utf8'), app = fs.readFileSync(path.join(__dirname, '../App.tsx'), 'utf8');
  expect(home).toContain("homeTab !== 'routine' && <SharedTodoSection"); expect(app).toContain('premiumCanCreate={storePremiumAccess}');
  expect(app).not.toContain('premiumCanCreate={hasDesignCustomizeAccess}'); expect(home).not.toMatch(/tasks\.push\(.*shared|onToggle\(.*shared/i);
});
test('退出・停止の確認には対象group名を表示し、退出はBだけへ送る', async () => {
  const f = fixture(), view = render(tree(f, <FamilySettingsCard {...themeProps} />)), alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {}); await ready(view); await settings(view);
  fireEvent.press(view.getByLabelText('グループ管理：B')); fireEvent.press(view.getByText('共有グループから退出する'));
  expect(alert.mock.calls.at(-1)[1]).toContain('「B」'); expect(f.api.leaveGroup).not.toHaveBeenCalled();
  act(() => alert.mock.calls.at(-1)[2].find(button => button.style === 'destructive').onPress());
  await waitFor(() => expect(f.api.leaveGroup).toHaveBeenCalledWith(b)); expect(f.api.stopGroup).not.toHaveBeenCalled();
});
test('ownerの名前変更はAだけを対象とし、BのROに変更操作を出さない', async () => {
  const f = fixture(), view = render(tree(f, <FamilySettingsCard {...themeProps} />)); await ready(view); await settings(view);
  fireEvent.press(view.getByLabelText('グループ管理：B')); expect(view.queryByText('グループ名を変更')).toBeNull();
  fireEvent.press(view.getByText('グループ一覧に戻る')); fireEvent.press(view.getByLabelText('グループ管理：A')); fireEvent.press(view.getByText('グループ名を変更'));
  fireEvent.changeText(view.getByLabelText('変更するグループ名'), '新しいA'); fireEvent.press(view.getByText('グループ名を保存'));
  await waitFor(() => expect(f.api.setGroupName).toHaveBeenCalledWith(a, '新しいA'));
});
test('新規登録先はRW groupだけから1つ選び、編集時には所属を変えない', async () => {
  const f = fixture(), view = render(tree(f, <EveryoneTodayCard now={now} {...themeProps} />)); await ready(view);
  fireEvent.press(view.getByText('共有TODOを追加')); expect(view.getByText('登録先のグループを選ぶ')).toBeTruthy();
  const sheet = require('@testing-library/react-native').within(view.getByTestId('sharing-settings-sheet'));
  expect(sheet.queryByText('B')).toBeNull(); fireEvent.press(sheet.getByText('C'));
  expect(view.getByText('登録先：C')).toBeTruthy(); fireEvent.changeText(view.getByLabelText('共有TODOのタイトル'), '明示した共有先'); fireEvent.press(view.getByText('共有TODOを保存'));
  await waitFor(() => expect(f.api.commitItem).toHaveBeenCalledTimes(1)); expect(f.api.commitItem.mock.calls[0][0]).toMatchObject({ group: c, input: { title: '明示した共有先' } });
});
test('共有項目を別groupで開いてもスケジュールの共有タブを自分へ戻さない', async () => {
  const f = fixture(), view = render(tree(f, <ScheduleSharingView now={now} {...themeProps}><Text>個人タイムライン</Text></ScheduleSharingView>)); await ready(view);
  fireEvent.press(view.getByLabelText('スケジュール：みんなの今日')); fireEvent.press(view.getByLabelText('共有予定：B：B予定'));
  expect(view.getByTestId('everyone-today-card')).toBeTruthy(); expect(view.queryByText('個人タイムライン')).toBeNull();
});
test('個人ToDoから共有へ切替はnative onDismiss後、個人の入力をコピーしない', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const f = fixture(), onSave = jest.fn();
  const dates = require('../features/schedule/dateTimeUtils');
  function Form() { const [visible, setVisible] = React.useState(true); return <TaskModal visible={visible} templates={[]} savedTemplates={[]} initialDraft={{ title: '個人だけの下書き' }} {...themeProps} planTier="free" onPremium={() => {}} onSave={onSave} onClose={() => setVisible(false)} styles={require('../styles/appStyles').styles} helpers={{ ...dates, todayInputValue: () => day, getThemeTokens: require('../theme').getThemeTokens, hasPremiumAccess: require('../premiumAccess').hasPremiumAccess, summarizePremiumTaskTemplate: () => '' }} components={{ CompactNumberSetting: () => null }} />; }
  const view = render(tree(f, <Form />)); await ready(view); fireEvent.press(view.getByLabelText('共有ToDoの登録に切り替える')); act(() => Alert.alert.mock.calls.at(-1)[2].find(button => button.text === '切り替える').onPress());
  expect(view.queryByText('登録先のグループを選ぶ')).toBeNull(); const formModal = view.UNSAFE_getAllByType(Modal).find(node => node.props.transparent); expect(formModal.props.visible).toBe(false);
  act(() => formModal.props.onDismiss()); await waitFor(() => expect(view.getByText('登録先のグループを選ぶ')).toBeTruthy());
  const sheet = require('@testing-library/react-native').within(view.getByTestId('sharing-settings-sheet')); fireEvent.press(sheet.getByText('C'));
  expect(view.getByLabelText('共有TODOのタイトル').props.value).toBe(''); expect(onSave).not.toHaveBeenCalled(); expect(f.api.commitItem).not.toHaveBeenCalled();
});
