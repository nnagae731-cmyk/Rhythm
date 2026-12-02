jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-google-mobile-ads',()=>{
 const info={canRequestAds:true,privacyOptionsRequirementStatus:'NOT_REQUIRED',status:'OBTAINED'};
 const initialize=jest.fn(async()=>{});
 return {__esModule:true,default:()=>({initialize}),__initialize:initialize,
  AdsConsent:{requestInfoUpdate:jest.fn(async()=>info),loadAndShowConsentFormIfRequired:jest.fn(async()=>info),getConsentInfo:jest.fn(async()=>info),showPrivacyOptionsForm:jest.fn(async()=>{})},
  TestIds:{REWARDED:'google-test-rewarded',BANNER:'test-banner',INTERSTITIAL:'test-interstitial'},AdEventType:{LOADED:'loaded',OPENED:'opened',CLOSED:'closed',ERROR:'error'},RewardedAdEventType:{LOADED:'loaded',EARNED_REWARD:'earned'},RewardedAd:{createForAdRequest:jest.fn()},InterstitialAd:{createForAdRequest:jest.fn()}};
});
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const flush=async()=>{for(let n=0;n<40;n++)await Promise.resolve();};
let sdk,consent,reward,appState,ad,events,oldEnv,oldUnit;
beforeEach(()=>{
 jest.resetModules();jest.useFakeTimers();oldEnv=process.env.EXPO_PUBLIC_RHYTHM_ADS_ENV;oldUnit=process.env.EXPO_PUBLIC_RHYTHM_REWARDED_AD_UNIT_ID;
 process.env.EXPO_PUBLIC_RHYTHM_ADS_ENV='production';process.env.EXPO_PUBLIC_RHYTHM_REWARDED_AD_UNIT_ID='google-test-rewarded';
 sdk=require('react-native-google-mobile-ads');appState=require('react-native').AppState;appState.currentState='active';
 consent=require('../services/adConsent');reward=require('../services/rewardedAds');events={};
 ad={addAdEventListener:jest.fn((type,fn)=>{events[type]=fn;return()=>{delete events[type];};}),load:jest.fn(),show:jest.fn(async()=>{})};
 sdk.RewardedAd.createForAdRequest.mockReturnValue(ad);
});
afterEach(()=>{jest.clearAllTimers();jest.useRealTimers();if(oldEnv===undefined)delete process.env.EXPO_PUBLIC_RHYTHM_ADS_ENV;else process.env.EXPO_PUBLIC_RHYTHM_ADS_ENV=oldEnv;if(oldUnit===undefined)delete process.env.EXPO_PUBLIC_RHYTHM_REWARDED_AD_UNIT_ID;else process.env.EXPO_PUBLIC_RHYTHM_REWARDED_AD_UNIT_ID=oldUnit;});
test('未確認では直接create/SDK初期化も拒否する',async()=>{
 expect(reward.createTestRewardedAd()).toBeUndefined();await expect(reward.initializeMobileAds()).rejects.toThrow();expect(sdk.__initialize).not.toHaveBeenCalled();expect(sdk.RewardedAd.createForAdRequest).not.toHaveBeenCalled();
});
test('Productionも情報更新・必要フォーム・最新canRequestAdsの後にのみ取得する',async()=>{
 const pending=deferred();sdk.AdsConsent.requestInfoUpdate.mockReturnValue(pending.promise);const p=reward.showTestRewardedAd();await flush();expect(sdk.__initialize).not.toHaveBeenCalled();expect(ad.load).not.toHaveBeenCalled();
 pending.resolve({canRequestAds:false,privacyOptionsRequirementStatus:'REQUIRED'});await flush();expect(sdk.AdsConsent.loadAndShowConsentFormIfRequired).toHaveBeenCalledTimes(1);expect(sdk.AdsConsent.getConsentInfo).toHaveBeenCalled();expect(sdk.RewardedAd.createForAdRequest).toHaveBeenCalledWith('google-test-rewarded',{requestNonPersonalizedAdsOnly:true});expect(ad.load).toHaveBeenCalledTimes(1);events.closed();expect(await p).toBe(false);
});
test('要求不可では初期化/取得/報酬付与なし、見直し方法を返す',async()=>{
 sdk.AdsConsent.getConsentInfo.mockResolvedValue({canRequestAds:false,privacyOptionsRequirementStatus:'REQUIRED'});const earned=jest.fn();expect(await reward.showTestRewardedAd(earned)).toBe(false);expect(sdk.__initialize).not.toHaveBeenCalled();expect(ad.load).not.toHaveBeenCalled();expect(earned).not.toHaveBeenCalled();expect(reward.getRewardedAdFailureMessage()).toMatch(/プライバシー設定/);
});
test('更新失敗は過去canRequestAds=trueでも利用不可、明示再試行で復旧できる',async()=>{
 sdk.AdsConsent.requestInfoUpdate.mockRejectedValueOnce(Error('offline'));expect(await reward.showTestRewardedAd()).toBe(false);expect(ad.load).not.toHaveBeenCalled();expect(reward.getRewardedAdFailureMessage()).toMatch(/通信状況/);
 const p=reward.showTestRewardedAd();await flush();expect(sdk.AdsConsent.requestInfoUpdate).toHaveBeenCalledTimes(2);expect(ad.load).toHaveBeenCalledTimes(1);events.closed();await p;
});
test('フォーム失敗でも報酬も広告もなく、failedとblockedを区別する',async()=>{
 sdk.AdsConsent.loadAndShowConsentFormIfRequired.mockRejectedValue(Error('form'));expect(await reward.showTestRewardedAd()).toBe(false);expect(consent.getAdConsentState().status).toBe('failed');expect(consent.getAdConsentState().busy).toBe(false);expect(ad.load).not.toHaveBeenCalled();
});
test('同意情報・フォームの同時確認は1回、privacyフォームは競合時に開かない',async()=>{
 const pending=deferred();sdk.AdsConsent.requestInfoUpdate.mockReturnValue(pending.promise);const a=consent.ensureAdConsent(),b=consent.ensureAdConsent();const conflict=await consent.ensureAdConsent(()=>true,true);expect(conflict.canRequestAds).toBe(false);expect(sdk.AdsConsent.showPrivacyOptionsForm).not.toHaveBeenCalled();pending.resolve({privacyOptionsRequirementStatus:'REQUIRED'});await Promise.all([a,b]);expect(sdk.AdsConsent.requestInfoUpdate).toHaveBeenCalledTimes(1);expect(sdk.AdsConsent.loadAndShowConsentFormIfRequired).toHaveBeenCalledTimes(1);
});
test('起動セッションの情報更新は一度、広告要求前のSDK現在値は毎回確認する',async()=>{
 await consent.ensureAdConsent();await consent.ensureAdConsent();expect(sdk.AdsConsent.requestInfoUpdate).toHaveBeenCalledTimes(1);expect(sdk.AdsConsent.getConsentInfo).toHaveBeenCalledTimes(2);
});
test('更新中にGUIDE/購入/他Modalへ移った場合フォームを開始しない',async()=>{
 let safe=true;const pending=deferred();sdk.AdsConsent.requestInfoUpdate.mockReturnValue(pending.promise);const p=consent.ensureAdConsent(()=>safe);safe=false;pending.resolve({privacyOptionsRequirementStatus:'REQUIRED'});expect((await p).canRequestAds).toBe(false);expect(sdk.AdsConsent.loadAndShowConsentFormIfRequired).not.toHaveBeenCalled();
});
test.each(['background','inactive'])('%sでは情報取得も広告要求もしない',async value=>{
 appState.currentState=value;expect(await reward.showTestRewardedAd()).toBe(false);expect(sdk.AdsConsent.requestInfoUpdate).not.toHaveBeenCalled();expect(ad.load).not.toHaveBeenCalled();
});
test('重要操作中のリワード呼び出しはゲートで拒否する',async()=>{
 reward.setRewardedAdSafety(()=>false);expect(await reward.showTestRewardedAd()).toBe(false);expect(sdk.AdsConsent.requestInfoUpdate).not.toHaveBeenCalled();expect(ad.load).not.toHaveBeenCalled();
});
test('ロード中の背景移行で広告を表示しない',async()=>{
 const p=reward.showTestRewardedAd();await flush();appState.currentState='background';events.loaded();expect(await p).toBe(false);expect(ad.show).not.toHaveBeenCalled();
});
test('リワード連打/重複EARNEDは報酬1回、同意確認も1回',async()=>{
 const earned=jest.fn(),p=reward.showTestRewardedAd(earned);expect(await reward.showTestRewardedAd()).toBe(false);await flush();events.loaded();events.earned();events.earned();expect(earned).toHaveBeenCalledTimes(1);events.closed();expect(await p).toBe(true);expect(sdk.RewardedAd.createForAdRequest).toHaveBeenCalledTimes(1);
});
test('報酬前のエラーはfalseで、再試行可能',async()=>{
 const earned=jest.fn(),p=reward.showTestRewardedAd(earned);await flush();events.error(Error('load'));expect(await p).toBe(false);expect(earned).not.toHaveBeenCalled();const retry=reward.showTestRewardedAd(earned);await flush();events.closed();await retry;expect(ad.load).toHaveBeenCalledTimes(2);
});
test('見直し中は広告不可、取り消し後のSDK現在値を反映する',async()=>{
 sdk.AdsConsent.getConsentInfo.mockResolvedValue({canRequestAds:true,privacyOptionsRequirementStatus:'REQUIRED'});await consent.ensureAdConsent();const pending=deferred();sdk.AdsConsent.showPrivacyOptionsForm.mockReturnValue(pending.promise);const p=consent.ensureAdConsent(()=>true,true);await flush();expect(consent.adConsentCanRequest()).toBe(false);sdk.AdsConsent.getConsentInfo.mockResolvedValue({canRequestAds:false,privacyOptionsRequirementStatus:'REQUIRED'});pending.resolve();expect((await p).status).toBe('blocked');expect(consent.adConsentCanRequest()).toBe(false);
});
test('設定取得失敗で既存の見直し導線を消さない',async()=>{
 sdk.AdsConsent.getConsentInfo.mockResolvedValue({canRequestAds:false,privacyOptionsRequirementStatus:'REQUIRED'});await consent.ensureAdConsent();sdk.AdsConsent.getConsentInfo.mockRejectedValue(Error('read'));expect(await consent.readAdPrivacyRequired()).toBe(true);
});
test('共通同意が許可でもProductionの新バナー/全画面広告は有効化しない',async()=>{
 const content=require('../services/contentAds');expect((await content.prepareContentAds()).allowed).toBe(false);expect(content.contentBannerUnitId).toBeUndefined();await content.showAdPrivacyOptions();content.preloadContentInterstitial();expect(content.contentAdsCanRequest()).toBe(false);expect(sdk.InterstitialAd.createForAdRequest).not.toHaveBeenCalled();
});
test('広告表示中は別のprivacyフォームを重ねない',async()=>{
 const p=reward.showTestRewardedAd();await flush();const before=sdk.AdsConsent.requestInfoUpdate.mock.calls.length;
 const result=await consent.ensureAdConsent(()=>true,true);expect(result.canRequestAds).toBe(false);expect(sdk.AdsConsent.requestInfoUpdate).toHaveBeenCalledTimes(before);expect(sdk.AdsConsent.showPrivacyOptionsForm).not.toHaveBeenCalled();events.closed();await p;
});
test('Development表示広告の既存readyはリワード終了後に復帰し、頻度履歴は変えない',async()=>{
 process.env.EXPO_PUBLIC_RHYTHM_ADS_ENV='development';const content=require('../services/contentAds');expect((await content.prepareContentAds()).allowed).toBe(true);
 const storage=require('@react-native-async-storage/async-storage'),before=await storage.getItem(content.CONTENT_AD_STORAGE_KEY);
 const p=reward.showTestRewardedAd();await flush();expect(content.contentAdsCanRequest()).toBe(false);events.closed();await p;expect(content.contentAdsCanRequest()).toBe(true);expect(await storage.getItem(content.CONTENT_AD_STORAGE_KEY)).toBe(before);
});
test('同意失敗は保存済みの個人データ・報酬記録を変更しない',async()=>{
 const storage=require('@react-native-async-storage/async-storage'),{STORAGE_KEY}=require('../storage/rhythmState');const body=JSON.stringify({tasks:[{id:'keep',title:'private'}],photoTheme:{imageUri:'file:///keep'},visionBoard:{works:[{id:'work'}]}});await storage.setItem(STORAGE_KEY,body);await storage.setItem('rhythm-earned-reward-v1','keep-earned');
 sdk.AdsConsent.requestInfoUpdate.mockRejectedValue(Error('offline'));expect(await reward.showTestRewardedAd()).toBe(false);
 expect(await storage.getItem(STORAGE_KEY)).toBe(body);expect(await storage.getItem('rhythm-earned-reward-v1')).toBe('keep-earned');
});
test('同意済みでも初期化は同時1回、完了後の再要求は再初期化しない',async()=>{
 await consent.ensureAdConsent();const pending=deferred();sdk.__initialize.mockReturnValue(pending.promise);const a=reward.initializeMobileAds(),b=reward.initializeMobileAds();expect(sdk.__initialize).toHaveBeenCalledTimes(1);pending.resolve();await Promise.all([a,b]);await reward.initializeMobileAds();expect(sdk.__initialize).toHaveBeenCalledTimes(1);
});
test('状態通知の解除と、失敗後のbusy解除が機能する',async()=>{
 const listener=jest.fn(),unsubscribe=consent.subscribeAdConsent(listener);unsubscribe();sdk.AdsConsent.requestInfoUpdate.mockRejectedValue(Error('offline'));await consent.ensureAdConsent();expect(listener).toHaveBeenCalledTimes(1);expect(consent.getAdConsentState()).toEqual(expect.objectContaining({status:'failed',busy:false,canRequestAds:false}));
});
