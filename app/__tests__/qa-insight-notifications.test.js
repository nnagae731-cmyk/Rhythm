jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-notifications',()=>({getAllScheduledNotificationsAsync:jest.fn(),cancelScheduledNotificationAsync:jest.fn()}));
const N=require('expo-notifications');
const {cancelPendingTaskNotificationsUnsafe}=require('../features/tasks/taskNotifications');
const {cancelPendingDepartureNotificationsUnsafe}=require('../features/departure/departureNotifications');
const {saveRhythmState,loadRhythmState}=require('../storage/rhythmStorage');
const {createNotificationScheduledEvent,createNotificationCancelledEvent}=require('../behaviorEvents');
const {buildInsightDashboard}=require('../features/analytics/insightDashboard');
beforeEach(()=>jest.clearAllMocks());
test.each(['task','departure'])('%s cancellations report only actual native successes and retain failure rejection',async kind=>{
 const match=kind==='task'?{taskId:'p'}:{departurePlanId:'p'};
 N.getAllScheduledNotificationsAsync.mockResolvedValue([{identifier:'success',content:{data:{...match,notificationInstanceId:'logical-success'}}},{identifier:'failure',content:{data:match}},{identifier:'unrelated',content:{data:{}}}]);
 N.cancelScheduledNotificationAsync.mockImplementation(id=>id==='failure'?Promise.reject(Error('native failure')):Promise.resolve());
 const observed=jest.fn(),cancel=kind==='task'?cancelPendingTaskNotificationsUnsafe:cancelPendingDepartureNotificationsUnsafe;
 await expect(cancel('p',observed)).rejects.toThrow('native failure');
 expect(observed.mock.calls).toEqual([['logical-success']]);expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(2);
});
test('pending inventory failure creates no cancellation facts',async()=>{
 N.getAllScheduledNotificationsAsync.mockRejectedValue(Error('inventory failure'));const observed=jest.fn();
 await expect(cancelPendingDepartureNotificationsUnsafe('p',observed)).rejects.toThrow('inventory failure');expect(observed).not.toHaveBeenCalled();
});
test('existing root save/restore retains additive cancellation history without touching personal data',async()=>{
 const due=new Date('2026-11-30T10:00:00'),created=new Date('2026-11-29T10:00:00');
 const events=[createNotificationCancelledEvent('cancel',new Date('2026-11-30T09:00:00')),createNotificationScheduledEvent({notificationInstanceId:'cancel',taskId:'t',scheduledAt:due,occurredAt:created})];
 const tasks=[{id:'t',title:'保持する個人データ',done:false}];await saveRhythmState({tasks,behaviorEvents:events});
 const restored=await loadRhythmState();expect(restored.tasks).toEqual(tasks);expect(restored.behaviorEvents).toEqual(events);
 expect(buildInsightDashboard(restored.behaviorEvents,[],'7d',new Date('2026-11-30T12:00:00')).notificationResponses.total).toBe(0);
});
