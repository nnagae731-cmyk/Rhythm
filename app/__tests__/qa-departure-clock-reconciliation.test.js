const {sampleDepartureClock,departureClockChanged,departureReconciliationIds}=require('../features/departure/departureReconciliation');
const {departureNotificationRevision}=require('../features/departure/departureNotificationPolicy');
const now=new Date('2026-11-30T00:01:00');
const plan=(id,date='2026-11-30',mode='arrival_reverse')=>({id,date,title:id,arrival:'12:00',departureTime:'11:00',planMode:mode,preparationMinutes:30,travelMinutes:30,bufferMinutes:10});
const fact=(type,p)=>({type,departurePlanId:p.id,departurePlanDate:p.date});
const previous={wall:100000,monotonic:1000,day:'2026-11-29',offset:-540};
test('初回の時計サンプルは再照合を増やさない',()=>expect(departureClockChanged(undefined,previous)).toBe(false));
test.each([30000,300000])('普通の経過/JS停止%sミリ秒だけでは通知を再登録しない',delta=>{
 expect(departureClockChanged(previous,{...previous,wall:previous.wall+delta,monotonic:previous.monotonic+delta})).toBe(false);
});
test.each([120000,-120000])('壁時計だけが%sミリ秒動けば再照合する',delta=>{
 expect(departureClockChanged(previous,{...previous,wall:previous.wall+delta+30000,monotonic:previous.monotonic+30000})).toBe(true);
});
test.each([{day:'2026-11-30'},{offset:-480}])('日付/時差の変化%jで再照合する',change=>{
 expect(departureClockChanged(previous,{...previous,...change})).toBe(true);
});
test('monotonicが取得不能/リセットなら架空の時計ジャンプを作らない',()=>{
 expect(departureClockChanged(previous,{...previous,wall:900000,monotonic:undefined})).toBe(false);
 expect(departureClockChanged(previous,{...previous,wall:900000,monotonic:0})).toBe(false);
 expect(sampleDepartureClock(now,100).day).toBe('2026-11-30');
});
test('Freeでも基本通知は復元し、過去の高度通知も取消対象とする',()=>{
 const data=[plan('advanced-old','2026-11-29'),plan('basic','2026-11-30','departure_reminder'),plan('calendar','2026-11-30','calendar_only')];
 expect(departureReconciliationIds(data,[],[],[],false,now)).toEqual(['advanced-old','basic']);
});
test('未解決/削除済みIDは残し、同一予定を重複処理しない',()=>{
 expect(departureReconciliationIds([plan('p'),plan('p')],[],[],['deleted','p'],true,now)).toEqual(['deleted','p']);
});
test.each(['departure_preparation_started','departure_preparation_completed','departure_started'])('日跨ぎで継続中%sを落とさない',type=>{
 const p=plan('ongoing','2026-11-29');
 expect(departureReconciliationIds([p],[fact(type,p)],[],[],true,now)).toEqual([p.id]);
});
test('到着済みの過去予定を通常の再照合へ戻さず、取消失敗IDだけは再試行する',()=>{
 const p=plan('arrived','2026-11-29'),events=[fact('departure_started',p),fact('departure_arrived',p)];
 expect(departureReconciliationIds([p],events,[],[],true,now)).toEqual([]);
 expect(departureReconciliationIds([p],events,[],[p.id],true,now)).toEqual([p.id]);
 expect(departureReconciliationIds([p],[],[{planId:p.id,date:p.date,departedAt:'2026-11-29T23:55:00',arrivedAt:'2026-11-30T00:00:00'}],[],true,now)).toEqual([]);
});
test('日跨ぎの再通知は元の未来期限だけ復元し、期限切れを延ばさない',()=>{
 const p=plan('snooze','2026-11-29'),event={...fact('departure_snoozed',p),notificationAction:'snoozed',eventKey:'delay',occurredAt:'2026-11-29T23:58:00',departureSnoozePhase:'preparation',departureRevision:departureNotificationRevision(p),departureSnoozeUntil:'2026-11-30T00:03:00'};
 expect(departureReconciliationIds([p],[event],[],[],true,now)).toEqual([p.id]);
 expect(departureReconciliationIds([p],[event],[],[],true,new Date('2026-11-30T00:04:00'))).toEqual([]);
});
