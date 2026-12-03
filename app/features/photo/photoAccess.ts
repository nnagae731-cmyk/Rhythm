import type { RewardedAccessState } from '../ads/rewardedAccessStorage';
import { isUnlockActive, isPremiumDesignUnlocked, designRewardProgress } from '../ads/rewardedAccessLogic';
import { REWARDED_AD_RULES, type RewardedFeatureId } from '../ads/rewardedAccess';
import type { PhotoThemePhotoTarget } from '../../types';
export type PhotoKind = 'sample' | 'personal';
export const PHOTO_ACCESS_HOURS = REWARDED_AD_RULES.photoTop.unlockDurationHours;
export function isPhotoRewardFeature(id: RewardedFeatureId) { return id === 'photoTop' || id === 'photoBackground' || id === 'photoFocus'; }
export const PHOTO_TARGETS: readonly PhotoThemePhotoTarget[] = ['home', 'timeline', 'analysis', 'wish', 'background', 'focus', 'settings'];
export function rewardPhotoTarget(receipt: { featureId: RewardedFeatureId; photoTarget?: PhotoThemePhotoTarget }): PhotoThemePhotoTarget | undefined {
  const target = receipt.photoTarget ?? (receipt.featureId === 'photoBackground' ? 'background' : receipt.featureId === 'photoFocus' ? 'focus' : undefined);
  if (!target || !PHOTO_TARGETS.includes(target)) return undefined;
  if (receipt.featureId === 'photoBackground') return target === 'background' ? target : undefined;
  if (receipt.featureId === 'photoFocus') return target === 'focus' ? target : undefined;
  return receipt.featureId === 'photoTop' && target !== 'background' && target !== 'focus' ? target : undefined;
}
export function canUsePhotoKind(state: RewardedAccessState, kind: PhotoKind, target: PhotoThemePhotoTarget | undefined, now = new Date()): boolean {
  if (!target) return false;
  if (isPremiumDesignUnlocked(state, now)) return true;
  const grant = state.photoAccessByTarget?.[target];
  return kind === 'sample' ? grant?.sampleUnlocked === true : isUnlockActive(grant?.personalUnlockedUntil ?? null, now);
}
export function photoRewardProgress(state: RewardedAccessState, kind: PhotoKind, target: PhotoThemePhotoTarget | undefined, now = new Date()) {
  return canUsePhotoKind(state, kind, target, now) ? { current: 2, required: 2 } : designRewardProgress(state, now);
}
export function photoAccessLabel(state: RewardedAccessState, purchased: boolean, target: PhotoThemePhotoTarget, now = new Date()) {
  if (purchased) return '購入済み・期限なし';
  if (canUsePhotoKind(state, 'personal', target, now)) {
    const expiry = isPremiumDesignUnlocked(state, now) ? state.premiumDesign.unlockedUntil : state.photoAccessByTarget?.[target]?.personalUnlockedUntil;
    const days = Math.max(1, Math.ceil((new Date(expiry!).getTime() - now.getTime()) / 86400000));
    return isPremiumDesignUnlocked(state, now) ? `デザイン・写真全体：残り${days}日` : `以前の写真利用権：残り${days}日`;
  }
  return `${canUsePhotoKind(state, 'sample', target, now) ? '以前に解放したサンプルは引き続き利用可能。' : ''}広告2回で柄・写真カスタマイズ全体を3日間利用できます`;
}
