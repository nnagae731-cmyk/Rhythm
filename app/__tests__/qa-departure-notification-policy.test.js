const { departureNotificationRevision, acceptsDepartureNotificationAction, shouldScheduleDepartureStage } = require('../features/departure/departureNotificationPolicy');
const plan = { id: 'p', date: '2026-11-29', title: '約束', arrival: '12:00', planMode: 'arrival_reverse', preparationMinutes: 30, travelMinutes: 30, bufferMinutes: 10 };
const facts = { started: false, prepared: false, departed: false };
const context = p => ({ departureDate: p.date, departureRevision: departureNotificationRevision(p) });

test.each(['PREPARING', 'PREPARED', 'DEPARTED', 'PREPARATION_SNOOZE', 'DEPARTURE_SNOOZE', 'PREPARE_LATER'])('現行予定の通知回答のみ受け入れる %s', action => {
 expect(acceptsDepartureNotificationAction(plan, context(plan), action, facts)).toBe(true);
 expect(acceptsDepartureNotificationAction(plan, undefined, action, facts)).toBe(false);
 expect(acceptsDepartureNotificationAction(plan, { departureDate: plan.date }, action, facts)).toBe(false);
 expect(acceptsDepartureNotificationAction(plan, { ...context(plan), departureDate: '2026-11-28' }, action, facts)).toBe(false);
 expect(acceptsDepartureNotificationAction(plan, context(plan), action, { ...facts, departed: true })).toBe(false);
});
test.each([
 { date: '2026-11-30' }, { arrival: '13:00' }, { preparationMinutes: 45 }, { travelMinutes: 50 },
 { bufferMinutes: 20 }, { planMode: 'calendar_only' }, { planMode: 'departure_reminder', departureTime: '11:00' },
 { title: '別の約束' }, { allDay: true }, { id: 'other' },
])('編集前の通知では更新後の予定を操作しない %j', update => {
 expect(acceptsDepartureNotificationAction({ ...plan, ...update }, context(plan), 'PREPARING', facts)).toBe(false);
});
test('準備開始・完了から古い通知で逆戻りさせない', () => {
 const started = { ...facts, started: true }, prepared = { ...started, prepared: true };
 for (const action of ['PREPARING', 'PREPARE_LATER', 'PREPARATION_SNOOZE']) expect(acceptsDepartureNotificationAction(plan, context(plan), action, started)).toBe(false);
 for (const action of ['PREPARING', 'PREPARED', 'PREPARE_LATER', 'PREPARATION_SNOOZE']) expect(acceptsDepartureNotificationAction(plan, context(plan), action, prepared)).toBe(false);
 expect(acceptsDepartureNotificationAction(plan, context(plan), 'DEPARTED', prepared)).toBe(true);
});
test('再起動時にも行動済みの準備・出発通知を復活させない', () => {
 for (const stage of ['wake_up', 'prepare']) {
  expect(shouldScheduleDepartureStage(facts, stage)).toBe(true);
  expect(shouldScheduleDepartureStage({ ...facts, started: true }, stage)).toBe(false);
  expect(shouldScheduleDepartureStage({ ...facts, prepared: true }, stage)).toBe(false);
 }
 for (const stage of ['wake_up', 'prepare', 'ten_minutes', 'leave_now', 'late_warning', 'follow_up_preparation', 'follow_up_departure']) expect(shouldScheduleDepartureStage({ ...facts, departed: true }, stage)).toBe(false);
 expect(shouldScheduleDepartureStage({ ...facts, prepared: true }, 'follow_up_preparation')).toBe(false);
 expect(shouldScheduleDepartureStage({ ...facts, prepared: true }, 'leave_now')).toBe(true);
});
