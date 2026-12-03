import type { Task } from '../../types';
import { normalizeTaskDateKey } from '../schedule/scheduleConflict';

/** Dark surfaces must not become a bright veil with dark lettering. */
export function ceremonyPalette(colors: { surface: string; strong: string; soft: string; accent: string }, dark: boolean, mono = false) {
  return { backdrop: dark || mono ? colors.surface : colors.strong, ink: dark || mono ? colors.strong : colors.surface, glow: dark || mono ? colors.accent : colors.soft };
}

export const CEREMONY_MAIN_MESSAGE = '今日も、ぜんぶできた。';
export const CEREMONY_SUB_MESSAGE = '一日おつかれさま。';

/** Presentation geometry only; never changes eligibility/counts/daily claims. */
export function ceremonyLayout(width: number, height: number, mono: boolean, fontScale = 1) {
  const messageHeight = 88 * fontScale + 12 + 28 * fontScale;
  const messageY = Math.max(84, Math.min(height * 0.65, height - messageHeight - 28));
  // Ceremony only: reserve the flying jewel above the mouth as well as the glass.
  const flightHeadroom = mono ? 0 : 34, topGap = mono ? 0 : 60;
  const scale = Math.max(0.8, Math.min(mono ? 2.6 : 3.64, (width - 48) / 82, mono ? Math.max(78, messageY - 100) / 78 : Math.max(78, messageY - topGap - 20) / (78 + flightHeadroom)));
  const center = Math.max(mono ? 78 : topGap + (39 + flightHeadroom) * scale, Math.min(height * 0.36, messageY - 78 * scale / 2 - 20));
  return { scale, messageY, centerX: width / 2 - 41, centerY: center - 39 };
}

/** Personal Task[] only. Shared records must never enter this boundary. */
export function allDoneTargets(tasks: readonly Task[], day: string): Task[] {
  const routines = new Map<string, Task>();
  const regular: Task[] = [];
  for (const task of tasks) {
    const scheduled = normalizeTaskDateKey(task.scheduledDate);
    if (task.isRoutine) {
      if (task.routineEndedAt || (scheduled && scheduled !== day)) continue;
      const key = task.routineId ?? task.id, current = routines.get(key);
      if (!current || (task.createdAt ?? '') > (current.createdAt ?? '')) routines.set(key, task);
    } else if (!scheduled || scheduled <= day) regular.push(task);
  }
  return [...regular, ...routines.values()].filter(task => task.status !== 'skipped');
}

export function becameAllDone(before: readonly Task[], after: readonly Task[], completedIds: readonly string[], day: string) {
  const previous = allDoneTargets(before, day), next = allDoneTargets(after, day);
  return previous.some(task => !task.done) && next.length > 0 && next.every(task => task.done)
    && previous.some(task => !task.done && completedIds.includes(task.id) && next.some(item => item.id === task.id && item.done));
}

export type CeremonyReceipt = { day: string; account: string };
export const ceremonyStorageKey = (account: string) => `rhythm-achievement-day-v1:${encodeURIComponent(account)}`;
type Storage = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void> };
/** Serialize in-process claims; never alter task state. Record BEFORE showing. */
export function createCeremonyLedger(storage: Storage) {
  let queue = Promise.resolve();
  return {
    claim(account: string, day: string): Promise<CeremonyReceipt | undefined> {
      const operation = queue.then(async () => {
        if (!account.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
        const key = ceremonyStorageKey(account), raw = await storage.getItem(key);
        // Corrupt / unknown records fail closed, not an invitation to replay.
        if (raw !== null && !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return;
        if (raw !== null && raw >= day) return;
        await storage.setItem(key, day);
        return { account, day };
      });
      queue = operation.then(() => undefined, () => undefined);
      return operation;
    },
  };
}
