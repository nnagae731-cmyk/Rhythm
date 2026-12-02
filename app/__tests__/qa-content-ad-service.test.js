jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../services/rewardedAds',()=>({initializeMobileAds:jest.fn(async()=>{})}));
jest.mock('react-native-google-mobile-ads',()=>({
 AdEventType:{LOADED:'loaded',OPENED:'opened',CLOSED:'closed',ERROR:'error'},TestIds:{BANNER:'test-banner',INTERSTITIAL:'test-interstitial'},
 AdsConsent:{requestInfoUpdate:jest.fn(async()=>({canRequestAds:true,privacyOptionsRequirementStatus:'NOT_REQUIRED'})),loadAndShowConsentFormIfRequired:jest.fn(async()=>({canRequestAds:true,privacyOptionsRequirementStatus:'NOT_REQUIRED'})),getConsentInfo:jest.fn(async()=>({canRequestAds:true,privacyOptionsRequirementStatus:'NOT_REQUIRED'})),showPrivacyOptionsForm:jest.fn(async()=>{})},
 InterstitialAd:{createForAdRequest:jest.fn()}
}));
let storage,sdk,service,policy,ad,instances;
const flush=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};
beforeEach(async()=>{
 jest.resetModules();storage=require('@react-native-async-storage/async-storage');await storage.clear();
 require('react-native').AppState.currentState='active';
 sdk=require('react-native-google-mobile-ads');instances=[];
 sdk.InterstitialAd.createForAdRequest.mockImplementation(()=>{
  const handlers=new Map(),instance={load:jest.fn(),show:jest.fn(async()=>{}),
   addAdEventListener:jest.fn((type,fn)=>{if(!handlers.has(type))handlers.set(type,new Set());handlers.get(type).add(fn);return()=>handlers.get(type).delete(fn);}),
   emit:(type)=>[...(handlers.get(type)||[])].forEach(fn=>fn())};
  instances.push(instance);return instance;
 });
 policy=require('../features/ads/contentAdPolicy');service=require('../services/contentAds');
 service.setContentAdsSafety(()=>true);
});
async function boot(change={},loaded=true){
 const now=Date.now(),saved={...policy.initialContentAdState(now-86400000),firstBatchCompleted:true,day:policy.adLocalDay(now),...change};
 await storage.setItem(service.CONTENT_AD_STORAGE_KEY,JSON.stringify(saved));
 expect((await service.prepareContentAds()).allowed).toBe(true);ad=instances[0];if(loaded)ad.emit('loaded');
 return saved;
}
afterEach(()=>jest.restoreAllMocks());
test('テストIDのみ使用し、ロード/リクエストでは表示数を加算しない',async()=>{
 await boot();expect(sdk.InterstitialAd.createForAdRequest).toHaveBeenCalledWith('test-interstitial',{requestNonPersonalizedAdsOnly:true});
 expect(JSON.parse(await storage.getItem(service.CONTENT_AD_STORAGE_KEY)).shownToday).toBe(0);
});
test('古い読み込み済み在庫は次の安全な準備時に置換し、表示へ持ち越さない',async()=>{
 await boot();jest.spyOn(Date,'now').mockReturnValue(Date.now()+3600001);
 service.preloadContentInterstitial();expect(instances).toHaveLength(2);
 expect(await service.finishContentBatch('expired',3,()=>true)).toBe(false);expect(ad.show).not.toHaveBeenCalled();
});
test('OPENEDだけ1回加算しCLOSED後も保存済み画面のデータに触れない',async()=>{
 await boot();ad.show.mockImplementation(async()=>{ad.emit('opened');ad.emit('opened');ad.emit('closed');});
 expect(await service.finishContentBatch('todo-3',3,()=>true)).toBe(true);await flush();
 const saved=JSON.parse(await storage.getItem(service.CONTENT_AD_STORAGE_KEY));expect(saved.shownToday).toBe(1);expect(saved.recentBatches).toContain('todo-3');
 expect(await storage.getItem('rhythm-mvp-state-v1')).toBeNull();
});
test.each([1,2])('%d件は初回一括状態を消費せず広告も表示しない',async count=>{
 await boot({firstBatchCompleted:false});expect(await service.finishContentBatch('small',count,()=>true)).toBe(false);
 expect(JSON.parse(await storage.getItem(service.CONTENT_AD_STORAGE_KEY)).firstBatchCompleted).toBe(false);expect(ad.show).not.toHaveBeenCalled();
});
test('初回3件を免除し、完了記録は次回/再起動へ永続化',async()=>{
 await boot({firstBatchCompleted:false});expect(await service.finishContentBatch('first',3,()=>true)).toBe(false);
 expect(JSON.parse(await storage.getItem(service.CONTENT_AD_STORAGE_KEY)).firstBatchCompleted).toBe(true);expect(ad.show).not.toHaveBeenCalled();
});
test('保存時にロード未完了なら後でロードされても持ち越さない',async()=>{
 await boot({},false);const ticket=service.registerContentBatch('unready',3);
 ad.emit('loaded');expect(await service.finishContentBatch('unready',3,()=>true,ticket)).toBe(false);expect(ad.show).not.toHaveBeenCalled();
 expect(await service.finishContentBatch('unready',3,()=>true)).toBe(false);
});
test('安全でない操作中・移動後は見送り、同じ操作を再表示しない',async()=>{
 await boot();expect(await service.finishContentBatch('blocked',3,()=>false)).toBe(false);
 expect(await service.finishContentBatch('blocked',3,()=>true)).toBe(false);expect(ad.show).not.toHaveBeenCalled();
});
test('全画面広告はリワードと排他、報酬直後10分は共通免除',async()=>{
 await boot();const gate=require('../services/adSessionGate');expect(gate.beginFullscreenAd('rewarded')).toBe(true);
 expect(await service.finishContentBatch('reward-busy',3,()=>true)).toBe(false);gate.endFullscreenAd('rewarded');
 gate.noteRewardViewed();await flush();expect(await service.finishContentBatch('after-reward',3,()=>true)).toBe(false);
 expect(JSON.parse(await storage.getItem(service.CONTENT_AD_STORAGE_KEY)).lastRewardAt).toBeGreaterThan(0);expect(ad.show).not.toHaveBeenCalled();
});
test('同意が未確認/拒否/SDK失敗なら広告要求を開始しない',async()=>{
 sdk.AdsConsent.loadAndShowConsentFormIfRequired.mockResolvedValue({canRequestAds:false,privacyOptionsRequirementStatus:'REQUIRED'});
 sdk.AdsConsent.getConsentInfo.mockResolvedValue({canRequestAds:false,privacyOptionsRequirementStatus:'REQUIRED'});
 expect(await service.prepareContentAds()).toEqual({allowed:false,privacyRequired:true});expect(sdk.InterstitialAd.createForAdRequest).not.toHaveBeenCalled();
});
test('同意情報待ちの間に別Modalや画面へ移ったら、同意フォームも広告も追加表示しない',async()=>{
 expect((await service.prepareContentAds(()=>false)).allowed).toBe(false);
 expect(sdk.AdsConsent.loadAndShowConsentFormIfRequired).not.toHaveBeenCalled();
 expect(sdk.InterstitialAd.createForAdRequest).not.toHaveBeenCalled();
});
test('保存障害は広告だけを止め、表示数を水増ししない',async()=>{
 await boot();const original=storage.setItem.getMockImplementation();
 storage.setItem.mockImplementation((key,value)=>key===service.CONTENT_AD_STORAGE_KEY?Promise.reject(Error('disk')):original(key,value));
 expect(await service.finishContentBatch('disk-failed',3,()=>true)).toBe(false);expect(ad.show).not.toHaveBeenCalled();
});
test('表示開始だけでは表示数ゼロ、不確定終了の予約記録は残す',async()=>{
 await boot();expect(await service.finishContentBatch('uncertain',3,()=>true)).toBe(true);
 const state=JSON.parse(await storage.getItem(service.CONTENT_AD_STORAGE_KEY));expect(state.shownToday).toBe(0);expect(state.pendingDay).toBe(policy.adLocalDay(Date.now()));
 ad.emit('closed');
});
