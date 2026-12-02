import mobileAds, {
  AdEventType,
  RewardedAd,
  RewardedAdEventType,
  TestIds,
} from 'react-native-google-mobile-ads';
import {beginFullscreenAd,endFullscreenAd,noteRewardViewed} from './adSessionGate';
import { AppState } from 'react-native';
import { adConsentCanRequest, ensureAdConsent, getAdConsentState } from './adConsent';

let initialized = false;
let initialization: Promise<void> | undefined;
let failureMessage: string | undefined;
let rewardSafety = () => true;
export const setRewardedAdSafety = (safe: () => boolean) => { rewardSafety = safe; };
export const getRewardedAdFailureMessage = () => failureMessage;
const safeReward = () => AppState.currentState === 'active' && rewardSafety();
let rewardedRequestActive = false;
const REWARDED_OPERATION_TIMEOUT_MS = 15_000;
const REWARDED_SHOW_WATCHDOG_TIMEOUT_MS = 120_000;
const isProductionAds = process.env.EXPO_PUBLIC_RHYTHM_ADS_ENV === 'production' || process.env.RHYTHM_ADS_ENV === 'production';
const productionRewardedUnitId = process.env.EXPO_PUBLIC_RHYTHM_REWARDED_AD_UNIT_ID;
const rewardedUnitId = isProductionAds ? productionRewardedUnitId : TestIds.REWARDED;

function describeAdError(error: unknown) {
  if (typeof error === 'object' && error !== null) {
    const candidate = error as { code?: unknown; message?: unknown };
    if (candidate.code !== undefined || candidate.message !== undefined) {
      try {
        return JSON.stringify({ code: candidate.code, message: candidate.message });
      } catch {
        return String(error);
      }
    }
  }
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

export async function initializeMobileAds() {
  if (!adConsentCanRequest()) throw Error('Advertising consent is not confirmed');
  if (initialized) {
    return;
  }
  if (initialization) return initialization;
  if (__DEV__) console.log('[Ads] initialize:start');
  try {
    initialization = mobileAds().initialize().then(() => { initialized = true; }).finally(() => { initialization = undefined; });
    await initialization;
    initialized = true;
    if (__DEV__) console.log('[Ads] initialize:success');
  } catch (error) {
    if (__DEV__) console.log('[Ads] initialize:error', describeAdError(error));
    throw error;
  }
}

// The legacy export name is kept for existing callers; the unit is selected
// from the build environment (Google's test unit in development, production
// unit in a configured production build).
export function createTestRewardedAd() {
  if (!rewardedUnitId || !adConsentCanRequest() || !safeReward()) return undefined;
  return RewardedAd.createForAdRequest(rewardedUnitId, {
    requestNonPersonalizedAdsOnly: true,
  });
}

/**
 * Shows one configured rewarded ad and resolves only when EARNED_REWARD fires.
 * Closing or failing the ad never grants access.
 */
export function showTestRewardedAd(onEarned?: () => void): Promise<boolean> {
  failureMessage = undefined;
  if (isProductionAds && !productionRewardedUnitId) {
    failureMessage = '広告の配信設定を確認できません。時間をおいて再試行してください。';
    if (__DEV__) console.log('[Ads] production rewarded unit is not configured');
    return Promise.resolve(false);
  }
  if (rewardedRequestActive) {
    failureMessage = '広告を準備しています。完了までお待ちください。';
    return Promise.resolve(false);
  }
  if (!safeReward()) { failureMessage = '現在の操作が終わってから、もう一度広告をお試しください。'; return Promise.resolve(false); }
  if (!beginFullscreenAd('rewarded')) { failureMessage = '他の広告を表示中です。終了後に再試行してください。'; return Promise.resolve(false); }
  rewardedRequestActive = true;
  return (async () => {
    let initializationTimeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const consent = await ensureAdConsent(safeReward, false, true);
      if (!consent.canRequestAds || !adConsentCanRequest() || !safeReward()) {
        failureMessage = consent.message ?? '広告の同意設定を確認後、再試行してください。';
        rewardedRequestActive = false;
        return false;
      }
      // The native SDK can remain pending when a development build has no
      // network/ad callback. Bound initialization as well as the ad itself so
      // callers never leave their modal permanently locked.
      await Promise.race([
        initializeMobileAds(),
        new Promise<never>((_, reject) => { initializationTimeout = setTimeout(() => reject(new Error('Rewarded SDK initialization timed out')), REWARDED_OPERATION_TIMEOUT_MS); }),
      ]);
    } catch (error) {
      failureMessage = getAdConsentState().message ?? '広告を準備できませんでした。通信状況を確認し、もう一度お試しください。';
      if (__DEV__) {
        if (error instanceof Error && error.message.includes('timed out')) console.log('[Ads] timeout');
        else console.log('[Ads] initialize:error', describeAdError(error));
      }
      rewardedRequestActive = false;
      return false;
    } finally {
      if (initializationTimeout) clearTimeout(initializationTimeout);
    }
    return new Promise<boolean>((resolve) => {
      let rewardedAd: ReturnType<typeof createTestRewardedAd>;
      try {
        rewardedAd = createTestRewardedAd();
        if (!rewardedAd) {
          rewardedRequestActive = false;
          resolve(false);
          return;
        }
      } catch (error) {
        if (__DEV__) console.log('[Ads] show:error', describeAdError(error));
        rewardedRequestActive = false;
        resolve(false);
        return;
      }
      let settled = false;
      let earned = false;
      let unsubscribeLoaded: () => void = () => undefined;
      let unsubscribeReward: () => void = () => undefined;
      let unsubscribeOpened: () => void = () => undefined;
      let unsubscribeClosed: () => void = () => undefined;
      let unsubscribeError: () => void = () => undefined;
      let loadTimeoutId: ReturnType<typeof setTimeout> | undefined;
      let showWatchdogId: ReturnType<typeof setTimeout> | undefined;
      const finish = (value: boolean) => {
        if (settled) return;
        settled = true;
        if (loadTimeoutId) clearTimeout(loadTimeoutId);
        if (showWatchdogId) clearTimeout(showWatchdogId);
        unsubscribeLoaded();
        unsubscribeReward();
        unsubscribeOpened();
        unsubscribeClosed();
        unsubscribeError();
        rewardedRequestActive = false;
        resolve(value);
      };
      try {
        unsubscribeLoaded = rewardedAd.addAdEventListener(RewardedAdEventType.LOADED, () => {
          if (!safeReward() || !adConsentCanRequest()) { failureMessage = '現在の操作が終わってから広告を再試行してください。'; finish(false); return; }
          if (__DEV__) console.log('[Ads] loaded');
          if (loadTimeoutId) clearTimeout(loadTimeoutId);
          if (__DEV__) console.log('[Ads] show:start');
          showWatchdogId = setTimeout(() => {
            if (__DEV__) console.log('[Ads] timeout');
            finish(false);
          }, REWARDED_SHOW_WATCHDOG_TIMEOUT_MS);
          try {
            void rewardedAd.show().catch((error) => {
              if (__DEV__) console.log('[Ads] show:error', describeAdError(error));
              finish(false);
            });
          } catch (error) {
            if (__DEV__) console.log('[Ads] show:error', describeAdError(error));
            finish(false);
          }
        });
        unsubscribeReward = rewardedAd.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
          if (settled || earned) return;
          earned = true;
          noteRewardViewed();
          // Record entitlement evidence immediately, not after CLOSED. The
          // caller handles asynchronous persistence failures without losing
          // the fact that this ad was already earned.
          try { onEarned?.(); } catch (error) { console.warn('[Ads] Earned receipt could not be recorded.', error); }
          if (__DEV__) console.log('[Ads] earned');
        });
        if(AdEventType.OPENED)unsubscribeOpened=rewardedAd.addAdEventListener(AdEventType.OPENED,()=>noteRewardViewed());
        unsubscribeClosed = rewardedAd.addAdEventListener(AdEventType.CLOSED, () => {
          if (__DEV__) console.log('[Ads] closed');
          finish(earned);
        });
        unsubscribeError = rewardedAd.addAdEventListener(AdEventType.ERROR, (error) => {
          if (__DEV__) console.log('[Ads] show:error', describeAdError(error));
          finish(false);
        });
        // Bound only the loading phase. Once LOADED fires, a separate
        // generous watchdog covers a stalled presentation without cutting off
        // a normal-length rewarded video.
        loadTimeoutId = setTimeout(() => {
          if (__DEV__) console.log('[Ads] timeout');
          finish(false);
        }, REWARDED_OPERATION_TIMEOUT_MS);
        if (__DEV__) console.log('[Ads] load:start');
        rewardedAd.load();
      } catch (error) {
        if (__DEV__) console.log('[Ads] show:error', describeAdError(error));
        finish(false);
      }
    });
  })().finally(()=>endFullscreenAd('rewarded'));
}
