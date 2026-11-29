const {buildInsightDashboard,formatComparison,formatMetricAverage,formatPointValue}=require('../features/analytics/insightDashboard');
const {createNotificationScheduledEvent,createNotificationActionEvent,createNotificationCancelledEvent}=require('../behaviorEvents');
const React=require('react'),{render,fireEvent,cleanup}=require('@testing-library/react-native');
afterEach(cleanup);
const now=new Date('2026-11-30T12:00:00');
const at=(day,time='10:00:00')=>new Date(`2026-11-${String(day).padStart(2,'0')}T${time}`).toISOString();
let sequence=0;
const event=(type,fields={})=>{const key='event-'+(++sequence);return {id:key,eventKey:key,type,version:1,source:'manual',occurredAt:at(30),...fields};};
const schedule=(id,due=at(30),fields={})=>event('notification_scheduled',{notificationInstanceId:id,notificationLifecycleVersion:1,scheduledAt:due,occurredAt:at(29),...fields});
const action=(id,actual=at(30,'10:02:00'),fields={})=>event('notification_action',{notificationInstanceId:id,actualAt:actual,occurredAt:actual,notificationAction:'completed',source:'notification',...fields});
const departure=(id,minutes,day=30)=>{const scheduledAt=new Date(at(day));return event('departure_started',{departurePlanId:id,departurePlanDate:scheduledAt.toISOString().slice(0,10),scheduledAt:scheduledAt.toISOString(),actualAt:new Date(scheduledAt.getTime()+minutes*60000).toISOString(),occurredAt:new Date(scheduledAt.getTime()+minutes*60000).toISOString(),deltaMinutes:minutes});};
const dashboard=(events,plans=[],range='7d',clock=now)=>buildInsightDashboard(events,plans,range,clock);
const rate=(data,id)=>data.rates.find(item=>item.id===id);

test('future notifications today and later, invalid and future facts never become non-responses',()=>{
 const data=dashboard([schedule('future',at(30,'14:00:00')),schedule('tomorrow',new Date(now.getTime()+86400000).toISOString()),schedule('bad','invalid'),departure('future-action',180)]);
 expect(data.notificationResponses.total).toBe(0);expect(rate(data,'notification').percent).toBeUndefined();expect(data.metrics.departure.sampleCount).toBe(0);
});
test('a due notification without action waits the full five-minute response window',()=>{
 expect(dashboard([schedule('recent',at(30,'11:58:00'))]).notificationResponses.total).toBe(0);
 expect(dashboard([schedule('mature',at(30,'11:55:00'))]).notificationResponses.noResponse).toBe(1);
});
test('successful cancellation before the due time excludes the reservation',()=>{
 const data=dashboard([createNotificationCancelledEvent('cancelled',new Date(at(30,'09:00:00'))),schedule('cancelled')]);
 expect(data.notificationResponses.total).toBe(0);
});
test('cancelling another instance cannot remove a due notification',()=>{
 expect(dashboard([createNotificationCancelledEvent('other',new Date(at(30))),schedule('valid')]).notificationResponses.noResponse).toBe(1);
});
test('rescheduling the same native identifier uses only the latest cycle',()=>{
 const data=dashboard([schedule('same',at(30,'10:30:00'),{occurredAt:at(30,'09:30:00')}),createNotificationCancelledEvent('same',new Date(at(30,'09:00:00'))),schedule('same')]);
 expect(data.notificationResponses).toMatchObject({total:1,noResponse:1});
});
test('same-millisecond cancellation followed by reservation respects newest-first recording',()=>{
 const stamp=at(30,'09:00:00'),cancel=createNotificationCancelledEvent('same',new Date(stamp));
 expect(dashboard([schedule('same',at(30),{occurredAt:stamp}),cancel]).notificationResponses.total).toBe(1);
 expect(dashboard([cancel,schedule('same',at(30),{occurredAt:stamp})]).notificationResponses.total).toBe(0);
});
test('legacy unknown cancellation/non-response history is not guessed; a corroborated action remains usable',()=>{
 const data=dashboard([schedule('unknown',at(30),{notificationLifecycleVersion:undefined}),schedule('responded',at(30),{notificationLifecycleVersion:undefined}),action('responded')]);
 expect(data.notificationResponses).toMatchObject({total:1,completed:1,noResponse:0});expect(data.metrics.notification.average).toBe(2);
});
test('response time is calculated from the actual reservation, not a missing or stale rounded delta',()=>{
 const data=dashboard([schedule('departure'),action('departure',at(30,'10:03:00'),{deltaMinutes:999})]);
 expect(data.metrics.notification.average).toBe(3);expect(rate(data,'notification').percent).toBe(100);
});
test('multiple/snoozed/completed actions for one notification count only the first response everywhere',()=>{
 const first=action('same',at(30,'10:01:00'),{notificationAction:'snoozed'});
 const data=dashboard([schedule('same'),action('same',at(30,'10:03:00')),first,{...first}]);
 expect(data.metrics.notification.sampleCount).toBe(1);expect(data.metrics.notification.average).toBe(1);
 expect(data.notificationResponses).toEqual({completed:0,later:1,noResponse:0,total:1});
});
test('early or unrelated notification actions cannot create reaction samples',()=>{
 const data=dashboard([schedule('real'),action('real',at(30,'09:59:00')),action('missing')]);
 expect(data.metrics.notification.average).toBeUndefined();expect(rate(data,'notification').numerator).toBe(0);
});
test('manual and unknown actions are not silently treated as notification responses',()=>{
 const data=dashboard([schedule('manual'),schedule('invalid'),action('manual',at(30,'10:01:00'),{source:'manual'}),action('invalid',at(30,'10:01:00'),{notificationAction:'unknown'})]);
 expect(data.metrics.notification.sampleCount).toBe(0);expect(data.notificationResponses.noResponse).toBe(2);
});
test('five-minute response tolerance is exact and not rounded down from five minutes one second',()=>{
 const data=dashboard([schedule('a'),schedule('b'),action('a',at(30,'10:05:00')),action('b',at(30,'10:05:01'))]);
 expect(rate(data,'notification')).toMatchObject({numerator:1,denominator:2,percent:50});
});
test('opening recovery/responding is not an actual departure or preparation completion',()=>{
 const data=dashboard([schedule('recovery'),action('recovery')]);
 expect(data.notificationResponses.completed).toBe(1);expect(data.metrics.departure.sampleCount).toBe(0);expect(data.suggestion).toBeUndefined();
});
test('Premium pause invalidates pending reservations instead of inventing missed Free responses',()=>{
 const paused=event('notification_analytics_paused',{occurredAt:at(30,'09:00:00')});
 const data=dashboard([schedule('before',at(30,'08:00:00')),schedule('free'),schedule('resumed',at(30,'11:00:00'),{occurredAt:at(30,'10:30:00')}),paused]);
 expect(data.notificationResponses.total).toBe(2);
});
test('active/paused focus starts are not failures; only terminal sessions are counted once',()=>{
 const data=dashboard([event('focus_started',{focusSessionId:'running'}),event('focus_started',{focusSessionId:'paused'}),
  event('focus_completed',{focusSessionId:'done',plannedDurationMinutes:25,actualDurationMinutes:25}),
  event('focus_stopped',{focusSessionId:'stopped',plannedDurationMinutes:25,actualDurationMinutes:10})]);
 expect(rate(data,'focus')).toMatchObject({numerator:1,denominator:2,percent:50});expect(data.metrics.focus.average).toBe(70);
});
test('one focus session has one terminal fact even if synchronized duplicates exist',()=>{
 const e=event('focus_completed',{focusSessionId:'done',plannedDurationMinutes:25,actualDurationMinutes:25});
 expect(dashboard([e,{...e},event('focus_stopped',{focusSessionId:'done',plannedDurationMinutes:25,actualDurationMinutes:10,occurredAt:at(30,'09:30:00')})]).metrics.focus.sampleCount).toBe(1);
});
test('invalid negative or zero planned focus durations are not zero-valued facts',()=>{
 expect(dashboard([event('focus_stopped',{focusSessionId:'x',plannedDurationMinutes:0,actualDurationMinutes:5}),event('focus_stopped',{focusSessionId:'y',plannedDurationMinutes:10,actualDurationMinutes:-1})]).metrics.focus.average).toBeUndefined();
});
test('condition buckets hide assertions until three real records exist',()=>{
 const two=dashboard([departure('a',5),departure('b',10)]).weekdayConditions.find(item=>item.sampleCount);
 expect(two.sampleCount).toBe(2);expect(two.onTimePercent).toBeUndefined();expect(two.averageLateMinutes).toBeUndefined();
 const three=dashboard([departure('a',5),departure('b',10),departure('c',0)]).weekdayConditions.find(item=>item.sampleCount);
 expect(three.onTimePercent).toBe(67);expect(three.averageLateMinutes).toBe(5);
});
test('early departures do not cancel out average lateness',()=>{
 const data=dashboard([departure('early',-30),departure('late',15),departure('ontime',0)]);
 expect(data.weekdayConditions.find(item=>item.sampleCount).averageLateMinutes).toBe(5);
 expect(data.timeOfDayConditions.find(item=>item.sampleCount).averageLateMinutes).toBe(5);
});
test('duplicate occurrence facts count once; snooze and recovery operations are not departures',()=>{
 const first=departure('p',5);
 const data=dashboard([first,{...first,id:'duplicate',eventKey:'other'},event('departure_snoozed',{departurePlanId:'p'})]);
 expect(rate(data,'departure').denominator).toBe(1);expect(data.metrics.departure.sampleCount).toBe(1);
});
test('early departures and exactly five minutes are on time, but five minutes one second is not',()=>{
 const late=departure('c',5);late.actualAt=new Date(Date.parse(late.actualAt)+1000).toISOString();late.occurredAt=late.actualAt;
 const data=dashboard([departure('a',-10),departure('b',5),late]);
 expect(rate(data,'departure')).toMatchObject({numerator:2,denominator:3});expect(rate(data,'departure').detail).toMatch(/早い.*5分/);
});
test('minutes and percentage points are not ranked by their raw numerical magnitude',()=>{
 const events=[];
 for(let i=0;i<3;i++){events.push(departure('current'+i,0),departure('previous'+i,2,20));events.push(event('focus_completed',{focusSessionId:'current'+i,plannedDurationMinutes:100,actualDurationMinutes:100}),event('focus_stopped',{focusSessionId:'previous'+i,plannedDurationMinutes:100,actualDurationMinutes:50,occurredAt:at(20)}));}
 expect(dashboard(events).trend.message).toContain('出発が平均2分早く');
 expect(formatComparison('focus',80,50)).toBe('前期間より30ポイント改善');
});
const plan={id:'p',title:'通院',date:'2026-11-30',arrival:'12:00',planMode:'arrival_reverse',preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
const preparation=(day,duration,delay=0)=>{
 const start=event('departure_preparation_started',{departurePlanId:'p',departurePlanDate:`2026-11-${day}`,scheduledAt:at(day,'08:00:00'),actualAt:new Date(Date.parse(at(day,'08:00:00'))+delay*60000).toISOString(),occurredAt:at(day,'09:00:00'),deltaMinutes:delay,departureSupportVersion:1});
 return [start,event('departure_preparation_completed',{departurePlanId:'p',departurePlanDate:start.departurePlanDate,actualAt:new Date(Date.parse(start.actualAt)+duration*60000).toISOString(),occurredAt:at(day,'10:00:00')})];
};
test('late preparation start alone is never evidence that actual preparation needs longer',()=>{
 const events=[27,28,29].flatMap(day=>preparation(day,20,15));
 expect(dashboard(events,[plan]).suggestion).toBeUndefined();
});
test('suggestions require three explicit completed durations, not departure waiting or missing facts',()=>{
 const data=dashboard([27,28,29].flatMap(day=>preparation(day,45)),[plan]);
 expect(data.suggestion).toMatchObject({currentPreparationMinutes:30,nextPreparationMinutes:40});expect(data.suggestion.reason).toContain('実際の準備に平均45分');
 expect(dashboard([28,29].flatMap(day=>preparation(day,45)),[plan]).suggestion).toBeUndefined();
 const startsOnly=[27,28,29].flatMap(day=>preparation(day,45).slice(0,1));
 expect(dashboard(startsOnly,[plan]).suggestion).toBeUndefined();
});
test('all-range is retained history, not lifetime data; no future/malformed/expired facts are filled in',()=>{
 const expired=departure('old',10);expired.actualAt=new Date(now.getTime()-90*86400000).toISOString();expired.occurredAt=expired.actualAt;
 const data=dashboard([expired,departure('new',0),event('departure_started',{occurredAt:'invalid',deltaMinutes:10})],[],'all');
 expect(data.metrics.departure.sampleCount).toBe(1);expect(data.rangeLabel).toContain('原則90日');expect(data.hasPreviousRange).toBe(false);
});
test('no records and a measured zero remain distinct, with correct metric units',()=>{
 expect(dashboard([]).metrics.departure.average).toBeUndefined();expect(dashboard([departure('zero',0)]).metrics.departure.average).toBe(0);
 expect(formatMetricAverage('focus',undefined)).toBe('記録なし');expect(formatMetricAverage('focus',0)).toBe('平均 0%');
 expect(formatPointValue('notification',0)).toBe('0分後に操作');
});
test('notification factories preserve the real schedule and additive fields survive plain JSON restore',()=>{
 const scheduled=createNotificationScheduledEvent({notificationInstanceId:'native-id',departurePlanId:'p',departurePlanDate:'2026-11-30',scheduledAt:new Date(at(30)),occurredAt:new Date(at(29))});
 const responded=createNotificationActionEvent({notificationInstanceId:'native-id',action:'completed',departurePlanId:'p',scheduledAt:scheduled.scheduledAt,actualAt:new Date(at(30,'10:04:00'))});
 const restored=JSON.parse(JSON.stringify([scheduled,responded]));
 expect(restored[0].notificationLifecycleVersion).toBe(1);expect(dashboard(restored).metrics.notification.average).toBe(4);
});

test('a confirmed cancellation after due time is not presumed to be a delivered non-response',()=>{
 expect(dashboard([createNotificationCancelledEvent('late-cancel',new Date(at(30,'10:01:00'))),schedule('late-cancel')]).notificationResponses.total).toBe(0);
});
test('a recovery preview response is counted without fabricating actual preparation or departure',()=>{
 const data=dashboard([schedule('preview'),{...action('preview'),type:'notification_response'}]);
 expect(data.metrics.notification.average).toBe(2);expect(data.metrics.preparation.sampleCount).toBe(0);expect(data.metrics.departure.sampleCount).toBe(0);
});
test('editing the present plan never reinterprets an already recorded departure timestamp',()=>{
 const fact=departure('p',10),edited={...plan,arrival:'23:00',preparationMinutes:90};
 expect(dashboard([fact],[edited]).metrics.departure.average).toBe(-10);
});
test('cross-midnight notification reaction uses absolute timestamps rather than clock subtraction',()=>{
 const data=dashboard([schedule('midnight',at(29,'23:59:00'),{occurredAt:at(29,'20:00:00')}),action('midnight',at(30,'00:02:00'))]);
 expect(data.metrics.notification.average).toBe(3);expect(rate(data,'notification').percent).toBe(100);
});
test.each(['minimal','dark','chic'])('existing analysis layout keeps metric-specific units and Premium gating: %s',designMode=>{
 const {AnalysisScreen}=require('../AnalysisScreen'),palette=require('../theme').getDesignCheckThemeTokens('cool');
 const props={now,events:[departure('display',0)],tasks:[],routineArchives:[],departurePlans:[],designMode,chicPalette:palette,planTier:'premium',recordContent:null,initialTab:'insights',onPremium:jest.fn(),onApplySuggestion:jest.fn(),onRemoveRoutine:jest.fn(),onResumeRoutine:jest.fn(),onDeleteRoutineArchive:jest.fn()};
 const view=render(React.createElement(AnalysisScreen,props));
 expect(view.getByText('予定との差（分）・0が予定どおり')).toBeTruthy();
 fireEvent.press(view.getByText('通知'));expect(view.getByText('通知予定から最初の操作まで（分）')).toBeTruthy();
 fireEvent.press(view.getByText('集中'));expect(view.getByText('実行率（%）・終了した集中のみ')).toBeTruthy();
 view.rerender(React.createElement(AnalysisScreen,{...props,planTier:'free'}));expect(view.queryByText('行動率')).toBeNull();expect(view.getByText('Premium限定')).toBeTruthy();
 view.rerender(React.createElement(AnalysisScreen,props));expect(view.getByText('行動率')).toBeTruthy();
 cleanup();
});
