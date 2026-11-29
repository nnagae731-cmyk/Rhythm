import { BehaviorEvent } from '../../behaviorEvents';
import { DeparturePlan } from '../../types';
import { departureNotificationRevision } from './departureNotificationPolicy';
import { getDepartureSupportFacts } from './departureSupportState';
import { getDepartureMoments } from '../schedule/scheduleConflict';

export type DepartureSnoozePhase = 'preparation' | 'departure';
export type DepartureNotificationTiming = 5 | 10 | 'scheduled';

/** A scheduled-time reminder is exact and cannot silently become a relative delay. */
export function departureSnoozeRequest(plan: DeparturePlan, phase: DepartureSnoozePhase, now: Date, delaySeconds?: number, scheduledUntil?: string) {
  const seconds = delaySeconds ?? (phase === 'preparation' ? 600 : 300);
  if (!Number.isFinite(now.getTime())) return undefined;
  if (scheduledUntil !== undefined) {
    const leave = getDepartureMoments(plan).leave;
    if (phase !== 'departure' || !Number.isFinite(leave.getTime()) || leave.getTime() <= now.getTime()
      || scheduledUntil !== leave.toISOString()) return undefined;
    return { signature: `scheduled:${scheduledUntil}`, until: scheduledUntil };
  }
  if (!Number.isSafeInteger(seconds) || seconds <= 0) return undefined;
  const until = new Date(now.getTime() + seconds * 1000);
  if (!Number.isFinite(until.getTime())) return undefined;
  return { signature: `delay:${seconds}`, until: until.toISOString() };
}

/** Expired intents remain identifiable: never extend them relative to a restart. */
export function latestDepartureSnooze(plan: DeparturePlan, events: BehaviorEvent[], phase: DepartureSnoozePhase): BehaviorEvent | undefined {
  const revision = departureNotificationRevision(plan);
  const facts = getDepartureSupportFacts(events, plan.id ?? '', plan.date);
  if (facts.arrived || facts.departed || (phase === 'preparation' && (facts.started || facts.prepared))) return;
  return events.filter(event => (event.type === 'notification_action' || event.type === 'departure_snoozed') && event.notificationAction === 'snoozed'
    && event.departurePlanId === plan.id && event.departurePlanDate === plan.date
    && event.departureRevision === revision && event.departureSnoozePhase === phase
    && Number.isFinite(Date.parse(event.occurredAt)) && Number.isFinite(Date.parse(event.departureSnoozeUntil ?? ''))
    && Date.parse(event.departureSnoozeUntil!) > Date.parse(event.occurredAt))
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt) || b.eventKey.localeCompare(a.eventKey))[0];
}

export function departureStageDeferred(stage: string, scheduledAt: Date, intents: (BehaviorEvent | undefined)[]): boolean {
  return intents.some(intent => {
    if (!intent) return false;
    const relevant = intent.departureSnoozePhase === 'preparation'
      ? stage === 'wake_up' || stage === 'prepare'
      : stage === 'ten_minutes' || stage === 'leave_now' || stage === 'late_warning';
    return relevant && scheduledAt.getTime() <= Date.parse(intent.departureSnoozeUntil!);
  });
}
