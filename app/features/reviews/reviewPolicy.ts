import type { PersistedState } from '../../types';

export const REVIEW_STORAGE_KEY = 'rhythm-review-policy-v1';
export const DAY_MS = 86_400_000;
export type ReviewHistory = {
  version: 1;
  firstUsedAt: number;
  usedDays: string[];
  allDoneDays: string[];
  qualified: boolean;
  /** API reservations, not assertions that Apple's dialog appeared. Independent of analytics retention. */
  attempts: { at: number; appVersion: string; status: 'reserved' | 'invoked' | 'failed' | 'legacy' }[];
};
export const localReviewDay = (now: number) => {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const validTime = (s: unknown, now: number) => typeof s === 'string' && Number.isFinite(Date.parse(s)) && Date.parse(s) <= now;

/** Existing personal, explicit records only. Never infer Wish achievement from Actions. */
export function hasReviewMilestone(state: Partial<PersistedState>, now: number): boolean {
  const tasks = new Set((state.tasks ?? []).filter(t => t.done && !t.isRoutine && t.status !== 'skipped' && validTime(t.completedAt, now)).map(t => t.id));
  const events = state.behaviorEvents ?? [];
  const latest = new Map<string, typeof events[number]>();
  for (const e of events) {
    if (!e.taskId || e.routineId || !validTime(e.occurredAt, now) || !['task_completed', 'task_completion_reverted'].includes(e.type)) continue;
    const previous = latest.get(e.taskId);
    if (!previous || Date.parse(e.occurredAt) > Date.parse(previous.occurredAt) || (e.occurredAt === previous.occurredAt && e.type === 'task_completion_reverted')) latest.set(e.taskId, e);
  }
  const currentTasks = new Map((state.tasks ?? []).map(t => [t.id, t]));
  for (const [id, e] of latest) {
    const current = currentTasks.get(id);
    if (e.type === 'task_completed' && (!current || (current.done && !current.isRoutine && current.status !== 'skipped'))) tasks.add(id);
    else tasks.delete(id);
  }
  const focus = new Set((state.focusSessions ?? []).filter(s => validTime(s.completedAt, now) && validTime(s.startedAt, now) && Date.parse(s.completedAt) >= Date.parse(s.startedAt) && s.durationMinutes > 0).map(s => s.id));
  const departure = new Set((state.departureCheckIns ?? []).filter(s => validTime(s.departedAt, now)).map(s => `${s.planId}:${s.date}`));
  for (const e of events) if (e.departurePlanId && e.departurePlanDate && validTime(e.occurredAt, now) && ['departure_preparation_started', 'departure_preparation_completed', 'departure_started', 'departure_arrived'].includes(e.type)) departure.add(`${e.departurePlanId}:${e.departurePlanDate}`);
  const vision = Object.values(state.visionBoard?.achievementEvents ?? {}).some(e => e.status === 'achieved' && validTime(e.at, now));
  return tasks.size >= 20 || focus.size >= 5 || departure.size >= 3 || vision;
}

/** Unknown/corrupt records fail closed rather than reset the frequency limits. */
export function readReviewHistory(raw: string | null, now: number, firstUse?: string): ReviewHistory {
  if (raw === null) return { version: 1, firstUsedAt: validTime(firstUse, now) ? Date.parse(firstUse!) : now, usedDays: [], allDoneDays: [], qualified: false, attempts: [] };
  const s = JSON.parse(raw) as ReviewHistory;
  const days = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 3 && v.every(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= localReviewDay(now) && localReviewDay(Date.parse(`${d}T12:00:00`)) === d) && new Set(v).size === v.length;
  if (s.version !== 1 || !Number.isFinite(s.firstUsedAt) || s.firstUsedAt > now || !days(s.usedDays) || !days(s.allDoneDays) || typeof s.qualified !== 'boolean' || !Array.isArray(s.attempts) || s.attempts.some(a => !Number.isFinite(a.at) || a.at > now || !a.appVersion?.trim() || !['reserved', 'invoked', 'failed', 'legacy'].includes(a.status))) throw Error('Review history unavailable');
  return s;
}
export function reviewEligible(s: ReviewHistory, now: number, appVersion: string): boolean {
  return Boolean(appVersion.trim()) && now - s.firstUsedAt >= 3 * DAY_MS && s.usedDays.length >= 3
    && (s.qualified || s.allDoneDays.length >= 3)
    && !s.attempts.some(a => a.appVersion === appVersion || now - a.at < 90 * DAY_MS)
    && s.attempts.filter(a => now - a.at < 365 * DAY_MS).length < 3;
}
type Storage = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void> };
let queue = Promise.resolve();
export function createReviewLedger(storage: Storage) {
  function update<T>(now: number, firstUse: string | undefined, fn: (s: ReviewHistory) => T): Promise<T> {
    const work = queue.then(async () => {
      const state = readReviewHistory(await storage.getItem(REVIEW_STORAGE_KEY), now, firstUse);
      const result = fn(state);
      await storage.setItem(REVIEW_STORAGE_KEY, JSON.stringify(state));
      return result;
    });
    queue = work.then(() => undefined, () => undefined);
    return work;
  }
  return {
    observe(now: number, snapshot: Partial<PersistedState>, options: { used?: boolean; allDoneDay?: string; firstUse?: string; legacyAt?: string; appVersion: string }) {
      return update(now, options.firstUse, s => {
        const day = localReviewDay(now);
        if (options.used && s.usedDays.length < 3 && !s.usedDays.includes(day)) s.usedDays.push(day);
        if (options.allDoneDay === day && s.allDoneDays.length < 3 && !s.allDoneDays.includes(day)) s.allDoneDays.push(day);
        s.qualified ||= hasReviewMilestone(snapshot, now);
        if (options.legacyAt) {
          if (!options.appVersion.trim() || !validTime(options.legacyAt, now)) throw Error('Legacy review history unavailable');
          if (!s.attempts.some(a => a.at === Date.parse(options.legacyAt!))) s.attempts.push({ at: Date.parse(options.legacyAt), appVersion: options.appVersion, status: 'legacy' });
        }
      });
    },
    async request(now: number, appVersion: string, safe: () => boolean, api: { isAvailableAsync(): Promise<boolean>; requestReview(): Promise<void> }) {
      if (!safe() || !appVersion.trim() || !await api.isAvailableAsync() || !safe()) return false;
      const reserved = await update(now, undefined, s => {
        if (!safe() || !reviewEligible(s, now, appVersion)) return false;
        s.attempts.push({ at: now, appVersion, status: 'reserved' });
        return true;
      });
      if (!reserved) return false;
      // Interrupted reservations consume the limit: crash safety over repeated prompts.
      if (!safe()) return false;
      let status: 'invoked' | 'failed' = 'invoked';
      try { await api.requestReview(); } catch { status = 'failed'; }
      await update(Math.max(now, Date.now()), undefined, s => {
        const attempt = s.attempts.find(a => a.at === now && a.appVersion === appVersion);
        if (attempt) attempt.status = status;
      });
      return true;
    },
  };
}
