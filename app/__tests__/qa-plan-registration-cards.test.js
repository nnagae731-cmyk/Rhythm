const React=require('react');
const {render,fireEvent,cleanup,act}=require('@testing-library/react-native');
const {Alert}=require('react-native');
const {PlanBatchEditor}=require('../components/PlanBatchEditor');
const {preparePlanRegistration,emptyPlanRegistration}=require('../features/schedule/planRegistration');
const dates=require('../features/schedule/dateTimeUtils');
const {getDepartureMoments}=require('../features/schedule/scheduleConflict');
const now=new Date('2026-11-29T12:00:00');
const base=()=>[{id:'a',plan:{...emptyPlanRegistration('2026-12-02'),title:'歯医者',destination:'駅',note:'保持するメモ'}},{id:'b',plan:emptyPlanRegistration('2026-12-02')}];
function mount(extra={}){
 const save=jest.fn(async()=>true),close=jest.fn(),premium=jest.fn();let cards;
 function Host(){const [value,setValue]=React.useState(base());cards=value;return <PlanBatchEditor cards={value} onChangeCards={setValue} onAddCard={()=>setValue(current=>[...current,{id:'c',plan:emptyPlanRegistration('2026-12-02')}])} onSubmitCards={save} onClose={close} plans={[]} behaviorEvents={[]} designMode="minimal" chicPattern="plain" planTier="premium" onPremium={premium} {...dates} getDepartureMoments={getDepartureMoments} getMapSearchTarget={p=>p.destination||''} openMapSearch={jest.fn()} {...extra}/>;}
 return {...render(<Host/>),save,close,premium,cards:()=>cards};
}
beforeEach(()=>jest.spyOn(Alert,'alert').mockImplementation(()=>{}));afterEach(()=>{cleanup();jest.restoreAllMocks();});
test('各予定の基本情報・地図・日時を保持し、専用音声ボタンを追加しない',()=>{
 const v=mount();expect(v.getAllByPlaceholderText('例：友人と待ち合わせ')).toHaveLength(2);
 fireEvent.changeText(v.getAllByPlaceholderText('例：友人と待ち合わせ')[1],'会議');
 fireEvent.changeText(v.getAllByPlaceholderText('例：東京')[1],'公園');
 expect(v.cards()[0].plan.destination).toBe('駅');expect(v.cards()[1].plan.destination).toBe('公園');
 expect(v.queryByText('音声入力')).toBeNull();expect(v.getAllByLabelText('地図で確認する')).toHaveLength(2);
 expect(v.getByTestId('plan-batch-fixed-footer')).toBeTruthy();
});
test('詳細は個別展開し、出発方式やメモを他カードへコピーしない',()=>{
 const v=mount();fireEvent.press(v.getByLabelText('1件目の予定の詳細設定'));
 fireEvent.press(v.getByLabelText('予定のメモを開く'));expect(v.getByLabelText('個人予定のメモ').props.value).toBe('保持するメモ');
 fireEvent.changeText(v.getByLabelText('個人予定のメモ'),'変更');
 fireEvent.press(v.getByLabelText('2件目の予定の詳細設定'));
 expect(v.cards()[0].plan.note).toBe('変更');expect(v.cards()[1].plan.note).toBeUndefined();
  expect(v.getAllByLabelText('出発サポートを使う')[0].props.value).toBe(false);
});
test('入力済みの削除は確認、空カードはそのまま削除しても残りを維持',()=>{
 const v=mount();fireEvent.press(v.getByLabelText('1件目の予定を削除'));expect(v.cards()).toHaveLength(2);
 fireEvent.press(v.getByLabelText('2件目の予定を削除'));expect(v.cards()).toHaveLength(1);expect(v.cards()[0].id).toBe('a');
});
test('空カードを件数から除き、全件検証前には保存しない',async()=>{
 const v=mount();await act(async()=>fireEvent.press(v.getByText('予定表に追加')));
 expect(v.save).toHaveBeenCalledTimes(1);expect(v.save.mock.calls[0][0]).toHaveLength(1);expect(v.save.mock.calls[0][0][0].id).toBe('a');
});
test.each(['minimal','dark','chic','photo'])('%sでも同一の基本フォームとフッター',mode=>{
 const v=mount({designMode:mode,chicPalette:require('../theme').getChicThemePalette('green')});
 expect(v.getByTestId('plan-batch-fixed-footer')).toBeTruthy();expect(v.getAllByPlaceholderText('例：東京')).toHaveLength(2);
});
test('純粋な検証は異なる出発方式/日時/メモを保持し原本を変更しない',()=>{
 const cards=base();cards[1].plan={...cards[1].plan,title:'友人',date:'2026-12-03',planMode:'departure_reminder',departureTime:'09:00',note:'別メモ'};
 const before=JSON.stringify(cards),result=preparePlanRegistration(cards);
 expect(result.errors).toEqual([]);expect(result.entries[1].plan.arrival).toBe('09:00');expect(result.entries[0].plan.arrival).toBe('10:00');expect(JSON.stringify(cards)).toBe(before);
});
test('保存未確定のカードは保持し、構成を変えず同じ内容で再試行する',async()=>{
 const save=jest.fn(async()=>false),v=mount({onSubmitCards:save});
 await act(async()=>fireEvent.press(v.getByText('予定表に追加')));
 expect(v.getAllByPlaceholderText('例：友人と待ち合わせ')[0].props.editable).toBe(false);
 expect(v.getByLabelText('さらに予定を追加').props.accessibilityState.disabled).toBe(true);
 const first=save.mock.calls[0][0];
 await act(async()=>fireEvent.press(v.getByText('予定表に追加')));
 expect(save.mock.calls[1][0]).toEqual(first);
});
test.each([{date:'2026-02-30'},{arrival:'25:00'},{endAt:'09:00'},{travelMinutes:-1},{id:'existing'},{note:'x'.repeat(10001)}])('不正な予定を全件保存前に拒否 %j',change=>{
 const cards=base();cards[0].plan={...cards[0].plan,...change};expect(preparePlanRegistration(cards).errors).toHaveLength(1);
});
