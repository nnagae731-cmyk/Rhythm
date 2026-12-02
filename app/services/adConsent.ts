import { AppState } from 'react-native';
import { AdsConsent, type AdsConsentInfo } from 'react-native-google-mobile-ads';
import { fullscreenAdBusy } from './adSessionGate';

export type AdConsentState = {
  status: 'unknown' | 'checking' | 'allowed' | 'blocked' | 'failed';
  busy: boolean;
  canRequestAds: boolean;
  privacyRequired: boolean;
  message?: string;
};
let state: AdConsentState = { status: 'unknown', busy: false, canRequestAds: false, privacyRequired: false };
let updatedThisSession = false;
let flight: Promise<AdConsentState> | undefined;
let flightKind: 'gather' | 'privacy' | undefined;
const listeners = new Set<(value: AdConsentState) => void>();
const publish = (value: AdConsentState) => { state = value; listeners.forEach(listener => listener(value)); return value; };
export const getAdConsentState = () => state;
export const adConsentCanRequest = () => !state.busy && state.status === 'allowed' && state.canRequestAds;
export function subscribeAdConsent(listener: (value: AdConsentState) => void) {
  listeners.add(listener); listener(state); return () => { listeners.delete(listener); };
}
const foreground = () => AppState.currentState === 'active';
const unsafe = (): AdConsentState => ({ ...state, canRequestAds: false, message: '現在の操作が終わってから、もう一度広告をお試しください。' });
function fromInfo(info: AdsConsentInfo): AdConsentState {
  if (!info || typeof info.canRequestAds !== 'boolean') throw Error('Consent information unavailable');
  const allowed = info.canRequestAds === true;
  return { status: allowed ? 'allowed' : 'blocked', busy: false, canRequestAds: allowed,
    privacyRequired: info.privacyOptionsRequirementStatus === 'REQUIRED',
    ...(!allowed ? { message: '現在のプライバシー設定では広告を利用できません。設定の「広告のプライバシー設定」で確認するか、時間をおいて再試行してください。' } : {}) };
}
/** UMP owns persistence/region decisions. Never substitute an app-saved boolean
 * or the non-personalized request flag for the current SDK result. */
export function ensureAdConsent(safe: () => boolean = () => true, privacy = false, ownsRewardLock = false): Promise<AdConsentState> {
  if (!foreground() || !safe() || (fullscreenAdBusy() && (privacy || !ownsRewardLock))) return Promise.resolve(unsafe());
  const kind = privacy ? 'privacy' : 'gather';
  if (flight) return flightKind === kind ? flight.then(value => foreground() && safe() ? value : unsafe())
    : Promise.resolve({ ...unsafe(), message: '広告のプライバシー設定を確認中です。完了後に再試行してください。' });
  flightKind = kind;
  publish({ ...state, status: 'checking', busy: true, canRequestAds: false, message: undefined });
  const run = async () => {
    try {
      if (!AdsConsent?.requestInfoUpdate || !AdsConsent?.getConsentInfo || !AdsConsent?.loadAndShowConsentFormIfRequired) throw Error('UMP unavailable');
      if (!updatedThisSession) {
        const info = await AdsConsent.requestInfoUpdate();
        state = { ...state, privacyRequired: info.privacyOptionsRequirementStatus === 'REQUIRED' };
        updatedThisSession = true;
      }
      if (!foreground() || !safe()) return publish({ ...state, status: 'unknown', busy: false, canRequestAds: false, message: unsafe().message });
      if (privacy) {
        const before = await AdsConsent.getConsentInfo();
        if (!foreground() || !safe()) return publish({ ...state, status: 'unknown', busy: false, canRequestAds: false, message: unsafe().message });
        if (before.privacyOptionsRequirementStatus === 'REQUIRED') {
          if (!AdsConsent.showPrivacyOptionsForm) throw Error('Privacy options unavailable');
          await AdsConsent.showPrivacyOptionsForm();
        } else {
          return publish({ ...fromInfo(before), message: '現在、追加の同意設定は必要ありません。広告を利用できない場合は、時間をおいて再試行してください。' });
        }
      } else {
        await AdsConsent.loadAndShowConsentFormIfRequired();
      }
      const info = await AdsConsent.getConsentInfo();
      if (!foreground() || !safe()) return publish({ ...fromInfo(info), status: 'unknown', canRequestAds: false, message: unsafe().message });
      return publish(fromInfo(info));
    } catch {
      updatedThisSession = false;
      return publish({ ...state, status: 'failed', busy: false, canRequestAds: false,
        message: '広告の同意情報を確認できませんでした。通信状況を確認し、もう一度お試しください。広告は開始していません。' });
    }
  };
  const pending = run().finally(() => { if (flight === pending) { flight = undefined; flightKind = undefined; } });
  flight = pending;
  return pending;
}
export async function readAdPrivacyRequired() {
  try {
    if (!AdsConsent?.getConsentInfo) return state.privacyRequired;
    const info = await AdsConsent.getConsentInfo();
    publish({ ...state, privacyRequired: info.privacyOptionsRequirementStatus === 'REQUIRED' });
  } catch { /* Unknown is not evidence that an existing privacy entry is unnecessary. */ }
  return state.privacyRequired;
}
