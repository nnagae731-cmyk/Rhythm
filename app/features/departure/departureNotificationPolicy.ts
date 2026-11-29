import { DeparturePlan } from '../../types';
import { getDeparturePlanMode } from './departurePlanMode';
import { DepartureSupportFacts } from './departureSupportState';
import type { DepartureNotificationAction } from './departureNotifications';

export type DepartureNotificationContext = { departureDate?: unknown; departureRevision?: unknown; departureStage?: unknown; departureSnoozeKey?: unknown };

/** Local stale-action detection, not an authorization token or a CloudKit permission. */
export function departureNotificationRevision(plan: DeparturePlan): string {
  return JSON.stringify([plan.id, plan.date, getDeparturePlanMode(plan), plan.arrival,
    plan.departureTime, plan.preparationMinutes, plan.travelMinutes, plan.bufferMinutes,
    plan.allDay === true, plan.title, plan.destination ?? '']);
}

export function acceptsDepartureNotificationAction(plan: DeparturePlan, context: DepartureNotificationContext | undefined,
  action: DepartureNotificationAction, facts: DepartureSupportFacts): boolean {
  if (!plan.id || plan.allDay || getDeparturePlanMode(plan) !== 'arrival_reverse') return false;
  // Old payloads remain navigable, but cannot safely mutate a possibly edited plan.
  if (context?.departureDate !== plan.date || context.departureRevision !== departureNotificationRevision(plan)) return false;
  if (facts.arrived || facts.departed) return false;
  if (action === 'RECOVER') return context.departureStage === 'late_warning';
  if (action === 'STILL_PREPARING') return context.departureStage === 'ten_minutes' && !facts.prepared;
  if (facts.prepared && action !== 'DEPARTED' && action !== 'DEPARTURE_SNOOZE') return false;
  if (facts.started && (action === 'PREPARING' || action === 'PREPARE_LATER' || action === 'PREPARATION_SNOOZE')) return false;
  return true;
}

export function shouldScheduleDepartureStage(facts: DepartureSupportFacts, stage: string): boolean {
  if (facts.arrived || facts.departed) return false;
  if (stage === 'wake_up' || stage === 'prepare') return !facts.started && !facts.prepared;
  if (stage === 'follow_up_preparation') return !facts.started && !facts.prepared;
  return true;
}
