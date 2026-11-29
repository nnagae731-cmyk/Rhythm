jest.mock('expo-notifications',()=>({setNotificationCategoryAsync:jest.fn(async()=>{}),getPermissionsAsync:jest.fn(),requestPermissionsAsync:jest.fn()}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const N=require('expo-notifications');
const {registerNotificationActions}=require('../features/notifications/notificationSetup');
const {departureCategoryForStage,departureNotificationActions}=require('../features/departure/departureNotifications');
const {acceptsDepartureNotificationAction,departureNotificationRevision}=require('../features/departure/departureNotificationPolicy');
const plan={id:'stage',date:'2026-11-29',title:'約束',arrival:'12:00',planMode:'arrival_reverse',preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
const facts={started:false,prepared:false,departed:false};
const context=stage=>({departureDate:plan.date,departureRevision:departureNotificationRevision(plan),departureStage:stage});
beforeEach(()=>jest.clearAllMocks());
test.each([['wake_up','PREPARATION_EARLY_ACTIONS'],['prepare','PREPARATION_DUE_ACTIONS'],['follow_up_preparation','PREPARATION_DUE_ACTIONS'],['ten_minutes','DEPARTURE_READY_ACTIONS'],['leave_now','DEPARTURE_ACTIONS'],['follow_up_departure','DEPARTURE_ACTIONS'],['late_warning','DEPARTURE_LATE_ACTIONS']])('段階%sに適切な操作カテゴリを選ぶ', (stage,expected)=>{
 expect(departureCategoryForStage(stage)).toBe(expected);
});
test('準備完了後の出発前通知では準備完了をもう一度尋ねない',()=>{
 expect(departureCategoryForStage('ten_minutes',true)).toBe('DEPARTURE_ACTIONS');
});
test('カテゴリ復元では権限ダイアログを出さず、入力が必要な操作だけアプリを開く',async()=>{
 await registerNotificationActions();
 expect(N.getPermissionsAsync).not.toHaveBeenCalled();expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
 const categories=Object.fromEntries(N.setNotificationCategoryAsync.mock.calls);
 expect(categories.PREPARATION_EARLY_ACTIONS.map(a=>a.identifier)).toEqual(['PREPARING','PREPARE_LATER']);
 expect(categories.PREPARATION_DUE_ACTIONS.map(a=>a.identifier)).toEqual(['PREPARING','PREPARATION_SNOOZE']);
 expect(categories.DEPARTURE_READY_ACTIONS.map(a=>a.identifier)).toEqual(['PREPARED','STILL_PREPARING']);
 expect(categories.DEPARTURE_LATE_ACTIONS.map(a=>a.identifier)).toEqual(['DEPARTED','RECOVER']);
 for(const [category,actions] of Object.entries(categories))for(const action of actions){
  if(category==='TASK_ACTIONS')continue;
  expect(departureNotificationActions).toContain(action.identifier);
  expect(action.options.opensAppToForeground).toBe(['STILL_PREPARING','RECOVER'].includes(action.identifier));
 }
 expect(categories.PREPARATION_ACTIONS).toBeDefined();expect(categories.DEPARTURE_ACTIONS).toBeDefined();
});
test.each([['STILL_PREPARING','ten_minutes'],['RECOVER','late_warning']])('複雑な操作%sにも予定日/設定/現在の状態を要求する', (action,stage)=>{
 expect(acceptsDepartureNotificationAction(plan,context(stage),action,facts)).toBe(true);
 expect(acceptsDepartureNotificationAction(plan,undefined,action,facts)).toBe(false);
 expect(acceptsDepartureNotificationAction(plan,context('prepare'),action,facts)).toBe(false);
 expect(acceptsDepartureNotificationAction({...plan,date:'2026-11-30'},context(stage),action,facts)).toBe(false);
 expect(acceptsDepartureNotificationAction(plan,context(stage),action,{...facts,departed:true})).toBe(false);
 expect(acceptsDepartureNotificationAction(plan,context(stage),action,{...facts,arrived:true})).toBe(false);
});
test('準備完了後はまだ準備中を拒否するが立て直しは確認できる',()=>{
 expect(acceptsDepartureNotificationAction(plan,context('ten_minutes'),'STILL_PREPARING',{...facts,prepared:true})).toBe(false);
 expect(acceptsDepartureNotificationAction(plan,context('late_warning'),'RECOVER',{...facts,prepared:true})).toBe(true);
});
