import type { BehaviorEvent } from '../../behaviorEvents';
import type { DepartureCheckIn } from '../../departureCheckIn';
import { hasRecordedArrival } from '../../departureCheckIn';
import type { RecoveryRecord } from '../../recovery';
import type { DeparturePlan } from '../../types';
import { getDepartureMoments } from '../schedule/scheduleConflict';
import { departureNotificationRevision } from './departureNotificationPolicy';
import { getDepartureSupportFacts } from './departureSupportState';
import { latestDepartureSnooze } from './departureSnooze';

export type DepartureEstimateDeferrals = { preparationUntil?: string; departureUntil?: string };

export const validSupportMinutes = (value: number) => Number.isFinite(value) && value >= 0 && Number.isSafeInteger(value);

export function calculateArrivalEstimate(plan: DeparturePlan, now: Date, remainingPreparationMinutes: number, travelMinutes: number, departedAt?: string, deferrals?: DepartureEstimateDeferrals) {
  if (!validSupportMinutes(remainingPreparationMinutes) || !validSupportMinutes(travelMinutes) || !Number.isFinite(now.getTime())) return undefined;
  const clock = /^(\d{1,2}):(\d{2})$/.exec(plan.arrival ?? '');
  const day = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(plan.date ?? '');
  if (!clock || Number(clock[1]) > 23 || Number(clock[2]) > 59 || !day) return undefined;
  const promisedAt = getDepartureMoments(plan).arrival;
  if (promisedAt.getFullYear() !== Number(day[1]) || promisedAt.getMonth() + 1 !== Number(day[2]) || promisedAt.getDate() !== Number(day[3])
    || promisedAt.getHours() !== Number(clock[1]) || promisedAt.getMinutes() !== Number(clock[2])) return undefined;
  const preparationUntil = deferrals?.preparationUntil ? Date.parse(deferrals.preparationUntil) : now.getTime();
  const departureUntil = deferrals?.departureUntil ? Date.parse(deferrals.departureUntil) : now.getTime();
  if (!departedAt && (!Number.isFinite(preparationUntil) || !Number.isFinite(departureUntil))) return undefined;
  // Departure deferral overlaps preparation; it is not added a second time.
  const leaveAt = departedAt ? new Date(departedAt) : new Date(Math.max(
    Math.max(now.getTime(), preparationUntil) + remainingPreparationMinutes * 60000, departureUntil));
  const estimatedAt = new Date(leaveAt.getTime() + travelMinutes * 60000);
  if (![promisedAt, leaveAt, estimatedAt].every(time => Number.isFinite(time.getTime()))) return undefined;
  return { promisedAt, leaveAt, estimatedAt, remainingPreparationMinutes: departedAt ? 0 : remainingPreparationMinutes, travelMinutes,
    waitingMinutes: departedAt ? 0 : Math.max(0, Math.ceil((leaveAt.getTime() - now.getTime() - remainingPreparationMinutes * 60000) / 60000)),
    lateMinutes: Math.max(0, Math.ceil((estimatedAt.getTime() - promisedAt.getTime()) / 60000)),
    spareMinutes: Math.max(0, Math.floor((promisedAt.getTime() - estimatedAt.getTime()) / 60000)) };
}

/** Adjustments stay in the existing private recovery history; changed occurrences/settings never adopt them. */
export function getDepartureEstimateContext(plan: DeparturePlan, now: Date, events: BehaviorEvent[] = [], checkIns: DepartureCheckIn[] = [], records: RecoveryRecord[] = []) {
  const facts = getDepartureSupportFacts(events, plan.id ?? '', plan.date);
  const occurrence = events.filter(event => event.departurePlanId === plan.id && event.departurePlanDate === plan.date);
  const actual = (type: BehaviorEvent['type']) => occurrence.find(event => event.type === type && Number.isFinite(Date.parse(event.actualAt ?? '')))?.actualAt;
  const checkIn = checkIns.find(record => record.planId === plan.id && record.date === plan.date);
  const departedAt = checkIn?.departedAt ?? actual('departure_started');
  const prepared = facts.prepared;
  const startedAt = actual('departure_preparation_started');
  const revision = departureNotificationRevision(plan);
  const adjustment = records.filter(record => record.planId === plan.id && record.planDate === plan.date && record.planRevision === revision
    && (record.action === 'adjust_support' || record.action === 'leave_now') && validSupportMinutes(record.remainingPreparationMinutes ?? NaN)
    && validSupportMinutes(record.travelMinutes ?? NaN) && Number.isFinite(Date.parse(record.occurredAt)))
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt) || b.id.localeCompare(a.id))[0];
  const base = adjustment?.remainingPreparationMinutes ?? plan.preparationMinutes;
  // Time elapsed is a suggestion, never evidence that preparation has completed.
  const anchor = startedAt ? Math.max(Date.parse(startedAt), adjustment ? Date.parse(adjustment.occurredAt) : -Infinity) : undefined;
  const elapsed = anchor !== undefined && anchor <= now.getTime() ? Math.floor((now.getTime() - anchor) / 60000) : 0;
  const remainingPreparationMinutes = prepared || departedAt ? 0 : Math.max(0, base - elapsed);
  const preparationSnooze = !departedAt ? latestDepartureSnooze(plan, events, 'preparation') : undefined;
  const departureSnooze = !departedAt ? latestDepartureSnooze(plan, events, 'departure') : undefined;
  const deferrals: DepartureEstimateDeferrals = {
    preparationUntil: preparationSnooze?.departureSnoozeUntil,
    departureUntil: departureSnooze?.departureSnoozeUntil,
  };
  return { remainingPreparationMinutes, travelMinutes: adjustment?.travelMinutes ?? plan.travelMinutes, departedAt, prepared, arrived: Boolean(facts.arrived || hasRecordedArrival(checkIn)),
    deferrals,
    needsPreparationConfirmation: !prepared && !departedAt && remainingPreparationMinutes === 0,
    preparationElapsedMinutes: startedAt && Date.parse(startedAt) <= now.getTime() ? Math.floor((now.getTime() - Date.parse(startedAt)) / 60000) : undefined };
}
