const { latestDepartureSnooze, departureStageDeferred } = require('../features/departure/departureSnooze');
const { departureNotificationRevision } = require('../features/departure/departureNotificationPolicy');
const plan = { id: 'snooze', date: '2026-11-29', title: '約束', arrival: '12:00', planMode: 'arrival_reverse', preparationMinutes: 30, travelMinutes: 30, bufferMinutes: 10 };
const event = (overrides = {}) => ({ id: 'a', eventKey: 'a', type: 'notification_action', notificationAction: 'snoozed', source: 'manual', version: 1,
  occurredAt: '2026-11-29T02:00:00Z', departureSnoozeUntil: '2026-11-29T02:10:00Z', departureSnoozePhase: 'preparation',
  departurePlanId: plan.id, departurePlanDate: plan.date, departureRevision: departureNotificationRevision(plan), ...overrides });

test('延期は絶対時刻を保存し、期限切れも現在から再延長しない', () => {
  expect(latestDepartureSnooze(plan, [event()], 'preparation').departureSnoozeUntil).toBe('2026-11-29T02:10:00Z');
  expect(latestDepartureSnooze(plan, [event()], 'departure')).toBeUndefined();
});
test('手動延期は通知回答とは別の行動種別で復元し、通知分析に捏造回答を作らない', () => {
  const manual = event({ type: 'departure_snoozed' });
  expect(latestDepartureSnooze(plan, [manual], 'preparation')).toBe(manual);
  expect([manual].filter(item => item.type === 'notification_action')).toHaveLength(0);
});
test.each([{ departurePlanId: 'other' }, { departurePlanDate: '2026-11-28' }, { departureRevision: 'old' },
  { notificationAction: 'completed' }, { departureSnoozeUntil: 'invalid' }, { occurredAt: 'invalid' },
  { departureSnoozeUntil: '2026-11-29T01:00:00Z' }, { departureSnoozeUntil: undefined }])('旧・別予定・不正な延期を復元しない %j', update => {
  expect(latestDepartureSnooze(plan, [event(update)], 'preparation')).toBeUndefined();
});
test.each(['departure_preparation_started', 'departure_preparation_completed', 'departure_started', 'departure_arrived'])('実際の行動で準備延期を無効化 %s', type => {
  const action = { ...event(), type };
  expect(latestDepartureSnooze(plan, [event(), action], 'preparation')).toBeUndefined();
});
test('出発延期は準備完了では無効化せず出発・到着で終わる', () => {
  const snooze = event({ departureSnoozePhase: 'departure' });
  expect(latestDepartureSnooze(plan, [snooze, event({ type: 'departure_preparation_completed' })], 'departure')).toBe(snooze);
  expect(latestDepartureSnooze(plan, [snooze, event({ type: 'departure_started' })], 'departure')).toBeUndefined();
});
test('配列順序でなく最新の延期だけ採用し、後続の旧通知を復活させない', () => {
  const newer = event({ eventKey: 'b', occurredAt: '2026-11-29T02:02:00Z', departureSnoozeUntil: '2026-11-29T02:07:00Z' });
  expect(latestDepartureSnooze(plan, [event(), newer], 'preparation')).toBe(newer);
});
test('延期対象の段階のみ抑制し、元の約束や別段階は書き換えない', () => {
  const before = JSON.stringify(plan), at = new Date('2026-11-29T02:05:00Z');
  expect(departureStageDeferred('prepare', at, [event()])).toBe(true);
  expect(departureStageDeferred('leave_now', at, [event()])).toBe(false);
  expect(departureStageDeferred('prepare', new Date('2026-11-29T02:11:00Z'), [event()])).toBe(false);
  expect(departureStageDeferred('leave_now', at, [event({ departureSnoozePhase: 'departure' })])).toBe(true);
  expect(JSON.stringify(plan)).toBe(before);
});
