const React=require('react');
const {render,fireEvent,act,cleanup,within}=require('@testing-library/react-native');
const {Alert}=require('react-native');
const {TaskModal}=require('../components/TaskModal');
const {styles}=require('../styles/appStyles');
const dates=require('../features/schedule/dateTimeUtils'),theme=require('../theme');
const {hasPremiumAccess}=require('../premiumAccess');
const {emptyTaskRegistrationDraft,prepareTaskRegistration,createPersonalTask}=require('../features/tasks/taskRegistration');
function mount(extra={}){
 const props={visible:true,templates:['掃除'],savedTemplates:[],designMode:'minimal',planTier:'free',onPremium:jest.fn(),onClose:jest.fn(),onSave:jest.fn(),onSaveBatch:jest.fn(async()=>true),
 styles,helpers:{...dates,...theme,hasPremiumAccess,summarizePremiumTaskTemplate:()=>''},components:{CompactNumberSetting:()=>null},...extra};
 return {...render(<TaskModal {...props}/>),props};
}
beforeEach(()=>{jest.useFakeTimers();jest.spyOn(Alert,'alert').mockImplementation(()=>{});});
afterEach(()=>{cleanup();act(()=>jest.runOnlyPendingTimers());jest.useRealTimers();jest.restoreAllMocks();});
const add=view=>fireEvent.press(view.getByRole('button',{name:'ToDoを追加'}));
const name=(view,index)=>view.getByLabelText('ToDo名 '+index);
test('最初のタイトル/追加前メモを保持し、新カードへコピーしない',async()=>{
 const v=mount();fireEvent.changeText(v.getByPlaceholderText('例：資料をバッグに入れる'),'買い物');
 fireEvent.changeText(v.getByPlaceholderText('買うもの・持ち物・補足など'),'牛乳');add(v);
 expect(name(v,1).props.value).toBe('買い物');expect(name(v,2).props.value).toBe('');
 expect(v.queryByText('複数まとめて追加')).toBeNull();
 fireEvent.changeText(name(v,2),'掃除');
 await act(async()=>fireEvent.press(v.getByText('2件のToDoを登録する')));
 const rows=v.props.onSaveBatch.mock.calls[0][0];expect(rows).toHaveLength(2);
 expect(rows[0].values.listItems[0].text).toBe('牛乳');expect(rows[1].values.listItems).toEqual([]);
 expect(rows[0].id).not.toBe(rows[1].id);expect(v.props.onSave).not.toHaveBeenCalled();
});
test('詳細の切替で通知/期限/分類/未追加メモを含む各stateを維持する',()=>{
 const v=mount();fireEvent.changeText(v.getByPlaceholderText('例：資料をバッグに入れる'),'資料');
 fireEvent.press(v.getByRole('radio',{name:'優先度：高'}));
 fireEvent.changeText(v.getByPlaceholderText('買うもの・持ち物・補足など'),'財布');add(v);
 fireEvent.changeText(name(v,2),'散歩');fireEvent.press(v.getByLabelText('2件目の詳細設定'));
 fireEvent.changeText(v.getByPlaceholderText('買うもの・持ち物・補足など'),'水');
 fireEvent.press(v.getByLabelText('1件目の詳細設定'));
 expect(v.getByPlaceholderText('買うもの・持ち物・補足など').props.value).toBe('財布');
 expect(v.getByRole('radio',{name:'優先度：高'}).props.accessibilityState.checked).toBe(true);
 fireEvent.press(v.getByLabelText('2件目の詳細設定'));
 expect(v.getByPlaceholderText('買うもの・持ち物・補足など').props.value).toBe('水');
 expect(v.getByRole('radio',{name:'優先度：中'}).props.accessibilityState.checked).toBe(true);
});
test('空カードは件数から除外し、削除後も同じIDとタイトルを保つ',async()=>{
 const v=mount();fireEvent.changeText(v.getByPlaceholderText('例：資料をバッグに入れる'),'残す');add(v);
 const before=v.getAllByTestId(/^task-card-/)[0].props.testID;
 expect(v.getByText('ToDoを登録する')).toBeTruthy();
 fireEvent.press(v.getByLabelText('2件目のToDoを削除'));
 expect(name(v,1).props.value).toBe('残す');expect(v.getAllByTestId(/^task-card-/)[0].props.testID).toBe(before);
 await act(async()=>fireEvent.press(v.getByText('ToDoを登録する')));
 expect(v.props.onSaveBatch.mock.calls[0][0]).toHaveLength(1);
});
test('入力済み削除は確認し、取消では他カードも不変',()=>{
 const v=mount();add(v);fireEvent.changeText(name(v,2),'入力あり');
 fireEvent.press(v.getByLabelText('2件目のToDoを削除'));expect(name(v,2).props.value).toBe('入力あり');
 const remove=Alert.alert.mock.calls.at(-1)[2].find(button=>button.text==='削除する');
 act(()=>remove.onPress());expect(v.queryByLabelText('ToDo名 2')).toBeNull();
});
test('複数入力中のルーティン切替は破棄も誤変換もしない',()=>{
 const v=mount();add(v);fireEvent.changeText(name(v,2),'ToDo');
 fireEvent.press(v.getByRole('tab',{name:'ルーティン'}));
 expect(name(v,2).props.value).toBe('ToDo');expect(v.getByRole('tab',{name:'ToDo'}).props.accessibilityState.selected).toBe(true);
});
test('保存中連打は一回だけ、拒否後の再試行は同じIDを利用する',async()=>{
 let release;const save=jest.fn(()=>new Promise(resolve=>release=resolve));
 const v=mount({onSaveBatch:save});add(v);fireEvent.changeText(name(v,1),'A');fireEvent.changeText(name(v,2),'B');
 fireEvent.press(v.getByText('2件のToDoを登録する'),{stopPropagation:()=>{}});
 fireEvent.press(v.getByText('保存中…'),{stopPropagation:()=>{}});expect(save).toHaveBeenCalledTimes(1);
 const ids=save.mock.calls[0][0].map(row=>row.id);
 await act(async()=>release(false));expect(name(v,1).props.editable).toBe(false);
 expect(v.getByRole('button',{name:'ToDoを追加'}).props.accessibilityState.disabled).toBe(true);
 fireEvent.press(v.getByText('2件のToDoを登録する'));
 expect(save.mock.calls[1][0].map(row=>row.id)).toEqual(ids);await act(async()=>release(false));
});
test('保存未確定の再試行は日付変更後も最初に確認した日時を再解釈しない',async()=>{
 jest.setSystemTime(new Date('2026-11-29T08:00:00'));
 const v=mount({onSaveBatch:jest.fn(async()=>false)});
 fireEvent.changeText(v.getByPlaceholderText('例：資料をバッグに入れる'),'明日 09:00 資料');add(v);
 await act(async()=>fireEvent.press(v.getByText('ToDoを登録する')));
 const before=v.props.onSaveBatch.mock.calls[0][0];
 jest.setSystemTime(new Date('2026-11-30T08:00:00'));
 await act(async()=>fireEvent.press(v.getByText('ToDoを登録する')));
 expect(v.props.onSaveBatch.mock.calls[1][0]).toEqual(before);
 expect(before[0].values.scheduledDate).toBe('2026-11-30');
});
test.each(['minimal','dark','chic','photo'])('%sのカードでも既存テーマと固定保存を使用',mode=>{
 const v=mount({designMode:mode,chicPalette:theme.getChicThemePalette('green')});add(v);
 expect(v.getByTestId('task-fixed-footer')).toBeTruthy();expect(name(v,1)).toBeTruthy();
});
test('追加カードの日付は開いた時点の初期日付、前カードの手動変更はコピーしない',()=>{
 const v=mount({initialDraft:{scheduledDate:'2026-12-05'}});fireEvent.press(v.getByTestId('task-setting-date'));fireEvent.press(v.getByText('明日'));add(v);
 expect(v.getByLabelText('2件目の日付').findByType(require('react-native').Text).props.children).toContain('2026-12-05');
});
test('不正カードが一つでもあれば保存せず対象を明示',async()=>{
 const v=mount();fireEvent.changeText(v.getByPlaceholderText('例：資料をバッグに入れる'),'A');add(v);
 fireEvent.press(v.getByLabelText('2件目の詳細設定'));fireEvent.changeText(v.getByPlaceholderText('買うもの・持ち物・補足など'),'タイトルなし');
 await act(async()=>fireEvent.press(v.getByText('ToDoを登録する')));
 expect(v.props.onSaveBatch).not.toHaveBeenCalled();expect(v.getByText('ToDo名を入力してください。')).toBeTruthy();
});
test('純粋な全件検証は原本・チェック状態を変更せず、不正日時/重複ID/ルーティンを拒否',()=>{
 const d=emptyTaskRegistrationDraft('2026-12-02');d.title='買い物';d.memoItems=[{id:'memo',text:'牛乳',checked:true,order:0,extension:'keep'}];
 const cards=[{id:'a',draft:d}],before=JSON.stringify(cards),now=new Date('2026-11-29T12:00:00');
 const result=prepareTaskRegistration(cards,now,dates.dateKey);
 expect(result.errors).toEqual([]);expect(result.entries[0].values.listItems[0]).toEqual(d.memoItems[0]);expect(JSON.stringify(cards)).toBe(before);
 for(const change of [{scheduledDate:'2026-02-30'},{scheduledTime:'25:00'},{scheduledTime:'10:00',scheduledEndTime:'09:00'},{isRoutine:true}])
 expect(prepareTaskRegistration([{id:'a',draft:{...d,...change}}],now,dates.dateKey).errors).toHaveLength(1);
 expect(prepareTaskRegistration([...cards,...cards],now,dates.dateKey).errors).toHaveLength(1);
});
test('単体/一括の共通生成は個人データだけを許可し、共有ID/完了を持ち込まない',()=>{
 const data=createPersonalTask({title:'A',category:'その他',priority:'中',done:true,groupId:'secret',origin:{wishId:'bad'},listItems:[{id:'m',text:' 牛乳 ',checked:true,order:9}]},'id','2026-11-29T00:00:00Z','2026-12-02');
 expect(data.done).toBe(false);expect(data.groupId).toBeUndefined();expect(data.origin).toBeUndefined();
 expect(data.listItems).toEqual([{id:'m',text:'牛乳',checked:true,order:0}]);expect(data.scheduledDate).toBe('2026-12-02');
});
