const React=require('react');
const {render,fireEvent,cleanup,act,waitFor}=require('@testing-library/react-native');
const {Alert,StyleSheet}=require('react-native');
const {DeparturePlanForm}=require('../components/DeparturePlanForm');
const dates=require('../features/schedule/dateTimeUtils');
const {getDepartureMoments}=require('../features/departure/departureUtils');
const {getChicThemePalette}=require('../theme');
const base={title:'予定フォームQA',date:'2026-12-02',arrival:'12:00',endAt:'13:00',destination:'東京',note:'保持するメモ',preparationMinutes:35,travelMinutes:30,bufferMinutes:10,planMode:'calendar_only',countdownEnabled:false};
function mount(extra={}){
 let draft; const changed=jest.fn(),submit=jest.fn(()=>true),close=jest.fn(),premium=jest.fn();
 function Host(){const [plan,setPlan]=React.useState({...base,...extra.plan});draft=plan;return <DeparturePlanForm plans={[]} behaviorEvents={[]} designMode="minimal" chicPattern="plain" planTier="premium" onSubmit={submit} onClose={close} onPremium={premium} {...dates} getDepartureMoments={getDepartureMoments} getMapSearchTarget={p=>p.destination||''} openMapSearch={jest.fn()} pageLayout {...extra} plan={plan} onChange={next=>{changed(next);setPlan(next);}}/>;}
 const view=render(<Host/>);return {view,changed,submit,close,premium,draft:()=>draft};
}
afterEach(()=>{cleanup();jest.restoreAllMocks();});
test('小画面/大きい文字は日付と時刻を縦にし、通常幅は横並びを維持する',()=>{
 const rn=require('react-native'),spy=jest.spyOn(rn,'useWindowDimensions').mockReturnValue({width:320,height:568,scale:2,fontScale:1.6});
 let result=mount();expect(StyleSheet.flatten(result.view.getByTestId('plan-date-time-row').props.style).flexDirection).toBe('column');result.view.unmount();
 spy.mockReturnValue({width:430,height:932,scale:3,fontScale:1});
 result=mount();expect(StyleSheet.flatten(result.view.getByTestId('plan-date-time-row').props.style).flexDirection).toBe('row');
});
test.each(['minimal','dark','chic','photo'])('%s: 固定保存ボタンはスクロール外、基本情報→出発サポート→折りたたみメモ',designMode=>{
 const {view}=mount({designMode,chicPalette:designMode==='chic'||designMode==='photo'?getChicThemePalette('green'):undefined});
 const scroll=view.getByTestId('plan-fields-scroll'),footer=view.getByTestId('plan-fixed-footer');
 expect(scroll.findAll(n=>n.props.testID==='plan-fixed-footer')).toHaveLength(0);
 expect(StyleSheet.flatten(footer.props.style).flexShrink).toBe(0);
 expect(view.getByTestId('plan-keyboard-avoidance')).toBeTruthy();
 const json=JSON.stringify(view.toJSON());expect(json.indexOf('例：友人と待ち合わせ')).toBeLessThan(json.indexOf('出発サポート'));expect(json.indexOf('出発サポート')).toBeLessThan(json.indexOf('予定のメモを開く'));
 expect(view.queryByLabelText('個人予定のメモ')).toBeNull();fireEvent.press(view.getByLabelText('予定のメモを開く'));expect(view.getByLabelText('個人予定のメモ').props.value).toBe(base.note);
 expect(view.getAllByLabelText('予定の追加を閉じる')).toHaveLength(1);
});
test('時刻の意味が変わる切替は確認前・取消では変更せず、明示的な引継ぎだけで出発時刻へ反映',()=>{
 const alert=jest.spyOn(Alert,'alert'),{view,draft,changed}=mount({plan:{planMode:'arrival_reverse',countdownEnabled:true}});
 fireEvent.press(view.getByText('出発時刻を自分で決める'));expect(draft()).toEqual({...base,planMode:'arrival_reverse',countdownEnabled:true});expect(changed).not.toHaveBeenCalled();
 const options=alert.mock.calls.at(-1)[2];expect(options.find(b=>b.text==='キャンセル').style).toBe('cancel');
 act(()=>options.find(b=>b.text==='時刻を引き継ぐ').onPress());
 expect(draft()).toMatchObject({planMode:'departure_reminder',departureTime:'12:00',arrival:'12:00',note:base.note,preparationMinutes:35});
});
test('時刻を入力し直す選択なら空時刻で保存を拒否し、他の値は保持する',()=>{
 const alert=jest.spyOn(Alert,'alert'),{view,draft,submit}=mount({plan:{planMode:'arrival_reverse',countdownEnabled:true}});fireEvent.press(view.getByText('出発時刻を自分で決める'));
 act(()=>alert.mock.calls.at(-1)[2].find(b=>b.text==='時刻を入力し直す').onPress());
 expect(draft()).toMatchObject({departureTime:'',arrival:'12:00',note:base.note});
 fireEvent.press(view.getByText('出発時刻を登録'));expect(submit).not.toHaveBeenCalled();expect(alert).toHaveBeenLastCalledWith('日付と時刻を確認してください');
});
test('FreeのPremium案内は保持用コールバックへ渡し、入力値や選択方式を変更しない',()=>{
 const request=jest.fn(),{view,close,premium,changed,draft}=mount({planTier:'free',onRequestPremium:request});
 fireEvent(view.getByLabelText('出発サポートを使う'),'valueChange',true);const before=draft();changed.mockClear();fireEvent.press(view.getByText(/到着時刻から自動計算/));expect(request).toHaveBeenCalledWith('route');expect(close).not.toHaveBeenCalled();expect(premium).not.toHaveBeenCalled();expect(changed).not.toHaveBeenCalled();expect(draft()).toEqual(before);
});
test('逆算の準備/移動/余裕の計算は維持し、表示のために保存値を書き換えない',()=>{
 const {view,changed}=mount({plan:{planMode:'arrival_reverse',countdownEnabled:true,preparationMinutes:30}});
 expect(view.getByText('10:50')).toBeTruthy();expect(view.getByText('11:20')).toBeTruthy();expect(view.getByText('12:00')).toBeTruthy();expect(changed).not.toHaveBeenCalled();
});
test('保存中の連打は一度だけ、失敗後はメモ・日時・手動時間を残して再試行できる',async()=>{
 let release; const save=jest.fn(()=>new Promise(resolve=>{release=resolve;})),{view,draft}=mount({onSubmit:save});
 fireEvent.press(view.getByText('予定表に追加'));fireEvent.press(view.getByText('保存中…'));expect(save).toHaveBeenCalledTimes(1);
 await act(async()=>release(false));expect(view.getByRole('alert')).toBeTruthy();expect(draft()).toEqual(base);
 save.mockResolvedValue(true);fireEvent.press(view.getByText('予定表に追加'));await waitFor(()=>expect(save).toHaveBeenCalledTimes(2));
});
test('終了時刻の解除だけでメモや目的地・旧識別情報を初期化しない',()=>{
 const {view,draft}=mount({plan:{externalCalendarEventId:'external'}});fireEvent.press(view.getByLabelText('終了日時を設定'));fireEvent.press(view.getByLabelText('終了日時を解除'));
 expect(draft().endAt).toBeUndefined();expect(draft()).toMatchObject({note:base.note,destination:'東京',arrival:'12:00',externalCalendarEventId:'external'});
});
test('学習したおすすめは自動適用せず、ユーザーが選んだときだけ準備時間へ反映',()=>{
 jest.spyOn(require('../features/departure/preparationLearning'),'recommendPreparationMinutes').mockReturnValue({minutes:45,sampleCount:2,source:'destination',message:'実績では45分がおすすめ'});
 const {view,draft,changed}=mount({plan:{planMode:'arrival_reverse',countdownEnabled:true}});
 expect(draft().preparationMinutes).toBe(35);expect(changed).not.toHaveBeenCalled();
 fireEvent.press(view.getByLabelText('おすすめの準備時間を使う'));expect(draft().preparationMinutes).toBe(45);expect(draft().note).toBe(base.note);
});
test('共有フォームは個人出発サポート・学習・メモUIを増やさず従来inline保存を維持',()=>{
 const {view}=mount({sharedOnly:true,pageLayout:false});expect(view.queryByText('出発サポート')).toBeNull();expect(view.queryByText(/到着から逆算/)).toBeNull();expect(view.queryByLabelText('個人予定のメモ')).toBeNull();expect(view.queryByTestId('plan-fields-scroll')).toBeNull();expect(view.getByText('予定表に追加')).toBeTruthy();
});
test('終日予定へ出発サポートを追加する場合は明示確認し、新しい時刻なしで保存しない',()=>{
 const alert=jest.spyOn(Alert,'alert'),{view,draft,submit}=mount({plan:{allDay:true,arrival:''}});
 expect(view.queryByLabelText('出発サポートを使う')).toBeNull();fireEvent(view.getByLabelText('予定を終日にする'),'valueChange',false);fireEvent(view.getByLabelText('出発サポートを使う'),'valueChange',true);fireEvent.press(view.getByText(/到着時刻から自動計算/));
 expect(draft()).toMatchObject({allDay:false,arrival:'',planMode:'arrival_reverse'});
 expect(JSON.stringify(view.toJSON())).not.toContain('NaN');
 fireEvent.press(view.getByText('この予定を登録'));expect(submit).not.toHaveBeenCalled();
});
test('地図アプリへの引き渡しだけで入力内容や個人予定の識別子を変更しない',()=>{
 const open=jest.fn(),{view,draft,changed}=mount({openMapSearch:open});
 expect(view.getByPlaceholderText('例：東京').props.value).toBe('東京');fireEvent.press(view.getByLabelText('地図で確認する'));
 expect(open).toHaveBeenCalledWith('東京');expect(changed).not.toHaveBeenCalled();expect(draft()).toEqual(base);
});
test('Premium終了後の逆算予定の保存も案内を安全に開き、元データは破棄しない',()=>{
 const request=jest.fn(),{view,submit,draft,close}=mount({planTier:'free',plan:{id:'existing-reverse',planMode:'arrival_reverse',countdownEnabled:true},onRequestPremium:request});
 fireEvent.press(view.getByText('変更を保存'));expect(request).toHaveBeenCalledWith('route');expect(submit).not.toHaveBeenCalled();expect(close).not.toHaveBeenCalled();expect(draft()).toMatchObject({id:'existing-reverse',note:base.note,preparationMinutes:35});
});
test('旧データで終日と逆算が混在していても終日として保存し出発モードにしない',()=>{
 jest.spyOn(Alert,'alert');const {view,submit,draft}=mount({plan:{id:'legacy-all-day',allDay:true,arrival:'',planMode:'arrival_reverse',countdownEnabled:true}});
 fireEvent.press(view.getByText('変更を保存'));expect(submit).toHaveBeenCalledTimes(1);expect(require('../features/departure/departurePlanMode').getDeparturePlanMode(draft())).toBe('calendar_only');expect(draft().allDay).toBe(true);
});
test('端末カレンダーからの翌日終了時刻を保持して編集保存できる',async()=>{
 const {view,submit,draft}=mount({plan:{id:'overnight-import',arrival:'22:00',endDate:'2026-12-03',endAt:'01:00',externalCalendarEventId:'native-overnight'}});
 fireEvent.press(view.getByText('変更を保存'));await waitFor(()=>expect(submit).toHaveBeenCalledTimes(1));expect(draft()).toMatchObject({endDate:'2026-12-03',endAt:'01:00',externalCalendarEventId:'native-overnight'});
});
test.each(['2026-12-02','2026-12-01'])('同日の逆転・前日終了は拒否する：%s',endDate=>{
 const alert=jest.spyOn(Alert,'alert'),{view,submit}=mount({plan:{arrival:'22:00',endDate,endAt:'01:00'}});
 fireEvent.press(view.getByText('予定表に追加'));expect(submit).not.toHaveBeenCalled();expect(alert).toHaveBeenLastCalledWith('日時を確認してください','終了日時は開始日時より後にしてください。');
});
