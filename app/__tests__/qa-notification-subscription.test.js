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
  await storage.clear();
  await rhythm.saveRhythmState({ tasks: [task] });
  await storage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify({ version: 1, firstRunStage: 'done', completed: { intro: '2026-01-01', todo: '2026-01-01', todoComplete: '2026-01-01' } }));
  Notifications.addNotificationResponseReceivedListener.mockReset().mockImplementation(() => ({ remove: jest.fn() }));
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  cleanup(); jest.restoreAllMocks();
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
 Notifications.getAllScheduledNotificationsAsync.mockRejectedValueOnce(Error('cancel unavailable'));
 const listener=Notifications.addNotificationResponseReceivedListener.mock.calls[0][0];
 await act(async()=>listener(response('PREPARED',{departurePlanId:plan.id,departureDate:date,departureRevision:departureNotificationRevision(plan)})));
 const {pendingNotificationReconciliations}=require('../features/notifications/pendingReconciliation');
 await waitFor(async()=>expect(await pendingNotificationReconciliations('departure')).toContain(plan.id));
 view.unmount();Notifications.scheduleNotificationAsync.mockClear();
 const purchases=require('../features/purchases/useRhythmStoreKit'),originalHook=purchases.useRhythmStoreKit;
 jest.spyOn(purchases,'useRhythmStoreKit').mockImplementation((...args)=>({...originalHook(...args),entitlementsResolved:true}));
 view=render(<App/>);await waitFor(()=>expect(view.getAllByText(task.title).length).toBeGreaterThan(0),{timeout:10000});
 await waitFor(async()=>expect(await pendingNotificationReconciliations('departure')).not.toContain(plan.id));
 const stages=Notifications.scheduleNotificationAsync.mock.calls.filter(([n])=>n.content.data?.departurePlanId===plan.id).map(([n])=>n.content.data.departureStage);
 expect(stages.length).toBeGreaterThan(0);expect(stages).not.toContain('prepare');expect(stages).not.toContain('wake_up');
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
