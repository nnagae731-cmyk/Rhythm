import type { BehaviorEvent } from '../../behaviorEvents';
import { hasRecordedArrival, type DepartureCheckIn } from '../../departureCheckIn';
import type { DeparturePlan } from '../../types';
import { dateKey } from '../schedule/dateTimeUtils';
import { planDateKey } from '../schedule/scheduleConflict';
import { getDeparturePlanMode } from './departurePlanMode';
import { latestDepartureSnooze } from './departureSnooze';
import { getDepartureSupportFacts } from './departureSupportState';

export type DepartureClockSample = { wall: number; monotonic?: number; day: string; offset: number };
export function sampleDepartureClock(now: Date, monotonic?: number): DepartureClockSample {
  return { wall: now.getTime(), monotonic, day: dateKey(now), offset: now.getTimezoneOffset() };
}
/** Reuse the existing app clock: no extra timer or notification polling. */
export function departureClockChanged(previous: DepartureClockSample | undefined, next: DepartureClockSample): boolean {
  if (!previous) return false;
  if (previous.day !== next.day || previous.offset !== next.offset) return true;
  if (!Number.isFinite(previous.monotonic) || !Number.isFinite(next.monotonic) || next.monotonic! < previous.monotonic!) return false;
  return Math.abs((next.wall - previous.wall) - (next.monotonic! - previous.monotonic!)) > 60_000;
}

/** Pending/deleted IDs always get a cancellation retry; never rewrite user plans. */
export function departureReconciliationIds(plans: DeparturePlan[], events: BehaviorEvent[], checks: DepartureCheckIn[],
  pending: string[], premium: boolean, now: Date): string[] {
  const ids = new Set(pending);
  for (const plan of plans) {
    if (!plan.id || getDeparturePlanMode(plan) === 'calendar_only') continue;
    if (getDeparturePlanMode(plan) === 'arrival_reverse' && !premium) { ids.add(plan.id); continue; }
    const facts = getDepartureSupportFacts(events, plan.id, plan.date);
    const check = checks.find(item => item.planId === plan.id && item.date === plan.date);
    const ongoing = !facts.arrived && !hasRecordedArrival(check) && (facts.started || facts.prepared || facts.departed || Boolean(check));
    const deferred = (['preparation', 'departure'] as const).some(phase => {
      const intent = latestDepartureSnooze(plan, events, phase);
      return intent && Date.parse(intent.departureSnoozeUntil!) > now.getTime();
    });
    if (planDateKey(plan) >= dateKey(now) || ongoing || deferred) ids.add(plan.id);
  }
  return [...ids];
}
