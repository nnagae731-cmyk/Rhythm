const React = require('react');
const { render, fireEvent, waitFor, act, cleanup, configure } = require('@testing-library/react-native');
configure({ asyncUtilTimeout: 5000 });
const { Pressable, Text, Alert } = require('react-native');
const fs = require('fs'), path = require('path');
const { FamilySharingProvider, useSharedUI } = require('../features/sharing/FamilySettingsCard');
const { createFamilySharing } = require('../features/sharing/familySharing');
const { createSharingTrace } = require('../features/sharing/sharingPerformance');
const root = { scope: 'private', ownerName: 'owner', zoneName: 'rhythm-family-a', recordName: 'group', type: 'FamilyGroup', fields: { name: 'QA', creatorId: 'me', createdAt: 1, updatedAt: 1, mutationId: 'root-1', isDeleted: 0 } };
const todo = { ...root, recordName: 'todo', type: 'SharedTodo', fields: { title: '最初', creatorId: 'me', done: 0, updatedAt: 1, mutationId: 'todo-1', isDeleted: 0 } };
const access = { group: root, role: 'owner', permission: 'readWrite', status: 'accepted', checkedAt: 1, verified: true };
const snap = (extra = {}) => ({ userId: 'me', records: [root, todo], access: [access], syncStates: [], pendingCount: 0, ...extra });
const pending = (record = todo) => snap({ records: [root, record], pendingCount: 1, syncStates: [{ record, state: 'pending' }] });
const receipt = (record = todo, extra = {}) => ({ record, snapshot: pending(record), ...extra });
const ok = value => ({ ok: true, value });
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
function service(fast = true) {
  return { availability: jest.fn(async () => ok({ available: true, ...(fast ? { localItemCommitVersion: 1 } : {}) })), snapshot: jest.fn(async () => ok(snap())), members: jest.fn(async () => ok([{ id: 'me', role: 'owner', status: 'accepted', permission: 'readWrite', displayName: '自分', color: '#83B5F4' }])), subscribe: jest.fn(() => ({ remove() {} })), commitItem: jest.fn(async () => ok(receipt())), saveTodo: jest.fn(async () => ok(todo)), saveEvent: jest.fn(async () => ok(todo)), removeRecord: jest.fn(async () => ok(true)) };
}
function Driver() {
  const sharing = useSharedUI();
  return <><Text testID="records">{JSON.stringify(sharing.snapshot?.records.map(record => record.fields))}</Text><Text testID="status">{sharing.status}</Text>
    <Pressable accessibilityLabel="新規" disabled={!sharing.group || !sharing.canOpen} onPress={() => sharing.openCreate('todo')}><Text>新規</Text></Pressable>
    <Pressable accessibilityLabel="詳細" onPress={() => sharing.openItem(todo)}><Text>詳細</Text></Pressable></>;
}
async function open(api) { const view = render(<FamilySharingProvider api={api} designMode="minimal"><Driver /></FamilySharingProvider>); await waitFor(() => expect(view.getByTestId('records').props.children).toContain('最初')); return view; }
afterEach(() => { cleanup(); jest.restoreAllMocks(); });

test('新APIはローカル永続化応答まで待ち、遅いrefreshを待たず編集を閉じる', async () => {
  const api = service(), disk = deferred(), network = deferred(), view = await open(api);
  api.commitItem.mockReturnValue(disk.promise); api.snapshot.mockReturnValue(network.promise);
  fireEvent.press(view.getByLabelText('新規')); fireEvent.changeText(view.getByLabelText('共有TODOのタイトル'), '登録'); fireEvent.press(view.getByText('共有TODOを保存')); fireEvent.press(view.getByText('共有TODOを保存'));
  expect(api.commitItem).toHaveBeenCalledTimes(1); expect(view.getByTestId('shared-item-editor')).toBeTruthy();
  await act(async () => { disk.resolve(ok(receipt({ ...todo, fields: { ...todo.fields, title: '登録', mutationId: 'saved' } }))); });
  await waitFor(() => expect(view.queryByTestId('shared-item-editor')).toBeNull());
  expect(view.getByTestId('records').props.children).toContain('登録'); expect(view.getByTestId('status').props.children).toBe('未送信');
  expect(api.saveTodo).not.toHaveBeenCalled(); expect(api.commitItem.mock.calls[0][0]).toMatchObject({ group: root, userId: 'me', kind: 'saveTodo', input: { title: '登録', done: false } });
  // Background network is STILL unresolved, but the next registration opens.
  fireEvent.press(view.getByLabelText('新規')); expect(view.getByTestId('shared-item-editor')).toBeTruthy();
});
test('旧ビルドはpreflight snapshotを1回にし、保存後refreshが遅くても閉じる', async () => {
  const api = service(false), network = deferred(), view = await open(api);
  api.snapshot.mockReset().mockResolvedValueOnce(ok(snap())).mockReturnValue(network.promise);
  fireEvent.press(view.getByLabelText('新規')); fireEvent.changeText(view.getByLabelText('共有TODOのタイトル'), '従来'); fireEvent.press(view.getByText('共有TODOを保存'));
  await waitFor(() => expect(api.saveTodo).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(view.queryByTestId('shared-item-editor')).toBeNull());
  expect(api.saveTodo).toHaveBeenCalledTimes(1); expect(api.commitItem).not.toHaveBeenCalled();
  expect(api.snapshot).toHaveBeenCalledTimes(2); // one preflight + non-blocking refresh
});
test('Nativeの保存失敗では画面を閉じず入力を保持し、旧APIで再送しない', async () => {
  const api = service(), view = await open(api); api.commitItem.mockResolvedValue({ ok: false, code: 'failed' });
  fireEvent.press(view.getByLabelText('新規')); fireEvent.changeText(view.getByLabelText('共有TODOのタイトル'), '保持する'); fireEvent.press(view.getByText('共有TODOを保存'));
  await waitFor(() => expect(view.getByText(/保存できませんでした/)).toBeTruthy());
  expect(view.getByLabelText('共有TODOのタイトル').props.value).toBe('保持する'); expect(api.saveTodo).not.toHaveBeenCalled();
  expect(view.getByText(/登録の受付結果を確認できません/)).toBeTruthy();
});
test('連続完了・取消は直前のローカルreceiptとmutationIdを使う', async () => {
  const api = service(), view = await open(api), network = deferred(); api.snapshot.mockReturnValue(network.promise);
  const done = { ...todo, fields: { ...todo.fields, done: 1, mutationId: 'done-2' } };
  api.commitItem.mockResolvedValueOnce(ok(receipt(done))).mockResolvedValueOnce(ok(receipt({ ...todo, fields: { ...todo.fields, mutationId: 'undo-3' } })));
  fireEvent.press(view.getByLabelText('詳細')); fireEvent.press(view.getByText('完了にする'));
  await waitFor(() => expect(view.getByText('完了を取り消す')).toBeTruthy());
  fireEvent.press(view.getByText('完了を取り消す'));
  await waitFor(() => expect(api.commitItem).toHaveBeenCalledTimes(2));
  expect(api.commitItem.mock.calls[1][0]).toMatchObject({ kind: 'saveTodo', original: { fields: { mutationId: 'done-2' } }, input: { done: false } });
});
test('削除も確認後のdurable receiptで閉じ、CloudKit未送信を成功ackにしない', async () => {
  const api = service(), view = await open(api), network = deferred(); api.snapshot.mockReturnValue(network.promise);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  api.commitItem.mockResolvedValue(ok({ record: todo, snapshot: pending({ ...todo, fields: { ...todo.fields, isDeleted: 1 } }) }));
  fireEvent.press(view.getByLabelText('詳細')); fireEvent.press(view.getByText('共有データを削除する')); expect(api.commitItem).not.toHaveBeenCalled();
  act(() => alert.mock.calls.at(-1)[2].find(button => button.style === 'destructive').onPress());
  await waitFor(() => expect(api.commitItem).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(view.queryByText('共有データを削除する')).toBeNull());
  expect(api.commitItem.mock.calls[0][0]).toMatchObject({ kind: 'removeRecord', group: root, original: todo });
  expect(view.getByTestId('status').props.children).toBe('未送信');
});
test('保存中に古い背景snapshotが戻ってもreceiptの表示を上書きしない', async () => {
  const api = service(), view = await open(api), oldRead = deferred(), nextRead = deferred(); let emit;
  // Use the already installed subscriber; grab its callback from mock calls.
  emit = api.subscribe.mock.calls[0][0]; api.snapshot.mockReset().mockReturnValueOnce(oldRead.promise).mockReturnValue(nextRead.promise);
  act(() => emit()); await waitFor(() => expect(api.snapshot).toHaveBeenCalledTimes(1));
  fireEvent.press(view.getByLabelText('新規')); fireEvent.changeText(view.getByLabelText('共有TODOのタイトル'), '新しい表示');
  api.commitItem.mockResolvedValue(ok(receipt({ ...todo, fields: { ...todo.fields, title: '新しい表示', mutationId: 'fresh' } })));
  fireEvent.press(view.getByText('共有TODOを保存')); await waitFor(() => expect(view.queryByTestId('shared-item-editor')).toBeNull());
  await act(async () => { oldRead.resolve(ok(snap())); });
  expect(view.getByTestId('records').props.children).toContain('新しい表示');
});
test('別アカウントのreceiptをローカルへ適用しない', async () => {
  const api = service(), view = await open(api);
  api.commitItem.mockImplementation(async () => ok({ ...receipt(), snapshot: { ...pending(), userId: 'other' } }));
  fireEvent.press(view.getByLabelText('新規')); fireEvent.changeText(view.getByLabelText('共有TODOのタイトル'), '保持'); fireEvent.press(view.getByText('共有TODOを保存'));
  await waitFor(() => expect(view.getByText(/保存できませんでした/)).toBeTruthy());
  expect(view.getByTestId('records').props.children).not.toContain('別アカウント');
});
test('閲覧専用は新Native APIがあっても登録・完了・編集・削除を呼ばない', async () => {
  const api = service(); api.snapshot.mockResolvedValue(ok(snap({ access: [{ ...access, permission: 'readOnly' }] })));
  const view = await open(api); fireEvent.press(view.getByLabelText('新規')); expect(view.queryByTestId('shared-item-editor')).toBeNull();
  fireEvent.press(view.getByLabelText('詳細'));
  expect(view.queryByText('完了にする')).toBeNull(); expect(view.queryByText('共有データを編集する')).toBeNull(); expect(view.queryByText('共有データを削除する')).toBeNull();
  expect(api.commitItem).not.toHaveBeenCalled();
});
test.each(['otherGroup', 'wrongId', 'missingVersion'])('不正な更新要求 %sはNativeへ送らない', async kind => {
  const native = { perform: jest.fn() }, api = createFamilySharing(native);
  const original = kind === 'otherGroup' ? { ...todo, zoneName: 'rhythm-family-b' } : kind === 'missingVersion' ? { ...todo, fields: { ...todo.fields, mutationId: '' } } : todo;
  await expect(api.commitItem({ group: root, userId: 'me', kind: 'saveTodo', original, input: { id: kind === 'wrongId' ? 'another-id' : todo.recordName, title: '変更', done: false } })).rejects.toThrow();
  expect(native.perform).not.toHaveBeenCalled();
});
test.each(['saveTodo', 'saveEvent', 'removeRecord'])('commitItem %sはpending receiptを検証して返す', async kind => {
  const event = { ...todo, type: 'SharedEvent', fields: { ...todo.fields, allDay: 1, startDate: '2026-11-29', endDateExclusive: '2026-11-30' } };
  const record = kind === 'saveEvent' ? event : todo, snapshot = kind === 'removeRecord' ? { ...pending(), records: [root] } : pending(record);
  const native = { perform: jest.fn(async () => JSON.stringify({ record, snapshot })) }, api = createFamilySharing(native);
  const result = await api.commitItem({ group: root, userId: 'me', kind, original: record, ...(kind === 'saveTodo' ? { input: { id: todo.recordName, title: '最初', done: false } } : kind === 'saveEvent' ? { input: { id: event.recordName, title: '最初', allDay: true, startDate: '2026-11-29', endDateExclusive: '2026-11-30' } } : {}) });
  expect(result.ok).toBe(true); expect(native.perform.mock.calls[0][0]).toBe('commitItem');
  expect(JSON.parse(native.perform.mock.calls[0][1]).original).toEqual({ recordName: record.recordName, type: record.type, mutationId: 'todo-1' });
});
test.each(['account', 'zone', 'readonly', 'notPending'])('不整合なreceipt %sを採用しない', async kind => {
  const value = receipt(); if (kind === 'account') value.snapshot.userId = 'other';
  if (kind === 'zone') value.record = { ...todo, zoneName: 'rhythm-family-other' };
  if (kind === 'readonly') value.snapshot.access = [{ ...access, permission: 'readOnly' }];
  if (kind === 'notPending') value.snapshot.syncStates = [];
  const api = createFamilySharing({ perform: jest.fn(async () => JSON.stringify(value)) });
  expect((await api.commitItem({ group: root, userId: 'me', kind: 'saveTodo', input: { title: '作成', done: false } })).ok).toBe(false);
});
test('計測は段階時間を分け、例外でも記録し、入力内容を含めない', async () => {
  let time = 100; const samples = [], trace = createSharingTrace('saveTodo', { enabled: true, now: () => time, sink: sample => samples.push(sample) });
  await trace.measure('native_commit', async () => { time += 80; });
  await expect(trace.measure('refresh', async () => { time += 2000; throw Error('network'); })).rejects.toThrow('network');
  expect(samples[1]).toMatchObject({ stage: 'native_commit', elapsedMs: 80, durationMs: 80 });
  expect(samples[2]).toMatchObject({ stage: 'refresh', durationMs: 2000 });
  expect(Object.keys(samples[1]).sort()).toEqual(['durationMs', 'elapsedMs', 'operation', 'stage', 'traceId']);
});
test('Native source契約：実権限確認後、awaitなしにversion検査→atomic outbox→local snapshot（実行試験ではない）', () => {
  const code = fs.readFileSync(path.join(__dirname, '../modules/rhythm-family/ios/FamilyStore.swift'), 'utf8');
  const block = code.slice(code.indexOf('case "commitItem":'), code.indexOf('case "saveEvent", "saveTodo":'));
  expect(code.indexOf('try await verifyAccess(FamilyAddress.parse(raw))')).toBeLessThan(code.indexOf('case "commitItem":'));
  expect(block).toContain('current["mutationId"] as? String == mutation'); expect(block).toContain('group(a, writing: true)');
  expect(block).not.toMatch(/try await|await container|await sync/); expect(block).toContain('let local = try snapshot()');
  expect(code).toContain('try commit(trace: trace) { $0.records[a.key] = data;'); expect(code).toContain('$0.pending[a.key] = p;');
  expect(code).toContain('"local_atomic_write"'); expect(code).toContain('"cloud_send"');
});
