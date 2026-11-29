const React = require('react');
const { render, fireEvent, cleanup } = require('@testing-library/react-native');
const { StyleSheet } = require('react-native');
const { DepartureCountdownCard } = require('../screens/TimelineScreen');
const { departureCardExample, DEPARTURE_CARD_STATES } = require('../features/departure/departureCardExamples');
const { departureCardPresentation } = require('../features/departure/departureCardPresentation');
const { calculateArrivalEstimate } = require('../features/departure/arrivalEstimate');
const { departureSnoozeRequest } = require('../features/departure/departureSnooze');
const dt = require('../features/schedule/dateTimeUtils');
const schedule = require('../features/schedule/scheduleConflict');
const theme = require('../theme');
afterEach(cleanup);
function card(state, overrides = {}) {
 const sample = departureCardExample(state);
 const callbacks = Object.fromEntries(['onPrepare','onDepart','onArrive','onStill','onRecover','onPremium','onEdit','onDelete'].map(key => [key,jest.fn()]));
 const openMapSearch = jest.fn(async () => undefined);
 const view = render(<DepartureCountdownCard {...sample} planTier="premium" designMode="minimal" styles={{}}
  helpers={{...dt,...schedule,...theme,getMapSearchTarget:()=>sample.plan.destination,openMapSearch}} {...callbacks} {...overrides}/>);
 return {view, sample, callbacks, openMapSearch};
}
const phases = ['before','preparation_due','prepare','ready','departure_due','late','travel','arrived'];
const actions = [['prepare','details'],['prepare','snooze5','snooze10'],['prepared','recover'],['depart','notifyScheduled'],['depart','recover'],['recover','depart'],['map','arrive'],[]];
test.each(DEPARTURE_CARD_STATES)('状態%sは固定サンプルから実モデル/実カードを表示し記録を変更しない', state => {
 const sample = departureCardExample(state), before = JSON.stringify(sample);
 const estimate = calculateArrivalEstimate(sample.plan,sample.now,sample.estimateContext.remainingPreparationMinutes,sample.estimateContext.travelMinutes,sample.estimateContext.departedAt,sample.estimateContext.deferrals);
 const result = departureCardPresentation(sample.facts,sample.now,schedule.getDepartureMoments(sample.plan),estimate);
 const index=DEPARTURE_CARD_STATES.indexOf(state);
 expect(result.phase).toBe(phases[index]);expect(result.actions.map(action=>action.id)).toEqual(actions[index]);
 const {view,callbacks}=card(state);
 expect(view.getAllByText(result.label).length).toBeGreaterThan(0);
 expect(view.queryAllByTestId(/^departure-action-/)).toHaveLength(actions[index].length);
 Object.values(callbacks).forEach(callback=>expect(callback).not.toHaveBeenCalled());
 expect(JSON.stringify(sample)).toBe(before);
});
test.each([['A','prepare','onPrepare',undefined],['A','details','onEdit','plan'],['C','prepared','onPrepare','prepared'],['C','recover','onRecover','plan'],['D','depart','onDepart',undefined],['D','notifyScheduled','onStill','scheduled'],['E','recover','onRecover','plan'],['F','recover','onRecover','plan'],['F','depart','onDepart',undefined]])('%sの%sは対象予定の既存処理だけへ接続', (state,action,handler,arg)=>{
 const {view,sample,callbacks}=card(state);fireEvent.press(view.getByTestId('departure-action-'+action));
 if(arg==='plan')expect(callbacks[handler]).toHaveBeenCalledWith(sample.plan);
 else if(arg==='scheduled')expect(callbacks[handler]).toHaveBeenCalledWith(sample.plan.id,'departure','scheduled');
 else if(arg)expect(callbacks[handler]).toHaveBeenCalledWith(sample.plan.id,arg);
 else expect(callbacks[handler]).toHaveBeenCalledWith(sample.plan.id);
 Object.entries(callbacks).filter(([key])=>key!==handler).forEach(([,callback])=>expect(callback).not.toHaveBeenCalled());
});
test.each([5,10])('準備未開始は明示した%d分を渡し、開始事実を捏造しない', minutes=>{
 const {view,sample,callbacks}=card('B');fireEvent.press(view.getByTestId('departure-action-snooze'+minutes));
 expect(callbacks.onStill).toHaveBeenCalledWith(sample.plan.id,'preparation',minutes);
 expect(callbacks.onPrepare).not.toHaveBeenCalled();
});
test('移動中の主操作は地図、補助操作は対象日の明示到着',()=>{
 const {view,sample,callbacks,openMapSearch}=card('G');
 fireEvent.press(view.getByTestId('departure-action-map'));expect(openMapSearch).toHaveBeenCalledWith(sample.plan.destination);
 fireEvent.press(view.getByTestId('departure-action-arrive'));expect(callbacks.onArrive).toHaveBeenCalledWith(sample.plan.id,sample.plan.date);
});
test('実出発時刻が欠ける旧データでは架空ETAや到着保存を許可しない',()=>{
 const {view,callbacks}=card('G',{checkIn:undefined,estimateContext:undefined});
 expect(view.getByText('実際の出発時刻は未記録です')).toBeTruthy();
 expect(view.queryByText(/^到着見込み/)).toBeNull();
 fireEvent.press(view.getByTestId('departure-action-arrive'));expect(callbacks.onArrive).not.toHaveBeenCalled();
});
test('準備完了の今出発する見込みは再通知待ちを加えない',()=>{
 const sample=departureCardExample('D');
 const {view}=card('D',{estimateContext:{...sample.estimateContext,deferrals:{departureUntil:new Date('2026-11-29T11:20:00').toISOString()}}});
 expect(view.getByText('今出発すると 11:40ごろ到着の見込みです')).toBeTruthy();
});
test('不正な旧予定時刻はNaNではなく確認導線にする',()=>{
 const sample=departureCardExample('A');
 const {view}=card('A',{plan:{...sample.plan,arrival:'broken'}});
 expect(view.getByTestId('departure-action-details')).toBeTruthy();
 expect(view.queryByText(/NaN/)).toBeNull();
});
test('三つの主補助操作は折返し・52pt以上・行数制限なし',()=>{
 const {view}=card('B');
 for(const id of actions[1]){
  const button=view.getByTestId('departure-action-'+id),style=StyleSheet.flatten(button.props.style);
  expect(style.minHeight).toBeGreaterThanOrEqual(52);
  expect(button.findByType(require('react-native').Text).props.numberOfLines).toBeUndefined();
 }
});
test.each(['minimal','dark','photo','chic'])('%sは選択中のパレットに従いカード/操作の色を設定',mode=>{
 for(const palette of theme.chicCheckColorChoices){
  const {view}=card('B',{designMode:mode,chicPalette:palette});
  const primary=StyleSheet.flatten(view.getByTestId('departure-action-prepare').props.style);
  expect(primary.backgroundColor).toBe(mode==='photo'||mode==='chic'?palette.accent:theme.getThemeTokens(mode,palette.id).colors.primaryAccent);
  view.unmount();
 }
});
test.each([300,600])('延期%d秒は絶対時刻を持ち別の選択と識別できる',seconds=>{
 const {plan,now}=departureCardExample('B'),result=departureSnoozeRequest(plan,'preparation',now,seconds);
 expect(result.signature).toBe('delay:'+seconds);expect(Date.parse(result.until)-now.getTime()).toBe(seconds*1000);
});
test('全Design柄/色とNightSkyは同じ実カードの選択パレットを使う',()=>{
 const patterns=['plain','floral','floralSoft','floralSeasonal','floralDark','dot','heart','checkLavenderSatin','checkBeigeNoir','checkMauveFrame','stationery','botanicalBackground','ocean','nightSky'];
 for(const pattern of patterns)for(const color of theme.chicCheckColorChoices){
  const base=theme.getDesignPatternThemeTokens(pattern,color.id);
  const palette=pattern==='nightSky'?require('../features/design/designVisuals').getNightSkyPalette(base):base;
  const {view}=card('B',{designMode:'chic',chicPalette:palette});
  expect(StyleSheet.flatten(view.getByTestId('departure-action-prepare').props.style).backgroundColor).toBe(palette.accent);
  view.unmount();
 }
});
test('出発時刻への再通知は元の出発時刻そのもの、現在+5分ではない',()=>{
 const {plan,now}=departureCardExample('D'),leave=schedule.getDepartureMoments(plan).leave.toISOString(),before=JSON.stringify(plan);
 expect(departureSnoozeRequest(plan,'departure',now,undefined,leave)).toEqual({signature:'scheduled:'+leave,until:leave});
 expect(departureSnoozeRequest(plan,'preparation',now,undefined,leave)).toBeUndefined();
 expect(departureSnoozeRequest(plan,'departure',new Date(leave),undefined,leave)).toBeUndefined();
 expect(departureSnoozeRequest(plan,'departure',now,undefined,new Date(now.getTime()+300000).toISOString())).toBeUndefined();
 expect(JSON.stringify(plan)).toBe(before);
});
test.each([0,-1,NaN,Infinity,0.5])('不正な延期秒%jは永続化候補にしない',seconds=>{
 const {plan,now}=departureCardExample('B');expect(departureSnoozeRequest(plan,'preparation',now,seconds)).toBeUndefined();
});
