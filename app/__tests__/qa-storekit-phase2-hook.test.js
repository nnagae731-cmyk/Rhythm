jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-iap',()=>{
 const state={connected:true,products:[],subscriptions:[],availablePurchases:[],activeSubscriptions:[],fetchProducts:jest.fn(async()=>{}),getAvailablePurchases:jest.fn(async()=>{}),getActiveSubscriptions:jest.fn(async()=>{}),requestPurchase:jest.fn(),finishTransaction:jest.fn(async()=>{})};let options;
 return{__state:state,__emit:purchase=>options.onPurchaseSuccess(purchase),__error:error=>options.onPurchaseError(error),useIAP:value=>{options=value;return state;},ErrorCode:{UserCancelled:'user-cancelled',AlreadyOwned:'already-owned'},fetchProducts:jest.fn(),getAvailablePurchases:jest.fn(),getActiveSubscriptions:jest.fn(),subscriptionStatusIOS:jest.fn(),syncIOS:jest.fn(),getStorefront:jest.fn(async()=>'JPN'),isEligibleForIntroOfferIOS:jest.fn(async()=>false)};
});
const React=require('react'),{renderHook,act,waitFor,cleanup}=require('@testing-library/react-native');
const sdk=require('expo-iap'),storage=require('@react-native-async-storage/async-storage');
const {useRhythmStoreKit}=require('../features/purchases/useRhythmStoreKit'),{STORE_PRODUCT_IDS:ids}=require('../features/purchases/storeProducts');
const {ENTITLEMENT_CACHE_KEY,saveEntitlementSnapshot}=require('../features/purchases/entitlementState');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const tx=(sku=ids.premiumMonthly,id='tx')=>({productId:sku,id,purchaseState:'purchased',transactionDate:Date.now(),expirationDateIOS:Date.now()+600_000,platform:'ios'});
function mount(){const premium=jest.fn(),design=jest.fn(),trial=jest.fn();return{...renderHook(()=>useRhythmStoreKit({onPremiumEntitlement:premium,onDesignCustomizeEntitlement:design,onPremiumTrialStarted:trial})),premium,design,trial};}
const ready=async v=>waitFor(()=>{expect(v.result.current.entitlementsResolved).toBe(true);expect(v.result.current.status).toBe('ready');});
beforeEach(async()=>{
 await storage.clear();sdk.__state.connected=true;sdk.__state.products=[];sdk.__state.subscriptions=[];sdk.__state.availablePurchases=[];sdk.__state.activeSubscriptions=[];
 sdk.getAvailablePurchases.mockReset().mockResolvedValue([]);sdk.getActiveSubscriptions.mockReset().mockResolvedValue([]);sdk.subscriptionStatusIOS.mockReset().mockResolvedValue([]);sdk.syncIOS.mockReset().mockResolvedValue(true);sdk.__state.requestPurchase.mockReset();sdk.__state.finishTransaction.mockReset().mockResolvedValue(undefined);
 sdk.__state.getAvailablePurchases.mockClear();sdk.__state.getActiveSubscriptions.mockClear();sdk.__state.fetchProducts.mockClear();
 sdk.fetchProducts.mockReset().mockImplementation(async({skus,type})=>skus.map(id=>({id,type,platform:'ios',displayPrice:id===ids.designCustomize?'￥980':id===ids.premiumMonthly?'￥500':'￥4,000',price:id===ids.designCustomize?980:id===ids.premiumMonthly?500:4000,currency:'JPY'})));
 jest.spyOn(console,'warn').mockImplementation(()=>{});jest.spyOn(console,'log').mockImplementation(()=>{});
});
afterEach(()=>{cleanup();jest.restoreAllMocks();});

test('useIAP内部の取得が正常終了/空状態でも、直接APIの失敗を未購入にしない',async()=>{
 sdk.getAvailablePurchases.mockRejectedValue(Error('native unavailable'));const v=mount();await waitFor(()=>expect(v.result.current.entitlementStatus).toBe('failed'));expect(v.result.current.entitlementsResolved).toBe(false);expect(v.premium).not.toHaveBeenCalled();expect(v.design).not.toHaveBeenCalled();expect(sdk.__state.getAvailablePurchases).not.toHaveBeenCalled();expect(sdk.__state.getActiveSubscriptions).not.toHaveBeenCalled();
});
test('取得失敗中の新規購入を保存側でも拒否し、正当な期限内キャッシュは保持する',async()=>{
 await saveEntitlementSnapshot({version:1,premium:{checkedAt:Date.now(),grants:[{productId:ids.premiumMonthly,transactionId:'cached',expiresAt:Date.now()+600_000}]},design:{checkedAt:Date.now(),active:true}});sdk.getAvailablePurchases.mockRejectedValue(Error('offline'));const v=mount();await waitFor(()=>expect(v.result.current.entitlementStatus).toBe('failed'));expect(v.premium).toHaveBeenLastCalledWith(true);expect(v.design).toHaveBeenLastCalledWith(true);let p;act(()=>{p=v.result.current.purchasePremium('annual');});expect((await p).status).toBe('unconfirmed');expect(sdk.__state.requestPurchase).not.toHaveBeenCalled();
});
test('Premiumと買い切りの同時要求でNative要求を1回にし、対応するSKU/取引で解決する',async()=>{
 const v=mount();await ready(v);const native=deferred(),purchase=tx();sdk.__state.requestPurchase.mockReturnValue(native.promise);sdk.getAvailablePurchases.mockResolvedValue([purchase]);let p;act(()=>{p=v.result.current.purchasePremium('monthly');});expect((await v.result.current.purchaseDesignCustomize()).status).toBe('busy');await act(async()=>native.resolve(purchase));await waitFor(()=>expect(v.result.current.operation.busy).toBe(false));expect(await p).toEqual(expect.objectContaining({success:true,productId:ids.premiumMonthly,transactionId:purchase.id}));expect(sdk.__state.requestPurchase).toHaveBeenCalledTimes(1);expect(sdk.__state.requestPurchase.mock.calls[0][0].request.apple.sku).toBe(ids.premiumMonthly);
});
test('listenerとrequest戻り値で同じ取引が重なってもfinishTransactionは1回',async()=>{
 const v=mount();await ready(v);const native=deferred(),finish=deferred(),purchase=tx();sdk.__state.requestPurchase.mockReturnValue(native.promise);sdk.__state.finishTransaction.mockReturnValue(finish.promise);sdk.getAvailablePurchases.mockResolvedValue([purchase]);let p;act(()=>{p=v.result.current.purchasePremium('monthly');});act(()=>sdk.__emit(purchase));await waitFor(()=>expect(sdk.__state.finishTransaction).toHaveBeenCalledTimes(1));await act(async()=>native.resolve(purchase));expect(v.premium).toHaveBeenLastCalledWith(false);await act(async()=>finish.resolve());await waitFor(()=>expect(v.result.current.operation.busy).toBe(false));expect((await p).success).toBe(true);expect(sdk.__state.finishTransaction).toHaveBeenCalledTimes(1);expect(sdk.__state.finishTransaction.mock.calls[0][0]).toEqual({purchase,isConsumable:false});
});
test('別商品の遅延エラー/取引イベントは現在の購入Promiseを失敗・成功へ誤確定しない',async()=>{
 const v=mount();await ready(v);const native=deferred(),monthly=tx(ids.premiumMonthly,'own'),design=tx(ids.designCustomize,'other');sdk.__state.requestPurchase.mockReturnValue(native.promise);let settled=false,p;act(()=>{p=v.result.current.purchasePremium('monthly').then(value=>{settled=true;return value;});});act(()=>sdk.__error({code:'user-cancelled',productId:ids.designCustomize}));sdk.getAvailablePurchases.mockResolvedValue([design]);act(()=>sdk.__emit(design));await waitFor(()=>expect(v.design).toHaveBeenLastCalledWith(true));expect(settled).toBe(false);sdk.getAvailablePurchases.mockResolvedValue([design,monthly]);await act(async()=>native.resolve(monthly));await waitFor(()=>expect(v.result.current.operation.busy).toBe(false));expect((await p).transactionId).toBe('own');
});
test('復元syncの失敗を、未購入や復元成功として扱わず既存権限を保護する',async()=>{
 const design=tx(ids.designCustomize);sdk.getAvailablePurchases.mockResolvedValue([design]);const v=mount();await ready(v);sdk.syncIOS.mockResolvedValue(false);let p;act(()=>{p=v.result.current.restore();});await waitFor(()=>expect(v.result.current.operation.busy).toBe(false));const result=await p;expect(result.success).toBe(false);expect(result.error).toBeTruthy();expect(v.design).toHaveBeenLastCalledWith(true);expect(JSON.parse(await storage.getItem(ENTITLEMENT_CACHE_KEY)).design.active).toBe(true);
});
test('保留の結果は権限を付けず、承認後のイベントでだけ有効にする',async()=>{
 const v=mount();await ready(v);sdk.__state.requestPurchase.mockResolvedValue({...tx(),purchaseState:'deferred'});let p;act(()=>{p=v.result.current.purchasePremium('monthly');});await waitFor(()=>expect(v.result.current.operation.status).toBe('pending'));expect((await p).success).toBe(false);expect(v.premium).toHaveBeenLastCalledWith(false);const purchase=tx();sdk.getAvailablePurchases.mockResolvedValue([purchase]);act(()=>sdk.__emit(purchase));await waitFor(()=>expect(v.premium).toHaveBeenLastCalledWith(true));expect(v.result.current.operation.pendingProducts).toEqual([]);
});
test('SDKの古いhook状態が残っても、直接取得の失効結果で権限を更新する',async()=>{
 const purchased=tx();sdk.getAvailablePurchases.mockResolvedValue([purchased]);sdk.__state.availablePurchases=[purchased];sdk.__state.activeSubscriptions=[{productId:ids.premiumMonthly,isActive:true}];const v=mount();await ready(v);expect(v.premium).toHaveBeenLastCalledWith(true);sdk.getAvailablePurchases.mockResolvedValue([]);let p;act(()=>{p=v.result.current.restore();});await waitFor(()=>expect(v.result.current.operation.busy).toBe(false));expect((await p).success).toBe(true);expect(v.premium).toHaveBeenLastCalledWith(false);expect(sdk.__state.activeSubscriptions[0].isActive).toBe(true);
});
