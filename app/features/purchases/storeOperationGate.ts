import type { Purchase } from 'expo-iap';

export type StorePurchaseResult = {
  success: boolean;
  status?: 'purchased' | 'already_owned' | 'cancelled' | 'pending' | 'unconfirmed' | 'failed' | 'busy';
  productId?: string;
  transactionId?: string;
  error?: string;
};
export type StoreOperationState = {
  busy: boolean;
  status: 'idle' | 'purchasing' | 'restoring' | 'purchased' | 'pending' | 'unconfirmed' | 'failed';
  productId?: string;
  pendingProducts: string[];
  message?: string;
};
export const INITIAL_STORE_OPERATION: StoreOperationState = { busy: false, status: 'idle', pendingProducts: [] };
type RestoreResult = { success: boolean; premium: boolean; designCustomize: boolean; error?: string };
type Operation = { id: number; sku?: string; startedAt: number; resolve?: (value: StorePurchaseResult) => void; restoreResolve?: (value: RestoreResult) => void; timer?: ReturnType<typeof setTimeout>; event?: Purchase };

/** Hook-lifetime mutex. No Modal owns the pending promise or can clear it.
 * The request's own returned purchase/error is correlated with its token/SKU;
 * an unrelated listener event never resolves or replaces that promise. */
export function createStoreOperationGate(deps: {
  request: (sku: string, subscription: boolean) => Promise<Purchase | Purchase[] | null | void>;
  verifyTransaction: (purchase: Purchase) => Promise<void>;
  owns: (sku: string) => boolean;
  transactionId: (sku: string) => string | undefined;
  recheck: () => Promise<RestoreResult>;
  restore: () => Promise<RestoreResult>;
  canPurchase: () => boolean;
  onChange: (state: StoreOperationState) => void;
}) {
  let pendingPurchaseRef: Operation | undefined;
  let serial = 0, disposed = false;
  const pendingProducts = new Set<string>();
  let state: StoreOperationState = INITIAL_STORE_OPERATION;
  const publish = (value: Partial<StoreOperationState>) => {
    state = { ...state, ...value, pendingProducts: [...pendingProducts] };
    if (!disposed) deps.onChange(state);
  };
  const resolve = (operation: Operation, result: StorePurchaseResult) => {
    const callback = operation.resolve; operation.resolve = undefined;
    callback?.(result);
  };
  const verified = (sku: string, transactionId = deps.transactionId(sku)): StorePurchaseResult => ({ success: true, status: 'purchased', productId: sku, transactionId });
  const release = (operation: Operation) => {
    if (operation.timer) clearTimeout(operation.timer);
    if (pendingPurchaseRef !== operation) return;
    pendingPurchaseRef = undefined;
    publish({ busy: false });
  };
  const purchase = (sku: string, subscription: boolean): Promise<StorePurchaseResult> => {
    if (disposed) return Promise.resolve({ success: false, status: 'unconfirmed' });
    if (pendingPurchaseRef) return Promise.resolve({ success: false, status: 'busy', productId: sku });
    if (deps.owns(sku)) return Promise.resolve({ ...verified(sku), status: 'already_owned' });
    if (pendingProducts.has(sku)) return Promise.resolve({ success: false, status: 'pending', productId: sku });
    if (!deps.canPurchase()) return Promise.resolve({ success: false, status: 'unconfirmed', productId: sku, error: '購入状態を確認してからお試しください。' });
    const operation: Operation = { id: ++serial, sku, startedAt: Date.now() };
    pendingPurchaseRef = operation; // BEFORE catalog checks or Native awaits.
    publish({ busy: true, status: 'purchasing', productId: sku, message: undefined });
    const result = new Promise<StorePurchaseResult>(callback => { operation.resolve = callback; });
    operation.timer = setTimeout(() => {
      if (pendingPurchaseRef !== operation || !operation.resolve) return;
      publish({ status: 'unconfirmed', message: '購入結果を確認しています。重ねて購入せず、App Storeの応答をお待ちください。' });
      resolve(operation, { success: false, status: 'unconfirmed', productId: sku });
      // Do NOT unlock an unresolved Native request. This SDK has no abort API.
    }, 90_000);
    void (async () => {
      try {
        const response = await deps.request(sku, subscription);
        const purchases = Array.isArray(response) ? response : response ? [response] : [];
        const own = purchases.find(item => item.productId === sku) ?? operation.event;
        if (own && (own.purchaseState === 'pending' || own.purchaseState === 'deferred')) {
          pendingProducts.add(sku);
          publish({ status: 'pending', message: '購入は承認待ちです。承認後に利用権を確認します。' });
          resolve(operation, { success: false, status: 'pending', productId: sku });
        } else {
          if (own && (own.purchaseState === 'purchased' || own.purchaseState === 'restored')) await deps.verifyTransaction(own);
          else await deps.recheck();
          if (deps.owns(sku)) {
            pendingProducts.delete(sku); publish({ status: 'purchased', message: undefined });
            // A refresh can contain another renewal for the same SKU. Return
            // this request's verified transaction, not an arbitrary cache row.
            resolve(operation, verified(sku, own && (own.purchaseState === 'purchased' || own.purchaseState === 'restored') ? own.id : undefined));
          } else {
            publish({ status: 'unconfirmed', message: '購入結果を確認できませんでした。再購入の前に購入の復元でご確認ください。' });
            resolve(operation, { success: false, status: 'unconfirmed', productId: sku });
          }
        }
      } catch (error) {
        const code = (error as { code?: string })?.code;
        if (code === 'pending' || code === 'deferred-payment') {
          pendingProducts.add(sku); publish({ status: 'pending', message: '購入は承認待ちです。承認後に利用権を確認します。' });
          resolve(operation, { success: false, status: 'pending', productId: sku });
        } else if (code === 'user-cancelled') {
          publish({ status: 'idle', message: undefined }); resolve(operation, { success: false, status: 'cancelled', productId: sku });
        } else {
          const message = '購入の反映を確認できませんでした。再購入の前に購入状態をご確認ください。';
          publish({ status: 'unconfirmed', message }); resolve(operation, { success: false, status: 'unconfirmed', productId: sku, error: message });
          void deps.recheck().catch(() => undefined);
        }
      } finally { release(operation); }
    })();
    return result;
  };
  const restore = (): Promise<RestoreResult> => {
    if (disposed || pendingPurchaseRef) return Promise.resolve({ success: false, premium: false, designCustomize: false, error: '購入処理中です。完了後に復元してください。' });
    const operation: Operation = { id: ++serial, startedAt: Date.now() };
    pendingPurchaseRef = operation;
    publish({ busy: true, status: 'restoring', productId: undefined, message: undefined });
    const result = new Promise<RestoreResult>(resolve => { operation.restoreResolve = resolve; });
    operation.timer = setTimeout(() => {
      publish({ status: 'unconfirmed', message: '復元結果を確認しています。App Storeの応答をお待ちください。' });
      operation.restoreResolve?.({ success: false, premium: false, designCustomize: false, error: '復元結果を確認できませんでした。' });
      operation.restoreResolve = undefined;
    }, 90_000);
    void Promise.resolve().then(() => deps.restore()).then(value => {
      publish({ status: value.success ? 'idle' : 'unconfirmed', message: value.error });
      operation.restoreResolve?.(value); operation.restoreResolve = undefined;
    }).catch(() => {
      const message = '購入を復元できませんでした。時間をおいてお試しください。';
      publish({ status: 'unconfirmed', message }); operation.restoreResolve?.({ success: false, premium: false, designCustomize: false, error: message }); operation.restoreResolve = undefined;
    }).finally(() => release(operation));
    return result;
  };
  const observe = async (purchase: Purchase) => {
    if (disposed) return;
    const operation = pendingPurchaseRef;
    if (operation?.sku === purchase.productId && purchase.transactionDate >= operation.startedAt) operation.event = purchase;
    if (purchase.purchaseState === 'pending' || purchase.purchaseState === 'deferred') {
      pendingProducts.add(purchase.productId);
      if (!operation || operation.sku === purchase.productId) publish({ status: 'pending', message: '購入は承認待ちです。' });
      else publish({});
      return;
    }
    try {
      await deps.verifyTransaction(purchase);
      if (deps.owns(purchase.productId)) {
        pendingProducts.delete(purchase.productId);
        publish(!pendingPurchaseRef ? { status: 'purchased', message: undefined } : {});
      }
    } catch {
      if (!pendingPurchaseRef) publish({ status: 'unconfirmed', message: '購入の反映を確認しています。購入状態の再確認をお試しください。' });
    }
  };
  return { purchase, restore, observe, activate: () => { disposed = false; },
    dispose() {
      disposed = true;
      if (pendingPurchaseRef) { if (pendingPurchaseRef.timer) clearTimeout(pendingPurchaseRef.timer); resolve(pendingPurchaseRef, { success: false, status: 'unconfirmed', productId: pendingPurchaseRef.sku }); }
      pendingPurchaseRef?.restoreResolve?.({ success: false, premium: false, designCustomize: false, error: '復元結果を確認できませんでした。' });
    },
  };
}
