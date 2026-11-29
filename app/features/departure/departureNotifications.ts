import * as Notifications from 'expo-notifications';
import { enqueueNotificationOperation } from '../notifications/notificationOperationQueue';
import { reconcileNotificationOperation } from '../notifications/pendingReconciliation';

async function cancelPendingDepartureNotificationsUnsafe(planId: string, onCancelled?: (instanceId: string) => void) {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  const matches = pending.filter((request) => request.content.data?.departurePlanId === planId);
  await Promise.all(matches.map(async (request) => {
    await Notifications.cancelScheduledNotificationAsync(request.identifier);
    onCancelled?.(String(request.content.data?.notificationInstanceId ?? request.identifier));
  }));
}

export async function cancelPendingDepartureNotifications(planId: string, onCancelled?: (instanceId: string) => void) {
  return enqueueNotificationOperation(`departure:${planId}`, () => reconcileNotificationOperation('departure', planId, () => cancelPendingDepartureNotificationsUnsafe(planId, onCancelled)));
}

export { cancelPendingDepartureNotificationsUnsafe };

// Keep the existing action identifiers. Mutation additionally requires the
// current occurrence/revision payload; legacy payloads still support navigation.
export type DepartureNotificationAction = 'DEPARTED' | 'PREPARING' | 'PREPARED' | 'PREPARE_LATER' | 'DEPARTURE_SNOOZE' | 'PREPARATION_SNOOZE' | 'STILL_PREPARING' | 'RECOVER';

export const departureNotificationActions: readonly DepartureNotificationAction[] = ['DEPARTED', 'PREPARING', 'PREPARED', 'PREPARE_LATER', 'DEPARTURE_SNOOZE', 'PREPARATION_SNOOZE', 'STILL_PREPARING', 'RECOVER'];

export function departureCategoryForStage(stage: string, prepared = false): string {
  if (stage === 'wake_up') return 'PREPARATION_EARLY_ACTIONS';
  if (stage === 'prepare' || stage === 'follow_up_preparation') return 'PREPARATION_DUE_ACTIONS';
  if (stage === 'ten_minutes' && !prepared) return 'DEPARTURE_READY_ACTIONS';
  if (stage === 'late_warning') return 'DEPARTURE_LATE_ACTIONS';
  return 'DEPARTURE_ACTIONS';
}
