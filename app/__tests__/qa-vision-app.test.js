jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-av',()=>({Audio:{}}));
jest.mock('expo-notifications',()=>({...jest.requireActual('expo-notifications'),addNotificationResponseReceivedListener:jest.fn(()=>({remove:jest.fn()})),getPermissionsAsync:jest.fn(async()=>({status:'granted'})),getAllScheduledNotificationsAsync:jest.fn(async()=>[]),cancelScheduledNotificationAsync:jest.fn(async()=>{}),scheduleNotificationAsync:jest.fn(async()=> 'qa-notification'),setNotificationCategoryAsync:jest.fn(async()=>{}),setNotificationChannelAsync:jest.fn(async()=>{})}));
jest.mock('react-native-google-mobile-ads',()=>({__esModule:true,default:()=>({initialize:jest.fn(async()=>{})}),BannerAd:()=>null,BannerAdSize:{BANNER:'banner'},TestIds:{BANNER:'test',REWARDED:'test'},AdEventType:{CLOSED:'closed',ERROR:'error'},RewardedAdEventType:{LOADED:'loaded',EARNED_REWARD:'earned'},RewardedAd:{createForAdRequest:jest.fn()}}));
jest.mock('expo-iap',()=>{const result={connected:true,products:[],subscriptions:[],availablePurchases:[],activeSubscriptions:[],fetchProducts:jest.fn(async()=>[]),requestPurchase:jest.fn(),finishTransaction:jest.fn(),getAvailablePurchases:jest.fn(async()=>[]),getActiveSubscriptions:jest.fn(async()=>[])};return {ErrorCode:{UserCancelled:'cancelled'},getStorefront:jest.fn(async()=>''),fetchProducts:jest.fn(async({type})=>type==='subs'?result.subscriptions:result.products),getAvailablePurchases:jest.fn(async()=>result.availablePurchases),getActiveSubscriptions:jest.fn(async()=>result.activeSubscriptions),subscriptionStatusIOS:jest.fn(async()=>[]),syncIOS:jest.fn(async()=>true),useIAP:()=>result};});
jest.mock('expo',()=>({...jest.requireActual('expo'),requireOptionalNativeModule:jest.fn()}));
const React=require('react');
const {render,fireEvent,waitFor,act,cleanup,within}=require('@testing-library/react-native');
const {Alert,Modal,Platform,AppState}=require('react-native');
const storage=require('@react-native-async-storage/async-storage');
const Notifications=require('expo-notifications'),expo=require('expo');
const {saveRhythmState,loadRhythmState}=require('../storage/rhythmStorage');
const {STORAGE_KEY}=require('../storage/rhythmState');
const {ONBOARDING_STORAGE_KEY}=require('../features/onboarding/onboardingStorage');
const {WishScreen}=require('../WishScreen');
const {wishMonthKey,calculateWishProgress}=require('../features/wish/wishUtils');
const App=require('../App').default;
const key=wishMonthKey(),origin={monthKey:key,wishId:'wish',actionId:'action'};
const originalWrite=storage.setItem.getMockImplementation(),oldPlan=process.env.EXPO_PUBLIC_RHYTHM_PLAN;
let pending=[];
const native={saveSnapshot:jest.fn(async()=>true),getPendingWidgetActions:jest.fn(async()=>JSON.stringify(pending)),acknowledgePendingWidgetActions:jest.fn(async(ids)=>{pending=pending.filter(a=>!ids.includes(a.id));return true}),isLiveActivityAvailable:jest.fn(async()=>false),endLiveActivity:jest.fn(async()=>true)};
const ordinary=(id='sentinel',title='読込完了の目印')=>({id,title,done:false,category:'その他',priority:'中',bucket:'now',repeatRule:'none'});
const makeMonth=()=>({wishes:[{id:'wish',title:'健康的な生活',completed:false,createdAt:new Date().toISOString()}],actions:[{id:'action',wishId:'wish',title:'歩く',completed:false}],review:{}});
const linked=()=>({...ordinary('linked','歩く'),origin});
beforeEach(async()=>{process.env.EXPO_PUBLIC_RHYTHM_PLAN='premium';pending=[];jest.clearAllMocks();Notifications.getAllScheduledNotificationsAsync.mockReset().mockResolvedValue([]);Notifications.cancelScheduledNotificationAsync.mockReset().mockResolvedValue(undefined);expo.requireOptionalNativeModule.mockReturnValue(native);await storage.clear();jest.spyOn(Alert,'alert').mockImplementation(()=>{});});
afterEach(()=>{cleanup();storage.setItem.mockImplementation(originalWrite);jest.restoreAllMocks();if(oldPlan===undefined)delete process.env.EXPO_PUBLIC_RHYTHM_PLAN;else process.env.EXPO_PUBLIC_RHYTHM_PLAN=oldPlan;});
async function seed(tasks=[ordinary()],months={[key]:makeMonth()}){
 await saveRhythmState({tasks,wishMonths:months,designMode:'minimal'});
 await storage.setItem(ONBOARDING_STORAGE_KEY,JSON.stringify({version:1,completed:{intro:'2026-01-01',design:'2026-01-01',todo:'2026-01-01',todoComplete:'2026-01-01',completedTasks:'2026-01-01',wish:'2026-01-01'},firstRunStage:'done'}));
}
async function boot(){const view=render(<App/>);await waitFor(()=>expect(view.getAllByText('読込完了の目印').length).toBeGreaterThan(0),{timeout:10000});const prompt=view.queryByText('今日はしない');if(prompt)fireEvent.press(prompt);return view;}
const action=async(k=key)=>(await loadRhythmState()).wishMonths[k].actions[0];
async function openWish(view){fireEvent.press(view.getByText('叶えたいこと'));await waitFor(()=>expect(view.getAllByText('健康的な生活').length).toBeGreaterThan(0));return within(view.UNSAFE_getByType(WishScreen));}

const {emptyVisionState,createVisionWork,achieveVisionWish,visionWishKey}=require('../features/vision/visionState');
const {loadRewardedAccessState,saveRewardedAccessState,DEFAULT_REWARDED_ACCESS_STATE}=require('../features/ads/rewardedAccessStorage');
const iso=()=>new Date().toISOString();
const photo={uri:'asset:/vision-photo.jpg',width:1200,height:800};
test('本体の同じ保存受付でWish達成とピースを確定し再起動で復元する',async()=>{
 await seed();let initial=await loadRhythmState();
 await saveRhythmState({...initial,visionBoard:createVisionWork(emptyVisionState(),{id:'work',shape:'heart-5',at:iso()},'premium')});
 let view=await boot();await openWish(view);
 const host=view.UNSAFE_getByType(WishScreen).props.vision;
 let pending;act(()=>{pending=host.commit((s,tier)=>achieveVisionWish(s,{monthKey:key,wishId:'wish',eventId:'event-one',pieceId:'piece-one',workId:'work',at:iso(),photo},tier));});
 await act(async()=>{await pending;});
 const saved=await loadRhythmState();expect(saved.wishMonths[key].wishes[0]).toMatchObject({completed:true,achievementId:'event-one'});expect(saved.visionBoard.works[0].pieces).toHaveLength(1);
 view.unmount();view=await boot();await openWish(view);expect(view.UNSAFE_getByType(WishScreen).props.vision.state.works[0].pieces[0].achievementId).toBe('event-one');
 expect(view.queryByLabelText('演出をスキップ')).toBeNull();
},90000);
test('本体の保存失敗で達成とピースを同時に戻し、同じイベントを安全に再試行する',async()=>{
 await seed();const original=await loadRhythmState();await saveRhythmState({...original,visionBoard:createVisionWork(emptyVisionState(),{id:'work',shape:'heart-5',at:iso()},'premium')});
 const view=await boot();await openWish(view);let fail=true;
 jest.spyOn(storage,'setItem').mockImplementation(async(k,body)=>{if(fail&&k===STORAGE_KEY&&body.includes('event-fail'))throw Error('vision root save failed');return originalWrite(k,body);});
 const update=(s,tier)=>achieveVisionWish(s,{monthKey:key,wishId:'wish',eventId:'event-fail',pieceId:'piece-fail',workId:'work',at:iso(),photo},tier);
 let pending;act(()=>{pending=view.UNSAFE_getByType(WishScreen).props.vision.commit(update);});
 await act(async()=>{await expect(pending).rejects.toThrow('vision root save failed');});
 await waitFor(()=>expect(view.UNSAFE_getByType(WishScreen).props.state.wishes[0].completed).toBe(false));
 expect((await loadRhythmState()).visionBoard.works[0].pieces).toHaveLength(0);
 fail=false;act(()=>{pending=view.UNSAFE_getByType(WishScreen).props.vision.commit(update);});await act(async()=>{await pending;});
 expect((await loadRhythmState()).visionBoard.works[0].pieces).toHaveLength(1);
},90000);
test('本体で月6件目だけ広告を消費し、登録再試行でも二重消費しない',async()=>{
 process.env.EXPO_PUBLIC_RHYTHM_PLAN='free';
 const month=makeMonth();month.wishes=Array.from({length:5},(_,i)=>({id:'q'+i,title:i?'既存Wish '+i:'健康的な生活',createdAt:iso(),completed:false}));
 await seed([ordinary()],{[key]:month});await saveRewardedAccessState({...DEFAULT_REWARDED_ACCESS_STATE,wishCreateProgress:1});
 const view=await boot();await openWish(view);
 const add=current=>({...current,wishes:current.wishes.some(w=>w.id==='six')?current.wishes:[...current.wishes,{id:'six',title:'6件目',createdAt:iso(),completed:false}]});
 let pending;await act(async()=>{pending=view.UNSAFE_getByType(WishScreen).props.onSaveEditor(add);await Promise.resolve();});await waitFor(async()=>expect((await loadRhythmState()).wishMonths[key].wishes).toHaveLength(6),{timeout:10000});await act(async()=>{await pending;});
 expect((await loadRewardedAccessState()).wishCreateProgress).toBe(0);
 expect((await loadRhythmState()).visionBoard.wishRewardDebits).toEqual([visionWishKey(key,'six')]);
 await act(async()=>{pending=view.UNSAFE_getByType(WishScreen).props.onSaveEditor(add);await Promise.resolve();});await waitFor(async()=>expect((await loadRhythmState()).wishMonths[key].wishes).toHaveLength(6),{timeout:10000});await act(async()=>{await pending;});
 expect((await loadRewardedAccessState()).wishCreateConsumption.receiptIds).toHaveLength(1);
 expect((await loadRhythmState()).wishMonths[key].wishes).toHaveLength(6);
},90000);
test('未消費広告記録の保存失敗中でも無料Actionの編集は保存できる',async()=>{
 process.env.EXPO_PUBLIC_RHYTHM_PLAN='free';await seed();const old=await loadRhythmState();await saveRhythmState({...old,visionBoard:{...emptyVisionState(),wishRewardDebits:['pending-old-Wish']}});await saveRewardedAccessState({...DEFAULT_REWARDED_ACCESS_STATE,wishCreateProgress:1});
 const {REWARDED_ACCESS_STORAGE_KEY}=require('../features/ads/rewardedAccessStorage');jest.spyOn(storage,'setItem').mockImplementation((k,v)=>k===REWARDED_ACCESS_STORAGE_KEY?Promise.reject(Error('reward disk failed')):originalWrite(k,v));
 const view=await boot();await openWish(view);let promise;await act(async()=>{promise=view.UNSAFE_getByType(WishScreen).props.onSaveEditor(current=>({...current,actions:current.actions.map(a=>({...a,title:'無料Actionを編集'}))}));await Promise.resolve();});
 await waitFor(async()=>expect((await loadRhythmState()).wishMonths[key].actions[0].title).toBe('無料Actionを編集'),{timeout:10000});await act(async()=>{await promise;});expect((await loadRewardedAccessState()).wishCreateProgress).toBe(1);
},90000);
