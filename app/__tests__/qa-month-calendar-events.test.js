const React = require('react');
const { render, act, waitFor, cleanup } = require('@testing-library/react-native');
const Calendar = require('expo-calendar');
const { useMonthCalendarEvents } = require('../features/schedule/useMonthCalendarEvents');
const { Text } = require('react-native');
let latest;
function Probe({enabled=true, ids=['calendar'], year=2026, month=10}) {
  latest = useMonthCalendarEvents(enabled, ids, year, month);
  return <Text>{latest.loading ? 'loading' : latest.error ? 'error' : 'ready'}</Text>;
}
beforeEach(() => { jest.spyOn(Calendar, 'getEventsAsync').mockResolvedValue([]); });
afterEach(() => { cleanup(); jest.restoreAllMocks(); });
test('既存の権限/読込フロー前は何も取得しない', () => {
  render(<Probe enabled={false}/>);
  expect(Calendar.getEventsAsync).not.toHaveBeenCalled();
  expect(latest.events).toEqual([]);
});
test('表示月と隣接セルの範囲だけ取得し、月変更で再取得する', async () => {
  const view = render(<Probe year={2026} month={4}/>);
  await waitFor(() => expect(latest.loading).toBe(false));
  expect(Calendar.getEventsAsync).toHaveBeenLastCalledWith(['calendar'], new Date(2026,3,26), new Date(2026,5,7));
  view.rerender(<Probe year={2026} month={5}/>);
  await waitFor(() => expect(latest.loading).toBe(false));
  expect(Calendar.getEventsAsync).toHaveBeenLastCalledWith(['calendar'], new Date(2026,4,31), new Date(2026,6,5));
});
test('古い月の遅い応答が新しい月を上書きしない', async () => {
  let resolveOld;
  Calendar.getEventsAsync.mockImplementationOnce(() => new Promise(resolve => {resolveOld=resolve;}));
  Calendar.getEventsAsync.mockResolvedValueOnce([{id:'new',startDate:'2026-12-02T10:00:00Z'}]);
  const view = render(<Probe/>);
  view.rerender(<Probe month={11}/>);
  await waitFor(() => expect(latest.events[0]?.id).toBe('new'));
  await act(async () => resolveOld([{id:'old',startDate:'2026-11-02T10:00:00Z'}]));
  expect(latest.events[0].id).toBe('new');
});
test('同一月でもカレンダー選択変更を反映し、元データは変更しない', async () => {
  const event = {id:'same', startDate:'2026-11-02T10:00:00Z'};
  const source = [event, {...event}];
  Calendar.getEventsAsync.mockResolvedValue(source);
  const view = render(<Probe/>);
  await waitFor(() => expect(latest.events).toHaveLength(1));
  view.rerender(<Probe ids={['other']}/>);
  await waitFor(() => expect(Calendar.getEventsAsync.mock.calls.at(-1)[0]).toEqual(['other']));
  expect(source).toHaveLength(2);
});
test('読取失敗はエラー状態とし、古い予定を新しい月の予定として残さない', async () => {
  Calendar.getEventsAsync.mockRejectedValue(Error('calendar unavailable'));
  render(<Probe/>);
  await waitFor(() => expect(latest.error).toBe(true));
  expect(latest.events).toEqual([]);
});
test('選択カレンダー0件ならNativeへ問い合わせない', async () => {
  render(<Probe ids={[]}/>);
  await waitFor(() => expect(latest.loading).toBe(false));
  expect(Calendar.getEventsAsync).not.toHaveBeenCalled();
});
