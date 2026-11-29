jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-av',()=>({Audio:{}}));
jest.mock('expo-notifications',()=>({...jest.requireActual('expo-notifications'),addNotificationResponseReceivedListener:jest.fn(()=>({remove:jest.fn()})),getPermissionsAsync:jest.fn(async()=>({status:'granted'})),getAllScheduledNotificationsAsync:jest.fn(async()=>[]),cancelScheduledNotificationAsync:jest.fn(async()=>{}),scheduleNotificationAsync:jest.fn(async()=> 'qa-notification'),setNotificationCategoryAsync:jest.fn(async()=>{}),setNotificationChannelAsync:jest.fn(async()=>{})}));
jest.mock('react-native-google-mobile-ads',()=>({__esModule:true,default:()=>({initialize:jest.fn(async()=>{})}),BannerAd:()=>null,BannerAdSize:{BANNER:'banner'},TestIds:{BANNER:'test',REWARDED:'test'},AdEventType:{CLOSED:'closed',ERROR:'error'},RewardedAdEventType:{LOADED:'loaded',EARNED_REWARD:'earned'},RewardedAd:{createForAdRequest:jest.fn()}}));
jest.mock('expo-iap',()=>{const result={connected:false,products:[],subscriptions:[],availablePurchases:[],activeSubscriptions:[],fetchProducts:jest.fn(),requestPurchase:jest.fn(),finishTransaction:jest.fn(),getAvailablePurchases:jest.fn(),getActiveSubscriptions:jest.fn()};return {ErrorCode:{UserCancelled:'cancelled'},useIAP:()=>result};});
const React = require('react');
const { render, act, waitFor, cleanup } = require('@testing-library/react-native');
const { Alert } = require('react-native');
const Notifications = require('expo-notifications');
const storage = require('@react-native-async-storage/async-storage');
const defaultStorageWrite = storage.setItem.getMockImplementation();
const rhythm = require('../storage/rhythmStorage');
const { STORAGE_KEY } = require('../storage/rhythmState');
const { ONBOARDING_STORAGE_KEY } = require('../features/onboarding/onboardingStorage');
const { PremiumModal } = require('../components/PremiumModal');
const App = require('../App').default;
const originalPlan = process.env.EXPO_PUBLIC_RHYTHM_PLAN;
const { departureNotificationRevision } = require('../features/departure/departureNotificationPolicy');
const task = { id: 'listener-task', title: '通知分離の読込目印', done: false, category: 'その他', priority: '中', bucket: 'now' };
const response = (action, data) => ({ actionIdentifier: action, notification: { request: { identifier: 'listener-instance', content: { data, body: 'task' } } } });
beforeEach(async () => {
  process.env.EXPO_PUBLIC_RHYTHM_PLAN = 'premium';
  // spyOn on an already mocked function does not restore its implementation automatically.
  // Never carry a prior case's save gate/failure closure into a new App instance.
  storage.setItem.mockReset().mockImplementation(defaultStorageWrite);
  await storage.clear();
  await rhythm.saveRhythmState({ tasks: [task] });
  await storage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify({ version: 1, firstRunStage: 'done', completed: { intro: '2026-01-01', todo: '2026-01-01', todoComplete: '2026-01-01' } }));
  Notifications.addNotificationResponseReceivedListener.mockReset().mockImplementation(() => ({ remove: jest.fn() }));
  Notifications.getAllScheduledNotificationsAsync.mockReset().mockResolvedValue([]);
  Notifications.cancelScheduledNotificationAsync.mockReset().mockResolvedValue(undefined);
  Notifications.scheduleNotificationAsync.mockReset().mockResolvedValue('qa-notification');
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  cleanup(); jest.restoreAllMocks(); storage.setItem.mockReset().mockImplementation(defaultStorageWrite);
  if (originalPlan === undefined) delete process.env.EXPO_PUBLIC_RHYTHM_PLAN; else process.env.EXPO_PUBLIC_RHYTHM_PLAN = originalPlan;
});

test('本番通知で旧payload・別日・編集前・重複回答を拒否し、現行の開始と完了だけ保存する', async () => {
 const date=require('../features/schedule/dateTimeUtils').dateKey(new Date(Date.now()+86400000));
 const plan={id:'notification-plan',date,title:'通知の予定',arrival:'12:00',planMode:'arrival_reverse',preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
 await rhythm.saveRhythmState({tasks:[task],departurePlans:[plan]});
 const view=render(<App/>);await waitFor(()=>expect(view.getAllByText(task.title).length).toBeGreaterThan(0),{timeout:10000});
 const listener=Notifications.addNotificationResponseReceivedListener.mock.calls[0][0];
 const send=async(action,data,id)=>act(async()=>listener({...response(action,data),notification:{request:{identifier:id,content:{data}}}}));
 const data={departurePlanId:plan.id,departureDate:date,departureRevision:departureNotificationRevision(plan)};
 await send('PREPARING',{departurePlanId:plan.id,departureDate:date},'old');
 await send('PREPARING',{...data,departureDate:'2000-01-01'},'other-day');
 await send('DEPARTED',{...data,departureRevision:departureNotificationRevision({...plan,arrival:'13:00'})},'old-edit');
 expect((await rhythm.loadRhythmState()).behaviorEvents?.filter(e=>e.departurePlanId===plan.id)??[]).toHaveLength(0);
 await send('PREPARING',data,'start');await send('PREPARING',data,'start');
 await waitFor(async()=>expect((await rhythm.loadRhythmState()).behaviorEvents.filter(e=>e.type==='departure_preparation_started')).toHaveLength(1));
 await send('PREPARED',data,'complete');await send('PREPARATION_SNOOZE',data,'stale-snooze');
 await waitFor(async()=>expect((await rhythm.loadRhythmState()).behaviorEvents.filter(e=>e.type==='departure_preparation_completed')).toHaveLength(1));
 expect((await rhythm.loadRhythmState()).behaviorEvents.some(e=>e.notificationInstanceId==='stale-snooze')).toBe(false);
},60000);

test('行動の保存後は準備通知を再予約せず、出発済みは再起動しても予約しない', async () => {
 // Explicitly resolve the entitlement boundary; the default disconnected IAP mock cannot exercise startup reconciliation.
 const purchases=require('../features/purchases/useRhythmStoreKit'),originalHook=purchases.useRhythmStoreKit;
 jest.spyOn(purchases,'useRhythmStoreKit').mockImplementation((...args)=>({...originalHook(...args),entitlementsResolved:true}));
 const date=require('../features/schedule/dateTimeUtils').dateKey(new Date(Date.now()+86400000));
 const plan={id:'notification-stage-plan',date,title:'段階通知の予定',arrival:'12:00',planMode:'arrival_reverse',preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
 await rhythm.saveRhythmState({tasks:[task],departurePlans:[plan]});
 let view=render(<App/>);await waitFor(()=>expect(view.getAllByText(task.title).length).toBeGreaterThan(0),{timeout:10000});
 await waitFor(()=>expect(Notifications.scheduleNotificationAsync.mock.calls.filter(([n])=>n.content.data?.departurePlanId===plan.id)).toHaveLength(5));
 const {fireEvent}=require('@testing-library/react-native'),{TimelineScreen}=require('../screens/TimelineScreen');
 fireEvent.press(view.getByText('予定'));Notifications.scheduleNotificationAsync.mockClear();
 act(()=>view.UNSAFE_getByType(TimelineScreen).props.onPreparationStarted(plan.id,'prepared'));
 await waitFor(()=>expect(Notifications.scheduleNotificationAsync.mock.calls.filter(([n])=>n.content.data?.departurePlanId===plan.id)).toHaveLength(3));
 expect(Notifications.scheduleNotificationAsync.mock.calls.filter(([n])=>n.content.data?.departurePlanId===plan.id).map(([n])=>n.content.data.departureStage).sort()).toEqual(['late_warning','leave_now','ten_minutes']);
 act(()=>view.UNSAFE_getByType(TimelineScreen).props.onDeparted(plan.id));
 await waitFor(async()=>expect((await rhythm.loadRhythmState()).departureCheckIns).toHaveLength(1));
 await act(async()=>{});view.unmount();Notifications.scheduleNotificationAsync.mockClear();
 view=render(<App/>);await waitFor(()=>expect(view.getAllByText(task.title).length).toBeGreaterThan(0),{timeout:10000});await act(async()=>{});
 expect(Notifications.scheduleNotificationAsync.mock.calls.filter(([n])=>n.content.data?.departurePlanId===plan.id)).toHaveLength(0);
},60000);

test('準備完了の永続化が終わるまで通知操作を開始しない', async () => {
 const date=require('../features/schedule/dateTimeUtils').dateKey(new Date(Date.now()+86400000));
 const plan={id:'notification-save-gate',date,title:'保存待ちの予定',arrival:'12:00',planMode:'arrival_reverse',preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
 await rhythm.saveRhythmState({tasks:[task],departurePlans:[plan]});
 const view=render(<App/>);await waitFor(()=>expect(view.getAllByText(task.title).length).toBeGreaterThan(0),{timeout:10000});
 let release,blocked=false;const gate=new Promise(resolve=>{release=resolve;}),originalSet=storage.setItem.getMockImplementation();
 jest.spyOn(storage,'setItem').mockImplementation((key,value)=>{if(key===STORAGE_KEY&&value.includes('departure_preparation_completed')){blocked=true;return gate.then(()=>originalSet(key,value));}return originalSet(key,value);});
 Notifications.scheduleNotificationAsync.mockClear();Notifications.getAllScheduledNotificationsAsync.mockClear();
 const listener=Notifications.addNotificationResponseReceivedListener.mock.calls[0][0];
 try {
  await act(async()=>listener(response('PREPARED',{departurePlanId:plan.id,departureDate:date,departureRevision:departureNotificationRevision(plan)})));
  await waitFor(()=>expect(blocked).toBe(true));
  expect(Notifications.getAllScheduledNotificationsAsync).not.toHaveBeenCalled();expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  await act(async()=>release());
  await waitFor(()=>expect(Notifications.scheduleNotificationAsync.mock.calls.filter(([n])=>n.content.data?.departurePlanId===plan.id)).toHaveLength(3));
 } finally {release();}
},60000);

test('準備完了後の取消失敗は未解決として残り、再起動の再照合で準備通知を復活させない', async () => {
 const date=require('../features/schedule/dateTimeUtils').dateKey(new Date(Date.now()+86400000));
 const plan={id:'notification-cancel-retry',date,title:'取消再試行の予定',arrival:'12:00',planMode:'arrival_reverse',preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
 await rhythm.saveRhythmState({tasks:[task],departurePlans:[plan]});
 let view=render(<App/>);await waitFor(()=>expect(view.getAllByText(task.title).length).toBeGreaterThan(0),{timeout:10000});
 let cancelFailed=false;
 Notifications.getAllScheduledNotificationsAsync.mockResolvedValue([{identifier:'cancel-retry-failure',content:{data:{departurePlanId:plan.id,departureDate:date,departureStage:'prepare'}}}]);
 Notifications.cancelScheduledNotificationAsync.mockImplementation(async id=>{if(id==='cancel-retry-failure'){cancelFailed=true;throw Error('cancel unavailable');}});
 const listener=Notifications.addNotificationResponseReceivedListener.mock.calls[0][0];
 await act(async()=>listener(response('PREPARED',{departurePlanId:plan.id,departureDate:date,departureRevision:departureNotificationRevision(plan)})));
 const {pendingNotificationReconciliations}=require('../features/notifications/pendingReconciliation');
 await waitFor(async()=>expect((await rhythm.loadRhythmState()).behaviorEvents.some(event=>event.type==='departure_preparation_completed'&&event.departurePlanId===plan.id)).toBe(true),{timeout:7000});
 await waitFor(()=>expect(cancelFailed ? true : {cancelFailed,getCalls:Notifications.getAllScheduledNotificationsAsync.mock.calls.length,cancelCalls:Notifications.cancelScheduledNotificationAsync.mock.calls,warnings:console.warn.mock.calls.map(args=>args.map(String))}).toBe(true),{timeout:7000});
 await waitFor(async()=>expect(await pendingNotificationReconciliations('departure')).toContain(plan.id),{timeout:7000});
 view.unmount();Notifications.scheduleNotificationAsync.mockClear();Notifications.getAllScheduledNotificationsAsync.mockResolvedValue([]);Notifications.cancelScheduledNotificationAsync.mockResolvedValue(undefined);
 const purchases=require('../features/purchases/useRhythmStoreKit'),originalHook=purchases.useRhythmStoreKit;
 jest.spyOn(purchases,'useRhythmStoreKit').mockImplementation((...args)=>({...originalHook(...args),entitlementsResolved:true}));
 view=render(<App/>);await waitFor(()=>expect(view.getAllByText(task.title).length).toBeGreaterThan(0),{timeout:10000});
 await waitFor(async()=>expect(await pendingNotificationReconciliations('departure')).not.toContain(plan.id));
 const stages=Notifications.scheduleNotificationAsync.mock.calls.filter(([n])=>n.content.data?.departurePlanId===plan.id).map(([n])=>n.content.data.departureStage);
 expect(stages.length).toBeGreaterThan(0);expect(stages).not.toContain('prepare');expect(stages).not.toContain('wake_up');
},60000);

test('手動延期は保存前に通知へ触れず、連打でも一件・再起動でも同じ絶対時刻を復元する', async () => {
 const {TimelineScreen}=require('../screens/TimelineScreen');
 let {view,plan}=await arrivalFixture('snooze-persist',false);
 const original=storage.setItem.getMockImplementation(); let release,blocked=false;
 const gate=new Promise(resolve=>{release=resolve;});
 storage.setItem.mockImplementation((key,value)=>{
  if(key===STORAGE_KEY&&value.includes('departureSnoozeUntil')) {blocked=true;return gate.then(()=>original(key,value));}
  return original(key,value);
 });
 Notifications.getAllScheduledNotificationsAsync.mockClear();Notifications.scheduleNotificationAsync.mockClear();
 try {
  act(()=>{const action=view.UNSAFE_getByType(TimelineScreen).props.onStill;action(plan.id,'preparation');action(plan.id,'preparation');});
  await waitFor(()=>expect(blocked).toBe(true));
  expect(Notifications.getAllScheduledNotificationsAsync).not.toHaveBeenCalled();
  await act(async()=>release());
  const calls=()=>Notifications.scheduleNotificationAsync.mock.calls.map(([n])=>n).filter(n=>n.content.data?.departureStage==='follow_up_preparation');
  await waitFor(()=>expect(calls()).toHaveLength(1),{timeout:7000});
  const saved=await rhythm.loadRhythmState(),intent=saved.behaviorEvents.find(e=>e.departureSnoozeUntil);
  expect(saved.behaviorEvents.filter(e=>e.departureSnoozeUntil)).toHaveLength(1);
  expect(intent.type).toBe('departure_snoozed');expect(intent.source).toBe('manual');
  expect(Date.parse(intent.departureSnoozeUntil)-Date.parse(intent.occurredAt)).toBe(600000);
  expect(calls()[0].trigger.date.toISOString()).toBe(intent.departureSnoozeUntil);
  expect(saved.departurePlans.find(p=>p.id===plan.id)).toEqual(plan);
  view.unmount(); Notifications.scheduleNotificationAsync.mockClear();
  const purchases=require('../features/purchases/useRhythmStoreKit'),hook=purchases.useRhythmStoreKit;
  jest.spyOn(purchases,'useRhythmStoreKit').mockImplementation((...args)=>({...hook(...args),entitlementsResolved:true}));
  view=render(<App/>);
  await waitFor(()=>expect(calls()).toHaveLength(1),{timeout:10000});
  expect(calls()[0].trigger.date.toISOString()).toBe(intent.departureSnoozeUntil);
  expect(calls()[0].content.data.departureSnoozeKey).toBe(intent.eventKey);
 } finally {release();}
},60000);

test.each([5,10])('カードの%d分延期は指定間隔でRoot保存し元の予定を変えない', async minutes => {
 const {view,plan}=await arrivalFixture('card-delay-'+minutes,false);
 act(()=>view.UNSAFE_getByType(require('../screens/TimelineScreen').TimelineScreen).props.onStill(plan.id,'preparation',minutes));
 await waitFor(async()=>expect((await rhythm.loadRhythmState()).behaviorEvents.some(e=>e.departureSnoozeUntil)).toBe(true),{timeout:7000});
 const saved=await rhythm.loadRhythmState(),intent=saved.behaviorEvents.find(e=>e.departureSnoozeUntil);
 expect(Date.parse(intent.departureSnoozeUntil)-Date.parse(intent.occurredAt)).toBe(minutes*60000);
 expect(saved.departurePlans.find(p=>p.id===plan.id)).toEqual(plan);
 expect(saved.behaviorEvents.some(e=>e.type==='departure_preparation_started')).toBe(false);
},60000);

test('出発時刻の再通知はRootでも元の出発予定時刻へ保存する',async()=>{
 const {view,plan}=await arrivalFixture('card-scheduled-departure',false);
 const {TimelineScreen}=require('../screens/TimelineScreen');
 act(()=>view.UNSAFE_getByType(TimelineScreen).props.onStill(plan.id,'departure','scheduled'));
 await waitFor(async()=>expect((await rhythm.loadRhythmState()).behaviorEvents.some(e=>e.departureSnoozeUntil)).toBe(true),{timeout:7000});
 const saved=await rhythm.loadRhythmState(),intent=saved.behaviorEvents.find(e=>e.departureSnoozeUntil);
 expect(intent.departureSnoozeUntil).toBe(require('../features/schedule/scheduleConflict').getDepartureMoments(plan).leave.toISOString());
 expect(saved.departurePlans.find(p=>p.id===plan.id)).toEqual(plan);
 expect(saved.behaviorEvents.some(e=>e.type==='departure_started')).toBe(false);
},60000);

test('通知の5分延期を保存し、置換前・旧形式のフォローアップ回答を拒否する', async () => {
 const {view,plan,date}=await arrivalFixture('snooze-context',false);
 const listener=Notifications.addNotificationResponseReceivedListener.mock.calls[0][0];
 const data={departurePlanId:plan.id,departureDate:date,departureRevision:departureNotificationRevision(plan)};
 await act(async()=>listener(response('PREPARATION_SNOOZE',data)));
 await waitFor(async()=>expect((await rhythm.loadRhythmState()).behaviorEvents.some(e=>e.departureSnoozeUntil)).toBe(true));
 const intent=(await rhythm.loadRhythmState()).behaviorEvents.find(e=>e.departureSnoozeUntil);
 expect(Date.parse(intent.departureSnoozeUntil)-Date.parse(intent.occurredAt)).toBe(300000);
 const send=async token=>act(async()=>listener({...response('PREPARING',{}),notification:{request:{identifier:`follow-${String(token)}`,content:{data:{...data,departureStage:'follow_up_preparation',departureSnoozeKey:token}}}}}));
 await send(undefined);await send('replaced-intent');
 expect((await rhythm.loadRhythmState()).behaviorEvents.some(e=>e.type==='departure_preparation_started')).toBe(false);
 await send(intent.eventKey);
 await waitFor(async()=>expect((await rhythm.loadRhythmState()).behaviorEvents.some(e=>e.type==='departure_preparation_started')).toBe(true));
 expect(view).toBeTruthy();
},60000);

test('延期の保存失敗は通知を予約せず、同じ操作を再試行しても最初の期限とIDを維持する', async () => {
 const {view,plan}=await arrivalFixture('snooze-save-failure',false);
 const {TimelineScreen}=require('../screens/TimelineScreen');
 const original=storage.setItem.getMockImplementation();let fail=true;
 storage.setItem.mockImplementation((key,value)=>{if(key===STORAGE_KEY&&value.includes('departureSnoozeUntil')&&fail){fail=false;return Promise.reject(Error('snooze disk failure'));}return original(key,value);});
 Notifications.scheduleNotificationAsync.mockClear();
 act(()=>view.UNSAFE_getByType(TimelineScreen).props.onStill(plan.id,'departure'));
 await waitFor(()=>expect(console.warn.mock.calls.some(args=>String(args[0]).includes('retry preserves'))).toBe(true),{timeout:7000});
 const pending=view.UNSAFE_getByType(TimelineScreen).props.behaviorEvents.find(e=>e.departureSnoozeUntil);
 expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
 act(()=>view.UNSAFE_getByType(TimelineScreen).props.onStill(plan.id,'departure'));
 await waitFor(()=>expect(Notifications.scheduleNotificationAsync.mock.calls.some(([n])=>n.content.data?.departureSnoozeKey===pending.eventKey)).toBe(true),{timeout:7000});
 const saved=(await rhythm.loadRhythmState()).behaviorEvents.filter(e=>e.departureSnoozeUntil);
 expect(saved).toHaveLength(1);expect(saved[0].departureSnoozeUntil).toBe(pending.departureSnoozeUntil);
},60000);

test('通知取消失敗は復帰時に再試行し、延期の期限を動かさない', async () => {
 const {AppState}=require('react-native');
 const subscriptions=[],originalAdd=jest.isMockFunction(AppState.addEventListener) ? AppState.addEventListener.getMockImplementation() : AppState.addEventListener;
 const addSpy=jest.spyOn(AppState,'addEventListener').mockImplementation((name,callback)=>{if(name==='change')subscriptions.push(callback);return originalAdd?.call(AppState,name,callback) ?? {remove:jest.fn()};});
 try {
 const purchases=require('../features/purchases/useRhythmStoreKit'),hook=purchases.useRhythmStoreKit;
 jest.spyOn(purchases,'useRhythmStoreKit').mockImplementation((...args)=>({...hook(...args),entitlementsResolved:true}));
 const {view,plan}=await arrivalFixture('snooze-foreground',false);
 await waitFor(()=>expect(Notifications.scheduleNotificationAsync.mock.calls.some(([n])=>n.content.data?.departurePlanId===plan.id)).toBe(true));
 await act(async()=>{}); Notifications.scheduleNotificationAsync.mockClear();
 Notifications.getAllScheduledNotificationsAsync.mockResolvedValue([{identifier:'snooze-cancel',content:{data:{departurePlanId:plan.id}}}]);
 Notifications.cancelScheduledNotificationAsync.mockRejectedValue(Error('temporarily unavailable'));
 act(()=>view.UNSAFE_getByType(require('../screens/TimelineScreen').TimelineScreen).props.onStill(plan.id,'preparation'));
 const {pendingNotificationReconciliations}=require('../features/notifications/pendingReconciliation');
 await waitFor(async()=>expect(await pendingNotificationReconciliations('departure')).toContain(plan.id),{timeout:7000});
 await waitFor(()=>expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('snooze-cancel'));
 const intent=(await rhythm.loadRhythmState()).behaviorEvents.find(e=>e.departureSnoozeUntil);
 Notifications.cancelScheduledNotificationAsync.mockResolvedValue(undefined);
 act(()=>subscriptions.forEach(callback=>callback('active')));
 await waitFor(()=>expect(Notifications.scheduleNotificationAsync.mock.calls.some(([n])=>n.content.data?.departureSnoozeKey===intent.eventKey)).toBe(true),{timeout:7000});
 const notification=Notifications.scheduleNotificationAsync.mock.calls.map(([n])=>n).find(n=>n.content.data?.departureSnoozeKey===intent.eventKey);
 expect(notification.trigger.date.toISOString()).toBe(intent.departureSnoozeUntil);
 await waitFor(async()=>expect(await pendingNotificationReconciliations('departure')).not.toContain(plan.id));
 } finally { if(originalAdd) addSpy.mockImplementation(originalAdd); else addSpy.mockReset(); }
},60000);

test('期限切れの延期は起動時に新たな5分・10分へ延長しない', async () => {
 const date=require('../features/schedule/dateTimeUtils').dateKey(new Date(Date.now()+86400000));
 const plan={id:'expired-snooze',date,title:'期限切れ',arrival:'12:00',planMode:'arrival_reverse',preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
 const intent={id:'expired',eventKey:'expired',type:'notification_action',version:1,source:'manual',notificationAction:'snoozed',departurePlanId:plan.id,departurePlanDate:date,departureRevision:departureNotificationRevision(plan),departureSnoozePhase:'departure',occurredAt:new Date(Date.now()-600000).toISOString(),departureSnoozeUntil:new Date(Date.now()-300000).toISOString()};
 await rhythm.saveRhythmState({tasks:[task],departurePlans:[plan],behaviorEvents:[intent]});
 const purchases=require('../features/purchases/useRhythmStoreKit'),hook=purchases.useRhythmStoreKit;
 jest.spyOn(purchases,'useRhythmStoreKit').mockImplementation((...args)=>({...hook(...args),entitlementsResolved:true}));
 render(<App/>);
 await waitFor(()=>expect(Notifications.scheduleNotificationAsync.mock.calls.filter(([n])=>n.content.data?.departurePlanId===plan.id)).toHaveLength(5),{timeout:10000});
 expect(Notifications.scheduleNotificationAsync.mock.calls.some(([n])=>n.content.data?.departureStage?.startsWith('follow_up'))).toBe(false);
},60000);

test.each([['STILL_PREPARING','ten_minutes'],['RECOVER','late_warning']])('本番通知%sは対象予定の立て直しだけを開き、行動を捏造せず重複でも再表示しない',async(action,stage)=>{
 const {view,plan,date}=await arrivalFixture(`route-${action}`,false);
 const {RecoveryModal}=require('../components/RecoveryModal');
 const data={departurePlanId:plan.id,departureDate:date,departureRevision:departureNotificationRevision(plan),departureStage:stage};
 const listener=Notifications.addNotificationResponseReceivedListener.mock.calls[0][0];
 await act(async()=>listener(response(action,data)));
 await waitFor(()=>expect(view.UNSAFE_getByType(RecoveryModal).props.visible).toBe(true));
 expect(view.UNSAFE_getByType(RecoveryModal).props.plan.id).toBe(plan.id);
 const saved=await rhythm.loadRhythmState();expect((saved.behaviorEvents??[]).filter(event=>!['notification_scheduled','notification_cancelled','notification_analytics_paused'].includes(event.type)&&event.type!=='notification_response')).toHaveLength(0);expect(saved.departureCheckIns).toHaveLength(0);expect(saved.departurePlans.find(p=>p.id===plan.id)).toEqual(plan);
 act(()=>view.UNSAFE_getByType(RecoveryModal).props.onClose());
 await act(async()=>listener(response(action,data)));
 expect(view.UNSAFE_queryAllByType(RecoveryModal).some(node=>node.props.visible)).toBe(false);
},60000);

test('Freeでは新しい立て直し通知操作もPremiumを迂回しない',async()=>{
 process.env.EXPO_PUBLIC_RHYTHM_PLAN='free';
 const {view,plan,date}=await arrivalFixture('route-free',false),{RecoveryModal}=require('../components/RecoveryModal');
 const listener=Notifications.addNotificationResponseReceivedListener.mock.calls[0][0];
 await act(async()=>listener(response('RECOVER',{departurePlanId:plan.id,departureDate:date,departureRevision:departureNotificationRevision(plan),departureStage:'late_warning'})));
 expect(view.UNSAFE_queryAllByType(RecoveryModal).some(node=>node.props.visible)).toBe(false);
 expect(((await rhythm.loadRhythmState()).behaviorEvents??[]).filter(event=>!['notification_scheduled','notification_cancelled','notification_analytics_paused'].includes(event.type))).toHaveLength(0);
},60000);

test('復元前の立て直し通知も復元後に検証して対象予定へ渡し、行動記録は作らない',async()=>{
 const date=require('../features/schedule/dateTimeUtils').dateKey(new Date(Date.now()+86400000));
 const plan={id:'recovery-before-hydration',date,title:'復元後に立て直し',arrival:'12:00',planMode:'arrival_reverse',preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
 await rhythm.saveRhythmState({tasks:[task],departurePlans:[plan]});
 const read=rhythm.loadRhythmState;let release;const gate=new Promise(resolve=>{release=resolve;});
 jest.spyOn(rhythm,'loadRhythmState').mockImplementation(async()=>{await gate;return read();});
 const view=render(<App/>),{RecoveryModal}=require('../components/RecoveryModal'),{TimelineScreen}=require('../screens/TimelineScreen');
 try {
  const listener=Notifications.addNotificationResponseReceivedListener.mock.calls[0][0];
  await act(async()=>listener(response('RECOVER',{departurePlanId:plan.id,departureDate:date,departureRevision:departureNotificationRevision(plan),departureStage:'late_warning'})));
  expect(view.UNSAFE_queryAllByType(RecoveryModal).some(node=>node.props.visible)).toBe(false);
  await act(async()=>release());
  await waitFor(()=>expect(view.queryAllByText(task.title).length+view.UNSAFE_queryAllByType(TimelineScreen).length).toBeGreaterThan(0),{timeout:10000});
  const skip=view.queryByText('今日はしない');if(skip)require('@testing-library/react-native').fireEvent.press(skip);
  await waitFor(()=>expect(view.UNSAFE_getByType(RecoveryModal).props.visible).toBe(true));
  expect(view.UNSAFE_getByType(RecoveryModal).props.plan.id).toBe(plan.id);expect(((await read()).behaviorEvents??[]).filter(event=>!['notification_scheduled','notification_cancelled','notification_analytics_paused'].includes(event.type)&&event.type!=='notification_response')).toHaveLength(0);
 } finally {release();}
},60000);

test('通知からの立て直しは編集中の予定フォームを閉じるまで待ち、入力を上書きしない',async()=>{
 const {view,plan,date}=await arrivalFixture('route-editing',false);
 const {TimelineScreen}=require('../screens/TimelineScreen'),{RecoveryModal}=require('../components/RecoveryModal');
 act(()=>view.UNSAFE_getByType(TimelineScreen).props.onEdit(plan));
 expect(view.UNSAFE_getByType(TimelineScreen).props.planEditorOpen).toBe(true);
 const listener=Notifications.addNotificationResponseReceivedListener.mock.calls[0][0];
 await act(async()=>listener(response('RECOVER',{departurePlanId:plan.id,departureDate:date,departureRevision:departureNotificationRevision(plan),departureStage:'late_warning'})));
 expect(view.UNSAFE_getByType(TimelineScreen).props.planEditorOpen).toBe(true);
 expect(view.UNSAFE_queryAllByType(RecoveryModal).some(node=>node.props.visible)).toBe(false);
 act(()=>view.UNSAFE_getByType(TimelineScreen).props.onClosePlanEditor());
 expect(view.UNSAFE_queryAllByType(RecoveryModal).some(node=>node.props.visible)).toBe(false);
 act(()=>view.UNSAFE_getByType(TimelineScreen).findAllByType(require('react-native').Modal).find(node=>node.props.testID==='personal-plan-editor').props.onDismiss());
 await waitFor(()=>expect(view.UNSAFE_getByType(RecoveryModal).props.visible).toBe(true));
 expect(view.UNSAFE_getByType(RecoveryModal).props.plan.id).toBe(plan.id);
},60000);

test('旧日付・設定・終了済み通知から立て直しを開かない',async()=>{
 const {view,plan,date}=await arrivalFixture('route-denied',false);
 const {RecoveryModal}=require('../components/RecoveryModal'),{TimelineScreen}=require('../screens/TimelineScreen');
 const listener=Notifications.addNotificationResponseReceivedListener.mock.calls[0][0];
 const data={departurePlanId:plan.id,departureDate:date,departureRevision:departureNotificationRevision(plan),departureStage:'late_warning'};
 for(const update of [{departureDate:'2000-01-01'},{departureRevision:'old'},{departureStage:'prepare'},{departurePlanId:'missing'}])await act(async()=>listener(response('RECOVER',{...data,...update})));
 expect(view.UNSAFE_queryAllByType(RecoveryModal).some(node=>node.props.visible)).toBe(false);
 act(()=>view.UNSAFE_getByType(TimelineScreen).props.onDeparted(plan.id));
 await waitFor(async()=>expect((await rhythm.loadRhythmState()).departureCheckIns).toHaveLength(1));
 await act(async()=>listener(response('RECOVER',data)));
 expect(view.UNSAFE_queryAllByType(RecoveryModal).some(node=>node.props.visible)).toBe(false);
},60000);

test('延期を含む見込みの本番保存は同じ延期を照合し、元の予定を維持する',async()=>{
 const {view,plan}=await arrivalFixture('recovery-deferred',false),{TimelineScreen}=require('../screens/TimelineScreen');
 act(()=>view.UNSAFE_getByType(TimelineScreen).props.onStill(plan.id,'preparation'));
 await waitFor(async()=>expect((await rhythm.loadRhythmState()).behaviorEvents.some(e=>e.departureSnoozeUntil)).toBe(true));
 const saved=await rhythm.loadRhythmState(),at=new Date();
 const {getDepartureEstimateContext}=require('../features/departure/arrivalEstimate'),{getRecoveryOptions,createRecoveryRecord}=require('../recovery');
 const context=getDepartureEstimateContext(plan,at,saved.behaviorEvents,[],[]);
 const record=createRecoveryRecord(plan,getRecoveryOptions(plan,at,{remainingPreparationMinutes:15,travelMinutes:30,deferrals:context.deferrals}).find(option=>option.action==='adjust_support'),at);
 let result;act(()=>{result=view.UNSAFE_getByType(TimelineScreen).props.onRecovery(record);});
 await waitFor(async()=>expect((await rhythm.loadRhythmState()).recoveryHistory.some(r=>r.id===record.id)).toBe(true));
 expect(await result).toBe(true);expect((await rhythm.loadRhythmState()).departurePlans.find(p=>p.id===plan.id)).toEqual(plan);
},60000);

test.each(['preparing','prepared','departed','snoozed'])('一般保存の失敗後も再保存確定から通知を復旧し、行動を増やさない：%s',async(kind)=>{
 const {view,plan}=await arrivalFixture(`commit-retry-${kind}`,false),{TimelineScreen}=require('../screens/TimelineScreen');
 const original=storage.setItem.getMockImplementation();let fail=true;
 const marker=kind==='departed'?'departure_started':kind==='snoozed'?'departureSnoozeUntil':kind==='prepared'?'departure_preparation_completed':'departure_preparation_started';
 storage.setItem.mockImplementation((key,value)=>{if(key===STORAGE_KEY&&value.includes(marker)&&fail){fail=false;return Promise.reject(Error('action disk failure'));}return original(key,value);});
 Notifications.getAllScheduledNotificationsAsync.mockResolvedValue([{identifier:'generic-old',content:{data:{departurePlanId:plan.id}}}]);
 Notifications.getAllScheduledNotificationsAsync.mockClear();Notifications.scheduleNotificationAsync.mockClear();Notifications.cancelScheduledNotificationAsync.mockClear();
 act(()=>{const props=view.UNSAFE_getByType(TimelineScreen).props;
  if(kind==='departed')props.onDeparted(plan.id);
  else if(kind==='snoozed')props.onStill(plan.id,'preparation');
  else props.onPreparationStarted(plan.id,kind);
 });
 await waitFor(()=>expect(view.getByText('保存を再試行')).toBeTruthy(),{timeout:7000});
 expect(Notifications.getAllScheduledNotificationsAsync).not.toHaveBeenCalled();
 const event=view.UNSAFE_getByType(TimelineScreen).props.behaviorEvents.find(e=>e.departurePlanId===plan.id);
 require('@testing-library/react-native').fireEvent.press(view.getByText('保存を再試行'));
 await waitFor(()=>expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('generic-old'),{timeout:7000});
 const saved=await rhythm.loadRhythmState(),events=saved.behaviorEvents.filter(e=>e.departurePlanId===plan.id);
 expect(events).toHaveLength(1);expect(events[0].eventKey).toBe(event.eventKey);expect(events[0].actualAt).toBe(event.actualAt);
 if(kind==='departed')expect(saved.departureCheckIns).toHaveLength(1);
 if(kind==='snoozed'){
  await waitFor(()=>expect(Notifications.scheduleNotificationAsync.mock.calls.some(([n])=>n.content.data?.departureSnoozeKey===event.eventKey)).toBe(true));
  expect(events[0].departureSnoozeUntil).toBe(event.departureSnoozeUntil);
  // Global retry must also clear the failed draft; a new explicit delay is a new intent.
  act(()=>view.UNSAFE_getByType(TimelineScreen).props.onStill(plan.id,'preparation'));
  await waitFor(async()=>expect((await rhythm.loadRhythmState()).behaviorEvents.filter(e=>e.departureSnoozeUntil)).toHaveLength(2));
 }
},60000);

test('日付なし旧準備状態は保存したまま確認を促し、新しい実開始で上書きしない',async()=>{
 const {view,plan}=await arrivalFixture('legacy-status',false,'prepared'),{TimelineScreen,DepartureCountdownCard}=require('../screens/TimelineScreen');
 expect(view.getByText('以前の準備状態は日付を確認できません。今の状態を選んでください。')).toBeTruthy();
 expect(view.UNSAFE_getByType(DepartureCountdownCard.type).props.status).toBeUndefined();
 expect(view.UNSAFE_getByType(DepartureCountdownCard.type).props.preparationCompleted).toBe(false);
 act(()=>view.UNSAFE_getByType(TimelineScreen).props.onPreparationStarted(plan.id));
 await waitFor(async()=>expect((await rhythm.loadRhythmState()).behaviorEvents.some(e=>e.type==='departure_preparation_started')).toBe(true));
 expect((await rhythm.loadRhythmState()).departurePreparationStatuses[plan.id]).toBe('prepared');
 expect(view.queryByText('以前の準備状態は日付を確認できません。今の状態を選んでください。')).toBeNull();
 expect(view.getByText('準備ができた')).toBeTruthy();
},60000);

test('Premium終了時は高度通知を取消し、Freeの基本通知と既存予定を維持する',async()=>{
 const purchases=require('../features/purchases/useRhythmStoreKit'),hook=purchases.useRhythmStoreKit;
 jest.spyOn(purchases,'useRhythmStoreKit').mockImplementation((...args)=>({...hook(...args),entitlementsResolved:true}));
 const date=require('../features/schedule/dateTimeUtils').dateKey(new Date(Date.now()+86400000));
 const advanced={id:'expiry-advanced',date,title:'逆算',arrival:'12:00',planMode:'arrival_reverse',preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
 const basic={...advanced,id:'expiry-basic',title:'基本出発',planMode:'departure_reminder',departureTime:'11:00'};
 await rhythm.saveRhythmState({tasks:[task],departurePlans:[advanced,basic]});
 const view=render(<App/>);
 await waitFor(()=>expect(Notifications.scheduleNotificationAsync.mock.calls).toHaveLength(6),{timeout:10000});
 await waitFor(async()=>expect(await require('../features/notifications/pendingReconciliation').pendingNotificationReconciliations('departure')).toEqual([]));
 Notifications.getAllScheduledNotificationsAsync.mockResolvedValue([{identifier:'expired-advanced',content:{data:{departurePlanId:advanced.id}}},{identifier:'keep-basic',content:{data:{departurePlanId:basic.id}}}]);
 Notifications.scheduleNotificationAsync.mockClear();Notifications.cancelScheduledNotificationAsync.mockClear();
 act(()=>view.UNSAFE_getByType(PremiumModal).props.onMockPlanTier('free'));
 await waitFor(()=>expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('expired-advanced'));
 await waitFor(()=>expect(Notifications.scheduleNotificationAsync.mock.calls).toHaveLength(1));
 expect(Notifications.scheduleNotificationAsync.mock.calls[0][0].content.data).toMatchObject({departurePlanId:basic.id,departureStage:'departure_reminder'});
 expect((await rhythm.loadRhythmState()).departurePlans).toEqual([advanced,basic]);
 Notifications.scheduleNotificationAsync.mockClear();act(()=>view.UNSAFE_getByType(PremiumModal).props.onMockPlanTier('premium'));
 await waitFor(()=>expect(Notifications.scheduleNotificationAsync.mock.calls).toHaveLength(6));
},60000);

test('通知の予約待ち中にPremiumが終了しても後続段階を追加せず取消へ進む',async()=>{
 const purchases=require('../features/purchases/useRhythmStoreKit'),hook=purchases.useRhythmStoreKit;
 jest.spyOn(purchases,'useRhythmStoreKit').mockImplementation((...args)=>({...hook(...args),entitlementsResolved:true}));
 let release;const gate=new Promise(resolve=>{release=resolve;});
 Notifications.scheduleNotificationAsync.mockImplementationOnce(async()=>{await gate;return 'inflight-advanced';});
 const date=require('../features/schedule/dateTimeUtils').dateKey(new Date(Date.now()+86400000)),plan={id:'expiry-inflight',date,title:'予約中',arrival:'12:00',planMode:'arrival_reverse',preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
 await rhythm.saveRhythmState({tasks:[task],departurePlans:[plan]});const view=render(<App/>);
 try{
  await waitFor(()=>expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1));
  Notifications.getAllScheduledNotificationsAsync.mockResolvedValue([{identifier:'inflight-advanced',content:{data:{departurePlanId:plan.id}}}]);
  Notifications.cancelScheduledNotificationAsync.mockClear();act(()=>view.UNSAFE_getByType(PremiumModal).props.onMockPlanTier('free'));
  await act(async()=>release());
  await waitFor(()=>expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('inflight-advanced'));
  await waitFor(async()=>expect(await require('../features/notifications/pendingReconciliation').pendingNotificationReconciliations('departure')).toEqual([]));
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);expect((await rhythm.loadRhythmState()).departurePlans).toEqual([plan]);
 }finally{release();}
},60000);

test('未解決マーカーがなくても復帰時に未来の予定を再照合し、二重取消しない',async()=>{
 const {AppState}=require('react-native'),callbacks=[];
 const original=jest.isMockFunction(AppState.addEventListener)?AppState.addEventListener.getMockImplementation():AppState.addEventListener;
 const spy=jest.spyOn(AppState,'addEventListener').mockImplementation((name,callback)=>{if(name==='change')callbacks.push(callback);return original?.call(AppState,name,callback)??{remove:jest.fn()};});
 const purchases=require('../features/purchases/useRhythmStoreKit'),hook=purchases.useRhythmStoreKit;
 jest.spyOn(purchases,'useRhythmStoreKit').mockImplementation((...args)=>({...hook(...args),entitlementsResolved:true}));
 try{
  const date=require('../features/schedule/dateTimeUtils').dateKey(new Date(Date.now()+86400000)),plan={id:'foreground-all',date,title:'復帰再照合',arrival:'12:00',planMode:'arrival_reverse',preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
  await rhythm.saveRhythmState({tasks:[task],departurePlans:[plan]});render(<App/>);
  await waitFor(()=>expect(Notifications.scheduleNotificationAsync.mock.calls).toHaveLength(5));
  await waitFor(async()=>expect(await require('../features/notifications/pendingReconciliation').pendingNotificationReconciliations('departure')).toEqual([]));
  Notifications.getAllScheduledNotificationsAsync.mockResolvedValue([{identifier:'foreground-plan-only',content:{data:{departurePlanId:plan.id}}}]);
  Notifications.scheduleNotificationAsync.mockClear();Notifications.getAllScheduledNotificationsAsync.mockClear();
  Notifications.cancelScheduledNotificationAsync.mockClear();
  act(()=>callbacks.forEach(callback=>callback('active')));
  await waitFor(()=>expect(Notifications.scheduleNotificationAsync.mock.calls).toHaveLength(5));
  expect(Notifications.cancelScheduledNotificationAsync.mock.calls.filter(([id])=>id==='foreground-plan-only')).toHaveLength(1);
  expect(((await rhythm.loadRhythmState()).behaviorEvents??[]).filter(event=>!['notification_scheduled','notification_cancelled','notification_analytics_paused'].includes(event.type))).toHaveLength(0);
 }finally{if(original)spy.mockImplementation(original);else spy.mockReset();}
},60000);

test('過去日でも対応中の延期は起動時に同じ未来の期限へ復元する',async()=>{
 const purchases=require('../features/purchases/useRhythmStoreKit'),hook=purchases.useRhythmStoreKit;
 jest.spyOn(purchases,'useRhythmStoreKit').mockImplementation((...args)=>({...hook(...args),entitlementsResolved:true}));
 const date=require('../features/schedule/dateTimeUtils').dateKey(new Date(Date.now()-86400000)),plan={id:'overnight-active',date,title:'日跨ぎ対応',arrival:'23:55',planMode:'arrival_reverse',preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
 const stamp=new Date().toISOString(),until=new Date(Date.now()+240000).toISOString();
 const start={id:'overnight-start',eventKey:'overnight-start',version:1,type:'departure_preparation_started',source:'manual',departurePlanId:plan.id,departurePlanDate:date,occurredAt:stamp,actualAt:stamp};
 const delay={...start,id:'overnight-delay',eventKey:'overnight-delay',type:'departure_snoozed',notificationAction:'snoozed',departureRevision:departureNotificationRevision(plan),departureSnoozePhase:'departure',departureSnoozeUntil:until};
 await rhythm.saveRhythmState({tasks:[task],departurePlans:[plan],behaviorEvents:[delay,start]});render(<App/>);
 await waitFor(()=>expect(Notifications.scheduleNotificationAsync.mock.calls).toHaveLength(1));
 const n=Notifications.scheduleNotificationAsync.mock.calls[0][0];expect(n.content.data.departureStage).toBe('follow_up_departure');expect(n.trigger.date.toISOString()).toBe(until);
 expect((await rhythm.loadRhythmState()).behaviorEvents).toEqual([delay,start]);
},60000);

test('通常の30秒更新では再予約せず、同日内の大きな時計変更で再照合する',async()=>{
 jest.useFakeTimers().setSystemTime(new Date('2026-11-29T10:00:00'));
 const purchases=require('../features/purchases/useRhythmStoreKit'),hook=purchases.useRhythmStoreKit;
 jest.spyOn(purchases,'useRhythmStoreKit').mockImplementation((...args)=>({...hook(...args),entitlementsResolved:true}));
 let view;
 try{
  const plan={id:'wall-clock-jump',date:'2026-11-29',title:'時計変更',arrival:'13:00',planMode:'arrival_reverse',preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
  await rhythm.saveRhythmState({tasks:[task],departurePlans:[plan]});view=render(<App/>);
  await waitFor(()=>expect(Notifications.scheduleNotificationAsync.mock.calls).toHaveLength(5),{timeout:10000});
  await waitFor(async()=>expect(await require('../features/notifications/pendingReconciliation').pendingNotificationReconciliations('departure')).toEqual([]));
  Notifications.getAllScheduledNotificationsAsync.mockResolvedValue([{identifier:'clock-plan-only',content:{data:{departurePlanId:plan.id}}}]);
  Notifications.scheduleNotificationAsync.mockClear();Notifications.getAllScheduledNotificationsAsync.mockClear();
  Notifications.cancelScheduledNotificationAsync.mockClear();
  await act(async()=>jest.advanceTimersByTime(30000));
  expect(Notifications.scheduleNotificationAsync.mock.calls.filter(([n])=>n.content.data?.departurePlanId===plan.id)).toHaveLength(0);
  expect(Notifications.cancelScheduledNotificationAsync.mock.calls.some(([id])=>id==='clock-plan-only')).toBe(false);
  jest.setSystemTime(new Date('2026-11-29T10:20:00'));await act(async()=>jest.advanceTimersByTime(30000));
  await waitFor(()=>expect(Notifications.scheduleNotificationAsync.mock.calls).toHaveLength(5));
  // Reservation tracking is not an actual preparation/departure fact.
  expect(((await rhythm.loadRhythmState()).behaviorEvents??[]).filter(event=>!['notification_scheduled','notification_cancelled','notification_analytics_paused'].includes(event.type))).toHaveLength(0);
 }finally{view?.unmount();jest.useRealTimers();}
},60000);

test('予約待ち中の時計変更は古い世代の後続予約を止め、新しい世代で再照合する',async()=>{
 jest.useFakeTimers().setSystemTime(new Date('2026-11-29T10:00:00'));
 const purchases=require('../features/purchases/useRhythmStoreKit'),hook=purchases.useRhythmStoreKit;
 jest.spyOn(purchases,'useRhythmStoreKit').mockImplementation((...args)=>({...hook(...args),entitlementsResolved:true}));
 let view,release;const gate=new Promise(resolve=>{release=resolve;});
 Notifications.scheduleNotificationAsync.mockImplementationOnce(async()=>{await gate;return 'before-clock-jump';});
 try{
  const plan={id:'clock-inflight',date:'2026-11-29',title:'予約中の時計変更',arrival:'13:00',planMode:'arrival_reverse',preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
  await rhythm.saveRhythmState({tasks:[task],departurePlans:[plan]});view=render(<App/>);
  await waitFor(()=>expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1));
  Notifications.getAllScheduledNotificationsAsync.mockResolvedValue([{identifier:'before-clock-jump',content:{data:{departurePlanId:plan.id}}}]);
  Notifications.cancelScheduledNotificationAsync.mockClear();
  jest.setSystemTime(new Date('2026-11-29T10:20:00'));await act(async()=>jest.advanceTimersByTime(30000));
  await act(async()=>release());
  await waitFor(()=>expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(6));
  await waitFor(()=>expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('before-clock-jump'));
  await waitFor(async()=>expect(await require('../features/notifications/pendingReconciliation').pendingNotificationReconciliations('departure')).toEqual([]));
  expect(((await rhythm.loadRhythmState()).behaviorEvents??[]).filter(event=>!['notification_scheduled','notification_cancelled','notification_analytics_paused'].includes(event.type))).toHaveLength(0);
 }finally{release();view?.unmount();jest.useRealTimers();}
},60000);

test('予定表だけ/削除済み予定の孤立した通知は起動時に片付け、他の通知と予定データを保持する',async()=>{
 const purchases=require('../features/purchases/useRhythmStoreKit'),hook=purchases.useRhythmStoreKit;
 jest.spyOn(purchases,'useRhythmStoreKit').mockImplementation((...args)=>({...hook(...args),entitlementsResolved:true}));
 const date=require('../features/schedule/dateTimeUtils').dateKey(new Date(Date.now()+86400000));
 const plan={id:'calendar-no-support',date,title:'予定表だけ',arrival:'12:00',planMode:'calendar_only',preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
 await rhythm.saveRhythmState({tasks:[task],departurePlans:[plan]});
 Notifications.getAllScheduledNotificationsAsync.mockResolvedValue([
  {identifier:'old-calendar-support',content:{data:{departurePlanId:plan.id}}},
  {identifier:'orphan-departure',content:{data:{departurePlanId:'deleted-plan'}}},
  {identifier:'personal-task-notification',content:{data:{taskId:task.id}}},
 ]);
 render(<App/>);
 await waitFor(()=>expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('old-calendar-support'));
 await waitFor(()=>expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('orphan-departure'));
 expect(Notifications.cancelScheduledNotificationAsync).not.toHaveBeenCalledWith('personal-task-notification');
 expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();expect((await rhythm.loadRhythmState()).departurePlans).toEqual([plan]);
},60000);

async function arrivalFixture(id, departed=true, legacyStatus) {
 const date=require('../features/schedule/dateTimeUtils').dateKey(new Date(Date.now()+86400000));
 const plan={id,date,title:`到着QA${id}`,arrival:'12:00',planMode:'arrival_reverse',preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
 const next={...plan,id:`${id}-next`,title:`次の予定${id}`,arrival:'13:00'};
 const check=require('../departureCheckIn').createDepartureCheckIn({planId:id,planTitle:plan.title,date,plannedLeaveAt:require('../features/schedule/scheduleConflict').getDepartureMoments(plan).leave,departedAt:new Date(Date.now()-60000)});
 await rhythm.saveRhythmState({tasks:[task],departurePlans:[plan,next],departureCheckIns:departed?[check]:[],...(legacyStatus?{departurePreparationStatuses:{[id]:legacyStatus}}:{})});
 const view=render(<App/>);await waitFor(()=>expect(view.getAllByText(task.title).length).toBeGreaterThan(0),{timeout:10000});
 // The real clock can be after the evening nudge threshold. Dismiss it as a user
 // before testing notification navigation; never bypass the production modal guard.
 const skipTomorrow=view.queryByText('今日はしない');
 if(skipTomorrow)require('@testing-library/react-native').fireEvent.press(skipTomorrow);
 require('@testing-library/react-native').fireEvent.press(view.getByText('予定'));
 return{view,plan,next,check,date};
}

test('明示到着は保存が終わるまで主カードを残し、連打を拒否して次へ進む', async () => {
 const{view,plan,next,check,date}=await arrivalFixture('arrival-durable');
 const{TimelineScreen,DepartureCountdownCard}=require('../screens/TimelineScreen');
 let release,writing=false;const gate=new Promise(resolve=>{release=resolve;}),original=storage.setItem.getMockImplementation();
 jest.spyOn(storage,'setItem').mockImplementation((key,value)=>{if(key===STORAGE_KEY&&value.includes('departure_arrived')){writing=true;return gate.then(()=>original(key,value));}return original(key,value);});
 let first,second;
 try {
  act(()=>{const action=view.UNSAFE_getByType(TimelineScreen).props.onArrived;first=action(plan.id,date);second=action(plan.id,date);});
  await waitFor(()=>expect(writing).toBe(true));expect(await second).toBe(false);
  expect(view.UNSAFE_getByType(DepartureCountdownCard.type).props.plan.id).toBe(plan.id);expect(view.getByText('到着を保存中…')).toBeTruthy();
  await act(async()=>release());await waitFor(()=>expect(view.UNSAFE_getByType(DepartureCountdownCard.type).props.plan.id).toBe(next.id));expect(await first).toBe(true);
  const saved=await rhythm.loadRhythmState();expect(saved.behaviorEvents.filter(e=>e.type==='departure_arrived')).toHaveLength(1);
  const arrived=saved.behaviorEvents.find(e=>e.type==='departure_arrived');expect(saved.departureCheckIns).toEqual([{...check,arrivedAt:arrived.actualAt}]);expect(saved.departurePlans.find(p=>p.id===plan.id).arrival).toBe('12:00');expect(saved.departurePlans).toHaveLength(2);
 } finally {release();}
},60000);

test('到着保存失敗は同じ時刻の記録を再保存し、再起動後も終了済みを復活させない', async () => {
 let{view,plan,next,date}=await arrivalFixture('arrival-retry');
 const{TimelineScreen,DepartureCountdownCard}=require('../screens/TimelineScreen');
 const original=storage.setItem.getMockImplementation();let fail=true;
 jest.spyOn(storage,'setItem').mockImplementation((key,value)=>{if(key===STORAGE_KEY&&value.includes('departure_arrived')&&fail){fail=false;return Promise.reject(Error('arrival disk failure'));}return original(key,value);});
 let first;act(()=>{first=view.UNSAFE_getByType(TimelineScreen).props.onArrived(plan.id,date);});
 await waitFor(()=>expect(view.getByText('到着を再保存')).toBeTruthy());expect(await first).toBe(false);
 const stamp=view.UNSAFE_getByType(TimelineScreen).props.behaviorEvents.find(e=>e.type==='departure_arrived').actualAt;
 expect(view.UNSAFE_getByType(DepartureCountdownCard.type).props.plan.id).toBe(plan.id);
 require('@testing-library/react-native').fireEvent.press(view.getByText('到着を再保存'));
 await waitFor(()=>expect(view.UNSAFE_getByType(DepartureCountdownCard.type).props.plan.id).toBe(next.id));
 const saved=await rhythm.loadRhythmState();expect(saved.behaviorEvents.filter(e=>e.type==='departure_arrived')).toHaveLength(1);expect(saved.behaviorEvents.find(e=>e.type==='departure_arrived').actualAt).toBe(stamp);
 view.unmount();view=render(<App/>);await waitFor(()=>expect(view.getAllByText(task.title).length).toBeGreaterThan(0),{timeout:10000});require('@testing-library/react-native').fireEvent.press(view.getByText('予定'));
 expect(view.UNSAFE_getByType(DepartureCountdownCard.type).props.plan.id).toBe(next.id);expect(view.queryByText(plan.title)).toBeNull();
},60000);

test('別日・削除済み・未出発の予定へ到着を捏造しない', async () => {
 const{view,plan,date}=await arrivalFixture('arrival-denied',false);const{TimelineScreen}=require('../screens/TimelineScreen');
 const action=view.UNSAFE_getByType(TimelineScreen).props.onArrived;
 expect(await action(plan.id,date)).toBe(false);expect(await action(plan.id,'2000-01-01')).toBe(false);expect(await action('missing',date)).toBe(false);
 expect((await rhythm.loadRhythmState()).behaviorEvents?.filter(e=>e.type==='departure_arrived')??[]).toHaveLength(0);
 expect((await rhythm.loadRhythmState()).departureCheckIns).toHaveLength(0);
},60000);

test('実画面の自動選択・手動保持・進行中固定・到着後切替は複数予定でも一致する', async () => {
 const{view:root,date}=await arrivalFixture('selection-fixture',false);const{TimelineScreen,DepartureCountdownCard}=require('../screens/TimelineScreen');
 const props=root.UNSAFE_getByType(TimelineScreen).props;root.unmount();
 const a={...props.plans[0],id:'select-a',title:'予定A',arrival:'12:00',preparationMinutes:10,travelMinutes:10,bufferMinutes:0};
 const b={...a,id:'select-b',title:'予定B',arrival:'13:00',preparationMinutes:180};
 const now=new Date(`${date}T09:00:00`),base={...props,now,initialTab:'departure',plans:[a,b],departureCheckIns:[],behaviorEvents:[],arrivalSaves:{},tasks:[{...task,deadlineDate:date,deadlineTime:'09:10'}]};
 const view=render(<TimelineScreen {...base}/>),main=()=>view.UNSAFE_getByType(DepartureCountdownCard.type).props.plan.id;
 expect(main()).toBe(b.id);require('@testing-library/react-native').fireEvent.press(view.getByText(a.title));expect(main()).toBe(a.id);
 const c={...a,id:'select-c',title:'予定C',arrival:'10:00'};
 view.rerender(<TimelineScreen {...base} plans={[a,b,c]}/>);expect(main()).toBe(a.id);
 view.rerender(<TimelineScreen {...base} plans={[b,c]}/>);expect(main()).toBe(c.id);
 const started=require('../behaviorEvents').createDeparturePreparationStartedEvent({planId:b.id,planTitle:b.title,planDate:date,scheduledAt:now,actualAt:now});
 view.rerender(<TimelineScreen {...base} plans={[b,c]} behaviorEvents={[started]}/>);expect(main()).toBe(b.id);
 view.rerender(<TimelineScreen {...base} now={new Date(now.getTime()+86400000)} plans={[b,c]} behaviorEvents={[started]}/>);expect(main()).toBe(b.id);
 const arrived=require('../behaviorEvents').createDepartureArrivedEvent({planId:b.id,planTitle:b.title,planDate:date,actualAt:now});
 view.rerender(<TimelineScreen {...base} plans={[b,c]} behaviorEvents={[started,arrived]}/>);expect(main()).toBe(c.id);
 view.rerender(<TimelineScreen {...base} plans={[{...b,date:require('../features/schedule/dateTimeUtils').dateKey(new Date(now.getTime()+86400000))},c]} behaviorEvents={[started,arrived]}/>);expect(main()).toBe(c.id);expect(view.getByText(b.title)).toBeTruthy();
 const check={id:`departure:${b.id}:${date}`,planId:b.id,planTitle:b.title,date,departedAt:now.toISOString(),plannedLeaveAt:now.toISOString(),onTime:true,arrivedAt:now.toISOString()};
 view.rerender(<TimelineScreen {...base} plans={[b,c]} departureCheckIns={[check]} behaviorEvents={[]}/>);expect(main()).toBe(c.id);expect(view.queryByText(b.title)).toBeNull();
},60000);

function supportRecord(plan,action='adjust_support',remaining=15,travel=35){const at=new Date();const{getRecoveryOptions,createRecoveryRecord}=require('../recovery');return createRecoveryRecord(plan,getRecoveryOptions(plan,at,{remainingPreparationMinutes:remaining,travelMinutes:travel}).find(option=>option.action===action),at);}
test('本番の見込み反映は履歴だけを保存し、元の約束・準備設定・通知を変えない',async()=>{
 const{view,plan}=await arrivalFixture('recovery-preview',false);const{TimelineScreen,DepartureCountdownCard}=require('../screens/TimelineScreen');
 const before=(await rhythm.loadRhythmState()).departurePlans,record=supportRecord(plan);Notifications.scheduleNotificationAsync.mockClear();let pending;
 act(()=>{pending=view.UNSAFE_getByType(TimelineScreen).props.onRecovery(record);});
 await waitFor(async()=>expect((await rhythm.loadRhythmState()).recoveryHistory.some(item=>item.id===record.id)).toBe(true));expect(await pending).toBe(true);
 expect((await rhythm.loadRhythmState()).departurePlans).toEqual(before);expect((await rhythm.loadRhythmState()).departureCheckIns).toHaveLength(0);expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
 expect(view.UNSAFE_getByType(DepartureCountdownCard.type).props.estimateContext.remainingPreparationMinutes).toBe(15);expect(view.UNSAFE_getByType(DepartureCountdownCard.type).props.estimateContext.travelMinutes).toBe(35);
},60000);
test('立て直しからの今から出発は実出発を一度記録し、約束は変更しない',async()=>{
 const{view,plan}=await arrivalFixture('recovery-depart',false);const{TimelineScreen}=require('../screens/TimelineScreen');let pending;const record=supportRecord(plan,'leave_now',0,40);
 act(()=>{pending=view.UNSAFE_getByType(TimelineScreen).props.onRecovery(record);});
 await waitFor(async()=>expect((await rhythm.loadRhythmState()).departureCheckIns).toHaveLength(1));expect(await pending).toBe(true);
 const saved=await rhythm.loadRhythmState();expect(saved.departurePlans.find(item=>item.id===plan.id).arrival).toBe(plan.arrival);expect(saved.behaviorEvents.filter(item=>item.type==='departure_started')).toHaveLength(1);expect(saved.behaviorEvents.filter(item=>item.type==='departure_preparation_completed')).toHaveLength(0);
},60000);
test('旧変更指示・別日・連絡済み・不正値の反映を拒否し、無料では新しい立て直しを解放しない',async()=>{
 const{view,plan}=await arrivalFixture('recovery-denied',false);const{TimelineScreen}=require('../screens/TimelineScreen');const record=supportRecord(plan);
 const action=()=>view.UNSAFE_getByType(TimelineScreen).props.onRecovery;
 for(const update of [{newArrival:'12:05'},{planDate:'2000-01-01'},{planRevision:'old'},{action:'contact'},{travelMinutes:-1}])expect(await action()({...record,...update})).toBe(false);
 act(()=>view.UNSAFE_getByType(PremiumModal).props.onMockPlanTier('free'));expect(await action()(record)).toBe(false);
 const saved=await rhythm.loadRhythmState();expect(saved.recoveryHistory??[]).toHaveLength(0);expect(saved.departurePlans.find(item=>item.id===plan.id).arrival).toBe(plan.arrival);
},60000);
test('出発を伴う立て直し保存失敗も、同じ履歴・実出発時刻で再試行する',async()=>{
 const{view,plan}=await arrivalFixture('recovery-retry',false);const{TimelineScreen}=require('../screens/TimelineScreen');const record=supportRecord(plan,'leave_now',0,40);
 const original=storage.setItem.getMockImplementation();let fail=true;
 jest.spyOn(storage,'setItem').mockImplementation((key,value)=>{if(key===STORAGE_KEY&&value.includes(record.id)&&fail){fail=false;return Promise.reject(Error('recovery disk failure'));}return original(key,value);});
 let first;act(()=>{first=view.UNSAFE_getByType(TimelineScreen).props.onRecovery(record);});await waitFor(()=>expect(fail).toBe(false));expect(await first).toBe(false);
 const actual=view.UNSAFE_getByType(TimelineScreen).props.departureCheckIns.find(item=>item.planId===plan.id).departedAt;let retry;
 Notifications.getAllScheduledNotificationsAsync.mockResolvedValue([{identifier:'recovery-retry-old-notice',content:{data:{departurePlanId:plan.id,departureDate:plan.date,departureStage:'leave_now'}}}]);
 act(()=>{retry=view.UNSAFE_getByType(TimelineScreen).props.onRecovery(record);});await waitFor(async()=>expect((await rhythm.loadRhythmState()).recoveryHistory.some(item=>item.id===record.id)).toBe(true));expect(await retry).toBe(true);
 const saved=await rhythm.loadRhythmState();expect(saved.recoveryHistory.filter(item=>item.id===record.id)).toHaveLength(1);expect(saved.departureCheckIns.filter(item=>item.planId===plan.id)).toHaveLength(1);expect(saved.departureCheckIns.find(item=>item.planId===plan.id).departedAt).toBe(actual);
 await waitFor(()=>expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('recovery-retry-old-notice'),{timeout:7000});
},60000);
test('立て直しからの予定変更はModal終了後に既存フォームを開き、未保存では原本を変えない',async()=>{
 const{view,plan}=await arrivalFixture('recovery-editor',false);const{TimelineScreen}=require('../screens/TimelineScreen'),{RecoveryModal}=require('../components/RecoveryModal');
 act(()=>view.UNSAFE_getByType(TimelineScreen).props.onPreparationStarted(plan.id));require('@testing-library/react-native').fireEvent.press(view.getByText('もう少しかかる'));
 expect(view.UNSAFE_getByType(RecoveryModal).props.visible).toBe(true);require('@testing-library/react-native').fireEvent.press(view.getByText('予定時刻を変更する'));
 expect(view.UNSAFE_getByType(TimelineScreen).props.planEditorOpen).toBe(false);act(()=>view.UNSAFE_getByType(RecoveryModal).findByType(require('react-native').Modal).props.onDismiss());
 expect(view.UNSAFE_getByType(TimelineScreen).props.planEditorOpen).toBe(true);expect((await rhythm.loadRhythmState()).departurePlans.find(item=>item.id===plan.id).arrival).toBe(plan.arrival);
},60000);

test('callback identityとplanTierの変更でも復元/登録は1回。最新callbackで応答しunmountだけで解除する', async () => {
  const load = jest.spyOn(rhythm, 'loadRhythmState');
  const remove = jest.fn();
  Notifications.addNotificationResponseReceivedListener.mockImplementation(() => ({ remove }));
  const actualUseCallback = React.useCallback;
  let revision = 0;
  const called = [];
  const identities = [];
  jest.spyOn(React, 'useCallback').mockImplementation((callback, deps) => {
    const memo = actualUseCallback(callback, deps);
    if (!String(callback).includes('pendingNotificationBehaviorActionsRef.current.push')) return memo;
    const currentRevision = revision;
    const wrapped = (...args) => { called.push(currentRevision); return memo(...args); };
    identities.push(wrapped);
    return wrapped;
  });
  const view = render(<App />);
  await waitFor(() => expect(view.getAllByText(task.title).length).toBeGreaterThan(0), { timeout: 10000 });
  expect(load).toHaveBeenCalledTimes(1);
  const listener = Notifications.addNotificationResponseReceivedListener.mock.calls[0][0];
  const firstIdentity = identities.at(-1);
  revision = 1;
  act(() => view.UNSAFE_getByType(PremiumModal).props.onMockPlanTier('free'));
  view.rerender(<App />);
  expect(identities.at(-1)).not.toBe(firstIdentity);
  act(() => view.UNSAFE_getByType(PremiumModal).props.onMockPlanTier('premium'));
  expect(load).toHaveBeenCalledTimes(1);
  await act(async () => listener(response('DONE', { taskId: task.id })));
  await waitFor(async () => expect((await rhythm.loadRhythmState()).tasks.find(t => t.id === task.id).done).toBe(true), { timeout: 7000 });
  expect(called).toContain(1);
  // Our direct verification read above is not an App hydration read.
  expect(load.mock.calls.length).toBeGreaterThanOrEqual(2);
  const reads = load.mock.calls.length;
  view.rerender(<App />);
  await act(async () => {});
  expect(load).toHaveBeenCalledTimes(reads);
  expect(Notifications.addNotificationResponseReceivedListener).toHaveBeenCalledTimes(1);
  expect(remove).not.toHaveBeenCalled();
  view.unmount(); expect(remove).toHaveBeenCalledTimes(1);
}, 60000);

test('読込中のDONEは復元後に再生し、読込失敗は保存停止を維持。明示リトライでもリスナーを交換しない', async () => {
  const originalRead = rhythm.loadRhythmState;
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  let fail = true;
  const load = jest.spyOn(rhythm, 'loadRhythmState').mockImplementation(async () => { await gate; if (fail) throw Error('read failed'); return originalRead(); });
  const view = render(<App />);
  const listener = Notifications.addNotificationResponseReceivedListener.mock.calls[0][0];
  await act(async () => listener(response('DONE', { taskId: task.id })));
  const persisted = await storage.getItem(STORAGE_KEY);
  try {
    await act(async () => { release(); await gate; });
    await waitFor(() => expect(view.getByText('もう一度読み込む')).toBeTruthy(), { timeout: 7000 });
    expect(await storage.getItem(STORAGE_KEY)).toBe(persisted);
    expect(load).toHaveBeenCalledTimes(1);
    fail = false;
    const { fireEvent } = require('@testing-library/react-native');
    fireEvent.press(view.getByText('もう一度読み込む'));
    await waitFor(async () => expect((await originalRead()).tasks.find(t => t.id === task.id).done).toBe(true), { timeout: 7000 });
    expect(load).toHaveBeenCalledTimes(2);
    expect(Notifications.addNotificationResponseReceivedListener).toHaveBeenCalledTimes(1);
  } finally { await act(async () => { release(); await gate; }); }
}, 60000);
