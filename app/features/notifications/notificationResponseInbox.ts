import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NotificationResponse } from 'expo-notifications';

export const RESPONSE_INBOX_KEY = 'rhythm-notification-response-inbox-v1';
type Entry = { response: NotificationResponse; receivedAt: number };
type Inbox = { pending: Record<string, Entry>; completed: Record<string, number> };
const MAX_AGE = 7 * 86400_000;
export function notificationResponseKey(response: NotificationResponse): string {
  return JSON.stringify([response.notification.request.identifier, response.notification.date ?? null, response.actionIdentifier, response.userText ?? null]);
}

/** Small durable inbox, not an action log. Failed work stays pending. All ingress
 * (live listener, cold-start cache, foreground retry) shares this serial path. */
export function createNotificationResponseInbox(options: {
  ready: () => boolean;
  process: (response: NotificationResponse, receivedAt: number) => Promise<void>;
  onError: (error: unknown) => void;
  onPending?: () => void;
}) {
  let queue: Promise<void> = Promise.resolve();
  let writes: Promise<unknown> = Promise.resolve();
  let active = true;
  // Keep uncommitted ingress in memory too if writing the inbox itself fails.
  const incoming = new Map<string, Entry>();
  const read = async (): Promise<Inbox> => {
    const raw = await AsyncStorage.getItem(RESPONSE_INBOX_KEY);
    const inbox: Inbox = raw ? JSON.parse(raw) : { pending: {}, completed: {} };
    if (!inbox.pending || !inbox.completed) throw Error('Notification inbox could not be read');
    return inbox;
  };
  // Serialize only disk read/modify/write, not the potentially slow action.
  // Thus another received answer is durable even while the first action waits
  // for root persistence/Native cancellation. A receipt merges the latest inbox
  // instead of overwriting answers that arrived during processing.
  const update = (change: (inbox: Inbox) => void) => {
    const write = writes.then(async () => {
      const inbox = await read();
      change(inbox);
      await AsyncStorage.setItem(RESPONSE_INBOX_KEY, JSON.stringify(inbox));
      return inbox;
    });
    writes = write.catch(() => undefined);
    return write;
  };
  const persistIncoming = async () => {
    const ingress = [...incoming];
    const now = Date.now();
    const inbox = await update(value => {
      for (const [key, at] of Object.entries(value.completed)) if (now - at > 90 * 86400_000) delete value.completed[key];
      for (const [key, entry] of ingress) {
        const deliveredAt = entry.response.notification.date;
        if (typeof deliveredAt === 'number' && now - deliveredAt > MAX_AGE) continue;
        if (!value.completed[key] && !value.pending[key]) value.pending[key] = entry;
      }
    });
    for (const [key, entry] of ingress) if (incoming.get(key) === entry) incoming.delete(key);
    if (Object.keys(inbox.pending).length) options.onPending?.();
  };
  const drain = async () => {
    await writes;
    const inbox = await read();
    const now = Date.now();
    for (const [key, entry] of Object.entries(inbox.pending)) {
      if (!active || !options.ready()) return;
      try {
        if (now - entry.receivedAt <= MAX_AGE) await options.process(entry.response, entry.receivedAt);
      } catch (error) {
        options.onError(error);
        continue; // One failed native action must not starve unrelated answers.
      }
      if (!active) return;
      // A process termination before this write replays the SAME intent/time.
      // The consumer must persist first and use idempotent notification IDs.
      await update(value => {
        delete value.pending[key];
        value.completed[key] = now;
      });
    }
  };
  const retry = async () => {
    try {
      await persistIncoming();
      queue = queue.then(drain).catch(options.onError);
      await queue;
    } catch (error) { options.onError(error); }
  };
  return {
    receive(response: NotificationResponse) {
      const key = notificationResponseKey(response);
      if (!incoming.has(key)) incoming.set(key, { response, receivedAt: Date.now() });
      return retry();
    },
    retry,
    stop: () => { active = false; },
  };
}
