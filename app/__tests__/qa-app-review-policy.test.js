const {createReviewLedger, readReviewHistory, reviewEligible, hasReviewMilestone, localReviewDay, DAY_MS, REVIEW_STORAGE_KEY} = require('../features/reviews/reviewPolicy');
const NOW = Date.parse('2026-11-30T12:00:00Z');
const history = (overrides = {}) => ({version:1, firstUsedAt:NOW-4*DAY_MS, usedDays:['2026-11-26','2026-11-27','2026-11-30'], allDoneDays:[], qualified:true, attempts:[], ...overrides});
function memory(initial = history()) {
 let raw=initial===null?null:JSON.stringify(initial);
 return {getItem:jest.fn(async()=>raw),setItem:jest.fn(async(_k,v)=>{raw=v;}),read:()=>JSON.parse(raw)};
}
const api=()=>({isAvailableAsync:jest.fn(async()=>true),requestReview:jest.fn(async()=>{})});
const iso = new Date(NOW-10000).toISOString();

test.each([
 ['eligible',{},true], ['under 72h',{firstUsedAt:NOW-3*DAY_MS+1},false], ['exactly 72h',{firstUsedAt:NOW-3*DAY_MS},true],
 ['two days',{usedDays:['2026-11-26','2026-11-30']},false], ['no milestone',{qualified:false},false],
 ['three all done days',{qualified:false,allDoneDays:['2026-11-26','2026-11-27','2026-11-30']},true],
 ['two all done days',{qualified:false,allDoneDays:['2026-11-26','2026-11-30']},false],
 ['same version ever',{attempts:[{at:NOW-500*DAY_MS,appVersion:'1',status:'invoked'}]},false],
 ['89 days',{attempts:[{at:NOW-89*DAY_MS,appVersion:'old',status:'invoked'}]},false],
 ['90 days',{attempts:[{at:NOW-90*DAY_MS,appVersion:'old',status:'reserved'}]},true],
 ['three rolling year',{attempts:[91,182,273].map(d=>({at:NOW-d*DAY_MS,appVersion:String(d),status:'invoked'}))},false],
 ['outside year',{attempts:[91,182,365].map(d=>({at:NOW-d*DAY_MS,appVersion:String(d),status:'invoked'}))},true],
])('%s',(_label,overrides,expected)=>expect(reviewEligible(history(overrides),NOW,'1')).toBe(expected));
test('version must be known',()=>expect(reviewEligible(history(),NOW,'')).toBe(false));
test.each(['broken','null','{}',JSON.stringify(history({version:2})),JSON.stringify(history({firstUsedAt:NOW+1})),JSON.stringify(history({usedDays:['2026-02-30']})),JSON.stringify(history({attempts:[{at:NOW+1,appVersion:'1',status:'invoked'}]}))])('invalid history fails closed %s',raw=>expect(()=>readReviewHistory(raw,NOW)).toThrow());
test('missing first use is not guessed from historical achievements',()=>expect(readReviewHistory(null,NOW).firstUsedAt).toBe(NOW));
test('known intro is usable first-use evidence',()=>expect(readReviewHistory(null,NOW,new Date(NOW-5*DAY_MS).toISOString()).firstUsedAt).toBe(NOW-5*DAY_MS));

test.each([19,20,21])('personal completed tasks %d',count=>expect(hasReviewMilestone({tasks:Array.from({length:count},(_,i)=>({id:String(i),done:true,completedAt:iso}))},NOW)).toBe(count>=20));
test('routines, skipped tasks, future timestamps, duplicate task IDs do not qualify',()=>{
 const tasks=Array.from({length:30},(_,i)=>({id:String(i),done:true,completedAt:iso,isRoutine:true}));
 expect(hasReviewMilestone({tasks},NOW)).toBe(false);
 expect(hasReviewMilestone({tasks:tasks.map(t=>({...t,isRoutine:false,status:'skipped'}))},NOW)).toBe(false);
 expect(hasReviewMilestone({tasks:tasks.map(t=>({...t,isRoutine:false,completedAt:new Date(NOW+1).toISOString()}))},NOW)).toBe(false);
 expect(hasReviewMilestone({tasks:tasks.map(t=>({...t,id:'same',isRoutine:false}))},NOW)).toBe(false);
});
test('task history reuses stable IDs; latest undo wins',()=>{
 const events=Array.from({length:20},(_,i)=>({taskId:String(i),type:'task_completed',occurredAt:iso}));
 expect(hasReviewMilestone({behaviorEvents:events},NOW)).toBe(true);
 expect(hasReviewMilestone({behaviorEvents:[...events,{taskId:'1',type:'task_completion_reverted',occurredAt:new Date(NOW).toISOString()}]},NOW)).toBe(false);
 expect(hasReviewMilestone({tasks:[{id:'1',done:false}],behaviorEvents:events},NOW)).toBe(false);
});
test.each([4,5])('completed focus sessions %d',count=>expect(hasReviewMilestone({focusSessions:Array.from({length:count},(_,i)=>({id:String(i),durationMinutes:5,startedAt:iso,completedAt:iso}))},NOW)).toBe(count===5));
test('active focus and planned notifications are not completions',()=>expect(hasReviewMilestone({focusState:{running:true},behaviorEvents:Array.from({length:30},(_,i)=>({type:'notification_scheduled',departurePlanId:String(i),departurePlanDate:'2026-11-30',occurredAt:iso}))},NOW)).toBe(false));
test('departure actions count distinct plan/day, not repeated responses',()=>{
 const events=['a','a','b','c'].map(departurePlanId=>({type:'departure_preparation_started',departurePlanId,departurePlanDate:'2026-11-30',occurredAt:iso}));
 expect(hasReviewMilestone({behaviorEvents:events.slice(0,3)},NOW)).toBe(false);
 expect(hasReviewMilestone({behaviorEvents:events},NOW)).toBe(true);
});
test.each(['achieved','undone'])('Vision explicit achievement %s',status=>expect(hasReviewMilestone({visionBoard:{achievementEvents:{v:{status,at:iso}}}},NOW)).toBe(status==='achieved'));
test('Wish Action completion alone never qualifies',()=>expect(hasReviewMilestone({wishMonths:{'2026-11':{wishes:[],actions:[{completed:true}],review:{}}}},NOW)).toBe(false));

test('distinct used days and all-done dates capped at three; pruning does not erase qualification',async()=>{
 const store=memory(null),ledger=createReviewLedger(store);
 for(let i=0;i<5;i++){const now=NOW+i*DAY_MS;await ledger.observe(now,{}, {used:true,allDoneDay:localReviewDay(now),appVersion:'1'});await ledger.observe(now,{}, {used:true,allDoneDay:localReviewDay(now),appVersion:'1'});}
 expect(store.read().usedDays).toHaveLength(3);expect(store.read().allDoneDays).toHaveLength(3);
 await ledger.observe(NOW+6*DAY_MS,{visionBoard:{achievementEvents:{v:{status:'achieved',at:iso}}}},{appVersion:'1'});
 await ledger.observe(NOW+7*DAY_MS,{}, {appVersion:'1'});expect(store.read().qualified).toBe(true);
});
test('legacy timestamp conservatively locks current version without duplicate migration',async()=>{
 const store=memory(),ledger=createReviewLedger(store),options={legacyAt:iso,appVersion:'1'};
 await ledger.observe(NOW,{},options);await ledger.observe(NOW,{},options);
 expect(store.read().attempts).toHaveLength(1);expect(await ledger.request(NOW,'1',()=>true,api())).toBe(false);
});
test('reservation is durable before API, restart and concurrent coordinator cannot repeat',async()=>{
 const store=memory(),a=api();a.requestReview.mockImplementation(async()=>expect(store.read().attempts[0].status).toBe('reserved'));
 const results=await Promise.all([createReviewLedger(store).request(NOW,'1',()=>true,a),createReviewLedger(store).request(NOW,'1',()=>true,a)]);
 expect(results.sort()).toEqual([false,true]);expect(a.requestReview).toHaveBeenCalledTimes(1);
 expect(store.read().attempts[0].status).toBe('invoked');
 expect(await createReviewLedger(store).request(NOW+DAY_MS,'1',()=>true,a)).toBe(false);
});
test('storage failure never calls API',async()=>{
 const store=memory(),a=api();store.setItem.mockRejectedValue(Error('disk'));
 await expect(createReviewLedger(store).request(NOW,'1',()=>true,a)).rejects.toThrow('disk');expect(a.requestReview).not.toHaveBeenCalled();
});
test('unavailable API does not reserve or redirect',async()=>{
 const store=memory(),a=api();a.isAvailableAsync.mockResolvedValue(false);
 expect(await createReviewLedger(store).request(NOW,'1',()=>true,a)).toBe(false);expect(store.read().attempts).toHaveLength(0);expect(a.requestReview).not.toHaveBeenCalled();
});
test('safety rechecked after availability awaits',async()=>{
 const store=memory(),a=api();let safe=true;a.isAvailableAsync.mockImplementation(async()=>{safe=false;return true;});
 expect(await createReviewLedger(store).request(NOW,'1',()=>safe,a)).toBe(false);expect(a.requestReview).not.toHaveBeenCalled();
});
test('throwing API/no displayed result is not retried',async()=>{
 const store=memory(),a=api();a.requestReview.mockRejectedValue(Error('OS'));
 expect(await createReviewLedger(store).request(NOW,'1',()=>true,a)).toBe(true);expect(store.read().attempts[0].status).toBe('failed');
 expect(await createReviewLedger(store).request(NOW+1000,'2',()=>true,a)).toBe(false);expect(a.requestReview).toHaveBeenCalledTimes(1);
});
