jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const React=require('react');
const {renderHook,act,cleanup}=require('@testing-library/react-native');
const {Alert}=require('react-native');
const storage=require('@react-native-async-storage/async-storage');
const {useSharedEventImport}=require('../features/sharing/useSharedEventImport');
const {sharedEventToPersonalPlan,sharedImportedPlanId}=require('../features/sharing/sharedEventImport');
const {sharedImportProgress,sharedImportUnlocked}=require('../features/ads/sharedCalendarImportAccess');
const {applyEarnedReward,recordEarnedReward,recoverEarnedReward,EARNED_REWARD_STORAGE_KEY}=require('../features/ads/earnedRewardStorage');
const {DEFAULT_REWARDED_ACCESS_STATE,saveRewardedAccessState,loadRewardedAccessState,REWARDED_ACCESS_STORAGE_KEY}=require('../features/ads/rewardedAccessStorage');
const {dateKey}=require('../features/schedule/dateTimeUtils');
const {getRequiredAds}=require('../features/ads/rewardedAccess');
const root={scope:'shared',ownerName:'owner',zoneName:'zone',recordName:'group',type:'FamilyGroup',fields:{isDeleted:0}};
const event={...root,recordName:'event',type:'SharedEvent',fields:{isDeleted:0,title:'共有の予定',location:'場所',note:'コピー対象外のメモ',allDay:0,startAt:new Date(2026,10,28,10).getTime(),endAt:new Date(2026,10,28,11).getTime(),timeZoneID:'Asia/Tokyo'}};
const access={group:root,role:'participant',permission:'readOnly',status:'accepted',verified:true,checkedAt:1};
const request={record:event,group:root,userId:'reader'};
const base=()=>JSON.parse(JSON.stringify(DEFAULT_REWARDED_ACCESS_STATE));
const receipt=(id,at=new Date())=>({id,featureId:'sharedCalendarImport',earnedAt:at.toISOString(),earnedLocalDate:dateKey(at),widgetType:null});
function setup(extra={}){
 const options={planTier:'free',hydrated:true,persistenceDisabledRef:{current:false},rewardedAccessRef:{current:base()},rewardedAccessHydrated:true,plansRef:{current:[]},setPlans:jest.fn(),waitForSettingsSave:jest.fn(async()=>{}),openRewardedPrompt:jest.fn(),api:{snapshot:jest.fn(async()=>({ok:true,value:{userId:'reader',records:[root,event],access:[access],syncStates:[],pendingCount:0}}))},...extra};
 const hook=renderHook(({options})=>useSharedEventImport(options),{initialProps:{options}});return{options,hook};
}
beforeEach(async()=>{await storage.clear();jest.spyOn(Alert,'alert').mockImplementation(()=>{});});
afterEach(()=>{cleanup();jest.restoreAllMocks();});

test('広告1回の進捗を保存/復元し、2回で当日中だけ解放する',async()=>{
 const at=new Date(2026,10,28,20),one=applyEarnedReward(base(),receipt('1',at));expect(sharedImportProgress(one,at)).toBe(1);expect(sharedImportUnlocked(one,at)).toBe(false);
 await saveRewardedAccessState(one);const loaded=await loadRewardedAccessState();const two=applyEarnedReward(loaded,receipt('2',at));expect(sharedImportUnlocked(two,new Date(2026,10,28,23,59,59))).toBe(true);expect(sharedImportUnlocked(two,new Date(2026,10,29,0,0,0))).toBe(false);
 expect(getRequiredAds('sharedCalendarImport')).toBe(2);expect(getRequiredAds('calendarImport')).toBe(1);
});
test('報酬重複・日付変更・遅れた旧日のreceiptで新しい日の進捗を壊さない',()=>{
 const yesterday=new Date(2026,10,28),today=new Date(2026,10,29);
 const one=applyEarnedReward(base(),receipt('1',yesterday));expect(applyEarnedReward(one,receipt('1',yesterday))).toBe(one);
 const next=applyEarnedReward(one,receipt('2',today));expect(sharedImportProgress(next,today)).toBe(1);
 const late=applyEarnedReward(next,receipt('old',yesterday));expect(sharedImportProgress(late,today)).toBe(1);expect(late.calendarImportCredits).toBe(0);
});
test('取得済みreceiptは再起動後の共通復旧経路で一度だけ適用される',async()=>{
 await recordEarnedReward(receipt('restart'));const recovered=await recoverEarnedReward(base());expect(sharedImportProgress(recovered)).toBe(1);expect(await storage.getItem(EARNED_REWARD_STORAGE_KEY)).toBeNull();expect(sharedImportProgress(await recoverEarnedReward(recovered))).toBe(1);
});
test('報酬保存失敗ではreceiptを消さず、再試行で広告なし復旧する',async()=>{
 await recordEarnedReward(receipt('failed'));const write=storage.setItem.getMockImplementation();storage.setItem.mockImplementation((key,...args)=>key===REWARDED_ACCESS_STORAGE_KEY?Promise.reject(Error('disk')):write(key,...args));
 await expect(recoverEarnedReward(base())).rejects.toThrow();expect(await storage.getItem(EARNED_REWARD_STORAGE_KEY)).toBeTruthy();storage.setItem.mockImplementation(write);expect(sharedImportProgress(await recoverEarnedReward(base()))).toBe(1);
});
test('Free未解放では広告案内だけで、個人保存へ進まない',async()=>{
 const {options,hook}=setup();await act(async()=>{await hook.result.current(request);});expect(options.openRewardedPrompt).toHaveBeenCalledWith('sharedCalendarImport',expect.any(String),expect.stringContaining('本日24時'),expect.any(Function));expect(options.setPlans).not.toHaveBeenCalled();
});
test('1回では取り込めず、2回到達後は同日複数件を消費なしで取り込む',async()=>{
 const {options,hook}=setup();options.rewardedAccessRef.current=applyEarnedReward(base(),receipt('1'));await act(async()=>{await hook.result.current(request);});expect(options.setPlans).not.toHaveBeenCalled();
 options.rewardedAccessRef.current=applyEarnedReward(options.rewardedAccessRef.current,receipt('2'));await act(async()=>{await hook.result.current(request);});expect(options.plansRef.current).toHaveLength(1);
 const other={...event,recordName:'second',fields:{...event.fields,title:'2件目'}};options.api.snapshot.mockResolvedValue({ok:true,value:{userId:'reader',records:[root,other],access:[access]}});await act(async()=>{await hook.result.current({...request,record:other});});expect(options.plansRef.current).toHaveLength(2);expect(sharedImportProgress(options.rewardedAccessRef.current)).toBe(2);
});
test('Premiumは広告状態未取得でも広告を出さず、既存保存キューへの依頼を待つ',async()=>{
 let resolve;const {options,hook}=setup({planTier:'premium',rewardedAccessHydrated:false,waitForSettingsSave:jest.fn(()=>new Promise(r=>{resolve=r;}))});let action;
 await act(async()=>{action=hook.result.current(request);await Promise.resolve();});expect(options.setPlans).toHaveBeenCalledTimes(1);expect(options.openRewardedPrompt).not.toHaveBeenCalled();expect(Alert.alert).not.toHaveBeenCalled();
 expect(options.waitForSettingsSave.mock.calls[0][0]({departurePlans:options.plansRef.current})).toBe(true);await act(async()=>{resolve();await action;});expect(Alert.alert).toHaveBeenCalledWith('自分の予定に取り込みました',expect.any(String));
});
test('同じ共有元の二重取り込みと共有元変更による個人上書きを防ぐ',async()=>{
 const {options,hook}=setup({planTier:'premium'});await act(async()=>{await hook.result.current(request);});const original={...options.plansRef.current[0],title:'個人で編集'};options.plansRef.current=[original];options.api.snapshot.mockResolvedValue({ok:true,value:{userId:'reader',records:[root,{...event,fields:{...event.fields,title:'共有元変更'}}],access:[access]}});
 await act(async()=>{await hook.result.current(request);});expect(options.plansRef.current).toEqual([original]);expect(options.api.saveEvent).toBeUndefined();
});
test('保存失敗時も同じIDを保持して、次回の取り込みで二重化しない',async()=>{
 const {options,hook}=setup({planTier:'premium'});options.waitForSettingsSave.mockRejectedValueOnce(Error('disk'));await act(async()=>{await hook.result.current(request);});expect(options.plansRef.current).toHaveLength(1);expect(Alert.alert).toHaveBeenCalledWith('取り込みを完了できませんでした',expect.any(String));await act(async()=>{await hook.result.current(request);});expect(options.plansRef.current).toHaveLength(1);
});
test.each(['account','revoked','deleted','unverified'])('%sでは読み取り後も個人予定へ保存しない',async kind=>{
 const {options,hook}=setup({planTier:'premium'});options.api.snapshot.mockResolvedValue({ok:true,value:{userId:kind==='account'?'other':'reader',records:[root,{...event,fields:{...event.fields,isDeleted:kind==='deleted'?1:0}}],access:[{...access,status:kind==='revoked'?'revoked':'accepted',verified:kind!=='unverified'}]}});await act(async()=>{await hook.result.current(request);});expect(options.setPlans).not.toHaveBeenCalled();
});
test.each(['read','write'])('個人保存の%s準備未完了はfail-closed',async kind=>{
 const {options,hook}=setup({planTier:'premium',...(kind==='read'?{hydrated:false}:{persistenceDisabledRef:{current:true}})});await act(async()=>{await hook.result.current(request);});expect(options.setPlans).not.toHaveBeenCalled();expect(options.api.snapshot).not.toHaveBeenCalled();
});
test('Premium失効後は以前のコールバックを使っても最新のFree権限で広告判定する',async()=>{
 const {options,hook}=setup({planTier:'premium'}),action=hook.result.current;hook.rerender({options:{...options,planTier:'free'}});await act(async()=>{await action(request);});expect(options.openRewardedPrompt).toHaveBeenCalled();expect(options.setPlans).not.toHaveBeenCalled();
});
test('コピーは共有参照/通知/移動を含まず、メモも独立コピーして安定IDを維持する',()=>{
 const before=JSON.stringify(event),copy=sharedEventToPersonalPlan(event);expect(copy.id).toBe(sharedImportedPlanId(event));expect(copy.id).not.toContain('owner');expect(copy.countdownEnabled).toBe(false);expect(copy.planMode).toBe('calendar_only');expect(copy.note).toBe(event.fields.note);expect(copy.shareToken).toBeUndefined();copy.title='変更';copy.note='個人のメモへ変更';expect(JSON.stringify(event)).toBe(before);
});
test('終日予定はタイムゾーン変換せず暦日をコピーする',()=>{
 const copy=sharedEventToPersonalPlan({...event,fields:{...event.fields,allDay:1,startDate:'2026-12-31',endDateExclusive:'2027-01-02'}});expect(copy).toMatchObject({date:'2026-12-31',endDate:'2027-01-02',arrival:'',allDay:true});
});

test('広告1回で中断してhookを作り直しても未解放で、保存済み進捗への2回目だけで取り込める',async()=>{
 const first=setup();first.options.rewardedAccessRef.current=applyEarnedReward(base(),receipt('first-session'));
 await saveRewardedAccessState(first.options.rewardedAccessRef.current);first.hook.unmount();
 const restored=setup({rewardedAccessRef:{current:await loadRewardedAccessState()}});
 await act(async()=>{await restored.hook.result.current(request);});expect(restored.options.setPlans).not.toHaveBeenCalled();
 expect(sharedImportProgress(restored.options.rewardedAccessRef.current)).toBe(1);
 restored.options.rewardedAccessRef.current=applyEarnedReward(restored.options.rewardedAccessRef.current,receipt('second-session'));
 await act(async()=>{await restored.hook.result.current(request);});expect(restored.options.plansRef.current).toHaveLength(1);
});

test('前日に2回視聴済みでも新しい日にはhookからの取り込みを解放しない',async()=>{
 const yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);
 const state=applyEarnedReward(applyEarnedReward(base(),receipt('yesterday-1',yesterday)),receipt('yesterday-2',yesterday));
 const {options,hook}=setup({rewardedAccessRef:{current:state}});await act(async()=>{await hook.result.current(request);});
 expect(options.openRewardedPrompt).toHaveBeenCalledTimes(1);expect(options.setPlans).not.toHaveBeenCalled();
});

test('共有元削除後もシリアライズから戻した個人コピーは残り、再取り込み操作でも削除されない',async()=>{
 const first=setup({planTier:'premium'});await act(async()=>{await first.hook.result.current(request);});
 const restoredPlans=JSON.parse(JSON.stringify(first.options.plansRef.current));first.hook.unmount();
 const {options,hook}=setup({planTier:'premium',plansRef:{current:restoredPlans}});
 options.api.snapshot.mockResolvedValue({ok:true,value:{userId:'reader',records:[root,{...event,fields:{...event.fields,isDeleted:1}}],access:[access]}});
 await act(async()=>{await hook.result.current(request);});
 expect(options.plansRef.current).toEqual(restoredPlans);expect(options.plansRef.current[0].title).toBe('共有の予定');
 expect(options.setPlans).not.toHaveBeenCalled();expect(options.waitForSettingsSave).not.toHaveBeenCalled();
});

test.each(['left','stopped','revoked'])('共有が%sでも独立した取り込み済み個人予定を消去しない',async status=>{
 const copy=sharedEventToPersonalPlan(event),{options,hook}=setup({planTier:'premium',plansRef:{current:[copy]}});
 options.api.snapshot.mockResolvedValue({ok:true,value:{userId:'reader',records:[],access:[{...access,status,permission:'none'}]}});
 await act(async()=>{await hook.result.current(request);});expect(options.plansRef.current).toEqual([copy]);expect(options.setPlans).not.toHaveBeenCalled();
});

test('広告完了のコールバックでも最新の共有権限を再確認し、失効していたらコピーしない',async()=>{
 const {options,hook}=setup();await act(async()=>{await hook.result.current(request);});
 const completed=options.openRewardedPrompt.mock.calls[0][3];
 options.rewardedAccessRef.current=applyEarnedReward(applyEarnedReward(base(),receipt('earned-1')),receipt('earned-2'));
 options.api.snapshot.mockResolvedValue({ok:true,value:{userId:'reader',records:[root,event],access:[{...access,status:'revoked',permission:'none'}]}});
 await act(async()=>{completed();await Promise.resolve();});expect(options.api.snapshot).toHaveBeenCalledTimes(2);expect(options.setPlans).not.toHaveBeenCalled();
});

test('個人保存の完了待ちに連打してもコピーと保存依頼を二重作成しない',async()=>{
 let resolve;const {options,hook}=setup({planTier:'premium',waitForSettingsSave:jest.fn(()=>new Promise(r=>{resolve=r;}))});let first;
 await act(async()=>{first=hook.result.current(request);await Promise.resolve();});
 await act(async()=>{await hook.result.current(request);});expect(options.setPlans).toHaveBeenCalledTimes(1);expect(options.waitForSettingsSave).toHaveBeenCalledTimes(1);
 await act(async()=>{resolve();await first;});expect(options.plansRef.current).toHaveLength(1);
});
