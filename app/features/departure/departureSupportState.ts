import { BehaviorEvent } from '../../behaviorEvents';

export type DepartureSupportFacts = { started: boolean; prepared: boolean; departed: boolean; arrived?: boolean };

/** Occurrence-scoped facts only: clocks and configured times never become actions. */
export function getDepartureSupportFacts(events: BehaviorEvent[], planId: string, date: string): DepartureSupportFacts {
  const occurrence = events.filter(event => event.departurePlanId === planId && event.departurePlanDate === date);
  return {
    started: occurrence.some(event => event.type === 'departure_preparation_started'),
    prepared: occurrence.some(event => event.type === 'departure_preparation_completed'),
    departed: occurrence.some(event => event.type === 'departure_started'),
    ...(occurrence.some(event => event.type === 'departure_arrived') ? { arrived: true } : {}),
  };
}

export function canRecordPreparation(facts: DepartureSupportFacts, status: 'preparing' | 'prepared'): boolean {
  if (facts.arrived || facts.departed || facts.prepared) return false;
  return status === 'prepared' || !facts.started;
}

/** Undated legacy values remain stored, but cannot establish this occurrence's facts. */
export function getPreparationPresentation(events: BehaviorEvent[], planId: string, date: string, legacy?: unknown) {
  const facts = getDepartureSupportFacts(events, planId, date);
  const status = facts.prepared ? 'prepared' as const : facts.started ? 'preparing' as const : undefined;
  return { status, needsConfirmation: !status && !facts.departed && !facts.arrived && (legacy === 'preparing' || legacy === 'prepared') };
}

/** Presentation state is intentionally separate from the persisted action history. */
export function getDepartureDisplayPhase(facts: DepartureSupportFacts, now: Date, moments: { prepare: Date; leave: Date; arrival: Date }) {
  if (facts.arrived) return 'arrived' as const;
  if (facts.departed) return 'travel' as const;
  if (now.getTime() >= moments.arrival.getTime()) return 'late' as const;
  if (now.getTime() >= moments.leave.getTime()) return 'departure_due' as const;
  if (facts.prepared) return 'ready' as const;
  if (facts.started) return 'prepare' as const;
  return now.getTime() >= moments.prepare.getTime() ? 'preparation_due' as const : 'before' as const;
}
