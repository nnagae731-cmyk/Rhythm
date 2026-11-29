const React = require('react');
const { render, fireEvent, act, cleanup, within } = require('@testing-library/react-native');
const { Alert, ScrollView, SafeAreaView, StyleSheet } = require('react-native');
const { TaskModal } = require('../components/TaskModal');
const { styles } = require('../styles/appStyles');
const theme = require('../theme'), dates = require('../features/schedule/dateTimeUtils');
const { hasPremiumAccess } = require('../premiumAccess');
function mount(extra = {}) {
  const props = { visible: true, templates: ['皿を洗う'], savedTemplates: [], designMode: 'minimal', planTier: 'free', onSave: jest.fn(), onPremium: jest.fn(), onClose: jest.fn(), styles, helpers: { ...dates, getThemeTokens: theme.getThemeTokens, hasPremiumAccess, summarizePremiumTaskTemplate: () => '' }, components: { CompactNumberSetting: () => null }, ...extra };
  return { ...render(<TaskModal {...props} />), props };
}
const input = view => view.getByPlaceholderText('例：資料をバッグに入れる');
const memo = view => within(view.getByTestId('task-memos-section'));
const submit = view => fireEvent.press(view.getByText('ToDoを登録する'));
beforeEach(() => { jest.useFakeTimers(); jest.spyOn(Alert, 'alert').mockImplementation(() => {}); });
afterEach(() => { cleanup(); act(() => jest.runOnlyPendingTimers()); jest.useRealTimers(); jest.restoreAllMocks(); });

test('用途別の並びと常時入力メモ、スクロール外のSafe Areaフッター', () => {
  const view = mount(), layout = JSON.stringify(view.toJSON());
  const order = ['何をする？', 'task-memos-section', 'いつやる？', 'task-setting-date', 'task-setting-time', 'task-setting-estimate', 'task-repeat-section', '忘れずに・間に合わせる', 'task-setting-reminder', 'task-setting-deadline', '分類する', 'task-setting-category', 'task-setting-priority'];
  for (let i = 1; i < order.length; i++) expect(layout.indexOf(order[i - 1])).toBeLessThan(layout.indexOf(order[i]));
  expect(memo(view).getByPlaceholderText('買うもの・持ち物・補足など')).toBeTruthy();
  expect(view.queryByText('必要なら詳しく設定')).toBeNull(); expect(view.queryByText('関連メモ')).toBeNull();
  expect(view.UNSAFE_getByType(SafeAreaView).props.testID).toBe('task-fixed-footer');
  for (const scroll of view.UNSAFE_getAllByType(ScrollView)) expect(within(scroll).queryByTestId('task-fixed-footer')).toBeNull();
});
test.each(['minimal', 'dark', 'chic', 'photo'])('全系統で既存テーマ色と44pt以上の保存ボタン：%s', designMode => {
  const palette = theme.getChicThemePalette('cool'), view = mount({ designMode, chicPalette: palette });
  const colors = theme.getThemeTokens(designMode, palette.id).colors;
  expect(StyleSheet.flatten(view.getByText('何をする？').props.style).color).toBe(colors.primaryText);
  const button = view.getByRole('button', { name: 'ToDoを登録する' }); expect(StyleSheet.flatten(button.props.style).minHeight).toBeGreaterThanOrEqual(44);
});
test('追加前のメモも保存し、既存ID・チェック状態・未知値を維持', () => {
  const task = { id: 't', title: '買い物', category: 'その他', priority: '中', done: false, listItems: [{ id: 'keep', text: '牛乳', checked: true, order: 0, extension: 'keep' }] };
  const view = mount({ task }); fireEvent.changeText(memo(view).getByPlaceholderText('買うもの・持ち物・補足など'), '  卵  '); fireEvent.press(view.getByText('変更を保存'));
  const items = view.props.onSave.mock.calls[0][20]; expect(items[0]).toEqual(task.listItems[0]); expect(items[1]).toMatchObject({ text: '卵', checked: false, order: 1 }); expect(items[1].id).toBeTruthy();
});
test('種類切替でタイトル・メモ・繰り返しを消さず、未選択のルーティンは保存不可', () => {
  const view = mount(); fireEvent.changeText(input(view), 'ストレッチ'); fireEvent.changeText(memo(view).getByPlaceholderText('買うもの・持ち物・補足など'), '補足');
  fireEvent.press(view.getByRole('tab', { name: 'ルーティン' })); expect(view.getByRole('button', { name: 'ルーティンを登録する' }).props.accessibilityState.disabled).toBe(true);
  fireEvent.press(view.getByRole('radio', { name: '平日' })); fireEvent.press(view.getByRole('tab', { name: 'ToDo' }));
  expect(input(view).props.value).toBe('ストレッチ'); expect(memo(view).getByDisplayValue('補足')).toBeTruthy(); submit(view); expect(view.props.onSave.mock.calls[0][12]).toBe('weekdays');
});
test.each(['日付', '時刻', '終了', '通知', '繰り返し'])('解析結果%sの取消は保存時の再解析でも復活しない', field => {
  const view = mount(); fireEvent.changeText(input(view), '明日 09:00〜10:00 毎日 30分前に通知 勉強'); act(() => jest.advanceTimersByTime(150));
  const chip = view.queryAllByText(new RegExp('^' + field + ' .*×$'))[0];
  // Every target must actually have a chip; a no-op cancellation is not a test.
  expect(chip).toBeTruthy(); fireEvent.press(chip); submit(view);
  const saved = view.props.onSave.mock.calls[0];
  if (field === '日付') expect(saved[14]).toBe('');
  if (field === '時刻') expect(saved[15]).toBeUndefined();
  if (field === '終了') expect(saved[16]).toBeUndefined();
  if (field === '通知') expect(saved[4]).toBeUndefined();
  if (field === '繰り返し') expect(saved[12]).toBe('none');
});
test('解析日付より手動の日付を優先し、表示と保存を一致させる', () => {
  const view = mount(); fireEvent.changeText(input(view), '明日 勉強'); act(() => jest.advanceTimersByTime(150));
  fireEvent.press(view.getByTestId('task-setting-date')); fireEvent.press(view.getByText('今日')); submit(view); expect(view.props.onSave.mock.calls[0][14]).toBe(dates.todayInputValue());
});
test('推測した日時を設定行にも表示し、全取消後に空の解析領域を残さない', () => {
  const view = mount(); fireEvent.changeText(input(view), '明日 09:00〜10:00 勉強'); act(() => jest.advanceTimersByTime(150));
  expect(within(view.getByTestId('task-setting-date')).getByText(/明日/)).toBeTruthy(); expect(within(view.getByTestId('task-setting-time')).getByText(/09:00–10:00/)).toBeTruthy();
  for (const prefix of ['日付', '時刻', '終了']) fireEvent.press(view.getByText(new RegExp('^' + prefix + ' .*×$')));
  expect(view.queryByText('解析結果')).toBeNull(); expect(within(view.getByTestId('task-setting-date')).getByText(/指定なし/)).toBeTruthy();
});
test('保存待ちの連打を防ぎ、拒否されたらメモ入力を保持して再試行可能', async () => {
  let reject; const onSave = jest.fn().mockImplementationOnce(() => new Promise((_, fail) => { reject = fail; })).mockReturnValue(undefined);
  const view = mount({ onSave }); fireEvent.changeText(input(view), '保存試験'); fireEvent.changeText(memo(view).getByPlaceholderText('買うもの・持ち物・補足など'), '失わないメモ'); submit(view);
  fireEvent.press(view.getByText('保存中…'), { stopPropagation() {} }); expect(onSave).toHaveBeenCalledTimes(1);
  await act(async () => { reject(Error('disk')); }); expect(memo(view).getByDisplayValue('失わないメモ')).toBeTruthy(); submit(view); expect(onSave).toHaveBeenCalledTimes(2); expect(onSave.mock.calls[1][20][0].text).toBe('失わないメモ');
});
test('空タイトルと終了が開始以前の入力を保存しない', () => {
  const view = mount(); submit(view); expect(view.props.onSave).not.toHaveBeenCalled();
  fireEvent.changeText(input(view), '明日 09:00 勉強'); fireEvent.press(view.getByTestId('task-setting-time')); fireEvent.changeText(view.getByPlaceholderText('終了時間（任意）'), '08:00'); submit(view); expect(view.props.onSave).not.toHaveBeenCalled();
});
test('親が受付を断った場合も連打防止を解除し、入力を維持する', async () => {
  const onSave = jest.fn(() => false), view = mount({ onSave }); fireEvent.changeText(input(view), '上限を確認する');
  await act(async () => submit(view)); expect(input(view).props.value).toBe('上限を確認する');
  expect(view.getByRole('button', { name: 'ToDoを登録する' }).props.accessibilityState.disabled).toBe(false);
});
