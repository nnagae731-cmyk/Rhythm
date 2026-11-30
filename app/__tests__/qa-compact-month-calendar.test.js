const React = require('react');
const { render, fireEvent, cleanup } = require('@testing-library/react-native');
const { StyleSheet } = require('react-native');
const { monthCells, externalEventOnDate, uniqueCalendarEvents } = require('../features/schedule/monthCalendar');
const { TaskScheduleCalendar } = require('../components/ScheduleCalendar');
const { CompactMonthGrid } = require('../components/CompactMonthGrid');
const { hasPremiumAccess } = require('../premiumAccess');
const { getDesignCheckThemeTokens } = require('../theme');
afterEach(cleanup);

const noop = jest.fn();
const base = () => ({ tasks: [], plans: [], externalEvents: [], now: new Date(2026, 10, 27, 12), designMode: 'minimal', chicPattern: 'plain', planTier: 'free', calendarMarks: {}, onSetCalendarMark: noop, onPremium: noop, onEditTask: noop, onDeleteTask: noop, onEditPlan: noop, onDeletePlan: noop, onOpenMap: noop, behaviorEvents: [], departureCheckIns: [], departurePreparationStatuses: {} });
const task = (id, date = '2026-11-27') => ({ id, title: `個人TODO${id}`, scheduledDate: date, category: 'その他', priority: '中', done: false, bucket: 'now' });
const plan = (id, date = '2026-11-27') => ({ id, title: `個人予定${id}`, date, planMode: 'calendar_only', allDay: true });

test('予定表も日付なし旧準備状態を要確認とし、日付付き事実だけで準備中/完了を表示する',()=>{
 const item={...plan('legacy'),allDay:false,planMode:'arrival_reverse',arrival:'13:00',preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
 const legacy={[item.id]:'prepared'},props={...base(),planTier:'premium',plans:[item],departurePreparationStatuses:legacy};
 const view=render(<TaskScheduleCalendar {...props}/>);
 expect(view.getByText('準備状態を確認')).toBeTruthy();expect(view.queryByText('準備完了')).toBeNull();
 const event={type:'departure_preparation_started',departurePlanId:item.id,departurePlanDate:item.date};
 view.rerender(<TaskScheduleCalendar {...props} behaviorEvents={[event]}/>);expect(view.getByText('準備中')).toBeTruthy();
 view.rerender(<TaskScheduleCalendar {...props} behaviorEvents={[{...event,type:'departure_preparation_completed'}]}/>);expect(view.getByText('準備完了')).toBeTruthy();
 expect(legacy).toEqual({[item.id]:'prepared'});
});

test.each([[2026, 1, 28], [2026, 10, 35], [2026, 4, 42]])('7列で4/5/6週を生成する %i-%i', (year, month, length) => {
  const cells = monthCells(year, month);
  expect(cells).toHaveLength(length);
  expect(cells[0].weekday).toBe(0);
  expect(cells.at(-1).weekday).toBe(6);
  expect(new Set(cells.map(c => c.key)).size).toBe(length);
});
test('隣接月の日付も実際の日付キーで生成する', () => {
  const cells = monthCells(2026, 4);
  expect(cells[0]).toMatchObject({ key: '2026-04-26', inMonth: false });
  expect(cells.at(-1)).toMatchObject({ key: '2026-06-06', inMonth: false });
});
test('うるう日を保持する', () => expect(monthCells(2024, 1).some(c => c.key === '2024-02-29')).toBe(true));
test.each(['free', 'premium'])('月表示は%sで利用できるが履歴/分析の判定は変えない', tier => {
  expect(hasPremiumAccess(tier, 'long_range_calendar')).toBe(true);
  expect(hasPremiumAccess(tier, 'full_history')).toBe(tier === 'premium');
  expect(hasPremiumAccess(tier, 'behavior_analysis')).toBe(tier === 'premium');
});
test.each(['free', 'premium'])('%sで月移動・日付選択・今日への復帰ができる', planTier => {
  const view = render(<TaskScheduleCalendar {...base()} planTier={planTier} plans={[plan('翌月', '2026-12-02')]} />);
  expect(view.queryByText('月表示 Premium')).toBeNull();
  fireEvent.press(view.getByLabelText('次の月'));
  expect(view.getByText('2026年 12月')).toBeTruthy();
  fireEvent.press(view.getByLabelText(/^2026年12月2日、単日1件/));
  expect(view.getByText('個人予定翌月')).toBeTruthy();
  expect(view.getByText('2026年12月2日 の予定')).toBeTruthy();
  fireEvent.press(view.getByLabelText('今日に戻る'));
  expect(view.getByText('2026年11月27日 の予定')).toBeTruthy();
});
test('前月/翌月のセルを選ぶと対象月と詳細が連動する', () => {
  const view = render(<TaskScheduleCalendar {...base()} focusDate="2026-05-01" plans={[plan('前月', '2026-04-26')]} />);
  fireEvent.press(view.getByLabelText(/^2026年4月26日、単日1件/));
  expect(view.getByText('2026年 4月')).toBeTruthy();
  expect(view.getByText('個人予定前月')).toBeTruthy();
});
test('個人予定は上限なしで詳細へ、セル内は最大3ドットと省略表示', () => {
  const props = base(); props.plans = Array.from({length: 8}, (_, i) => plan(String(i)));
  const view = render(<TaskScheduleCalendar {...props} />);
  expect(view.getAllByTestId(/^calendar-dot-2026-11-27-/)).toHaveLength(3);
  expect(view.getByText('8件')).toBeTruthy();
  expect(view.getByText('個人予定7')).toBeTruthy();
  expect(view.getAllByText('個人予定7')).toHaveLength(1);
  expect(props.plans).toHaveLength(8);
});
test('種類フィルターはドット件数と選択日詳細の双方に適用される', () => {
  const view = render(<TaskScheduleCalendar {...base()} tasks={[task('1')]} plans={[plan('1')]} />);
  expect(view.getByLabelText(/^2026年11月27日、今日、単日2件/)).toBeTruthy();
  fireEvent.press(view.getByText('予定'));
  expect(view.getByLabelText(/^2026年11月27日、今日、単日1件/)).toBeTruthy();
  expect(view.queryByText('個人TODO1')).toBeNull();
  expect(view.getByText('個人予定1')).toBeTruthy();
  fireEvent.press(view.getByText('やること'));
  expect(view.getByText('個人TODO1')).toBeTruthy();
  expect(view.queryByText('個人予定1')).toBeNull();
  fireEvent.press(view.getByText('すべて'));
  expect(view.getByLabelText(/^2026年11月27日、今日、単日2件/)).toBeTruthy();
});
test.each(['2026-11-27', '2026-11-28'])('複数日終日予定の暦日がUTC変換でずれない %s', date => {
  expect(externalEventOnDate({ startDate: '2026-11-27T00:00:00+14:00', endDate: '2026-11-29T00:00:00+14:00', allDay: true }, date)).toBe(true);
});
test('終日予定の終了日は排他、Date入力でも現地の暦日を使う', () => {
  const event = { startDate: new Date(2026, 10, 27), endDate: new Date(2026, 10, 29), allDay: true };
  expect(externalEventOnDate(event, '2026-11-28')).toBe(true);
  expect(externalEventOnDate(event, '2026-11-29')).toBe(false);
});
test('日跨ぎ予定は両日に表示し、午前0時ちょうどの終了は翌日に含めない', () => {
  const event = { startDate: new Date(2026, 10, 27, 23), endDate: new Date(2026, 10, 28, 1) };
  expect(externalEventOnDate(event, '2026-11-27')).toBe(true);
  expect(externalEventOnDate(event, '2026-11-28')).toBe(true);
  expect(externalEventOnDate({...event, endDate: new Date(2026, 10, 28)}, '2026-11-28')).toBe(false);
});
test('同じ外部レコードの重複取得を表示でだけ除去する', () => {
  const event = { id:'same', title:'外部予定', startDate: new Date(2026, 10, 27, 9), endDate: new Date(2026, 10, 27, 10) };
  const events = [event, {...event}];
  expect(uniqueCalendarEvents(events)).toHaveLength(1);
  const view = render(<TaskScheduleCalendar {...base()} externalEvents={events} />);
  expect(view.getAllByText('外部予定')).toHaveLength(1);
  expect(events).toHaveLength(2);
});
test('同じ外部シリーズIDでも別日に発生する予定は除去しない', () => {
  expect(uniqueCalendarEvents([{id: 'repeat', startDate: '2026-11-27T09:00:00Z'}, {id: 'repeat', startDate: '2026-11-28T09:00:00Z'}])).toHaveLength(2);
});
test('今日と選択日を区別し、固定heightで文字拡大を切らない', () => {
  const view = render(<CompactMonthGrid year={2026} month={10} today="2026-11-27" selectedDate="2026-11-28" designMode="dark" marks={{}} personalCount={()=>0} onSelect={noop} />);
  expect(view.getByLabelText(/^2026年11月28日、単日0件/).props.accessibilityState.selected).toBe(true);
  const today = view.getByLabelText(/^2026年11月27日、今日、単日0件/);
  expect(today.props.accessibilityState.selected).toBe(false);
  expect(StyleSheet.flatten(today.props.style).height).toBe('100%');
});
test.each(['minimal','dark','chic','photo'])('%sも共通データ/選択を利用、家族未利用時は架空メンバーを表示しない', designMode => {
  const view = render(<TaskScheduleCalendar {...base()} designMode={designMode} tasks={[task('1')]} />);
  expect(view.getByText('個人TODO1')).toBeTruthy();
  expect(view.queryByText('全員')).toBeNull();
  expect(view.queryByText('家族の今日')).toBeNull();
});
test.each(['monochrome','cool','warm','green','orange','yellow','blue','lightBlue','pink'])('Design %sでも同じ選択・予定データを維持', color => {
  const view = render(<TaskScheduleCalendar {...base()} designMode="chic" chicPalette={getDesignCheckThemeTokens(color)} plans={[plan('1')]} />);
  expect(view.getByText('個人予定1')).toBeTruthy();
  expect(view.getByLabelText(/^2026年11月27日、今日、単日1件/).props.accessibilityState.selected).toBe(true);
});
test.each([[2026,1,28],[2026,10,35],[2026,4,42]])('余分な週高を持たず44ptの操作下限を維持 %i-%i', (year, month, count) => {
  const view = render(<CompactMonthGrid year={year} month={month} today="2026-11-27" selectedDate="2026-11-28" designMode="minimal" marks={{}} personalCount={()=>0} onSelect={noop} />);
  const cells = view.getAllByRole('button');
  expect(cells).toHaveLength(count);
  cells.forEach(cell => {
    const style = StyleSheet.flatten(cell.props.style);
    expect(style.minHeight).toBe(44);
    expect(style.height).toBe('100%');
  });
});
test('日付のアクセシビリティ操作から目印を開き、従来の選択操作を維持する', () => {
  const onSetCalendarMark = jest.fn();
  const view = render(<TaskScheduleCalendar {...base()} tasks={[task('順序')]} onSetCalendarMark={onSetCalendarMark} />);
  const textOrder = JSON.stringify(view.toJSON());
  expect(view.queryByText('この日の目印')).toBeNull();expect(view.queryByLabelText('選択日の目印を設定')).toBeNull();expect(textOrder.indexOf('日付を長押しで目印を設定')).toBeLessThan(textOrder.lastIndexOf('個人TODO順序'));fireEvent(view.getAllByRole('button').find(n=>String(n.props.accessibilityLabel).includes('、今日')),'accessibilityAction',{nativeEvent:{actionName:'setMark'}});
  fireEvent.press(view.getByLabelText('🌸を目印にする'));
  expect(onSetCalendarMark).toHaveBeenCalledWith('2026-11-27', '🌸');
});
