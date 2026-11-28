import type { RewardedAccessState } from './rewardedAccessStorage';
import { dateKey } from '../schedule/dateTimeUtils';

export function sharedImportProgress(state: RewardedAccessState, now = new Date()) {
  const saved = state.sharedCalendarImport;
  return saved?.date === dateKey(now) ? Math.min(2, Math.max(0, saved.watched)) : 0;
}
export function sharedImportUnlocked(state: RewardedAccessState, now = new Date()) { return sharedImportProgress(state, now) >= 2; }
export function grantSharedImport(state: RewardedAccessState, earnedAt: Date, earnedLocalDate?: string): RewardedAccessState {
  const date = earnedLocalDate ?? dateKey(earnedAt);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) throw Error('広告の日付を確認できません。');
  if (state.sharedCalendarImport && state.sharedCalendarImport.date > date) return state;
  const watched = state.sharedCalendarImport?.date === date ? state.sharedCalendarImport.watched : 0;
  return { ...state, sharedCalendarImport: { date, watched: Math.min(2, watched + 1) } };
}
