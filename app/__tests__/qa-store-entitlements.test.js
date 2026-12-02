jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-iap',()=>({getAvailablePurchases:jest.fn(),getActiveSubscriptions:jest.fn(),subscriptionStatusIOS:jest.fn()}));
const React=require('react'),{renderHook,act,waitFor,cleanup}=require('@testing-library/react-native');
const {AppState}=require('react-native'),storage=require('@react-native-async-storage/async-storage'),sdk=require('expo-iap');
const {useStoreEntitlements}=require('../features/purchases/useStoreEntitlements');
const {ENTITLEMENT_CACHE_KEY,saveEntitlementSnapshot,loadEntitlementSnapshot,effectiveEntitlements,premiumGrantsFromStore}=require('../features/purchases/entitlementState');
const {STORE_PRODUCT_IDS:ids}=require('../features/purchases/storeProducts');
const {STORAGE_KEY}=require('../storage/rhythmState');
const now=new Date('2026-12-01T09:00:00Z').getTime();
const purchase=(extra={})=>({id:'sub-transaction',productId:ids.premiumMonthly,purchaseState:'purchased',expirationDateIOS:now+600_000,transactionDate:now,...extra});
const cache=(extra={})=>({version:1,premium:{checkedAt:now,grants:[{productId:ids.premiumMonthly,transactionId:'cached-sub',expiresAt:now+600_000}]},design:{checkedAt:now,active:true,transactionId:'cached-design'},...extra});
let changes=[];
const originalAppState=AppState.currentState;
function mount(connected=true){const premium=jest.fn(),design=jest.fn();return{...renderHook(({connected})=>useStoreEntitlements(connected,{onPremiumEntitlement:premium,onDesignCustomizeEntitlement:design}),{initialProps:{connected}}),premium,design};}
const settle=async v=>waitFor(()=>expect(v.result.current.checking).toBe(false));
const run=async(v,force=true)=>{let p;act(()=>{p=v.result.current.reconcile(force);});await act(async()=>{await p;});return p;};
beforeEach(async()=>{
 jest.useFakeTimers();jest.setSystemTime(now);await storage.clear();changes=[];
 AppState.currentState='active';
 sdk.getAvailablePurchases.mockReset().mockResolvedValue([]);sdk.getActiveSubscriptions.mockReset().mockResolvedValue([]);sdk.subscriptionStatusIOS.mockReset().mockResolvedValue([]);
 jest.spyOn(AppState,'addEventListener').mockImplementation((_,fn)=>{changes.push(fn);return{remove:jest.fn()};});jest.spyOn(console,'warn').mockImplementation(()=>{});
});
afterEach(()=>{cleanup();AppState.currentState=originalAppState;jest.useRealTimers();jest.restoreAllMocks();});

test('権限確認前・確認中・確認成功未購入を区別し、空配列は成功結果として扱う',async()=>{
 const v=mount();expect(v.result.current.premiumState).toBe('not_checked');await settle(v);expect(v.result.current.premiumState).toBe('inactive');expect(v.result.current.designState).toBe('inactive');expect(v.result.current.entitlementsResolved).toBe(true);expect(v.premium).toHaveBeenLastCalledWith(false);expect(sdk.getAvailablePurchases).toHaveBeenCalledWith({alsoPublishToEventListenerIOS:false,onlyIncludeActiveItemsIOS:true});
});
test('直接APIの取得失敗は未購入にせず、権限不明・失敗として保持する',async()=>{
 sdk.getAvailablePurchases.mockRejectedValue(Error('query failed'));const v=mount();await settle(v);expect(v.result.current.premiumState).toBe('failed');expect(v.result.current.designState).toBe('failed');expect(v.result.current.entitlementsResolved).toBe(false);expect(v.premium).not.toHaveBeenCalled();expect(v.design).not.toHaveBeenCalled();expect(v.result.current.canPurchaseNow()).toBe(false);
});
test('一時取得失敗でも、最後に確認済みの期限内Premium・買い切りを失わない',async()=>{
 await saveEntitlementSnapshot(cache());sdk.getAvailablePurchases.mockRejectedValue(Error('offline'));const v=mount();await settle(v);expect(v.result.current.premiumState).toBe('failed');expect(v.result.current.effective()).toEqual(expect.objectContaining({premium:true,design:true}));expect(v.premium).toHaveBeenLastCalledWith(true);expect(v.design).toHaveBeenLastCalledWith(true);expect(v.result.current.entitlementsResolved).toBe(true);expect(v.result.current.canPurchaseNow()).toBe(false);expect((await loadEntitlementSnapshot()).design.active).toBe(true);
});
test('失効期限に達したらオフラインでもPremiumを無期限に維持せず、買い切りは保持する',async()=>{
 await saveEntitlementSnapshot(cache({premium:{checkedAt:now,grants:[{productId:ids.premiumMonthly,transactionId:'expires',expiresAt:now+10_000}]}}));sdk.getAvailablePurchases.mockRejectedValue(Error('offline'));const v=mount();await settle(v);expect(v.result.current.effective().premium).toBe(true);await act(async()=>jest.advanceTimersByTime(10_001));expect(v.result.current.effective().premium).toBe(false);expect(v.premium).toHaveBeenLastCalledWith(false);expect(v.result.current.effective().design).toBe(true);expect(v.result.current.premiumState).not.toBe('inactive');
});
test('取得成功による返金・失効結果では両権限を更新し、ユーザーデータは変更しない',async()=>{
 const user={tasks:[{id:'keep'}],wishMonths:{keep:{photo:'file:///keep'}},visionBoard:{works:[{id:'work'}]},photoTheme:{imageUri:'file:///custom'}};const body=JSON.stringify(user);await storage.setItem(STORAGE_KEY,body);await saveEntitlementSnapshot(cache());const v=mount();await settle(v);expect(v.premium).toHaveBeenLastCalledWith(false);expect(v.design).toHaveBeenLastCalledWith(false);expect(await storage.getItem(STORAGE_KEY)).toBe(body);expect((await loadEntitlementSnapshot()).design.active).toBe(false);
});
test('有効な購入は月額・年額と買い切りを区別する',async()=>{
 sdk.getAvailablePurchases.mockResolvedValue([purchase({productId:ids.premiumAnnual}),purchase({id:'design',productId:ids.designCustomize,expirationDateIOS:undefined})]);const v=mount();await settle(v);expect(v.result.current.premiumState).toBe('active');expect(v.result.current.designState).toBe('active');expect(v.result.current.getSnapshot().premium.grants[0].productId).toBe(ids.premiumAnnual);
});
test('猶予期間はStoreKitの期限情報に従い、期限後は延長しない',async()=>{
 sdk.getAvailablePurchases.mockResolvedValue([purchase({expirationDateIOS:now-1000})]);sdk.subscriptionStatusIOS.mockResolvedValue([{state:'inGracePeriod',renewalInfo:{gracePeriodExpirationDate:now+20_000}}]);const v=mount();await settle(v);expect(v.result.current.premiumState).toBe('active');expect(v.result.current.getSnapshot().premium.grants[0].graceUntil).toBe(now+20_000);await act(async()=>jest.advanceTimersByTime(20_001));expect(v.result.current.effective().premium).toBe(false);
});
test('猶予期限・購読期限が不明な現在購入は推測で補完せず確認失敗にする',async()=>{
 sdk.getAvailablePurchases.mockResolvedValue([purchase({expirationDateIOS:undefined})]);const v=mount();await settle(v);expect(v.result.current.premiumState).toBe('failed');expect(v.result.current.effective().premium).toBe(false);expect(v.premium).not.toHaveBeenCalled();expect(v.result.current.designState).toBe('inactive');
});
test('正常期限が分かる時は補助activeSubscriptionsの失敗だけで未購入にしない',async()=>{
 sdk.getAvailablePurchases.mockResolvedValue([purchase()]);sdk.getActiveSubscriptions.mockRejectedValue(Error('metadata failed'));const v=mount();await settle(v);expect(v.result.current.premiumState).toBe('active');
});
test('重複取得は1つのPromiseにまとめ、古い取得を新しい取引の後に適用しない',async()=>{
 let release;const old=new Promise(r=>release=r);sdk.getAvailablePurchases.mockImplementationOnce(()=>old).mockResolvedValue([purchase({id:'new'})]);const v=mount();await waitFor(()=>expect(sdk.getAvailablePurchases).toHaveBeenCalledTimes(1));let a,b;act(()=>{a=v.result.current.reconcile(true);b=v.result.current.reconcile(true);v.result.current.invalidate();});expect(a).toBe(b);await act(async()=>release([]));await settle(v);expect(v.result.current.premiumState).toBe('active');expect(v.result.current.getSnapshot().premium.grants[0].transactionId).toBe('new');expect(sdk.getAvailablePurchases).toHaveBeenCalledTimes(2);
});
test('foregroundと定期再照合は短時間の重複取得を抑止する',async()=>{
 const v=mount();await settle(v);act(()=>changes.forEach(fn=>fn('active')));expect(sdk.getAvailablePurchases).toHaveBeenCalledTimes(1);await act(async()=>jest.advanceTimersByTime(31_000));act(()=>changes.forEach(fn=>fn('active')));await settle(v);expect(sdk.getAvailablePurchases).toHaveBeenCalledTimes(2);await act(async()=>jest.advanceTimersByTime(300_000));await settle(v);expect(sdk.getAvailablePurchases.mock.calls.length).toBeGreaterThanOrEqual(3);
});
test('確認済みの購入イベントは後続の取得失敗でも期限内の権限を保持する',async()=>{
 const v=mount();await settle(v);sdk.getAvailablePurchases.mockRejectedValue(Error('offline'));let p;act(()=>{p=v.result.current.acceptTransaction(purchase());});await act(async()=>{await p;});expect(v.result.current.effective().premium).toBe(true);expect(v.result.current.premiumState).toBe('failed');expect(v.premium).toHaveBeenLastCalledWith(true);
});
test('過去の買い切りキャッシュは保持し、現在の失効・返金レコードで権限を付けない',async()=>{
 const revoked=purchase({productId:ids.designCustomize,revocationDateIOS:now-100});sdk.getAvailablePurchases.mockResolvedValue([revoked]);const v=mount();await settle(v);expect(v.result.current.effective().design).toBe(false);
});
test('cacheの不正値・時計巻き戻しから無期限の権限を作らない',async()=>{
 await storage.setItem(ENTITLEMENT_CACHE_KEY,JSON.stringify(cache({premium:{checkedAt:now,grants:[{productId:'other-sku',transactionId:'bad',expiresAt:Infinity}]}})));expect((await loadEntitlementSnapshot()).premium).toBeUndefined();expect(effectiveEntitlements(cache(),now-600_000).premium).toBe(false);
});
test('Nativeの猶予状態が不明なら過去期限を勝手に有効化しない',async()=>{
 await expect(premiumGrantsFromStore([purchase({expirationDateIOS:now-1})],[],async()=>[{state:'inGracePeriod',renewalInfo:null}],now)).rejects.toThrow();
});
