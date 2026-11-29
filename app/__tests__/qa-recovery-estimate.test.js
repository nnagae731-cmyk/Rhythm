const React=require('react');
const {render,fireEvent,cleanup,act}=require('@testing-library/react-native');
const {Alert,Share,Modal,Platform}=require('react-native');
const {calculateArrivalEstimate,getDepartureEstimateContext}=require('../features/departure/arrivalEstimate');
const {getRecoveryOptions,createRecoveryRecord,isCurrentRecoveryRecord,formatEstimateTime}=require('../recovery');
const {createDeparturePreparationStartedEvent,createDeparturePreparationCompletedEvent}=require('../behaviorEvents');
const {RecoveryModal}=require('../components/RecoveryModal');
const date='2026-11-29',at=time=>new Date(`${date}T${time}:00`);
const plan={id:'estimate',title:'待ち合わせ',date,arrival:'12:00',preparationMinutes:30,travelMinutes:30,bufferMinutes:10,planMode:'arrival_reverse'};
beforeEach(()=>{jest.useFakeTimers().setSystemTime(at('11:20'));jest.spyOn(Alert,'alert').mockImplementation(()=>{});});
afterEach(()=>{cleanup();jest.useRealTimers();jest.restoreAllMocks();});
const args={planId:plan.id,planTitle:plan.title,planDate:date,scheduledAt:at('10:50'),actualAt:at('10:50')};
const record=(remaining=15,travel=30)=>createRecoveryRecord(plan,getRecoveryOptions(plan,at('11:20'),{remainingPreparationMinutes:remaining,travelMinutes:travel}).find(option=>option.action==='adjust_support'),at('11:20'));
const snooze=(phase='preparation',until='11:30')=>({id:`delay-${phase}`,eventKey:`delay-${phase}`,type:'departure_snoozed',version:1,source:'manual',notificationAction:'snoozed',departurePlanId:plan.id,departurePlanDate:plan.date,departureRevision:require('../features/departure/departureNotificationPolicy').departureNotificationRevision(plan),occurredAt:at('11:20').toISOString(),departureSnoozePhase:phase,departureSnoozeUntil:at(until).toISOString()});

test('準備延期は実際の準備時間と分け、待ち10分を見込みへ加える',()=>{
 const context=getDepartureEstimateContext(plan,at('11:20'),[snooze()]);
 const estimate=calculateArrivalEstimate(plan,at('11:20'),context.remainingPreparationMinutes,context.travelMinutes,context.departedAt,context.deferrals);
 expect(estimate.estimatedAt).toEqual(at('12:30'));expect(estimate.waitingMinutes).toBe(10);expect(estimate.remainingPreparationMinutes).toBe(30);
 expect(context.prepared).toBe(false);expect(context.preparationElapsedMinutes).toBeUndefined();
});
test.each([[15,'11:25','12:05',0],[15,'11:40','12:10',5],[0,'11:25','11:55',5]])('出発延期と準備時間を二重加算しない %s分/%s', (remaining,until,arrival,waiting)=>{
 const x=calculateArrivalEstimate(plan,at('11:20'),remaining,30,undefined,{departureUntil:at(until).toISOString()});
 expect(x.estimatedAt).toEqual(at(arrival));expect(x.waitingMinutes).toBe(waiting);
});
test('準備延期・出発延期の両方があっても重複加算しない',()=>{
 const x=calculateArrivalEstimate(plan,at('11:20'),15,30,undefined,{preparationUntil:at('11:30').toISOString(),departureUntil:at('11:40').toISOString()});
 expect(x.estimatedAt).toEqual(at('12:15'));expect(x.waitingMinutes).toBe(10);
});
test('期限を過ぎた延期や変更前の延期は待ち時間を追加しない',()=>{
 const context=getDepartureEstimateContext(plan,at('11:40'),[snooze()]);
 expect(calculateArrivalEstimate(plan,at('11:40'),30,30,undefined,context.deferrals).estimatedAt).toEqual(at('12:40'));
 expect(getDepartureEstimateContext({...plan,arrival:'13:00'},at('11:20'),[snooze()]).deferrals.preparationUntil).toBeUndefined();
});
test('明示準備開始で待ちを解除し、実出発後は両方の延期を見込みへ含めない',()=>{
 const start=createDeparturePreparationStartedEvent({...args,actualAt:at('11:20')});
 expect(getDepartureEstimateContext(plan,at('11:20'),[snooze(),start]).deferrals.preparationUntil).toBeUndefined();
 const x=calculateArrivalEstimate(plan,at('11:30'),30,30,at('11:21').toISOString(),{preparationUntil:at('11:40').toISOString(),departureUntil:at('11:45').toISOString()});
 expect(x.estimatedAt).toEqual(at('11:51'));expect(x.waitingMinutes).toBe(0);
});
test('不正な待ち時刻で見込みを捏造しない',()=>{
 expect(calculateArrivalEstimate(plan,at('11:20'),15,30,undefined,{preparationUntil:'invalid'})).toBeUndefined();
});
test('延期を含む反映は現在の延期と照合し、今から出発だけは待ちを除く',()=>{
 const context=getDepartureEstimateContext(plan,at('11:20'),[snooze()]);
 const options=getRecoveryOptions(plan,at('11:20'),{remainingPreparationMinutes:30,travelMinutes:30,deferrals:context.deferrals});
 const r=createRecoveryRecord(plan,options.find(option=>option.action==='adjust_support'),at('11:20'));
 expect(r.estimatedArrival).toBe('12:30');expect(isCurrentRecoveryRecord(plan,r,undefined,context.deferrals)).toBe(true);
 expect(isCurrentRecoveryRecord(plan,r)).toBe(false);
 expect(options.find(option=>option.action==='leave_now').estimatedArrival).toBe('11:50');
 expect(options.find(option=>option.action==='contact').contactMessage).toContain('12:30');
});
test('実Modalも待ちを表示し、出発延期で短縮できないときに準備短縮を約束しない',()=>{
 const {view,onApply}=modal({behaviorEvents:[snooze('departure','11:40')]});
 fireEvent.changeText(view.getByLabelText('残りの準備時間'),'10');
 expect(view.getByText('現在の到着見込み 12:10')).toBeTruthy();
 expect(view.getByText('再通知の待ち 約10分を含む見込みです。今から出発する場合、この待ち時間は含めません。')).toBeTruthy();
 expect(view.queryByText('準備を10分短縮すると、約束の時刻に間に合う見込みです。')).toBeNull();
 expect(view.getByText('準備の短縮だけでは間に合わない見込みです。無理をせず、遅れる連絡を検討してください。')).toBeTruthy();expect(onApply).not.toHaveBeenCalled();
});
test.each([0,10,60])('残り15分＋移動30分なら12:05、余裕%s分は重複加算しない',bufferMinutes=>{
 const estimate=calculateArrivalEstimate({...plan,bufferMinutes},at('11:20'),15,30);
 expect(formatEstimateTime(estimate.estimatedAt,at('11:20'))).toBe('12:05');expect(estimate.lateMinutes).toBe(5);
 expect(calculateArrivalEstimate(plan,at('11:20'),10,30).lateMinutes).toBe(0);
});
test('余裕時間内の遅れは実際の遅刻見込みと区別する',()=>{
 const x=calculateArrivalEstimate(plan,at('11:25'),0,30);expect(x.lateMinutes).toBe(0);expect(x.spareMinutes).toBe(5);
});
test('間に合う見込みなのに遅刻連絡文を自動生成しない',()=>{
 const option=getRecoveryOptions(plan,at('11:20'),{remainingPreparationMinutes:0,travelMinutes:30}).find(item=>item.action==='contact');
 expect(option.title).toBe('到着見込みを伝える');expect(option.contactMessage).toBe('到着は11:50頃の見込みです。');expect(option.contactMessage).not.toContain('遅れ');
});
test('日跨ぎは到着の日付を維持する',()=>{
 const x=calculateArrivalEstimate({...plan,arrival:'23:59'},at('23:40'),20,30);
 expect(formatEstimateTime(x.estimatedAt,at('23:40'))).toBe('11/30 00:30');expect(x.lateMinutes).toBe(31);
});
test('出発後の見込みは実出発＋移動で固定し、時計が進んでも到着を捏造しない',()=>{
 const x=calculateArrivalEstimate(plan,at('11:50'),99,30,at('11:30').toISOString());
 expect(formatEstimateTime(x.estimatedAt,at('11:50'))).toBe('12:00');expect(x.remainingPreparationMinutes).toBe(0);
 expect(calculateArrivalEstimate(plan,at('12:10'),0,30,at('11:30').toISOString()).estimatedAt).toEqual(x.estimatedAt);
});
test.each([-1,NaN,Infinity,1.5])('不正な残り時間%sでは見込みを捏造しない',minutes=>{
 expect(calculateArrivalEstimate(plan,at('11:20'),minutes,30)).toBeUndefined();
});
test.each([{arrival:'bad'},{arrival:'25:99'},{date:'2026-02-30'},{date:''}])('不正な旧日時は補完して保存させない %j',update=>{
 expect(calculateArrivalEstimate({...plan,...update},at('11:20'),15,30)).toBeUndefined();
});
test('開始の実時刻がない間は準備を差し引かず、時間切れも完了とみなさない',()=>{
 expect(getDepartureEstimateContext(plan,at('11:20')).remainingPreparationMinutes).toBe(30);
 const start=createDeparturePreparationStartedEvent(args),context=getDepartureEstimateContext(plan,at('11:20'),[start]);
 expect(context.remainingPreparationMinutes).toBe(0);expect(context.needsPreparationConfirmation).toBe(true);expect(context.prepared).toBe(false);
 const completed=createDeparturePreparationCompletedEvent({...args,actualAt:at('11:10')});expect(getDepartureEstimateContext(plan,at('11:20'),[start,completed]).prepared).toBe(true);
});
test('調整履歴は対象日と設定を照合し、未開始なのに準備済みとは推測しない',()=>{
 const adjusted=record(15,40),start=createDeparturePreparationStartedEvent({...args,actualAt:at('11:00')});
 expect(getDepartureEstimateContext(plan,at('11:25'),[start],[],[adjusted]).remainingPreparationMinutes).toBe(10);
 expect(getDepartureEstimateContext(plan,at('11:25'),[],[],[adjusted]).remainingPreparationMinutes).toBe(15);
 expect(getDepartureEstimateContext({...plan,arrival:'13:00'},at('11:25'),[],[],[adjusted]).travelMinutes).toBe(30);
 expect(getDepartureEstimateContext({...plan,date:'2026-11-30'},at('11:25'),[],[],[adjusted]).remainingPreparationMinutes).toBe(30);
});
test('新規の反映は約束変更/連絡記録を受け付けず、旧履歴を再実行しない',()=>{
 const current=record();expect(isCurrentRecoveryRecord(plan,current)).toBe(true);
 for(const update of [{newArrival:'12:05'},{planDate:'2026-11-30'},{planRevision:undefined},{estimatedArrivalAt:'bad'},{travelMinutes:-1}])expect(isCurrentRecoveryRecord(plan,{...current,...update})).toBe(false);
 expect(isCurrentRecoveryRecord({...plan,arrival:'13:00'},current)).toBe(false);
 expect(isCurrentRecoveryRecord(plan,{id:'legacy',planId:plan.id,action:'delay_arrival',newArrival:'12:05',originalArrival:'12:00',estimatedArrival:'12:05',occurredAt:at('11:20').toISOString()})).toBe(false);
});
function modal(extra={}){const onApply=jest.fn(async()=>true),onClose=jest.fn(),onEditPlan=jest.fn();const props={visible:true,plan,now:at('11:20'),designMode:'minimal',planTier:'premium',styles:{},onApply,onClose,onEditPlan,onPremium:jest.fn(),...extra};return{view:render(<RecoveryModal {...props}/>),props,onApply,onClose,onEditPlan};}
test('調整と時刻更新はプレビューだけで、明示反映まで保存しない',()=>{
 const{view,props,onApply}=modal();fireEvent.changeText(view.getByLabelText('残りの準備時間'),'15');
 expect(view.getByText('現在の到着見込み 12:05')).toBeTruthy();expect(view.getByText('準備を5分短縮すると、約束の時刻に間に合う見込みです。')).toBeTruthy();expect(onApply).not.toHaveBeenCalled();
 view.rerender(<RecoveryModal {...props} now={at('11:25')}/>);expect(view.getByLabelText('残りの準備時間').props.value).toBe('15');expect(view.getByText('現在の到着見込み 12:10')).toBeTruthy();
});
test('共有シートは自動送信/連絡済み/履歴保存に接続しない',async()=>{
 const share=jest.spyOn(Share,'share').mockResolvedValue({action:Share.sharedAction});const{view,onApply,onClose}=modal();
 fireEvent.press(view.getByText('遅れる連絡文を作る'));expect(view.getByLabelText('共有する連絡文').props.value).toContain('12:20');
 fireEvent.changeText(view.getByLabelText('共有する連絡文'),'到着を確認して連絡します');await act(async()=>fireEvent.press(view.getByText('共有する')));
 expect(share).toHaveBeenCalledWith({message:'到着を確認して連絡します'});expect(onApply).not.toHaveBeenCalled();expect(onClose).not.toHaveBeenCalled();
});
test('予定編集はiOS Modalの終了後に一度だけ開く',()=>{
 const old=Platform.OS;Platform.OS='ios';try{const{view,onEditPlan,onClose}=modal();fireEvent.press(view.getByText('予定時刻を変更する'));expect(onClose).toHaveBeenCalledTimes(1);expect(onEditPlan).not.toHaveBeenCalled();act(()=>view.UNSAFE_getByType(Modal).props.onDismiss());act(()=>view.UNSAFE_getByType(Modal).props.onDismiss());expect(onEditPlan).toHaveBeenCalledTimes(1);}finally{Platform.OS=old;}
});
test('保存連打を抑制し、失敗しても同じ記録と入力で再試行する',async()=>{
 let resolve;const onApply=jest.fn().mockImplementationOnce(()=>new Promise(r=>{resolve=r;})).mockResolvedValueOnce(true);
 const{view,onClose}=modal({onApply});fireEvent.changeText(view.getByLabelText('残りの準備時間'),'15');fireEvent.press(view.getByText('この見込みを反映'));fireEvent.press(view.getByText('この見込みを反映'),{stopPropagation:jest.fn()});expect(onApply).toHaveBeenCalledTimes(1);
 await act(async()=>resolve(false));expect(onClose).not.toHaveBeenCalled();expect(view.getByLabelText('残りの準備時間').props.value).toBe('15');
 await act(async()=>fireEvent.press(view.getByText('この見込みを反映')));expect(onApply.mock.calls[1][0]).toEqual(onApply.mock.calls[0][0]);expect(onClose).toHaveBeenCalledTimes(1);
});
test('外部の予定変更で入力を無断上書きせず、古い反映を止める',()=>{
 const{view,props,onApply}=modal();fireEvent.changeText(view.getByLabelText('残りの準備時間'),'15');view.rerender(<RecoveryModal {...props} plan={{...plan,arrival:'13:00'}}/>);
 expect(view.getByLabelText('残りの準備時間').props.value).toBe('15');expect(view.getByText('予定が更新されています。閉じて開き直してください。')).toBeTruthy();fireEvent.press(view.getByText('この見込みを反映'),{stopPropagation:jest.fn()});expect(onApply).not.toHaveBeenCalled();
});
test('読取専用プレビューは本番保存/共有/予定編集へ接続しない',()=>{
 const{view,onApply,onEditPlan}=modal({readOnly:true,inlinePreview:true});fireEvent.press(view.getByText('この見込みを反映'));fireEvent.press(view.getByText('予定時刻を変更する'));expect(onApply).not.toHaveBeenCalled();expect(onEditPlan).not.toHaveBeenCalled();expect(view.getByLabelText('移動時間').props.editable).toBe(false);
});
test('予定の削除・対象日変更でも保存を止め、入力を保持する',()=>{
 const{view,props,onApply}=modal();fireEvent.changeText(view.getByLabelText('残りの準備時間'),'15');view.rerender(<RecoveryModal {...props} sourceCurrent={false}/>);
 expect(view.getByLabelText('残りの準備時間').props.value).toBe('15');expect(view.getByText('予定が更新されています。閉じて開き直してください。')).toBeTruthy();fireEvent.press(view.getByText('この見込みを反映'),{stopPropagation:jest.fn()});expect(onApply).not.toHaveBeenCalled();
});
