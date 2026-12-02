import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ActiveSubscription, Purchase, SubscriptionStatusIOS } from 'expo-iap';
import { STORE_PRODUCT_IDS } from './storeProducts';

export type EntitlementCheckState = 'not_checked' | 'checking' | 'active' | 'inactive' | 'failed';
export type SubscriptionGrant = { productId: string; transactionId: string; expiresAt: number; graceUntil?: number };
export type EntitlementSnapshot = {
  version: 1;
  premium?: { checkedAt: number; grants: SubscriptionGrant[] };
  design?: { checkedAt: number; active: boolean; transactionId?: string };
};
export const ENTITLEMENT_CACHE_KEY = 'rhythm-store-entitlements-v1';
export const PREMIUM_PRODUCT_IDS: string[] = [STORE_PRODUCT_IDS.premiumMonthly, STORE_PRODUCT_IDS.premiumAnnual];
export async function withStoreTimeout<T>(work: Promise<T>, milliseconds = 30_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try { return await Promise.race([work, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('App Storeの応答を確認できませんでした。')), milliseconds); })]); }
  finally { if (timer) clearTimeout(timer); }
}
const timestamp = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;
export function isOwnedPurchase(purchase: Purchase) {
  return (purchase.purchaseState === 'purchased' || purchase.purchaseState === 'restored')
    && !('revocationDateIOS' in purchase && timestamp(purchase.revocationDateIOS))
    && !('isUpgradedIOS' in purchase && purchase.isUpgradedIOS === true);
}
export function grantDeadline(grant: SubscriptionGrant) { return Math.max(grant.expiresAt, grant.graceUntil ?? 0); }
export function effectiveEntitlements(snapshot: EntitlementSnapshot, now = Date.now()) {
  // A clock rollback must not turn an old verified subscription into unlimited access.
  const premiumKnown = Boolean(snapshot.premium && snapshot.premium.checkedAt <= now + 300_000);
  const designKnown = Boolean(snapshot.design && snapshot.design.checkedAt <= now + 300_000);
  return {
    premiumKnown, designKnown,
    premium: premiumKnown && snapshot.premium!.grants.some(grant => grantDeadline(grant) > now),
    design: designKnown && snapshot.design!.active === true,
  };
}
export function readEntitlementSnapshot(value: unknown): EntitlementSnapshot {
  const result: EntitlementSnapshot = { version: 1 };
  if (!value || typeof value !== 'object' || (value as { version?: unknown }).version !== 1) return result;
  const input = value as EntitlementSnapshot;
  if (timestamp(input.premium?.checkedAt) && Array.isArray(input.premium?.grants)
    && input.premium.grants.every(grant => grant && PREMIUM_PRODUCT_IDS.includes(grant.productId)
      && typeof grant.transactionId === 'string' && timestamp(grant.expiresAt)
      && (grant.graceUntil === undefined || timestamp(grant.graceUntil)))) result.premium = input.premium;
  if (timestamp(input.design?.checkedAt) && typeof input.design?.active === 'boolean') result.design = input.design;
  return result;
}
export async function loadEntitlementSnapshot() {
  const raw = await AsyncStorage.getItem(ENTITLEMENT_CACHE_KEY);
  return readEntitlementSnapshot(raw ? JSON.parse(raw) : undefined);
}
let cacheWrites: Promise<unknown> = Promise.resolve();
export function saveEntitlementSnapshot(snapshot: EntitlementSnapshot) {
  const body = JSON.stringify(snapshot);
  const write = cacheWrites.then(() => AsyncStorage.setItem(ENTITLEMENT_CACHE_KEY, body));
  cacheWrites = write.catch(() => undefined);
  return write;
}

/** The available-purchases query is explicitly active-only/currentEntitlements.
 * A successful empty array is authoritative; a thrown query is not an empty array.
 * ActiveSubscription data supplements dates, but never overwrites a newer query. */
export async function premiumGrantsFromStore(
  available: Purchase[], active: ActiveSubscription[],
  statuses: (sku: string) => Promise<SubscriptionStatusIOS[]>, now = Date.now(),
): Promise<SubscriptionGrant[]> {
  const grants: SubscriptionGrant[] = [];
  for (const purchase of available) {
    if (!PREMIUM_PRODUCT_IDS.includes(purchase.productId) || !isOwnedPurchase(purchase)) continue;
    const ios = purchase as Purchase & { expirationDateIOS?: number | null; renewalInfoIOS?: { gracePeriodExpirationDate?: number | null } | null };
    const matching = active.find(item => item.productId === purchase.productId && item.transactionId === purchase.id);
    const expiresAt = timestamp(ios.expirationDateIOS) ? ios.expirationDateIOS : matching?.expirationDateIOS;
    if (!timestamp(expiresAt)) throw Error('購読期限を確認できませんでした。');
    let graceUntil = ios.renewalInfoIOS?.gracePeriodExpirationDate ?? matching?.renewalInfoIOS?.gracePeriodExpirationDate ?? undefined;
    if (expiresAt <= now && !(timestamp(graceUntil) && graceUntil > now)) {
      const states = await statuses(purchase.productId);
      if (!Array.isArray(states)) throw Error('購読状態を確認できませんでした。');
      const grace = states.filter(state => state.state === 'inGracePeriod')
        .map(state => state.renewalInfo?.gracePeriodExpirationDate).filter(timestamp);
      graceUntil = grace.length ? Math.max(...grace) : undefined;
      if (!(timestamp(graceUntil) && graceUntil > now)
        && (!states.length || states.some(state => !['expired', 'revoked', 'inBillingRetryPeriod'].includes(state.state)))) throw Error('購読状態を確認できませんでした。');
    }
    if (expiresAt > now || (timestamp(graceUntil) && graceUntil > now)) {
      grants.push({ productId: purchase.productId, transactionId: purchase.id, expiresAt, ...(timestamp(graceUntil) ? { graceUntil } : {}) });
    }
  }
  return grants;
}
