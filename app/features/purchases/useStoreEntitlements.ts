import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { getActiveSubscriptions, getAvailablePurchases, subscriptionStatusIOS, type Purchase } from 'expo-iap';
import { STORE_PRODUCT_IDS } from './storeProducts';
import { effectiveEntitlements, grantDeadline, isOwnedPurchase, loadEntitlementSnapshot, premiumGrantsFromStore, PREMIUM_PRODUCT_IDS, saveEntitlementSnapshot, withStoreTimeout, type EntitlementCheckState, type EntitlementSnapshot } from './entitlementState';

export function useStoreEntitlements(connected: boolean, callbacks: {
  onPremiumEntitlement: (active: boolean) => void;
  onDesignCustomizeEntitlement: (active: boolean) => void;
}) {
  const [snapshot, setSnapshot] = useState<EntitlementSnapshot>({ version: 1 });
  const latest = useRef(snapshot);
  const [ready, setReady] = useState(false);
  const readyRef = useRef(false);
  const [clock, setClock] = useState(Date.now);
  const [premiumState, setPremiumStateValue] = useState<EntitlementCheckState>('not_checked');
  const [designState, setDesignStateValue] = useState<EntitlementCheckState>('not_checked');
  const verification = useRef<{ premium: EntitlementCheckState; design: EntitlementCheckState }>({ premium: 'not_checked', design: 'not_checked' });
  const setPremiumState = (value: EntitlementCheckState) => { verification.current.premium = value; if (alive.current) setPremiumStateValue(value); };
  const setDesignState = (value: EntitlementCheckState) => { verification.current.design = value; if (alive.current) setDesignStateValue(value); };
  const [availablePurchases, setAvailablePurchases] = useState<Purchase[]>([]);
  const hasConnected = useRef(false);
  const alive = useRef(true), connectedRef = useRef(connected), generation = useRef(0);
  connectedRef.current = connected;
  const callbackRef = useRef(callbacks); callbackRef.current = callbacks;
  const lastAttempt = useRef(0), inFlight = useRef<Promise<{ success: boolean; premium: boolean; designCustomize: boolean; error?: string }> | undefined>(undefined);
  const update = useCallback((value: EntitlementSnapshot) => {
    latest.current = value;
    if (alive.current) { setSnapshot(value); setClock(Date.now()); }
    void saveEntitlementSnapshot(value).catch(error => console.warn('Verified StoreKit cache could not be saved; session rights remain intact.', error));
  }, []);
  useEffect(() => {
    alive.current = true;
    const version = generation.current;
    void loadEntitlementSnapshot().then(value => {
      if (alive.current && generation.current === version) { latest.current = value; setSnapshot(value); }
    }).catch(error => console.warn('StoreKit cache unavailable; waiting for store verification.', error)).finally(() => {
      if (alive.current) { readyRef.current = true; setReady(true); }
    });
    return () => { alive.current = false; generation.current += 1; };
  }, []);

  const invalidate = useCallback(() => { generation.current += 1; }, []);
  const reconcile = useCallback((force = false) => {
    if (inFlight.current) return inFlight.current;
    const failure = (error: string) => { const effective = effectiveEntitlements(latest.current); return { success: false, premium: effective.premium, designCustomize: effective.design, error }; };
    if (!readyRef.current || !connectedRef.current || !alive.current) return Promise.resolve(failure('App Storeに接続できませんでした。'));
    if (!force && Date.now() - lastAttempt.current < 30_000) return Promise.resolve(failure('購入状態の再確認を待っています。'));
    const work = async () => {
      for (;;) {
        const version = generation.current;
        lastAttempt.current = Date.now();
        setPremiumState('checking'); setDesignState('checking');
        const [purchases, subscriptions] = await Promise.allSettled([
          withStoreTimeout(Promise.resolve().then(() => getAvailablePurchases({ alsoPublishToEventListenerIOS: false, onlyIncludeActiveItemsIOS: true }))),
          withStoreTimeout(Promise.resolve().then(() => getActiveSubscriptions(PREMIUM_PRODUCT_IDS))),
        ]);
        if (!alive.current) return failure('購入状態の確認を中断しました。');
        if (version !== generation.current) {
          if (!connectedRef.current) return failure('App Storeに接続できませんでした。');
          continue; // Never apply a pre-purchase/pre-connection-change snapshot.
        }
        if (purchases.status !== 'fulfilled' || !Array.isArray(purchases.value)) {
          setPremiumState('failed'); setDesignState('failed'); setClock(Date.now());
          return failure('購入状態を確認できませんでした。時間をおいて再確認してください。');
        }
        const at = Date.now(), available = purchases.value;
        const next: EntitlementSnapshot = { ...latest.current,
          design: { checkedAt: at, active: available.some(item => item.productId === STORE_PRODUCT_IDS.designCustomize && isOwnedPurchase(item)),
            transactionId: available.find(item => item.productId === STORE_PRODUCT_IDS.designCustomize && isOwnedPurchase(item))?.id },
        };
        let premiumError = false;
        try {
          const grants = await premiumGrantsFromStore(available,
            subscriptions.status === 'fulfilled' && Array.isArray(subscriptions.value) ? subscriptions.value : [],
            sku => Platform.OS === 'ios' ? withStoreTimeout(subscriptionStatusIOS(sku)) : Promise.reject(Error('購読期限を確認できませんでした。')), at);
          next.premium = { checkedAt: at, grants };
        } catch { premiumError = true; }
        if (!alive.current) return failure('購入状態の確認を中断しました。');
        if (version !== generation.current) continue;
        update(next);
        setAvailablePurchases(available);
        const current = effectiveEntitlements(next);
        setDesignState(current.design ? 'active' : 'inactive');
        setPremiumState(premiumError ? 'failed' : current.premium ? 'active' : 'inactive');
        return { success: !premiumError, premium: current.premium, designCustomize: current.design,
          ...(premiumError ? { error: '購読期限または猶予期間を確認できませんでした。' } : {}) };
      }
    };
    const pending = work().finally(() => { if (inFlight.current === pending) inFlight.current = undefined; });
    inFlight.current = pending;
    return pending;
  }, [update]);

  /** A verified successful StoreKit transaction is useful even when a later
   * query is temporarily offline. Never infer a subscription end date. */
  const acceptTransaction = useCallback(async (purchase: Purchase) => {
    invalidate();
    const version = generation.current;
    if (!isOwnedPurchase(purchase)) { await reconcile(true); return; }
    const at = Date.now();
    if (purchase.productId === STORE_PRODUCT_IDS.designCustomize) {
      update({ ...latest.current, design: { checkedAt: at, active: true, transactionId: purchase.id } });
    } else if (PREMIUM_PRODUCT_IDS.includes(purchase.productId)) {
      try {
        const grants = await premiumGrantsFromStore([purchase], [], sku => withStoreTimeout(subscriptionStatusIOS(sku)), at);
        const previousEnd = Math.max(0, ...latest.current.premium?.grants.map(grantDeadline) ?? []);
        if (version === generation.current && grants.length && Math.max(...grants.map(grantDeadline)) >= previousEnd) update({ ...latest.current, premium: { checkedAt: at, grants } });
      } catch { /* The subsequent store query decides; no invented expiration. */ }
    }
    await reconcile(true);
  }, [invalidate, reconcile, update]);

  useEffect(() => {
    if (!ready) return;
    invalidate();
    if (connected) { hasConnected.current = true; void reconcile(true); }
    else if (hasConnected.current) { setPremiumState('failed'); setDesignState('failed'); }
    else {
      setPremiumState('checking'); setDesignState('checking');
      const timer = setTimeout(() => { if (alive.current && !connectedRef.current) { setPremiumState('failed'); setDesignState('failed'); } }, 30_000);
      return () => clearTimeout(timer);
    }
  }, [connected, ready, invalidate, reconcile]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', value => {
      if (value === 'active') { setClock(Date.now()); void reconcile(); }
    });
    const periodic = setInterval(() => {
      if (AppState.currentState === 'active') { setClock(Date.now()); void reconcile(); }
    }, 5 * 60_000);
    return () => { subscription.remove(); clearInterval(periodic); };
  }, [reconcile]);
  useEffect(() => {
    const deadlines = snapshot.premium?.grants.map(grantDeadline).filter(at => at > clock) ?? [];
    if (!deadlines.length) return;
    const timer = setTimeout(() => {
      setClock(Date.now());
      if (AppState.currentState === 'active') void reconcile(true);
    }, Math.min(2_147_483_647, Math.max(1, Math.min(...deadlines) - Date.now())));
    return () => clearTimeout(timer);
  }, [snapshot, clock, reconcile]);
  const effective = effectiveEntitlements(snapshot, clock);
  useEffect(() => { if (ready && effective.premiumKnown) callbackRef.current.onPremiumEntitlement(effective.premium); }, [ready, effective.premiumKnown, effective.premium]);
  useEffect(() => { if (ready && effective.designKnown) callbackRef.current.onDesignCustomizeEntitlement(effective.design); }, [ready, effective.designKnown, effective.design]);
  return { reconcile, invalidate, acceptTransaction, snapshot, getSnapshot: () => latest.current, availablePurchases,
    effective: () => effectiveEntitlements(latest.current),
    premiumState, designState,
    premiumEntitlementResolved: ready && effective.premiumKnown,
    designEntitlementResolved: ready && effective.designKnown,
    entitlementsResolved: ready && effective.premiumKnown && effective.designKnown,
    canPurchase: ready && connected && ['active', 'inactive'].includes(premiumState) && ['active', 'inactive'].includes(designState),
    canPurchaseNow: () => alive.current && readyRef.current && connectedRef.current && ['active', 'inactive'].includes(verification.current.premium) && ['active', 'inactive'].includes(verification.current.design),
    checking: !ready || premiumState === 'checking' || designState === 'checking',
    checkFailed: premiumState === 'failed' || designState === 'failed',
  };
}
