jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-av',()=>({Audio:{}}));
jest.mock('expo-notifications',()=>({...jest.requireActual('expo-notifications'),addNotificationResponseReceivedListener:jest.fn(()=>({remove:jest.fn()})),getPermissionsAsync:jest.fn(async()=>({status:'granted'})),getAllScheduledNotificationsAsync:jest.fn(async()=>[]),cancelScheduledNotificationAsync:jest.fn(async()=>{}),scheduleNotificationAsync:jest.fn(async()=> 'qa-notification'),setNotificationCategoryAsync:jest.fn(async()=>{}),setNotificationChannelAsync:jest.fn(async()=>{})}));
jest.mock('react-native-google-mobile-ads',()=>({__esModule:true,default:()=>({initialize:jest.fn(async()=>{})}),AdsConsent:{requestInfoUpdate:jest.fn(async()=>({canRequestAds:true,privacyOptionsRequirementStatus:'NOT_REQUIRED'})),loadAndShowConsentFormIfRequired:jest.fn(async()=>({canRequestAds:true,privacyOptionsRequirementStatus:'NOT_REQUIRED'})),getConsentInfo:jest.fn(async()=>({canRequestAds:true,privacyOptionsRequirementStatus:'NOT_REQUIRED'})),showPrivacyOptionsForm:jest.fn(async()=>{})},BannerAd:()=>null,BannerAdSize:{BANNER:'banner'},TestIds:{BANNER:'test',REWARDED:'test'},AdEventType:{CLOSED:'closed',ERROR:'error'},RewardedAdEventType:{LOADED:'loaded',EARNED_REWARD:'earned'},RewardedAd:{createForAdRequest:jest.fn()}}));
jest.mock('expo-iap',()=>{const result={connected:false,products:[],subscriptions:[],availablePurchases:[],activeSubscriptions:[],fetchProducts:jest.fn(),requestPurchase:jest.fn(),finishTransaction:jest.fn(),getAvailablePurchases:jest.fn(),getActiveSubscriptions:jest.fn()};return {ErrorCode:{UserCancelled:'cancelled'},useIAP:()=>result};});
const React=require('react');
const {render,fireEvent,waitFor,act,cleanup}=require('@testing-library/react-native');
const {Alert,Platform,AppState}=require('react-native');
const storage=require('@react-native-async-storage/async-storage');
const ads=require('react-native-google-mobile-ads');
const {saveRhythmState,loadRhythmState}=require('../storage/rhythmStorage');
const {saveRewardedAccessState,loadRewardedAccessState,DEFAULT_REWARDED_ACCESS_STATE,REWARDED_ACCESS_STORAGE_KEY,REWARD_STORAGE_PROBE_KEY}=require('../features/ads/rewardedAccessStorage');
const {EARNED_REWARD_STORAGE_KEY}=require('../features/ads/earnedRewardStorage');
const {ONBOARDING_STORAGE_KEY}=require('../features/onboarding/onboardingStorage');
const {DesignCustomizeModal}=require('../components/DesignCustomizeModal');
const {RewardedAccessModal}=require('../components/RewardedAccessModal');
const {FamilySharingProvider}=require('../features/sharing/FamilySettingsCard');
const {familySharing}=require('../features/sharing/familySharing');
const App=require('../App').default;
const oldPlan=process.env.EXPO_PUBLIC_RHYTHM_PLAN;
const originalWrite=storage.setItem.getMockImplementation();
beforeEach(async()=>{
 AppState.currentState='active';
 process.env.EXPO_PUBLIC_RHYTHM_PLAN='free';await storage.clear();ads.RewardedAd.createForAdRequest.mockClear();
 await storage.setItem('rhythm-store-entitlements-v1',JSON.stringify({version:1,premium:{checkedAt:Date.now(),grants:[]},design:{checkedAt:Date.now(),active:false}}));
 await saveRhythmState({tasks:[{id:'earned-save',title:'報酬保存の読込目印',done:false,category:'その他',priority:'中',bucket:'now'}],designMode:'chic',chicPattern:'dot'});
 await saveRewardedAccessState({...DEFAULT_REWARDED_ACCESS_STATE,premiumDesignTrial:{used:true,designId:null,expiresAt:null}});
 await storage.setItem(ONBOARDING_STORAGE_KEY,JSON.stringify({version:1,completed:{intro:'2026-01-01',todo:'2026-01-01'},firstRunStage:'done'}));
 jest.spyOn(Alert,'alert').mockImplementation(()=>{});
 ads.RewardedAd.createForAdRequest.mockImplementation(()=>{const listeners={};return{addAdEventListener:(event,cb)=>{listeners[event]=cb;return()=>{}},load:()=>Promise.resolve().then(()=>listeners.loaded()),show:()=>{listeners.earned();listeners.closed();return Promise.resolve()}}});
});
afterEach(()=>{cleanup();storage.setItem.mockImplementation(originalWrite);jest.restoreAllMocks();if(oldPlan===undefined)delete process.env.EXPO_PUBLIC_RHYTHM_PLAN;else process.env.EXPO_PUBLIC_RHYTHM_PLAN=oldPlan;});
async function boot(){const view=render(<App/>);await waitFor(()=>expect(view.getAllByText('報酬保存の読込目印').length).toBeGreaterThan(0),{timeout:10000});const skip=view.queryByText('今日はしない');if(skip)fireEvent.press(skip);return view;}
const {TimelineScreen}=require('../screens/TimelineScreen');
const {STORAGE_KEY:rootKey}=require('../storage/rhythmState');
const {CALENDAR_IMPORT_RECEIPT_STORAGE_KEY:journal,consumeCalendarImportCredit}=require('../features/ads/rewardedAccessStorage');
const {recordCalendarImportReceipt,readCalendarImportReceipt}=require('../features/ads/calendarImportReceipt');
const calendarRemove=storage.removeItem.getMockImplementation();
const calendarGet=storage.getItem.getMockImplementation();
afterEach(()=>{storage.removeItem.mockImplementation(calendarRemove);storage.getItem.mockImplementation(calendarGet);});
const deviceEvent=extra=>({id:'device-calendar-event',calendarId:'device-calendar',title:'端末カレンダー保存QA',location:'京都',startDate:'2026-12-02T10:00:00+09:00',endDate:'2026-12-02T12:00:00+09:00',allDay:false,...extra});
async function deviceBoot(credits=1,premium=false){
 await saveRewardedAccessState({...DEFAULT_REWARDED_ACCESS_STATE,calendarImportCredits:credits});
 if(premium)process.env.EXPO_PUBLIC_RHYTHM_PLAN='premium';
 const view=await boot();await act(async()=>{await new Promise(resolve=>setTimeout(resolve,0));});fireEvent.press(view.getByText('予定'));return view;
}
function beginDeviceImport(view,event=deviceEvent()){
 const result={settled:false};
 act(()=>{result.promise=Promise.resolve(view.UNSAFE_getByType(TimelineScreen).props.onImportCalendarEvent(event)).then(value=>{result.value=value;result.settled=true;},error=>{result.error=error;result.settled=true;});});
 return result;
}
async function finished(result){await waitFor(()=>expect(result.settled).toBe(true),{timeout:10000});if(result.error)throw result.error;return result.value;}
async function importedPlans(){return (await loadRhythmState()).departurePlans?.filter(p=>p.externalCalendarEventId==='device-calendar-event')||[];}

test('予定の永続化を待ってから1回だけ消費し、終了時刻・目的地・非公開の通常予定を保持',async()=>{
 const view=await deviceBoot(1);let release,writing=false;
 storage.setItem.mockImplementation((key,value)=>key===rootKey&&value.includes('端末カレンダー保存QA')?(writing=true,new Promise(resolve=>{release=()=>originalWrite(key,value).then(resolve);})):originalWrite(key,value));
 const operation=beginDeviceImport(view);await waitFor(()=>expect(writing).toBe(true));
 expect(operation.settled).toBe(false);expect((await loadRewardedAccessState()).calendarImportCredits).toBe(1);expect(await importedPlans()).toHaveLength(0);expect(await readCalendarImportReceipt()).toBeTruthy();
 storage.setItem.mockImplementation(originalWrite);await act(async()=>release());expect(await finished(operation)).toBe(true);
 const plans=await importedPlans();expect(plans).toHaveLength(1);expect(plans[0]).toMatchObject({destination:'京都',planMode:'calendar_only',countdownEnabled:false,endAt:require('../features/schedule/dateTimeUtils').formatLiveTime(new Date(deviceEvent().endDate))});
 expect((await loadRewardedAccessState()).calendarImportCredits).toBe(0);expect(await readCalendarImportReceipt()).toBeUndefined();expect(ads.RewardedAd.createForAdRequest).not.toHaveBeenCalled();
},90000);

test('予定の保存失敗では消費せず、同じIDで再試行して重複を作らない',async()=>{
 const view=await deviceBoot(1);
 storage.setItem.mockImplementation((key,value)=>key===rootKey&&value.includes('端末カレンダー保存QA')?Promise.reject(Error('disk full')):originalWrite(key,value));
 expect(await finished(beginDeviceImport(view))).toBe(false);const id=view.UNSAFE_getByType(TimelineScreen).props.plans.find(p=>p.externalCalendarEventId==='device-calendar-event').id;
 expect(await importedPlans()).toHaveLength(0);expect((await loadRewardedAccessState()).calendarImportCredits).toBe(1);
 expect(view.getByLabelText('取り込みの保存を再試行')).toBeTruthy();storage.setItem.mockImplementation(originalWrite);fireEvent.press(view.getByLabelText('取り込みの保存を再試行'));
 await waitFor(async()=>expect((await loadRewardedAccessState()).calendarImportCredits).toBe(0),{timeout:10000});expect((await importedPlans()).map(p=>p.id)).toEqual([id]);expect(ads.RewardedAd.createForAdRequest).not.toHaveBeenCalled();
},90000);

test('予定保存後の消費記録失敗は再起動で復旧し、広告を見直さず重複取り込みもしない',async()=>{
 let view=await deviceBoot(1);
 storage.setItem.mockImplementation((key,value)=>key===REWARDED_ACCESS_STORAGE_KEY&&value.includes('calendarImportConsumption')?Promise.reject(Error('debit disk full')):originalWrite(key,value));
 expect(await finished(beginDeviceImport(view))).toBe(false);expect(await importedPlans()).toHaveLength(1);expect((await loadRewardedAccessState()).calendarImportCredits).toBe(1);expect(await readCalendarImportReceipt()).toBeTruthy();
 view.unmount();storage.setItem.mockImplementation(originalWrite);view=await boot();
 await waitFor(async()=>expect((await loadRewardedAccessState()).calendarImportCredits).toBe(0),{timeout:10000});await waitFor(async()=>expect(await readCalendarImportReceipt()).toBeUndefined());
 expect(await importedPlans()).toHaveLength(1);expect((await loadRewardedAccessState()).calendarImportConsumption.count).toBe(1);expect(ads.RewardedAd.createForAdRequest).not.toHaveBeenCalled();
},90000);

test.each([false,true])('処理記録の削除失敗 actualRemove=%s でも再試行で二重消費しない',async(actualRemove)=>{
 const view=await deviceBoot(2);
 storage.removeItem.mockImplementation(key=>key===journal?(actualRemove?calendarRemove(key).then(()=>Promise.reject(Error('ambiguous remove'))):Promise.reject(Error('remove failed'))):calendarRemove(key));
 expect(await finished(beginDeviceImport(view))).toBe(false);expect((await loadRewardedAccessState()).calendarImportCredits).toBe(1);
 storage.removeItem.mockImplementation(calendarRemove);fireEvent.press(view.getByLabelText('取り込みの保存を再試行'));
 await waitFor(()=>expect(view.queryByLabelText('取り込みの保存を再試行')).toBeNull(),{timeout:10000});expect((await loadRewardedAccessState()).calendarImportCredits).toBe(1);expect((await loadRewardedAccessState()).calendarImportConsumption.count).toBe(1);expect(await importedPlans()).toHaveLength(1);
},90000);

test('予定保存前に終了した処理は起動時に未消費のまま解消し、予定を復活させない',async()=>{
 await saveRewardedAccessState({...DEFAULT_REWARDED_ACCESS_STATE,calendarImportCredits:1});await recordCalendarImportReceipt({version:1,id:'before-root',planId:'not-saved'});
 await boot();await waitFor(async()=>expect(await readCalendarImportReceipt()).toBeUndefined());expect((await loadRewardedAccessState()).calendarImportCredits).toBe(1);expect(await importedPlans()).toHaveLength(0);
},90000);

test('消費済みで予定がない処理を復旧しても、返金・予定再作成をしない',async()=>{
 await saveRewardedAccessState({...DEFAULT_REWARDED_ACCESS_STATE,calendarImportCredits:1});await recordCalendarImportReceipt({version:1,id:'after-debit',planId:'removed-plan'});await consumeCalendarImportCredit('after-debit');
 await boot();await waitFor(async()=>expect(await readCalendarImportReceipt()).toBeUndefined());expect((await loadRewardedAccessState()).calendarImportCredits).toBe(0);expect(await importedPlans()).toHaveLength(0);
},90000);

test('同時の取り込みと連打は1件ずつに制限し、登録済みの再選択でも再消費しない',async()=>{
 const view=await deviceBoot(2),first=beginDeviceImport(view),second=beginDeviceImport(view);
 const result=[await finished(first),await finished(second)];expect(result.sort()).toEqual([false,true]);expect(await importedPlans()).toHaveLength(1);expect((await loadRewardedAccessState()).calendarImportCredits).toBe(1);
 expect(await finished(beginDeviceImport(view))).toBe(false);expect((await loadRewardedAccessState()).calendarImportCredits).toBe(1);
},90000);

test.each(['calendar','occurrence'])('別の%sは同名・同時刻でも正しい外部識別子で別予定として扱う',async(kind)=>{
 const view=await deviceBoot(2);expect(await finished(beginDeviceImport(view))).toBe(true);
 const other=kind==='calendar'?deviceEvent({calendarId:'other-calendar'}):deviceEvent({startDate:'2026-12-03T10:00:00+09:00',endDate:'2026-12-03T12:00:00+09:00'});
 expect(await finished(beginDeviceImport(view,other))).toBe(true);expect(await importedPlans()).toHaveLength(2);expect((await loadRewardedAccessState()).calendarImportCredits).toBe(0);
},90000);

test('Premiumは広告も消費記録も作らず、保存完了だけを待つ',async()=>{
 const view=await deviceBoot(1,true);expect(await finished(beginDeviceImport(view))).toBe(true);expect(await importedPlans()).toHaveLength(1);expect((await loadRewardedAccessState()).calendarImportCredits).toBe(1);expect((await loadRewardedAccessState()).calendarImportConsumption).toBeUndefined();expect(await readCalendarImportReceipt()).toBeUndefined();expect(ads.RewardedAd.createForAdRequest).not.toHaveBeenCalled();
},90000);

test('広告1回の取得後に予定保存が失敗しても、広告なしの再試行で完了できる',async()=>{
 const view=await deviceBoot(0);expect(await finished(beginDeviceImport(view))).toBe(false);expect(view.UNSAFE_getByType(RewardedAccessModal).props.required).toBe(1);
 storage.setItem.mockImplementation((key,value)=>key===rootKey&&value.includes('端末カレンダー保存QA')?Promise.reject(Error('root disk full')):originalWrite(key,value));
 await act(async()=>{expect((await view.UNSAFE_getByType(RewardedAccessModal).props.onReward()).completed).toBe(true);});
 await waitFor(()=>expect(view.getByLabelText('取り込みの保存を再試行')).toBeTruthy(),{timeout:10000});expect((await loadRewardedAccessState()).calendarImportCredits).toBe(1);expect(await importedPlans()).toHaveLength(0);
 act(()=>view.UNSAFE_getByType(RewardedAccessModal).props.onClose());storage.setItem.mockImplementation(originalWrite);fireEvent.press(view.getByLabelText('取り込みの保存を再試行'));
 await waitFor(async()=>expect((await loadRewardedAccessState()).calendarImportCredits).toBe(0),{timeout:10000});expect(await importedPlans()).toHaveLength(1);expect(ads.RewardedAd.createForAdRequest).toHaveBeenCalledTimes(1);
},90000);

test('不正な終了日時は広告視聴や予定追加の前に拒否する',async()=>{
 const view=await deviceBoot(0);expect(await finished(beginDeviceImport(view,deviceEvent({endDate:'bad-date'})))).toBe(false);expect(await importedPlans()).toHaveLength(0);expect(ads.RewardedAd.createForAdRequest).not.toHaveBeenCalled();expect(await readCalendarImportReceipt()).toBeUndefined();
},90000);

test('書き込み前の処理記録保存が失敗したら予定も消費も作らず、残高で再選択できる',async()=>{
 const view=await deviceBoot(1);storage.setItem.mockImplementation((key,value)=>key===journal?Promise.reject(Error('journal full')):originalWrite(key,value));
 expect(await finished(beginDeviceImport(view))).toBe(false);expect(await importedPlans()).toHaveLength(0);expect((await loadRewardedAccessState()).calendarImportCredits).toBe(1);
 storage.setItem.mockImplementation(originalWrite);fireEvent.press(view.getByLabelText('取り込みの保存を再試行'));await waitFor(async()=>expect((await loadRewardedAccessState()).calendarImportCredits).toBe(0),{timeout:10000});expect(await importedPlans()).toHaveLength(1);expect(ads.RewardedAd.createForAdRequest).not.toHaveBeenCalled();
},90000);
test('終日の複数日予定でも終了日と外部識別を保持し、勝手に出発サポートを有効にしない',async()=>{
 const view=await deviceBoot(1),event=deviceEvent({allDay:true,startDate:'2026-12-02',endDate:'2026-12-04'});
 expect(await finished(beginDeviceImport(view,event))).toBe(true);const [plan]=await importedPlans();expect(plan).toMatchObject({allDay:true,arrival:'',planMode:'calendar_only',countdownEnabled:false,externalCalendarEventStartDate:new Date(event.startDate).toISOString()});expect(plan.endDate).toBe(require('../features/schedule/dateTimeUtils').dateKey(new Date(event.endDate)));
},90000);
test('広告の取得失敗では報酬・予定・消費記録を作らない',async()=>{
 const view=await deviceBoot(0);ads.RewardedAd.createForAdRequest.mockImplementation(()=>{const listeners={};return{addAdEventListener:(event,cb)=>{listeners[event]=cb;return()=>{}},load:()=>Promise.resolve().then(()=>listeners.error(Error('no inventory'))),show:jest.fn()};});
 expect(await finished(beginDeviceImport(view))).toBe(false);let result;await act(async()=>{result=await view.UNSAFE_getByType(RewardedAccessModal).props.onReward();});expect(result.success).toBe(false);expect((await loadRewardedAccessState()).calendarImportCredits).toBe(0);expect(await importedPlans()).toHaveLength(0);expect(await readCalendarImportReceipt()).toBeUndefined();
},90000);
test('Rootの復旧世代が違う古い操作は予定追加・広告消費へ進めない',async()=>{
 const view=await deviceBoot(1);let settled=false,value;
 act(()=>{view.UNSAFE_getByType(TimelineScreen).props.onImportCalendarEvent(deviceEvent(),-999).then(result=>{value=result;settled=true;});});await waitFor(()=>expect(settled).toBe(true));expect(value).toBe(false);expect(await importedPlans()).toHaveLength(0);expect((await loadRewardedAccessState()).calendarImportCredits).toBe(1);expect(await readCalendarImportReceipt()).toBeUndefined();
},90000);
test('保存中にAppが終了しても古い画面は消費せず、再起動側で一度だけ処理を完了',async()=>{
 let view=await deviceBoot(1),release,writing=false;
 storage.setItem.mockImplementation((key,value)=>key===rootKey&&value.includes('端末カレンダー保存QA')?(writing=true,new Promise(resolve=>{release=()=>originalWrite(key,value).then(resolve);})):originalWrite(key,value));
 const operation=beginDeviceImport(view);await waitFor(()=>expect(writing).toBe(true));view.unmount();storage.setItem.mockImplementation(originalWrite);await act(async()=>release());await operation.promise;
 expect((await loadRewardedAccessState()).calendarImportCredits).toBe(1);view=await boot();await waitFor(async()=>expect((await loadRewardedAccessState()).calendarImportCredits).toBe(0),{timeout:10000});expect(await importedPlans()).toHaveLength(1);expect((await loadRewardedAccessState()).calendarImportConsumption.count).toBe(1);
},90000);
test('Premiumの通常取り込みは広告stateの読込障害だけを理由に停止しない',async()=>{
 await saveRewardedAccessState({...DEFAULT_REWARDED_ACCESS_STATE,calendarImportCredits:1});process.env.EXPO_PUBLIC_RHYTHM_PLAN='premium';
 storage.getItem.mockImplementation(key=>key===REWARDED_ACCESS_STORAGE_KEY?Promise.reject(Error('ad store read failed')):calendarGet(key));
 const view=await boot();await act(async()=>{await new Promise(resolve=>setTimeout(resolve,0));});fireEvent.press(view.getByText('予定'));
 expect(await finished(beginDeviceImport(view))).toBe(true);expect(await importedPlans()).toHaveLength(1);expect(await readCalendarImportReceipt()).toBeUndefined();expect(ads.RewardedAd.createForAdRequest).not.toHaveBeenCalled();
},90000);
