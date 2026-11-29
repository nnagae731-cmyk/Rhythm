import type { DeparturePlan } from './types';
import { calculateArrivalEstimate, type DepartureEstimateDeferrals } from './features/departure/arrivalEstimate';
import { departureNotificationRevision } from './features/departure/departureNotificationPolicy';
import { dateKey } from './features/schedule/dateTimeUtils';

export type RecoveryAction = 'leave_now' | 'delay_arrival' | 'contact' | 'reschedule' | 'adjust_support';

export type RecoverySourcePlan = DeparturePlan;

export type RecoveryOption = {
  action: RecoveryAction;
  title: string;
  description: string;
  estimatedArrival: string;
  newArrival?: string;
  contactMessage?: string;
  estimatedArrivalAt?: string;
  remainingPreparationMinutes?: number;
  travelMinutes?: number;
};

export type RecoveryRecord = {
  id: string;
  planId: string;
  planTitle: string;
  action: RecoveryAction;
  occurredAt: string;
  originalArrival: string;
  estimatedArrival: string;
  newArrival?: string;
  planDate?: string;
  planRevision?: string;
  estimatedArrivalAt?: string;
  remainingPreparationMinutes?: number;
  travelMinutes?: number;
};

const formatClock = (date: Date) => `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

export function formatEstimateTime(value: Date, reference: Date) {
  if (!Number.isFinite(value.getTime())) return '時刻を確認してください';
  return `${dateKey(value) === dateKey(reference) ? '' : `${value.getMonth() + 1}/${value.getDate()} `}${formatClock(value)}`;
}

export function getRecoveryOptions(plan: RecoverySourcePlan, now = new Date(), draft?: { remainingPreparationMinutes: number; travelMinutes: number; departedAt?: string; deferrals?: DepartureEstimateDeferrals }): RecoveryOption[] {
  const remainingPreparationMinutes = draft?.remainingPreparationMinutes ?? plan.preparationMinutes;
  const travelMinutes = draft?.travelMinutes ?? plan.travelMinutes;
  const estimate = calculateArrivalEstimate(plan, now, remainingPreparationMinutes, travelMinutes, draft?.departedAt, draft?.deferrals);
  const immediate = calculateArrivalEstimate(plan, now, 0, travelMinutes);
  if (!estimate || !immediate) return [];
  const estimatedArrival = formatEstimateTime(estimate.estimatedAt, now);
  const shared = { estimatedArrival, estimatedArrivalAt: estimate.estimatedAt.toISOString(), remainingPreparationMinutes, travelMinutes };
  return [
    { ...shared, action: 'adjust_support', title: 'この見込みを反映', description: '約束の時刻や通知時刻は変更しません' },
    { ...shared, action: 'leave_now', title: '今から出発する', description: `${formatEstimateTime(immediate.estimatedAt, now)}ごろの到着見込みです`, estimatedArrival: formatEstimateTime(immediate.estimatedAt, now), estimatedArrivalAt: immediate.estimatedAt.toISOString(), remainingPreparationMinutes: 0 },
    { ...shared, action: 'delay_arrival', title: '予定時刻を変更する', description: '予定の編集画面で、確認してから変更します' },
    { ...shared, action: 'contact', title: estimate.lateMinutes > 0 ? '遅れる連絡文を作る' : '到着見込みを伝える', description: '確認・編集してから共有できます', contactMessage: estimate.lateMinutes > 0 ? `ごめん、到着が${estimatedArrival}頃になりそうです。少し遅れます。` : `到着は${estimatedArrival}頃の見込みです。` },
  ];
}

export function createRecoveryRecord(plan: RecoverySourcePlan, option: RecoveryOption, occurredAt = new Date()): RecoveryRecord | undefined {
  if (!plan.id) return undefined;
  const occurredAtIso = occurredAt.toISOString();
  return {
    id: `recovery:${plan.id}:${occurredAtIso}:${option.action}`,
    planId: plan.id,
    planTitle: plan.title,
    action: option.action,
    occurredAt: occurredAtIso,
    originalArrival: plan.arrival,
    estimatedArrival: option.estimatedArrival,
    newArrival: option.newArrival,
    planDate: plan.date,
    planRevision: departureNotificationRevision(plan),
    estimatedArrivalAt: option.estimatedArrivalAt,
    remainingPreparationMinutes: option.remainingPreparationMinutes,
    travelMinutes: option.travelMinutes,
  };
}

/** New mutations require current plan context. Legacy history remains readable, not replayable. */
export function isCurrentRecoveryRecord(plan: DeparturePlan, record: RecoveryRecord, departedAt?: string, deferrals?: DepartureEstimateDeferrals): boolean {
  if (record.planId !== plan.id || record.planDate !== plan.date || record.originalArrival !== plan.arrival
    || record.planRevision !== departureNotificationRevision(plan) || record.newArrival !== undefined
    || !Number.isFinite(Date.parse(record.occurredAt)) || record.id !== `recovery:${plan.id}:${record.occurredAt}:${record.action}`) return false;
  if (record.action !== 'leave_now' && record.action !== 'adjust_support') return false;
  const expected = getRecoveryOptions(plan, new Date(record.occurredAt), { remainingPreparationMinutes: record.remainingPreparationMinutes ?? NaN, travelMinutes: record.travelMinutes ?? NaN, departedAt, deferrals }).find(option => option.action === record.action);
  return Boolean(expected && expected.estimatedArrivalAt === record.estimatedArrivalAt && expected.estimatedArrival === record.estimatedArrival);
}
