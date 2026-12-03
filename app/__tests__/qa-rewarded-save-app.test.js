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
 await saveRewardedAccessState({...DEFAULT_REWARDED_ACCESS_STATE,premiumDesign:{progress:1,unlockedUntil:null},premiumDesignTrial:{used:true,designId:null,expiresAt:null}});
 await storage.setItem(ONBOARDING_STORAGE_KEY,JSON.stringify({version:1,completed:{intro:'2026-01-01',todo:'2026-01-01'},firstRunStage:'done'}));
 jest.spyOn(Alert,'alert').mockImplementation(()=>{});
 ads.RewardedAd.createForAdRequest.mockImplementation(()=>{const listeners={};return{addAdEventListener:(event,cb)=>{listeners[event]=cb;return()=>{}},load:()=>Promise.resolve().then(()=>listeners.loaded()),show:()=>{listeners.earned();listeners.closed();return Promise.resolve()}}});
});
afterEach(()=>{cleanup();storage.setItem.mockImplementation(originalWrite);jest.restoreAllMocks();if(oldPlan===undefined)delete process.env.EXPO_PUBLIC_RHYTHM_PLAN;else process.env.EXPO_PUBLIC_RHYTHM_PLAN=oldPlan;});
async function boot(){const view=render(<App/>);await waitFor(()=>expect(view.getAllByText('報酬保存の読込目印').length).toBeGreaterThan(0),{timeout:10000});const skip=view.queryByText('今日はしない');if(skip)fireEvent.press(skip);return view;}
test('共有取り込みは広告1回で未解放、2回の報酬保存後だけ通常保存キューへ個人予定を追加する',async()=>{
 const root={scope:'shared',ownerName:'qa-owner',zoneName:'qa-zone',recordName:'group',type:'FamilyGroup',fields:{isDeleted:0}};
 const source={...root,recordName:'shared-event',type:'SharedEvent',fields:{isDeleted:0,title:'広告2回の共有取り込み',allDay:1,startDate:'2026-11-28',endDateExclusive:'2026-11-29',location:'集合場所',note:'送信しないメモ'}};
 jest.spyOn(familySharing,'snapshot').mockResolvedValue({ok:true,value:{userId:'qa-reader',records:[root,source],access:[{group:root,role:'participant',permission:'readOnly',status:'accepted',verified:true,checkedAt:1}],syncStates:[],pendingCount:0}});
 const view=await boot();await act(async()=>{await view.UNSAFE_getByType(FamilySharingProvider).props.onImportEvent({record:source,group:root,userId:'qa-reader'});});
 expect(view.UNSAFE_getByType(RewardedAccessModal).props.required).toBe(2);let first;
 await act(async()=>{first=await view.UNSAFE_getByType(RewardedAccessModal).props.onReward();});expect(first.completed).toBe(false);expect((await loadRewardedAccessState()).sharedCalendarImport.watched).toBe(1);expect((await loadRhythmState()).departurePlans??[]).toHaveLength(0);
 let second;await act(async()=>{second=await view.UNSAFE_getByType(RewardedAccessModal).props.onReward();});expect(second.completed).toBe(true);
 await waitFor(async()=>expect((await loadRhythmState()).departurePlans?.some(p=>p.title===source.fields.title)).toBe(true),{timeout:10000});expect(ads.RewardedAd.createForAdRequest).toHaveBeenCalledTimes(2);expect((await loadRewardedAccessState()).sharedCalendarImport.watched).toBe(2);
 const saved=(await loadRhythmState()).departurePlans.find(p=>p.title===source.fields.title);expect(saved).toMatchObject({planMode:'calendar_only',countdownEnabled:false,date:'2026-11-28',allDay:true});expect(saved.note).toBe(source.fields.note);
 view.unmount();const restored=await boot();expect((await loadRhythmState()).departurePlans.find(p=>p.id===saved.id).note).toBe(source.fields.note);restored.unmount();
},90000);
function sharedImportFixture(){
 const root={scope:'shared',ownerName:'qa-owner',zoneName:'qa-zone',recordName:'group',type:'FamilyGroup',fields:{isDeleted:0}};
 const source={...root,recordName:'shared-event-restart',type:'SharedEvent',fields:{isDeleted:0,title:'中断復旧の共有予定',allDay:1,startDate:'2026-11-28',endDateExclusive:'2026-11-29'}};
 jest.spyOn(familySharing,'snapshot').mockResolvedValue({ok:true,value:{userId:'qa-reader',records:[root,source],access:[{group:root,role:'participant',permission:'readOnly',status:'accepted',verified:true,checkedAt:1}],syncStates:[],pendingCount:0}});
 return {record:source,group:root,userId:'qa-reader'};
}
async function openSharedImport(view,request){await act(async()=>{await view.UNSAFE_getByType(FamilySharingProvider).props.onImportEvent(request);});}

test('個人メモの新規保存/再編集/再起動で旧共有送信を行わず通常保存へ戻る',async()=>{
 const {TimelineScreen}=require('../screens/TimelineScreen'),{DeparturePlanForm}=require('../components/DeparturePlanForm');
 const nativeSave=jest.spyOn(familySharing,'saveEvent'),nativeTodo=jest.spyOn(familySharing,'saveTodo');
 let view=await boot();fireEvent.press(view.getByText('予定'));act(()=>view.UNSAFE_getByType(TimelineScreen).props.onOpenNewPlan());
 const original=view.UNSAFE_getByType(DeparturePlanForm).props.plan;
 act(()=>view.UNSAFE_getByType(DeparturePlanForm).props.onChange({...original,title:'非公開のメモ付き予定',date:'2026-11-29',allDay:true,planMode:'calendar_only',countdownEnabled:false,note:'個人だけ\n保存するメモ'}));
 let saving;await act(async()=>{saving=view.UNSAFE_getByType(TimelineScreen).props.onSchedule();});
 await waitFor(async()=>expect((await loadRhythmState()).departurePlans.some(p=>p.title==='非公開のメモ付き予定')).toBe(true),{timeout:10000});
 await act(async()=>{expect(await saving).toBe(true);});
 let saved=(await loadRhythmState()).departurePlans.find(p=>p.title==='非公開のメモ付き予定');expect(saved.note).toBe('個人だけ\n保存するメモ');
 act(()=>view.UNSAFE_getByType(TimelineScreen).props.onEdit(saved));
 fireEvent.press(view.getByLabelText('予定のメモを開く'));fireEvent.changeText(view.getByLabelText('個人予定のメモ'),'個人編集したメモ');
 await act(async()=>{saving=view.UNSAFE_getByType(TimelineScreen).props.onSchedule();});
 await waitFor(async()=>expect((await loadRhythmState()).departurePlans.find(p=>p.id===saved.id).note).toBe('個人編集したメモ'),{timeout:10000});
 await act(async()=>{expect(await saving).toBe(true);});
 view.unmount();view=await boot();saved=(await loadRhythmState()).departurePlans.find(p=>p.id===saved.id);expect(saved.note).toBe('個人編集したメモ');expect(nativeSave).not.toHaveBeenCalled();expect(nativeTodo).not.toHaveBeenCalled();
},90000);

test.each(['load-error','closed-without-reward'])('共有取り込みの2回目が%sなら進捗1回を維持し個人予定を追加しない',async kind=>{
 const request=sharedImportFixture(),view=await boot();await openSharedImport(view,request);
 await act(async()=>{await view.UNSAFE_getByType(RewardedAccessModal).props.onReward();});
 ads.RewardedAd.createForAdRequest.mockImplementation(()=>{const listeners={};return{
  addAdEventListener:(event,cb)=>{listeners[event]=cb;return()=>{};},
  load:()=>Promise.resolve().then(()=>kind==='load-error'?listeners.error(Error('QA no fill')):listeners.loaded()),
  show:async()=>{listeners.closed();},
 };});
 let result;await act(async()=>{result=await view.UNSAFE_getByType(RewardedAccessModal).props.onReward();});
 expect(result.completed).not.toBe(true);expect((await loadRewardedAccessState()).sharedCalendarImport.watched).toBe(1);
 expect((await loadRhythmState()).departurePlans??[]).toHaveLength(0);expect(await storage.getItem(EARNED_REWARD_STORAGE_KEY)).toBeNull();
 expect(ads.RewardedAd.createForAdRequest).toHaveBeenCalledTimes(2);
},90000);

test('共有取り込みは広告1回後にAppを再起動しても未解放で、残り1回の保存後だけ取り込む',async()=>{
 const request=sharedImportFixture();let view=await boot();await openSharedImport(view,request);
 await act(async()=>{await view.UNSAFE_getByType(RewardedAccessModal).props.onReward();});
 expect((await loadRewardedAccessState()).sharedCalendarImport.watched).toBe(1);view.unmount();
 view=await boot();await openSharedImport(view,request);expect((await loadRhythmState()).departurePlans??[]).toHaveLength(0);
 expect(ads.RewardedAd.createForAdRequest).toHaveBeenCalledTimes(1);
 let result;await act(async()=>{result=await view.UNSAFE_getByType(RewardedAccessModal).props.onReward();});expect(result.completed).toBe(true);
 await waitFor(async()=>expect((await loadRhythmState()).departurePlans).toHaveLength(1),{timeout:10000});
 expect((await loadRewardedAccessState()).sharedCalendarImport.watched).toBe(2);expect(ads.RewardedAd.createForAdRequest).toHaveBeenCalledTimes(2);
},90000);

test('既存予定フォームの登録先は個人が初期値で、dismiss前に共有Sheetを重ねず下書きを送らない',async()=>{
 const {Modal}=require('react-native'),{TimelineScreen}=require('../screens/TimelineScreen'),{DeparturePlanForm}=require('../components/DeparturePlanForm');
 const root={scope:'private',ownerName:'owner',zoneName:'zone',recordName:'group',type:'FamilyGroup',fields:{name:'登録先QA',isDeleted:0}};
 jest.spyOn(familySharing,'availability').mockResolvedValue({ok:true,value:{available:true,localItemCommitVersion:1,groupAdmissionVersion:1,groupMetadataVersion:1}});jest.spyOn(familySharing,'snapshot').mockResolvedValue({ok:true,value:{userId:'me',records:[root],access:[{group:root,role:'owner',permission:'readWrite',status:'accepted',verified:true,checkedAt:1}],pendingCount:0,syncStates:[]}});jest.spyOn(familySharing,'members').mockResolvedValue({ok:true,value:[]});const save=jest.spyOn(familySharing,'commitItem');
 const view=await boot();fireEvent.press(view.getByText('予定'));await waitFor(()=>expect(view.getByLabelText('共有設定')).toBeTruthy());act(()=>view.UNSAFE_getByType(TimelineScreen).props.onOpenNewPlan());
 expect(view.getByLabelText('登録先：自分の予定').props.accessibilityState.checked).toBe(true);const draft=view.UNSAFE_getByType(DeparturePlanForm).props.plan;act(()=>view.UNSAFE_getByType(DeparturePlanForm).props.onChange({...draft,title:'非公開の下書き'}));
 fireEvent.press(view.getByLabelText('登録先：共有予定'));expect(view.queryByTestId('shared-item-editor')).toBeNull();const modal=view.UNSAFE_getAllByType(Modal).find(node=>node.props.testID==='personal-plan-editor');expect(modal.props.visible).toBe(false);act(()=>modal.props.onDismiss());
 await waitFor(()=>expect(view.getByTestId('shared-item-editor')).toBeTruthy());expect(view.UNSAFE_getByType(DeparturePlanForm).props.plan.title).toBe('');expect(save).not.toHaveBeenCalled();
},90000);
async function request(view){
 fireEvent.press(view.getByText('設定'));fireEvent.press(view.getByLabelText('デザイン設定を開く'));
 await waitFor(()=>expect(view.getByLabelText('デザインカスタマイズを開く')).toBeTruthy(),{timeout:10000});fireEvent.press(view.getByLabelText('デザインカスタマイズを開く'));
 await waitFor(()=>expect(view.getByText('広告を見て3日間使う')).toBeTruthy(),{timeout:10000});fireEvent.press(view.getByText('広告を見て3日間使う'));
 if(Platform.OS==='ios')act(()=>view.UNSAFE_getByType(DesignCustomizeModal).props.onDismiss());
}
const actualPattern=view=>view.UNSAFE_root.findAll(n=>typeof n.type==='function'&&n.type.name==='TodayWinStrip')[0].props.chicPattern;

test('保存先の事前確認が失敗した場合は広告を開始せず、再試行後だけ視聴・付与できる',async()=>{
 let writable=false;
 storage.setItem.mockImplementation((key,value,...rest)=>key===REWARD_STORAGE_PROBE_KEY&&!writable?Promise.reject(Error('storage unavailable')):originalWrite(key,value,...rest));
 const view=await boot();await request(view);
 await waitFor(()=>expect(Alert.alert).toHaveBeenCalledWith('広告を完了できませんでした',expect.stringContaining('広告は開始していません')),{timeout:10000});
 expect(ads.RewardedAd.createForAdRequest).not.toHaveBeenCalled();expect((await loadRewardedAccessState()).premiumDesign.unlockedUntil).toBeNull();
 writable=true;await request(view);await waitFor(async()=>expect((await loadRewardedAccessState()).premiumDesign.unlockedUntil).toBeTruthy(),{timeout:10000});expect(ads.RewardedAd.createForAdRequest).toHaveBeenCalledTimes(1);
},90000);

test('広告を閉じる前のEARNED時点で記録し、重複イベントでは増やさない',async()=>{
 let listeners={};ads.RewardedAd.createForAdRequest.mockImplementation(()=>({addAdEventListener:(event,cb)=>{listeners[event]=cb;return()=>{};},load:()=>Promise.resolve().then(()=>listeners.loaded()),show:async()=>{}}));
 const view=await boot();await request(view);
 try{
  await waitFor(()=>expect(typeof listeners.earned).toBe('function'),{timeout:10000});
  const count=storage.setItem.mock.calls.filter(([key])=>key===EARNED_REWARD_STORAGE_KEY).length;
  act(()=>{listeners.earned();listeners.earned();});
  await waitFor(async()=>expect(await storage.getItem(EARNED_REWARD_STORAGE_KEY)).toBeTruthy(),{timeout:10000});
  expect(storage.setItem.mock.calls.filter(([key])=>key===EARNED_REWARD_STORAGE_KEY)).toHaveLength(count+1);
  expect((await loadRewardedAccessState()).premiumDesign.unlockedUntil).toBeNull();
  act(()=>listeners.closed());await waitFor(async()=>expect((await loadRewardedAccessState()).premiumDesign.unlockedUntil).toBeTruthy(),{timeout:10000});
  fireEvent.press(view.getByText('ToDo'));await waitFor(()=>expect(actualPattern(view)).toBe('dot'));
 }finally{listeners.closed?.();}
},90000);

test('記録保存失敗後は他画面にも未保存案内を残し、App activeで広告なしに再保存する',async()=>{
 const listeners=[];jest.spyOn(AppState,'addEventListener').mockImplementation((event,listener)=>{listeners.push(listener);return{remove:()=>{}};});
 let writable=false;storage.setItem.mockImplementation((key,value,...rest)=>key===EARNED_REWARD_STORAGE_KEY&&!writable?Promise.reject(Error('journal unavailable')):originalWrite(key,value,...rest));
 const view=await boot();await request(view);
 await waitFor(()=>expect(view.getByLabelText('広告の保存を再試行')).toBeTruthy(),{timeout:10000});
 fireEvent.press(view.getByText('ToDo'));expect(view.getByLabelText('広告の保存を再試行')).toBeTruthy();expect(actualPattern(view)).toBe('plain');
 writable=true;act(()=>listeners.forEach(listener=>listener('active')));
 await waitFor(()=>expect(actualPattern(view)).toBe('dot'),{timeout:10000});
 expect((await loadRewardedAccessState()).premiumDesign.unlockedUntil).toBeTruthy();expect(view.queryByLabelText('広告の保存を再試行')).toBeNull();expect(ads.RewardedAd.createForAdRequest).toHaveBeenCalledTimes(1);
},90000);

test('視聴済み記録そのものの保存失敗でも権限を公開せず、起動中は同じ広告を再視聴せず再試行する',async()=>{
 let failed=false;
 storage.setItem.mockImplementation((key,value,...rest)=>{
  if(key===EARNED_REWARD_STORAGE_KEY&&!failed){failed=true;return Promise.reject(Error('journal write failed'));}
  return originalWrite(key,value,...rest);
 });
 const view=await boot();await request(view);
 await waitFor(()=>expect(Alert.alert).toHaveBeenCalledWith('広告の保存を再試行してください',expect.stringContaining('アプリを閉じずに')),{timeout:10000});
 expect((await loadRewardedAccessState()).premiumDesign.unlockedUntil).toBeNull();
 await request(view);await waitFor(async()=>expect((await loadRewardedAccessState()).premiumDesign.unlockedUntil).toBeTruthy(),{timeout:10000});
 expect(ads.RewardedAd.createForAdRequest).toHaveBeenCalledTimes(1);
 fireEvent.press(view.getByText('ToDo'));await waitFor(()=>expect(actualPattern(view)).toBe('dot'));
},90000);

test('視聴済み記録を保存後に権限保存が失敗しても、App再起動で広告なしに復旧する',async()=>{
 let failed=false;
 storage.setItem.mockImplementation((key,value,...rest)=>{
  if(key===REWARDED_ACCESS_STORAGE_KEY&&JSON.parse(value).premiumDesign.unlockedUntil&&!failed){failed=true;return Promise.reject(Error('access write failed'));}
  return originalWrite(key,value,...rest);
 });
 let view=await boot();await request(view);
 await waitFor(()=>expect(Alert.alert).toHaveBeenCalledWith('広告の保存を再試行してください',expect.any(String)),{timeout:10000});
 expect((await loadRewardedAccessState()).premiumDesign.unlockedUntil).toBeNull();
 view.unmount();view=await boot();await waitFor(()=>expect(actualPattern(view)).toBe('dot'),{timeout:10000});
 expect((await loadRewardedAccessState()).lastAppliedRewardId).toBeTruthy();
 expect(ads.RewardedAd.createForAdRequest).toHaveBeenCalledTimes(1);
 view.unmount();view=await boot();await waitFor(()=>expect(actualPattern(view)).toBe('dot'));expect(ads.RewardedAd.createForAdRequest).toHaveBeenCalledTimes(1);
},90000);
test('視聴後の保存保留・失敗では権限を公開せず、再試行は広告なしで保存・実表示・再読込へ反映する',async()=>{
 let rejectSave,held=false;
 storage.setItem.mockImplementation((key,value,...rest)=>{
  if(key===REWARDED_ACCESS_STORAGE_KEY&&JSON.parse(value).premiumDesign.unlockedUntil&&!held){held=true;return new Promise((resolve,reject)=>{rejectSave=reject});}
  return originalWrite(key,value,...rest);
 });
 let view=await boot();await request(view);await waitFor(()=>expect(held).toBe(true),{timeout:10000});
 expect((await loadRewardedAccessState()).premiumDesign.unlockedUntil).toBeNull();
 fireEvent.press(view.getByText('ToDo'));await waitFor(()=>expect(actualPattern(view)).toBe('plain'));
 await act(async()=>rejectSave(new Error('write unavailable')));
 await waitFor(()=>expect(Alert.alert).toHaveBeenCalledWith('広告の保存を再試行してください',expect.stringContaining('広告を見直す必要はありません')),{timeout:10000});
 expect((await loadRewardedAccessState()).premiumDesign.unlockedUntil).toBeNull();expect(actualPattern(view)).toBe('plain');
 await request(view);await waitFor(async()=>expect((await loadRewardedAccessState()).premiumDesign.unlockedUntil).toBeTruthy(),{timeout:10000});
 expect(ads.RewardedAd.createForAdRequest).toHaveBeenCalledTimes(1);
 fireEvent.press(view.getByText('ToDo'));await waitFor(()=>expect(actualPattern(view)).toBe('dot'));
 expect((await loadRhythmState()).chicPattern).toBe('dot');view.unmount();view=await boot();expect(actualPattern(view)).toBe('dot');
},90000);
