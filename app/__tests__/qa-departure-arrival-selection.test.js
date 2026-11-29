const React=require('react');
const {render,fireEvent,cleanup}=require('@testing-library/react-native');
const {chooseCountdown,planCountdownKey}=require('../features/departure/countdownSelection');
const {getDepartureSupportFacts,getDepartureDisplayPhase,canRecordPreparation}=require('../features/departure/departureSupportState');
const {createDepartureArrivedEvent,createDepartureStartedEvent,appendBehaviorEvent}=require('../behaviorEvents');
const {acceptsDepartureNotificationAction,departureNotificationRevision,shouldScheduleDepartureStage}=require('../features/departure/departureNotificationPolicy');
const {getPreparationObservations}=require('../features/departure/preparationLearning');
const {parseRhythmStateBody}=require('../storage/rhythmStateValidation');
const {DepartureCountdownCard}=require('../screens/TimelineScreen');
const date='2026-11-29',at=time=>new Date(`${date}T${time}:00`);
const plan={id:'arrival',date,title:'約束',arrival:'12:00',planMode:'arrival_reverse',preparationMinutes:30,travelMinutes:30,bufferMinutes:10};
const args={planId:plan.id,planTitle:plan.title,planDate:date,actualAt:at('12:05')};
afterEach(cleanup);

test('到着は明示記録だけで、予定日/IDを越えて混在させない',()=>{
 const event=createDepartureArrivedEvent(args);
 expect(getDepartureSupportFacts([],plan.id,date).arrived).toBeUndefined();
 expect(getDepartureSupportFacts([event],plan.id,date).arrived).toBe(true);
 expect(getDepartureSupportFacts([event],plan.id,'2026-11-30').arrived).toBeUndefined();
 expect(getDepartureSupportFacts([event],'other',date).arrived).toBeUndefined();
 expect(appendBehaviorEvent([event],event)).toHaveLength(1);
});
test('到着後に時計や旧回答で準備・出発通知を復活させない',()=>{
 const facts=getDepartureSupportFacts([createDepartureArrivedEvent(args)],plan.id,date);
 expect(getDepartureDisplayPhase(facts,at('10:00'),require('../features/schedule/scheduleConflict').getDepartureMoments(plan))).toBe('arrived');
 expect(canRecordPreparation(facts,'preparing')).toBe(false);
 expect(canRecordPreparation(facts,'prepared')).toBe(false);
 for(const stage of ['prepare','leave_now','late_warning','follow_up_departure'])expect(shouldScheduleDepartureStage(facts,stage)).toBe(false);
 expect(acceptsDepartureNotificationAction(plan,{departureDate:date,departureRevision:departureNotificationRevision(plan)},'DEPARTED',facts)).toBe(false);
});
test('到着イベントは既存Root形式で復元でき、出発記録や準備学習を水増ししない',()=>{
 const start=createDepartureStartedEvent({...args,scheduledAt:at('11:20'),actualAt:at('11:25')});
 const events=[start,createDepartureArrivedEvent(args)];
 const saved=parseRhythmStateBody(JSON.stringify({departurePlans:[plan],behaviorEvents:events}));
 expect(saved.behaviorEvents).toEqual(events);expect(saved.departurePlans).toEqual([plan]);
 expect(saved.behaviorEvents.filter(e=>e.type==='departure_started')).toEqual([start]);
 expect(getPreparationObservations(events,[plan])).toEqual(getPreparationObservations([start],[plan]));
});
test('旧出発記録は未到着のまま読み、任意の到着時刻は既存Root保存で保持する',()=>{
 const {createDepartureCheckIn,hasRecordedArrival}=require('../departureCheckIn');
 const old=createDepartureCheckIn({planId:plan.id,planTitle:plan.title,date,plannedLeaveAt:at('11:20'),departedAt:at('11:25')});
 expect(hasRecordedArrival(old)).toBe(false);expect(hasRecordedArrival({...old,arrivedAt:'broken'})).toBe(false);
 const updated={...old,arrivedAt:at('12:05').toISOString()},saved=parseRhythmStateBody(JSON.stringify({departureCheckIns:[updated]}));
 expect(hasRecordedArrival(saved.departureCheckIns[0])).toBe(true);expect(saved.departureCheckIns[0]).toEqual(updated);
 expect(saved.departureCheckIns[0].onTime).toBe(old.onTime);expect(saved.departureCheckIns[0].departedAt).toBe(old.departedAt);
});
const p=(key,target,active=false)=>({key,kind:'plan',target,active});
test('未対応なら準備開始など次の行動時刻が早い予定を選び、ToDoは下部候補に保つ',()=>{
 expect(chooseCountdown([p('late-leave-early-prepare',10),p('early-leave-late-prepare',20),{key:'todo',kind:'task',target:1}]).key).toBe('late-leave-early-prepare');
});
test('自動選択は未対応のままなら新しい優先予定へ更新できる',()=>{
 expect(chooseCountdown([p('old',20),p('urgent',10)],{key:'old'}).key).toBe('urgent');
});
test('準備中・移動中の現在予定は別の予定が増えても切り替わらない',()=>{
 expect(chooseCountdown([p('current',30,true),p('new',1,true)],{key:'current'}).key).toBe('current');
});
test('手動で選んだ予定や期限付きToDoも保持する',()=>{
 const items=[p('plan',1,true),{key:'todo',kind:'task',target:2}];
 expect(chooseCountdown(items,{key:'todo',manual:true}).key).toBe('todo');
});
test('再表示時も進行中を優先し、到着/削除で候補から外れたら次へ進む',()=>{
 expect(chooseCountdown([p('future',1),p('ongoing',20,true)]).key).toBe('ongoing');
 expect(chooseCountdown([p('next',10)],{key:'ended',manual:true}).key).toBe('next');
 expect(chooseCountdown([],{key:'ended'})).toBeUndefined();
});
test('日付編集は別の選択キーとして扱い、順序や元データを破壊しない',()=>{
 const old=planCountdownKey('same',date),next=planCountdownKey('same','2026-11-30');expect(old).not.toBe(next);
 const items=[p(next,20),p('urgent',10)],original=JSON.stringify(items);
 expect(chooseCountdown(items,{key:old,manual:true}).key).toBe('urgent');expect(JSON.stringify(items)).toBe(original);
});
function card(status){
 const checkIn=require('../departureCheckIn').createDepartureCheckIn({planId:plan.id,planTitle:plan.title,date,plannedLeaveAt:at('11:20'),departedAt:at('11:30')});
 const onArrive=jest.fn(async()=>true),helpers={...require('../theme'),...require('../features/schedule/dateTimeUtils'),...require('../features/schedule/scheduleConflict'),getMapSearchTarget:()=>'',openMapSearch:jest.fn()};
 const view=render(<DepartureCountdownCard plan={plan} now={at('12:01')} planTier="premium" designMode="minimal" prepared departed checkIn={checkIn} styles={{}} helpers={helpers} onPrepare={jest.fn()} onDepart={jest.fn()} onArrive={onArrive} arrivalSaveStatus={status} onStill={jest.fn()} onRecover={jest.fn()} onPremium={jest.fn()} onEdit={jest.fn()} onDelete={jest.fn()}/>);
 return{view,onArrive};
}
test('移動中カードの到着ボタンは対象予定と日付を渡す',()=>{
 const{view,onArrive}=card();fireEvent.press(view.getByText('到着した'));expect(onArrive).toHaveBeenCalledWith(plan.id,date);
});
test('到着保存中は連打を抑制し、失敗時は再保存導線を維持する',()=>{
 const{view,onArrive}=card('saving');fireEvent.press(view.getByText('到着を保存中…'));expect(onArrive).not.toHaveBeenCalled();view.unmount();
 const failed=card('failed');fireEvent.press(failed.view.getByText('到着を再保存'));expect(failed.onArrive).toHaveBeenCalledWith(plan.id,date);
});
