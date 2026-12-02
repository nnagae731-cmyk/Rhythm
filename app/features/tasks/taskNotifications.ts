import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { enqueueNotificationOperation } from '../notifications/notificationOperationQueue';

async function cancelPendingTaskNotificationsUnsafe(taskId: string, onCancelled?: (instanceId: string) => void) {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  const matches = pending.filter((request) => request.content.data?.taskId === taskId);
  await Promise.all(matches.map(async (request) => {
    await Notifications.cancelScheduledNotificationAsync(request.identifier);
    onCancelled?.(String(request.content.data?.notificationInstanceId ?? request.identifier));
  }));
}

const DIRTY_PREFIX = 'rhythm-task-notification-dirty-v1:';
const dirtyKey = (taskId: string) => DIRTY_PREFIX + encodeURIComponent(taskId);
export async function markTaskNotificationsDirty(taskId: string) {
  await AsyncStorage.setItem(dirtyKey(taskId), '1');
}

export async function reconcileTaskNotificationsUnsafe(taskId: string, operation: () => Promise<void>) {
  await markTaskNotificationsDirty(taskId);
  await operation();
  await AsyncStorage.removeItem(dirtyKey(taskId));
}

export async function getUnreconciledTaskNotificationIds(): Promise<string[]> {
  const keys = await AsyncStorage.getAllKeys();
  return keys.filter((key) => key.startsWith(DIRTY_PREFIX)).map((key) => decodeURIComponent(key.slice(DIRTY_PREFIX.length)));
}

export async function cancelPendingTaskNotifications(taskId: string, onCancelled?: (instanceId: string) => void) {
  return enqueueNotificationOperation(`task:${taskId}`, () => reconcileTaskNotificationsUnsafe(taskId, () => cancelPendingTaskNotificationsUnsafe(taskId, onCancelled)));
}

export { cancelPendingTaskNotificationsUnsafe };
