const React = require('react');
const { render, fireEvent, cleanup } = require('@testing-library/react-native');
const { getDepartureSupportFacts, canRecordPreparation, getDepartureDisplayPhase } = require('../features/departure/departureSupportState');
const { createDeparturePreparationStartedEvent, createDeparturePreparationCompletedEvent, createDepartureStartedEvent, appendBehaviorEvent } = require('../behaviorEvents');
const { getPreparationObservations } = require('../features/departure/preparationLearning');
const { DepartureCountdownCard } = require('../screens/TimelineScreen');
const theme = require('../theme');
const dt = require('../features/schedule/dateTimeUtils');
const utils = require('../features/schedule/scheduleConflict');
const date = '2026-11-29';
const at = time => new Date(`${date}T${time}:00`);
const args = { planId: 'p', planTitle: '待ち合わせ', planDate: date, scheduledAt: at('10:50'), actualAt: at('10:50') };
const plan = { id: 'p', title: '待ち合わせ', date, arrival: '12:00', preparationMinutes: 30, travelMinutes: 30, bufferMinutes: 10, planMode: 'arrival_reverse' };
const moments = utils.getDepartureMoments(plan);
const empty = { started: false, prepared: false, departed: false };
afterEach(cleanup);

test.each([
 ['10:40', empty, 'before'],
 ['10:50', empty, 'preparation_due'],
 ['10:40', { ...empty, started: true }, 'prepare'],
 ['11:00', { ...empty, prepared: true }, 'ready'],
 ['11:20', empty, 'departure_due'],
 ['11:20', { ...empty, prepared: true }, 'departure_due'],
 ['12:00', empty, 'late'],
 ['12:10', { ...empty, departed: true }, 'travel'],
])('時計と行動を混同しない %s / %j', (time, facts, phase) => {
 const before = JSON.stringify(facts);
 expect(getDepartureDisplayPhase(facts, at(time), moments)).toBe(phase);
 expect(JSON.stringify(facts)).toBe(before);
});

test('同じIDでも別日の行動は混在せず、他予定の出発も混在しない', () => {
 const events = [createDeparturePreparationCompletedEvent({ ...args, planDate: '2026-11-28' }), createDepartureStartedEvent({ ...args, planId: 'other' })];
 expect(getDepartureSupportFacts(events, 'p', date)).toEqual(empty);
});
test('完了のみの回答で準備開始時刻を捏造しない・重複記録しない', () => {
 const event = createDeparturePreparationCompletedEvent(args);
 const events = appendBehaviorEvent(appendBehaviorEvent([], event), event);
 expect(events).toHaveLength(1);
 expect(getDepartureSupportFacts(events, 'p', date)).toEqual({ started: false, prepared: true, departed: false });
 expect(getPreparationObservations(events, [plan])).toEqual([]);
});
test('連続操作でも準備完了・出発から準備中へ逆戻りさせない', () => {
 expect(canRecordPreparation(empty, 'preparing')).toBe(true);
 expect(canRecordPreparation({ ...empty, started: true }, 'preparing')).toBe(false);
 expect(canRecordPreparation({ ...empty, started: true }, 'prepared')).toBe(true);
 for (const facts of [{ ...empty, prepared: true }, { ...empty, departed: true }]) {
  expect(canRecordPreparation(facts, 'preparing')).toBe(false);
  expect(canRecordPreparation(facts, 'prepared')).toBe(false);
 }
});
test('新しい学習は実準備完了まで、出発待ち時間を含めない', () => {
 const start = createDeparturePreparationStartedEvent({ ...args, departureSupportVersion: 1 });
 const departure = createDepartureStartedEvent({ ...args, actualAt: at('11:35') });
 expect(getPreparationObservations([start, departure], [plan])).toEqual([]);
 const completed = createDeparturePreparationCompletedEvent({ ...args, actualAt: at('11:20') });
 expect(getPreparationObservations([start, completed, departure], [plan])[0].minutes).toBe(30);
});
test('旧開始・出発の学習履歴を削除せず、明示完了があればそちらを優先', () => {
 const start = createDeparturePreparationStartedEvent(args);
 const departure = createDepartureStartedEvent({ ...args, actualAt: at('11:35') });
 expect(getPreparationObservations([start, departure], [plan])[0].minutes).toBe(45);
 const completed = createDeparturePreparationCompletedEvent({ ...args, actualAt: at('11:20') });
 expect(getPreparationObservations([start, completed, departure], [plan])[0].minutes).toBe(30);
});

function card(overrides = {}) {
 const onPrepare = jest.fn(), onDepart = jest.fn();
 const view = render(<DepartureCountdownCard plan={plan} now={at('11:00')} planTier="premium" designMode="minimal" prepared={false} departed={false} styles={{}} helpers={{ ...dt, ...utils, ...theme, getMapSearchTarget: () => '', openMapSearch: jest.fn() }} onPrepare={onPrepare} onDepart={onDepart} onStill={jest.fn()} onRecover={jest.fn()} onShare={jest.fn()} onPremium={jest.fn()} onEdit={jest.fn()} onDelete={jest.fn()} {...overrides} />);
 return { view, onPrepare, onDepart };
}

test.each(['preparing','prepared'])('旧日付なし状態%sは事実へ変換せず確認する',legacy=>{
 const {getPreparationPresentation}=require('../features/departure/departureSupportState');
 expect(getPreparationPresentation([],plan.id,plan.date,legacy)).toEqual({status:undefined,needsConfirmation:true});
});
test.each([{departurePlanId:'other'},{departurePlanDate:'2000-01-01'}])('別予定/別日の事実を現在の準備状態にしない %j',update=>{
 const {getPreparationPresentation}=require('../features/departure/departureSupportState');
 expect(getPreparationPresentation([{type:'departure_preparation_completed',departurePlanId:plan.id,departurePlanDate:plan.date,...update}],plan.id,plan.date,'prepared')).toEqual({status:undefined,needsConfirmation:true});
});
test.each([['departure_preparation_started','preparing'],['departure_preparation_completed','prepared']])('日付付き事実%sは旧値より優先する', (type,status)=>{
 const {getPreparationPresentation}=require('../features/departure/departureSupportState');
 expect(getPreparationPresentation([{type,departurePlanId:plan.id,departurePlanDate:plan.date}],plan.id,plan.date,'prepared')).toEqual({status,needsConfirmation:false});
});
test.each(['departure_started','departure_arrived'])('終了段階%sで旧準備確認へ戻らない', type=>{
 const {getPreparationPresentation}=require('../features/departure/departureSupportState');
 expect(getPreparationPresentation([{type,departurePlanId:plan.id,departurePlanDate:plan.date}],plan.id,plan.date,'prepared').needsConfirmation).toBe(false);
});
test.each([undefined,'invalid',{}])('不正/存在しない旧準備状態%jを補完しない',legacy=>{
 const {getPreparationPresentation}=require('../features/departure/departureSupportState');
 expect(getPreparationPresentation([],plan.id,plan.date,legacy)).toEqual({status:undefined,needsConfirmation:false});
});
test('実カードも再通知待ちを含む到着見込みを示し、準備済みにはしない', () => {
 const context = require('../features/departure/arrivalEstimate').getDepartureEstimateContext(plan, at('11:00'));
 const { view } = card({ estimateContext: { ...context, deferrals: { preparationUntil: at('11:10').toISOString() } } });
 expect(view.getByText('再通知の待ち 約10分を含む見込みです')).toBeTruthy();
 expect(view.getByText('遅刻見込み10分')).toBeTruthy();expect(view.getByText('予定を立て直す')).toBeTruthy();
 expect(view.queryByText('準備ができた')).toBeNull();expect(view.queryByText('移動中')).toBeNull();
});

test('実カードでは開始後に準備完了ボタン、完了後に出発ボタンを出す', () => {
 const { view, onPrepare, onDepart } = card({ prepared: true, status: 'preparing' });
 fireEvent.press(view.getByText('準備ができた'));
 expect(onPrepare).toHaveBeenCalledWith('p', 'prepared'); expect(onDepart).not.toHaveBeenCalled();
 view.unmount();
 const next = card({ prepared: true, preparationCompleted: true });
 fireEvent.press(next.view.getByText('今から出発する'));
 expect(next.onDepart).toHaveBeenCalledWith('p');
});
test('予定出発・到着時刻を過ぎても実カードに移動中や架空の到着チェックを出さない', () => {
 const { view } = card({ now: at('12:05') });
 expect(view.queryByText('移動中')).toBeNull();
 expect(view.queryAllByText('✓')).toHaveLength(0);
 expect(view.getByText('遅刻見込み65分')).toBeTruthy();
});
