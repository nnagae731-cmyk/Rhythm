const React = require('react');
const { render, fireEvent, act, cleanup, within, waitFor } = require('@testing-library/react-native');
const { Modal, Text, Alert, Platform } = require('react-native');
const { TaskModal } = require('../components/TaskModal');
const { VoiceUsageLimitModal } = require('../components/VoiceUsageLimitModal');
const { styles } = require('../styles/appStyles');
const theme = require('../theme'), dates = require('../features/schedule/dateTimeUtils');
const { hasPremiumAccess } = require('../premiumAccess');
const task = { id: 'existing', title: '編集する個人ToDo', done: false, category: '仕事', priority: '高', scheduledDate: dates.todayInputValue(4), scheduledTime: '10:00', endAt: '11:00', estimatedMinutes: 45, remindDate: dates.todayInputValue(3), remindAt: '18:30', deadlineDate: dates.todayInputValue(5), deadlineTime: '21:00', deadlineNotifyBefore: 60, navigationEnabled: true, preparationMinutes: 15, travelMinutes: 20, bufferMinutes: 5, repeatRule: 'weekly', nudgeMode: 'strong', listItems: [{ id: 'keep', text: '既存項目', checked: true, order: 0 }] };
function mount(extra = {}) {
  let controller; const save = jest.fn(), voice = jest.fn(), premium = jest.fn(), close = jest.fn();
  function Harness() {
    const [active, setActive] = React.useState(false), [serial, setSerial] = React.useState(0), [present, setPresent] = React.useState(true);
    controller = { finish: () => setActive(false), dismiss: () => setSerial(n => n + 1), reopen: () => setPresent(true) };
    return <>{present && <TaskModal visible templates={['皿を洗う']} savedTemplates={[]} designMode="minimal" planTier="free" onSave={(...args) => { save(...args); if (extra.closeOnSave) setPresent(false); }} onClose={() => { close(); setPresent(false); }} onPremium={() => { premium(); setActive(true); }} onOpenVoice={receive => { voice(receive); setActive(true); }} auxiliaryState={{ active, dismissed: serial }} styles={styles} helpers={{ ...dates, getThemeTokens: theme.getThemeTokens, hasPremiumAccess, summarizePremiumTaskTemplate: () => '' }} components={{ CompactNumberSetting: () => null }} {...extra} />}{active && <Text>補助画面</Text>}</>;
  }
  const view = render(<Harness />);
  return { ...view, save, voice, premium, close, control: () => controller };
}
const input = view => view.getByPlaceholderText('例：資料をバッグに入れる');
const memo = view => within(view.getByTestId('task-memos-section'));
function nativeDismiss(view) { act(() => view.UNSAFE_getByType(Modal).props.onDismiss()); }
async function returnFromAux(view) { act(() => view.control().finish()); expect(view.UNSAFE_getByType(Modal).props.visible).toBe(false); act(() => view.control().dismiss()); await waitFor(() => expect(view.UNSAFE_getByType(Modal).props.visible).toBe(true)); }
beforeEach(() => { jest.useFakeTimers(); jest.spyOn(Alert, 'alert').mockImplementation(() => {}); });
afterEach(() => { cleanup(); act(() => jest.runOnlyPendingTimers()); jest.useRealTimers(); jest.restoreAllMocks(); });

test('音声へは自身のonDismiss後だけ遷移し、全設定・チェック状態・未追加メモを保持', async () => {
  const view = mount({ task }); fireEvent.changeText(memo(view).getByPlaceholderText('買うもの・持ち物・補足など'), '追加前のメモ');
  fireEvent.press(view.getByRole('button', { name: '音声入力' })); expect(view.voice).not.toHaveBeenCalled(); expect(view.close).not.toHaveBeenCalled(); expect(view.UNSAFE_getByType(Modal).props.visible).toBe(false);
  nativeDismiss(view); nativeDismiss(view); expect(view.voice).toHaveBeenCalledTimes(1); await returnFromAux(view);
  expect(memo(view).getByDisplayValue('追加前のメモ')).toBeTruthy(); fireEvent.press(view.getByText('変更を保存'));
  const args = view.save.mock.calls[0]; expect(args.slice(0, 20)).toEqual([task.title, '仕事', '高', task.remindDate, '18:30', task.deadlineDate, '21:00', 60, true, 15, 20, 5, 'weekly', 'strong', task.scheduledDate, '10:00', '11:00', false, [], 45]);
  expect(args[20][0]).toEqual(task.listItems[0]); expect(args[20][1]).toMatchObject({ text: '追加前のメモ', checked: false });
});
test.each([false, true])('新規/routineは音声の明示項目だけ更新し、メモ・繰り返しを失わない routine=%s', async routine => {
  const initialDraft = { title: '元の下書き', scheduledDate: dates.todayInputValue(2), repeatRule: 'weekly', isRoutine: routine };
  const view = mount({ initialDraft }); fireEvent.changeText(memo(view).getByPlaceholderText('買うもの・持ち物・補足など'), '手入力の補足'); fireEvent.press(view.getByRole('button', { name: '音声入力' })); nativeDismiss(view);
  act(() => view.voice.mock.calls[0][0]({ intent: 'todo', title: '音声で入力したタイトル', transcript: '音声' })); await returnFromAux(view);
  expect(input(view).props.value).toBe('音声で入力したタイトル'); fireEvent.press(view.getByText(routine ? 'ルーティンを登録する' : 'ToDoを登録する'));
  const args = view.save.mock.calls[0]; expect(args[12]).toBe('weekly'); expect(args[14]).toBe(initialDraft.scheduledDate); expect(args[17]).toBe(routine); expect(args[20][0].text).toBe('手入力の補足');
});
test('Premiumから戻っても全設定と未追加メモを保持し、画面の終了通知前に復帰しない', async () => {
  const view = mount({ task }); fireEvent.changeText(memo(view).getByPlaceholderText('買うもの・持ち物・補足など'), '保持する入力');
  fireEvent.press(view.getByTestId('task-setting-reminder')); fireEvent.press(view.getByText(/2回/)); expect(view.premium).not.toHaveBeenCalled(); nativeDismiss(view); expect(view.premium).toHaveBeenCalledTimes(1);
  await returnFromAux(view); fireEvent.press(view.getByText('変更を保存')); expect(view.save.mock.calls[0][13]).toBe('strong'); expect(view.save.mock.calls[0][20][1].text).toBe('保持する入力'); expect(view.close).not.toHaveBeenCalled();
});
test('マイひな型のPremium案内・ひな型を閉じる操作は入力を消さない', async () => {
  const view = mount(); fireEvent.changeText(input(view), '入力途中'); fireEvent.changeText(memo(view).getByPlaceholderText('買うもの・持ち物・補足など'), '未追加');
  fireEvent.press(view.getByRole('button', { name: 'ひな型' })); fireEvent.press(view.getByText('マイひな型')); nativeDismiss(view); await returnFromAux(view);
  expect(input(view).props.value).toBe('入力途中'); expect(memo(view).getByDisplayValue('未追加')).toBeTruthy(); fireEvent.press(view.getByRole('button', { name: 'ひな型' })); expect(view.queryByText('マイひな型')).toBeNull(); expect(input(view).props.value).toBe('入力途中');
});
test('通常ひな型の選択はタイトルだけを置換し、メモ/日時を保持', () => {
  const view = mount({ initialDraft: { scheduledDate: dates.todayInputValue(3) } }); fireEvent.changeText(input(view), '元タイトル'); fireEvent.changeText(memo(view).getByPlaceholderText('買うもの・持ち物・補足など'), '元の補足');
  fireEvent.press(view.getByRole('button', { name: 'ひな型' })); fireEvent.press(view.getByText('皿を洗う')); fireEvent.press(view.getByText('ToDoを登録する'));
  expect(view.save.mock.calls[0][0]).toBe('皿を洗う'); expect(view.save.mock.calls[0][14]).toBe(dates.todayInputValue(3)); expect(view.save.mock.calls[0][20][0].text).toBe('元の補足');
});
test.each(['save', 'cancel'])('保存/取消後に開き直しても旧draftや古い補助終了通知は復活しない：%s', async kind => {
  const view = mount({ closeOnSave: true }); fireEvent.changeText(input(view), '消える下書き'); fireEvent.press(view.getByRole('button', { name: '音声入力' })); nativeDismiss(view); await returnFromAux(view);
  fireEvent.press(view.getByText(kind === 'save' ? 'ToDoを登録する' : 'キャンセル')); act(() => { view.control().dismiss(); view.control().reopen(); }); expect(input(view).props.value).toBe(''); expect(view.voice).toHaveBeenCalledTimes(1);
});
test('音声上限→Premiumはnative終了後に一度だけ提示し、フォームの復帰通知を挟まない', () => {
  const onPremium = jest.fn(), onDismiss = jest.fn(), onClose = jest.fn();
  const view = render(<VoiceUsageLimitModal visible designMode="minimal" canWatchReward={false} onReward={async () => false} onPremium={onPremium} onClose={onClose} onDismiss={onDismiss} />);
  fireEvent.press(view.getByText('Premiumを見る')); expect(onClose).toHaveBeenCalledTimes(1); expect(onPremium).not.toHaveBeenCalled(); act(() => view.UNSAFE_getByType(Modal).props.onDismiss()); expect(onPremium).toHaveBeenCalledTimes(1); expect(onDismiss).not.toHaveBeenCalled();
});
test('音声上限の広告はnative終了後に開始し、失敗なら上限画面を再提示', async () => {
  const onReward = jest.fn(async () => false), onDismiss = jest.fn();
  const view = render(<VoiceUsageLimitModal visible designMode="minimal" canWatchReward onReward={onReward} onPremium={() => {}} onClose={() => {}} onDismiss={onDismiss} />);
  fireEvent.press(view.getByText('広告を見て＋3回')); expect(onReward).not.toHaveBeenCalled(); await act(async () => view.UNSAFE_getByType(Modal).props.onDismiss()); expect(onReward).toHaveBeenCalledTimes(1); expect(view.UNSAFE_getByType(Modal).props.visible).toBe(true); expect(onDismiss).not.toHaveBeenCalled();
});
