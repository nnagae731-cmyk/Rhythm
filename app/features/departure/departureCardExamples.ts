import { createDeparturePreparationStartedEvent, createDeparturePreparationCompletedEvent, createDepartureStartedEvent, createDepartureArrivedEvent, type BehaviorEvent } from '../../behaviorEvents';
import { createDepartureCheckIn, type DepartureCheckIn } from '../../departureCheckIn';
import type { DeparturePlan } from '../../types';
import { getDepartureMoments } from '../schedule/scheduleConflict';
import { getDepartureSupportFacts } from './departureSupportState';
import { getDepartureEstimateContext } from './arrivalEstimate';

export const DEPARTURE_CARD_STATES = ['A','B','C','D','E','F','G','H'] as const;
export type DepartureCardExampleState = typeof DEPARTURE_CARD_STATES[number];

/** Pure sample data for the existing developer capture surface, never a root mutation. */
export function departureCardExample(state: DepartureCardExampleState) {
  const date = '2026-11-29';
  const at = (time: string) => new Date(`${date}T${time}:00`);
  const plan: DeparturePlan = { id: 'preview-departure-state', title: '待ち合わせ', date, arrival: '12:00',
    destination: '待ち合わせの場所', planMode: 'arrival_reverse', preparationMinutes: 30, travelMinutes: 30, bufferMinutes: 10 };
  const times = { A:'10:40', B:'10:50', C:'11:00', D:'11:10', E:'11:25', F:'11:40', G:'11:40', H:'12:05' };
  const now = at(times[state]), moments = getDepartureMoments(plan);
  const identity = { planId: plan.id!, planTitle: plan.title, planDate: date };
  const events: BehaviorEvent[] = [];
  if (state !== 'A' && state !== 'B') events.push(createDeparturePreparationStartedEvent({ ...identity,
    actualAt: at(state === 'F' ? '11:30' : '10:50'), scheduledAt: moments.prepare, departureSupportVersion: 1, source: 'system' }));
  if (state === 'D' || state === 'G' || state === 'H') events.push(createDeparturePreparationCompletedEvent({ ...identity, actualAt: at('11:10'), source: 'system' }));
  const checks: DepartureCheckIn[] = [];
  if (state === 'G' || state === 'H') {
    events.push(createDepartureStartedEvent({ ...identity, actualAt: at('11:30'), scheduledAt: moments.leave, source: 'system' }));
    checks.push(createDepartureCheckIn({ ...identity, date, plannedLeaveAt: moments.leave, departedAt: at('11:30') }));
  }
  if (state === 'H') { events.push(createDepartureArrivedEvent({ ...identity, actualAt: now })); checks[0]!.arrivedAt = now.toISOString(); }
  const facts = getDepartureSupportFacts(events, plan.id!, date);
  return { plan, now, facts, events, checks, prepared: facts.started, preparationCompleted: facts.prepared,
    departed: facts.departed, arrivalCompleted: facts.arrived, checkIn: checks[0],
    estimateContext: getDepartureEstimateContext(plan, now, events, checks) };
}
