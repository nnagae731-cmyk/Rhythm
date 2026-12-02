import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { ErrorCode, fetchProducts as fetchProductsDirect, getStorefront, isEligibleForIntroOfferIOS, type Product, type ProductSubscription, syncIOS, type Purchase, useIAP } from 'expo-iap';
import { PremiumPlan, STORE_PRODUCT_IDS } from './storeProducts';
import { useStoreEntitlements } from './useStoreEntitlements';
import { withStoreTimeout, PREMIUM_PRODUCT_IDS, type EntitlementCheckState } from './entitlementState';
import { createStoreOperationGate, INITIAL_STORE_OPERATION, type StoreOperationState } from './storeOperationGate';

export type StoreProduct = {
  displayPrice: string;
  periodLabel: string;
  amount?: number;
  currency?: string;
  /** StoreKit introductory free-trial text, shown only when this Apple ID is eligible. */
  introductoryTrialLabel?: string;
  introductoryTrialEligible?: boolean;
};

export type StoreKitStatus = 'loading' | 'ready' | 'unavailable';

export type { StorePurchaseResult } from './storeOperationGate';

function logStoreKitDiagnostic(event: string, details: Record<string, unknown> = {}) {
  if (!__DEV__) return;
  console.log(`[PremiumDiagnostic] ${event}`, {
    timestamp: new Date().toISOString(),
    plan: 'unknown',
    purchaseStatus: 'unknown',
    planTier: 'unknown',
    modalVisible: false,
    entitlementsResolved: false,
    pending: false,
    ...details,
  });
}

export type PremiumTrialStarted = {
  productId: string;
  trialEndAt: number;
  displayPrice?: string;
  trialLabel?: string;
};

function productToDisplay(product: Product | ProductSubscription | undefined, periodLabel: string, introductoryTrial?: Pick<StoreProduct, 'introductoryTrialLabel' | 'introductoryTrialEligible'>): StoreProduct | undefined {
  if (!product) return undefined;
  return {
    displayPrice: product.displayPrice,
    periodLabel,
    amount: typeof product.price === 'number' ? product.price : undefined,
    currency: product.currency,
    ...introductoryTrial,
  };
}

function introductoryFreeTrial(product: ProductSubscription | undefined): { label: string; subscriptionGroupId: string } | undefined {
  if (!product || product.platform !== 'ios') return undefined;
  const offer = product.subscriptionInfoIOS?.introductoryOffer;
  if (!offer || offer.type !== 'introductory' || offer.paymentMode !== 'free-trial' || offer.period.value < 1 || !product.subscriptionInfoIOS?.subscriptionGroupId) return undefined;
  const unit = offer.period.unit === 'day' ? '日間' : offer.period.unit === 'week' ? '週間' : offer.period.unit === 'month' ? 'か月間' : offer.period.unit === 'year' ? '年間' : undefined;
  return unit ? { label: `${offer.period.value}${unit}無料`, subscriptionGroupId: product.subscriptionInfoIOS.subscriptionGroupId } : undefined;
}

function isSuccessfulPurchase(purchase: Purchase): boolean {
  return purchase.purchaseState === 'purchased' || purchase.purchaseState === 'restored';
}

/**
 * StoreKit exposes the end of an introductory free-trial offer on the
 * purchase event.  It is intentionally not inferred from the plan name or a
 * hard-coded seven-day period: restored/renewed purchases do not reliably
 * identify whether their expiration is still the introductory offer.
 */
function getFreeTrialEndAt(purchase: Purchase): number | undefined {
  if (Platform.OS !== 'ios') return undefined;
  const iosPurchase = purchase as Purchase & {
    expirationDateIOS?: number | null;
    offerIOS?: { paymentMode?: string | null } | null;
  };
  const endAt = iosPurchase.expirationDateIOS;
  if (iosPurchase.offerIOS?.paymentMode !== 'free-trial' || typeof endAt !== 'number' || !Number.isFinite(endAt) || endAt <= Date.now()) {
    return undefined;
  }
  return endAt;
}

/**
 * StoreKit/OpenIAP bridge for the existing Premium UI. The hook deliberately
 * keeps entitlement state sourced from StoreKit and only persists the
 * separate Design Customize flag after a verified purchase event.
 */
export function useRhythmStoreKit({
  onPremiumEntitlement, onDesignCustomizeEntitlement, onPremiumTrialStarted,
}: {
  onPremiumEntitlement: (active: boolean) => void;
  onDesignCustomizeEntitlement: (active: boolean) => void;
  onPremiumTrialStarted?: (trial: PremiumTrialStarted) => void;
}) {
  const [status, setStatus] = useState<StoreKitStatus>('loading');
  const [catalog, setCatalog] = useState<{ products: Product[]; subscriptions: ProductSubscription[] }>({ products: [], subscriptions: [] });
  const [operation, setOperation] = useState<StoreOperationState>(INITIAL_STORE_OPERATION);
  const [premiumTrialEndAt, setPremiumTrialEndAt] = useState<number>();
  const [monthlyIntroductoryTrialEligible, setMonthlyIntroductoryTrialEligible] = useState<boolean>();
  const alive = useRef(true), catalogGeneration = useRef(0);
  const catalogFlight = useRef<Promise<void> | undefined>(undefined);
  const sdkRef = useRef<{ requestPurchase?: ReturnType<typeof useIAP>['requestPurchase']; finishTransaction?: ReturnType<typeof useIAP>['finishTransaction'] }>({});
  const successRef = useRef<(purchase: Purchase) => Promise<void>>(async () => undefined);
  const gateRef = useRef<ReturnType<typeof createStoreOperationGate> | undefined>(undefined);
  const { connected, requestPurchase, finishTransaction } = useIAP({
    onPurchaseSuccess: purchase => { void gateRef.current?.observe(purchase); },
    // Listener errors have no request/transaction token. In particular a late
    // error for another SKU must not settle the current request's promise.
    // The request's own rejection is handled by the operation gate instead.
    onPurchaseError: error => {
      logStoreKitDiagnostic('STOREKIT_LISTENER_ERROR', { productId: error.productId, code: error.code });
      if (error.code === ErrorCode.AlreadyOwned) void entitlementsRef.current?.reconcile(true);
    },
  });
  const connection = useRef(connected); connection.current = connected;
  const lastCatalogAttempt = useRef(0);
  sdkRef.current = { requestPurchase, finishTransaction };
  const entitlements = useStoreEntitlements(connected, { onPremiumEntitlement, onDesignCustomizeEntitlement });
  const entitlementsRef = useRef<typeof entitlements | undefined>(undefined); entitlementsRef.current = entitlements;
  const catalogRef = useRef(catalog); catalogRef.current = catalog;
  const trialCallback = useRef(onPremiumTrialStarted); trialCallback.current = onPremiumTrialStarted;
  const finished = useRef(new Map<string, Promise<void>>());
  const trialNotified = useRef(new Set<string>());
  useEffect(() => { alive.current = true; gateRef.current?.activate(); return () => { alive.current = false; catalogGeneration.current += 1; gateRef.current?.dispose(); }; }, []);

  const loadCatalog = useCallback(() => {
    if (catalogFlight.current) return catalogFlight.current;
    const version = catalogGeneration.current;
    lastCatalogAttempt.current = Date.now();
    if (alive.current) setStatus('loading');
    const work = (async () => {
      const [subs, design] = await Promise.allSettled([
        withStoreTimeout(Promise.resolve().then(() => fetchProductsDirect({ skus: PREMIUM_PRODUCT_IDS, type: 'subs' }))),
        withStoreTimeout(Promise.resolve().then(() => fetchProductsDirect({ skus: [STORE_PRODUCT_IDS.designCustomize], type: 'in-app' }))),
      ]);
      if (!alive.current || version !== catalogGeneration.current) return;
      const subscriptions = subs.status === 'fulfilled' && Array.isArray(subs.value)
        ? subs.value.filter(product => PREMIUM_PRODUCT_IDS.includes(product.id)) as ProductSubscription[] : [];
      const products = design.status === 'fulfilled' && Array.isArray(design.value)
        ? design.value.filter(product => product.id === STORE_PRODUCT_IDS.designCustomize) as Product[] : [];
      const next = { products, subscriptions }; catalogRef.current = next; setCatalog(next);
      setStatus(subscriptions.length || products.length ? 'ready' : 'unavailable');
    })().finally(() => {
      if (catalogFlight.current === work) catalogFlight.current = undefined;
      if (alive.current && version !== catalogGeneration.current && connection.current) void loadCatalog();
    });
    catalogFlight.current = work;
    return work;
  }, []);
  useEffect(() => {
    catalogGeneration.current += 1;
    if (connected) void loadCatalog();
    return () => { catalogGeneration.current += 1; };
  }, [connected, loadCatalog]);
  useEffect(() => {
    const listener = AppState.addEventListener('change', value => {
      if (value === 'active' && connection.current && Date.now() - lastCatalogAttempt.current >= 30_000) void loadCatalog();
    });
    return () => listener.remove();
  }, [loadCatalog]);

  const owns = (sku: string) => {
    const current = entitlementsRef.current!;
    const effective = current.effective();
    return sku === STORE_PRODUCT_IDS.designCustomize ? effective.design
      : effective.premium && Boolean(current.getSnapshot().premium?.grants.some(grant => grant.productId === sku && Math.max(grant.expiresAt, grant.graceUntil ?? 0) > Date.now()));
  };
  const ownsRef = useRef(owns); ownsRef.current = owns;
  successRef.current = (purchase: Purchase) => {
    if (!PREMIUM_PRODUCT_IDS.includes(purchase.productId) && purchase.productId !== STORE_PRODUCT_IDS.designCustomize) return Promise.resolve();
    if (!isSuccessfulPurchase(purchase)) { entitlementsRef.current!.invalidate(); return entitlementsRef.current!.reconcile(true).then(() => undefined); }
    if (!purchase.id) return Promise.reject(Error('取引IDを確認できませんでした。'));
    const key = purchase.productId + ':' + purchase.id;
    const existing = finished.current.get(key); if (existing) return existing;
    const work = (async () => {
      entitlementsRef.current!.invalidate();
      try {
        await sdkRef.current.finishTransaction!({ purchase, isConsumable: false });
      } catch (error) {
        await entitlementsRef.current!.reconcile(true);
        throw error; // SDK will redeliver unfinished transactions; allow retry.
      }
      await entitlementsRef.current!.acceptTransaction(purchase);
      const trialEndAt = purchase.productId === STORE_PRODUCT_IDS.premiumMonthly && purchase.purchaseState === 'purchased' ? getFreeTrialEndAt(purchase) : undefined;
      if (alive.current && trialEndAt && ownsRef.current(purchase.productId) && !trialNotified.current.has(key)) {
        trialNotified.current.add(key); setPremiumTrialEndAt(trialEndAt);
        trialCallback.current?.({ productId: purchase.productId, trialEndAt,
          displayPrice: catalogRef.current.subscriptions.find(product => product.id === purchase.productId)?.displayPrice,
          trialLabel: introductoryFreeTrial(catalogRef.current.subscriptions.find(product => product.id === purchase.productId))?.label });
      }
    })().catch(error => { finished.current.delete(key); throw error; });
    finished.current.set(key, work);
    // Bound completed event deduplication without dropping an in-flight entry.
    void work.then(() => { if (finished.current.size > 100) { const first = finished.current.keys().next().value; if (first && first !== key) finished.current.delete(first); } }, () => undefined);
    return work;
  };
  if (!gateRef.current) gateRef.current = createStoreOperationGate({
    request: async (sku, subscription) => {
      if (!catalogRef.current.products.some(product => product.id === sku) && !catalogRef.current.subscriptions.some(product => product.id === sku)) await loadCatalog();
      if (!catalogRef.current.products.some(product => product.id === sku) && !catalogRef.current.subscriptions.some(product => product.id === sku)) throw Error('App Storeの商品情報を取得できませんでした。');
      try {
        return await sdkRef.current.requestPurchase!({ request: Platform.OS === 'ios' ? { apple: { sku } } : { google: { skus: [sku] } }, type: subscription ? 'subs' : 'in-app' });
      } catch (error) {
        if ((error as { code?: unknown })?.code === ErrorCode.UserCancelled) throw Object.assign(Error('キャンセルしました。'), { code: 'user-cancelled' });
        throw error;
      }
    },
    verifyTransaction: purchase => successRef.current(purchase),
    owns: sku => ownsRef.current(sku),
    transactionId: sku => sku === STORE_PRODUCT_IDS.designCustomize ? entitlementsRef.current?.getSnapshot().design?.transactionId
      : entitlementsRef.current?.getSnapshot().premium?.grants.find(grant => grant.productId === sku)?.transactionId,
    recheck: () => entitlementsRef.current!.reconcile(true),
    restore: async () => {
      if (Platform.OS === 'ios' && !await syncIOS()) throw Error('App Storeの復元を確認できませんでした。');
      entitlementsRef.current!.invalidate();
      return entitlementsRef.current!.reconcile(true);
    },
    canPurchase: () => entitlementsRef.current?.canPurchaseNow() === true,
    onChange: value => { if (alive.current) setOperation(value); },
  });

  const subscriptions = catalog.subscriptions, products = catalog.products;
  const monthlySubscription = useMemo(() => subscriptions.find(product => product.id === STORE_PRODUCT_IDS.premiumMonthly), [subscriptions]);
  const monthlyIntroductoryTrial = useMemo(() => introductoryFreeTrial(monthlySubscription), [monthlySubscription]);
  useEffect(() => {
    if (Platform.OS !== 'ios' || !monthlyIntroductoryTrial) { setMonthlyIntroductoryTrialEligible(undefined); return; }
    let cancelled = false; setMonthlyIntroductoryTrialEligible(undefined);
    void isEligibleForIntroOfferIOS(monthlyIntroductoryTrial.subscriptionGroupId)
      .then(eligible => { if (!cancelled) setMonthlyIntroductoryTrialEligible(eligible === true); })
      .catch(() => { if (!cancelled) setMonthlyIntroductoryTrialEligible(false); });
    return () => { cancelled = true; };
  }, [monthlyIntroductoryTrial]);
  useEffect(() => {
    const endAt = entitlements.availablePurchases
      .filter(purchase => purchase.productId === STORE_PRODUCT_IDS.premiumMonthly && isSuccessfulPurchase(purchase))
      .map(getFreeTrialEndAt).filter((at): at is number => typeof at === 'number' && at > Date.now()).sort((a,b) => b-a)[0];
    if (entitlements.premiumEntitlementResolved) setPremiumTrialEndAt(endAt);
  }, [entitlements.availablePurchases, entitlements.premiumEntitlementResolved]);

  useEffect(() => {
    if (__DEV__ && connected) void getStorefront().then(value => console.log('[StoreKit] storefront', value)).catch(() => undefined);
  }, [connected]);
  const mappedProducts = useMemo(() => ({
    monthly: productToDisplay(monthlySubscription, '月額', monthlyIntroductoryTrial ? {
      introductoryTrialLabel: monthlyIntroductoryTrial.label, introductoryTrialEligible: monthlyIntroductoryTrialEligible,
    } : undefined),
    annual: productToDisplay(subscriptions.find(product => product.id === STORE_PRODUCT_IDS.premiumAnnual), '年額'),
  }), [monthlySubscription, monthlyIntroductoryTrial, monthlyIntroductoryTrialEligible, subscriptions]);
  const designProduct = useMemo(() => productToDisplay(products.find(product => product.id === STORE_PRODUCT_IDS.designCustomize), '買い切り'), [products]);
  const entitlementStatus: EntitlementCheckState = entitlements.premiumState === 'not_checked' && entitlements.designState === 'not_checked' ? 'not_checked'
    : entitlements.checking ? 'checking' : entitlements.checkFailed ? 'failed'
      : entitlements.effective().premium || entitlements.effective().design ? 'active' : 'inactive';
  return {
    status, products: mappedProducts, designProduct, premiumTrialEndAt,
    entitlementsResolved: entitlements.entitlementsResolved,
    premiumEntitlementResolved: entitlements.premiumEntitlementResolved,
    designEntitlementResolved: entitlements.designEntitlementResolved,
    entitlementStatus, premiumEntitlementStatus: entitlements.premiumState, designEntitlementStatus: entitlements.designState,
    canMakePurchases: entitlements.canPurchase, operation,
    errorMessage: operation.status === 'failed' ? operation.message : undefined,
    purchasePremium: (plan: PremiumPlan) => gateRef.current!.purchase(plan === 'annual' ? STORE_PRODUCT_IDS.premiumAnnual : STORE_PRODUCT_IDS.premiumMonthly, true),
    purchaseDesignCustomize: () => gateRef.current!.purchase(STORE_PRODUCT_IDS.designCustomize, false),
    restore: () => gateRef.current!.restore(),
    configured: PREMIUM_PRODUCT_IDS.length === 2 && Boolean(STORE_PRODUCT_IDS.designCustomize),
    premiumConfigured: PREMIUM_PRODUCT_IDS.length === 2,
    designConfigured: Boolean(STORE_PRODUCT_IDS.designCustomize),
  };
}
