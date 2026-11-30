const React = require('react');
const { render, fireEvent, waitFor, act, cleanup, within } = require('@testing-library/react-native');
const { Modal, Text, ScrollView, StyleSheet, Alert } = require('react-native');
const { DeparturePlanForm } = require('../components/DeparturePlanForm');
const { SharedItemEditor } = require('../features/sharing/SharedItemEditor');
const { sharedEventPlan, sharedEventInput, sharedTodoInput, shiftSharedDate, unchangedSharedItem } = require('../features/sharing/sharedItemDraft');
const { FamilySharingProvider, FamilySettingsCard, SharingPreviewBoundary } = require('../features/sharing/FamilySettingsCard');
const { SharingHeader, SharingMemberFilters, EveryoneTodayCard, ScheduleSharingView } = require('../features/sharing/SharingViews');
const { sharingItems, sharingItemOnDate, acceptedSharingMembers } = require('../features/sharing/sharingCalendarModel');
const { TaskScheduleCalendar } = require('../components/ScheduleCalendar');
const { getChicThemePalette, getThemeTokens } = require('../theme');
const now = new Date(2026, 10, 28, 12), day = '2026-11-28';
const root = { scope:'private', ownerName:'owner', zoneName:'zone', recordName:'group', type:'FamilyGroup', fields:{name:'共有グループ',isDeleted:0} };
const access = { group:root, role:'owner', permission:'readWrite', status:'accepted', verified:true, checkedAt:1 };
const record=(id,type,creator,fields={})=>({...root,recordName:id,type,fields:{title:id,creatorId:creator,isDeleted:0,...fields}});
const event=record('メンバー予定','SharedEvent','peer',{allDay:0,startAt:new Date(2026,10,27,23).getTime(),endAt:new Date(2026,10,28,1).getTime(),timeZoneID:'Asia/Tokyo'});
const ownEvent=record('自分共有予定','SharedEvent','me',{allDay:1,startDate:day,endDateExclusive:'2026-11-29'});
const todo=record('共有TODO','SharedTodo','peer',{done:0,dueAt:now.getTime()});
const done=record('完了済み共有TODO','SharedTodo','peer',{done:1,dueAt:now.getTime(),completedBy:'peer'});
const noDate=record('期日なし共有TODO','SharedTodo','me',{done:0});
const members=[{id:'me',displayName:'自分の表示名',color:'#83B5F4',role:'owner',permission:'readWrite',status:'accepted'}, {id:'peer',displayName:'メンバーB',color:'#F58B8B',role:'participant',permission:'readOnly',status:'accepted'}, {id:'pending',displayName:'招待中の人',color:'#7DCEA8',role:'participant',permission:'readWrite',status:'pending'}];
const ok=value=>({ok:true,value});
function fixture(extra={}){
 let snapshot={userId:'me',records:[root,event,ownEvent,todo,done,noDate],access:[access],syncStates:[],pendingCount:0,...extra};let emit=()=>{};
 const api={availability:jest.fn(async()=>ok({available:true,localItemCommitVersion:1,groupAdmissionVersion:1,groupMetadataVersion:1})),snapshot:jest.fn(async()=>ok(snapshot)),members:jest.fn(async()=>ok(members)),subscribe:jest.fn(callback=>{emit=callback;return{remove:jest.fn()};}),presentInvite:jest.fn(async()=>ok(true)),createGroup:jest.fn(async()=>ok(root)),setProfile:jest.fn(async()=>ok(root)),persistTodo:jest.fn(async()=>ok(todo)),persistEvent:jest.fn(async()=>ok(event)),persistRemove:jest.fn(async()=>ok(true)),leaveGroup:jest.fn(async()=>ok(true)),stopGroup:jest.fn(async()=>ok(true)),acceptURL:jest.fn(async()=>ok(true)),sync:jest.fn(async()=>ok(true))};
 // Native mock: authorization/version reads happen inside commitItem,
 // not as a provider-side snapshot before the durable commit.
 api.commitItem=jest.fn(async request=>{
  const reply=await api.snapshot();if(!reply.ok)return reply;const latest=reply.value;
  if(latest.userId!==request.userId||!latest.access.some(a=>a.group.zoneName===request.group.zoneName&&a.verified&&a.permission==='readWrite'&&a.status==='accepted'))return{ok:false,code:'failed'};
  const old=request.original&&latest.records.find(r=>r.recordName===request.original.recordName);
  if(request.original&&(!old||!unchangedSharedItem(request.original,old)))return{ok:false,code:'failed'};
  const result=await(request.kind==='saveTodo'?api.persistTodo(request.group,request.input):request.kind==='saveEvent'?api.persistEvent(request.group,request.input):api.persistRemove(request.original));
  if(!result.ok)return result;
  const saved=request.kind==='removeRecord'?old:{...(old??request.group),type:request.kind==='saveTodo'?'SharedTodo':'SharedEvent',recordName:old?.recordName??result.value.recordName,
   fields:{...(old?.fields??{}),...request.input,...(request.kind==='saveTodo'?{done:request.input.done?1:0}:{}),isDeleted:0,mutationId:'receipt-'+api.commitItem.mock.calls.length}};
  snapshot={...latest,records:latest.records.filter(r=>r.recordName!==saved.recordName).concat(request.kind==='removeRecord'?[]:[saved]),pendingCount:1,syncStates:[{record:saved,state:'pending'}]};
  return ok({record:saved,snapshot});
 });
 return {api,get snapshot(){return snapshot;},replace(next){snapshot={...snapshot,...next};emit();}};
}
const props={tasks:[{id:'personal',title:'個人TODO',scheduledDate:day,category:'その他',priority:'中',bucket:'now',done:false}],plans:[{id:'personal-plan',title:'個人予定',date:day,planMode:'calendar_only',allDay:true}],externalEvents:[],now,designMode:'minimal',chicPattern:'plain',planTier:'free',calendarMarks:{},onSetCalendarMark:jest.fn(),onPremium:jest.fn(),onEditTask:jest.fn(),onDeleteTask:jest.fn(),onEditPlan:jest.fn(),onDeletePlan:jest.fn(),onOpenMap:jest.fn(),behaviorEvents:[],departureCheckIns:[],departurePreparationStatuses:{}};
function tree(f,children,designMode='minimal',onImportEvent){return <FamilySharingProvider api={f.api} enabled headerEntryEnabled onImportEvent={onImportEvent} designMode={designMode} chicPalette={getChicThemePalette('cool')}><SharingHeader now={now} designMode={designMode} onPremium={()=>{}} onVoice={()=>{}}/>{children}</FamilySharingProvider>;}
async function ready(view){await waitFor(()=>expect(view.getByText('2人参加 · 同期済み')).toBeTruthy());}
afterEach(()=>{cleanup();jest.restoreAllMocks();});

test('入口はコンパクトで、参加人数は招待中を含まずSheetは未表示',async()=>{
 const f=fixture(),view=render(tree(f,<FamilySettingsCard designMode="minimal"/>));await ready(view);
 expect(view.UNSAFE_getByType(Modal).props.visible).toBe(false);expect(view.queryByText('自分のプロフィール')).toBeNull();expect(view.queryByText('共有グループ')).toBeNull();
});
test('同期失敗は入口で再確認を促し、Sheetには実際の失敗状態を残す',async()=>{
 const f=fixture({syncStates:[{state:'failed'}]}),view=render(tree(f,<FamilySettingsCard designMode="minimal"/>));
 await waitFor(()=>expect(view.getByText('再確認が必要です')).toBeTruthy());
 fireEvent.press(view.getByLabelText('共有設定を開く'));
 expect(view.getByTestId('sharing-sheet-status').props.children[0]).toBe('同期失敗');
});
test('設定と予定表は同じ1枚のSheetを開き、年月移動操作を壊さない',async()=>{
 const f=fixture(),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><TaskScheduleCalendar {...props}/></>));await ready(view);
 fireEvent.press(view.getByLabelText('共有設定を開く'));expect(view.UNSAFE_getAllByType(Modal)).toHaveLength(1);expect(view.getByText('共有グループ')).toBeTruthy();
 fireEvent.press(view.getByLabelText('共有設定を閉じる'));fireEvent.press(view.getByLabelText('共有設定'));
 expect(view.UNSAFE_getAllByType(Modal)).toHaveLength(1);expect(view.getByText('共有グループ')).toBeTruthy();
 fireEvent.press(view.getByLabelText('共有設定を閉じる'));fireEvent.press(view.getByLabelText('次の月'));expect(view.getByText('2026年 12月')).toBeTruthy();
});
test.each(['minimal','dark','chic','photo'])('%sの共有入口はヘッダーのPremium直前にあり、月カードに行/余白を増やさない',async designMode=>{
 const f=fixture(),view=render(tree(f,<><FamilySettingsCard designMode={designMode}/><TaskScheduleCalendar {...props} designMode={designMode}/></>,designMode));await ready(view);
 const card=within(view.getByTestId('schedule-month-card'));
 expect(card.getByText('期間予定')).toBeTruthy();expect(card.getByText('日付を長押しで目印を設定')).toBeTruthy();
 expect(card.queryByLabelText('共有設定')).toBeNull();expect(view.queryByTestId('calendar-sharing-entry')).toBeNull();expect(card.getByText('共有')).toBeTruthy();
 const buttons=view.getAllByRole('button'),share=view.getByLabelText('共有設定');
 expect(buttons.indexOf(share)+1).toBe(buttons.indexOf(view.getByLabelText('Rhythm Premium')));
 expect(StyleSheet.flatten(share.props.style)).toMatchObject({width:44,height:44});
 expect(card.getByText('2026年 11月')).toBeTruthy();expect(card.getByLabelText('前の月')).toBeTruthy();expect(card.getByLabelText('次の月')).toBeTruthy();expect(card.getAllByRole('button').filter(node=>String(node.props.accessibilityLabel).startsWith('2026年'))).toHaveLength(35);
 fireEvent.press(share);expect(view.getByText('共有グループ')).toBeTruthy();
});
test('参加済みでも予定以外では共有アイコンと空の操作枠を出さない',async()=>{
 const f=fixture(),header=<SharingHeader now={now} designMode="minimal" onPremium={()=>{}} onVoice={()=>{}}/>;
 const content=<>{header}<FamilySettingsCard designMode="minimal"/></>;
 const root=enabled=><FamilySharingProvider api={f.api} enabled headerEntryEnabled={enabled} designMode="minimal">{content}</FamilySharingProvider>;
 const view=render(root(false));await ready(view);expect(view.queryByLabelText('共有設定')).toBeNull();expect(view.getAllByRole('button')).toHaveLength(3);
 view.rerender(root(true));expect(view.getByLabelText('共有設定')).toBeTruthy();expect(view.getAllByRole('button')).toHaveLength(4);
 view.rerender(root(false));expect(view.queryByLabelText('共有設定')).toBeNull();expect(view.getAllByRole('button')).toHaveLength(3);
 const fs=require('fs'),path=require('path'),source=fs.readFileSync(path.join(__dirname,'../App.tsx'),'utf8');
 expect(source).toContain("headerEntryEnabled={screen === 'timeline' && !firstRunDemoActive}");
});
test('Sheetの順序・プロフィールの開閉・赤い停止操作・dismiss後のNative管理を維持',async()=>{
 const f=fixture(),view=render(tree(f,<FamilySettingsCard designMode="dark"/>,'dark'));await ready(view);fireEvent.press(view.getByLabelText('共有設定を開く'));
 const sheet=within(view.getByTestId('sharing-settings-sheet'));const json=JSON.stringify(view.toJSON());
 expect(json.indexOf('共有グループ')).toBeLessThan(json.indexOf('sharing-sheet-status'));
 expect(json.indexOf('sharing-sheet-status')).toBeLessThan(json.indexOf('メンバーB'));
 expect(json.indexOf('メンバーB')).toBeLessThan(json.indexOf('メンバーを招待・管理'));
 expect(json.indexOf('自分のプロフィール')).toBeLessThan(json.indexOf('同期して再確認する'));expect(json.indexOf('同期して再確認する')).toBeLessThan(json.indexOf('共有を停止する'));
 expect(view.queryByLabelText('共有の表示名')).toBeNull();fireEvent.press(sheet.getByText('自分のプロフィール'));expect(view.getByLabelText('共有の表示名')).toBeTruthy();
 expect(StyleSheet.flatten(sheet.getByText('共有を停止する').props.style).color).toBe(getThemeTokens('dark').colors.danger);
 fireEvent.press(sheet.getByText('メンバーを招待・管理'));expect(view.UNSAFE_getByType(Modal).props.visible).toBe(false);expect(f.api.presentInvite).not.toHaveBeenCalled();
 act(()=>view.UNSAFE_getByType(Modal).props.onDismiss());await waitFor(()=>expect(f.api.presentInvite).toHaveBeenCalledTimes(1));act(()=>view.UNSAFE_getByType(Modal).props.onDismiss());expect(f.api.presentInvite).toHaveBeenCalledTimes(1);
});
test('メンバーフィルターは実参加者だけで横一列、種類フィルターの下にある',async()=>{
 const f=fixture(),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><TaskScheduleCalendar {...props}/></>));await ready(view);
 expect(view.getByLabelText('表示メンバー：全員')).toBeTruthy();expect(view.getByLabelText('表示メンバー：自分')).toBeTruthy();expect(view.getByLabelText('表示メンバー：メンバーB')).toBeTruthy();expect(view.queryByLabelText('表示メンバー：招待中の人')).toBeNull();
 const scroll=view.getByTestId('sharing-member-filters');expect(scroll.props.horizontal).toBe(true);
 const json=JSON.stringify(view.toJSON());expect(json.indexOf('すべて')).toBeLessThan(json.indexOf('sharing-member-filters'));
});
test('種類×メンバー条件をセル帯と詳細へ同じように適用し、個人データは変更しない',async()=>{
 const f=fixture(),before=JSON.stringify([props.tasks,props.plans,f.snapshot]),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><TaskScheduleCalendar {...props}/></>));await ready(view);
 expect(view.getByText('個人TODO')).toBeTruthy();expect(view.getAllByText('メンバー予定')).toHaveLength(1);
 fireEvent.press(view.getByLabelText('表示メンバー：メンバーB'));expect(view.queryByText('個人TODO')).toBeNull();expect(view.queryByText('自分共有予定')).toBeNull();expect(view.getByText('メンバー予定')).toBeTruthy();
 fireEvent.press(view.getByText('予定'));expect(view.queryByText('共有TODO')).toBeNull();expect(view.getAllByTestId(/^calendar-range-/)).toHaveLength(1);expect(view.queryAllByTestId(/^sharing-band-2026-11-28-/)).toHaveLength(0);
 fireEvent.press(view.getByText('やること'));expect(view.queryByText('メンバー予定')).toBeNull();expect(view.getByText('共有TODO')).toBeTruthy();
 fireEvent.press(view.getByLabelText('表示メンバー：自分'));expect(view.getByText('個人TODO')).toBeTruthy();expect(view.getByText('期日なし共有TODO')).toBeTruthy();expect(view.queryByText('共有TODO')).toBeNull();
 expect(JSON.stringify([props.tasks,props.plans,f.snapshot])).toBe(before);expect(f.api.persistTodo).not.toHaveBeenCalled();
});
test('単日ドットは個人共有合計3個、省略数を出しても詳細は落とさない',async()=>{
 const f=fixture(),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><TaskScheduleCalendar {...props}/></>));await ready(view);
 expect(view.getAllByTestId(/^calendar-dot-2026-11-28-/)).toHaveLength(3);expect(view.queryAllByTestId(/^sharing-band-/)).toHaveLength(0);expect(view.getByText('＋3')).toBeTruthy();expect(view.getByText('期日なし共有TODO')).toBeTruthy();
 const dotColors=view.getAllByTestId(/^calendar-dot-2026-11-28-/).map(n=>StyleSheet.flatten(n.props.style).backgroundColor);
 expect(dotColors).toContain('#83B5F4');expect(dotColors).toContain('#F58B8B');
 expect(StyleSheet.flatten(view.getAllByTestId(/^calendar-range-/)[0].props.style).borderColor).toBe('#F58B8B');
 expect(view.getAllByTestId(/^calendar-range-/)).toHaveLength(1);expect(view.getByText('メンバー予定')).toBeTruthy();
});
test.each(['minimal','dark','chic','photo'])('%sの「みんなの今日」は実データを省略せず、詳細から同じSheetへ',async designMode=>{
 const f=fixture(),view=render(tree(f,<><FamilySettingsCard designMode={designMode}/><EveryoneTodayCard now={now} designMode={designMode}/></>,designMode));await ready(view);
 expect(view.getByTestId('everyone-today-card')).toBeTruthy();expect(view.getByText('みんなの今日')).toBeTruthy();expect(view.queryByText('家族の今日')).toBeNull();
 const rows=within(view.getByTestId('everyone-today-card')).getAllByRole('button').filter(node=>String(node.props.accessibilityLabel).startsWith('共有'));expect(rows).toHaveLength(4);expect(view.getByText('期日なし共有TODO')).toBeTruthy();
 fireEvent.press(rows[0]);expect(view.UNSAFE_getByType(Modal).props.visible).toBe(true);expect(view.getByText('共有の詳細')).toBeTruthy();
});
test.each(['left','stopped','revoked'])('%sでは共有入口・フィルター・今日カード・共有の詳細領域を出さない',async status=>{
 const f=fixture({access:[{...access,status,verified:false,permission:'none'}]}),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><TaskScheduleCalendar {...props}/><EveryoneTodayCard now={now} designMode="minimal"/></>));
 await waitFor(()=>expect(f.api.snapshot).toHaveBeenCalled());expect(view.queryByLabelText('共有設定')).toBeNull();expect(view.queryByTestId('sharing-member-filters')).toBeNull();expect(view.queryByTestId('everyone-today-card')).toBeNull();expect(view.queryByText('メンバー予定')).toBeNull();expect(view.getByText('個人TODO')).toBeTruthy();
});
test('未利用なら共有関連の空領域は作らず、開始入口は設定だけ',async()=>{
 const f=fixture({records:[],access:[]}),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><TaskScheduleCalendar {...props}/><EveryoneTodayCard now={now} designMode="minimal"/></>));await waitFor(()=>expect(f.api.snapshot).toHaveBeenCalled());
 expect(view.getByLabelText('共有設定を開く')).toBeTruthy();expect(view.queryByLabelText('共有設定')).toBeNull();expect(view.queryByTestId('sharing-member-filters')).toBeNull();expect(view.queryByText('みんなの今日')).toBeNull();
 expect(view.queryByText('帯：みんなの予定・やること')).toBeNull();
});
test('共有停止の通知でカード/帯/ボタンを消し、個人予定の表示へ戻す',async()=>{
 const f=fixture(),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><TaskScheduleCalendar {...props}/><EveryoneTodayCard now={now} designMode="minimal"/></>));await ready(view);fireEvent.press(view.getByLabelText('表示メンバー：メンバーB'));
 // The notification is debounced and triggers snapshot + React commits. Keep
 // the same disappearance assertion with the shared Windows runner's 5s bound.
 act(()=>f.replace({access:[{...access,status:'stopped',verified:false,permission:'none'}]}));await waitFor(()=>expect(view.queryByTestId('everyone-today-card')).toBeNull(),{timeout:5000});expect(view.getByText('個人TODO')).toBeTruthy();expect(view.queryByLabelText('共有設定')).toBeNull();
});
test('readonlyプレビューへ実共有データ/操作を混ぜない',async()=>{
 const f=fixture(),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><SharingPreviewBoundary><SharingHeader now={now} designMode="minimal"/><TaskScheduleCalendar {...props}/><EveryoneTodayCard now={now} designMode="minimal"/></SharingPreviewBoundary></>));await ready(view);expect(view.queryByText('みんなの今日')).toBeNull();expect(view.queryByText('メンバー予定')).toBeNull();expect(view.getAllByLabelText('共有設定')).toHaveLength(1);
});
test('閲覧専用では共有TODOの完了ボタンを表示しない',async()=>{
 const f=fixture({access:[{...access,role:'participant',permission:'readOnly'}]}),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><TaskScheduleCalendar {...props}/></>));await ready(view);fireEvent.press(view.getByLabelText('共有TODO：共有TODO'));
 expect(view.queryByText('完了にする')).toBeNull();expect(f.api.persistTodo).not.toHaveBeenCalled();
});
test('完了操作は直前の権限を再確認し、NativeのcommitItemへ送る',async()=>{
 const f=fixture(),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><TaskScheduleCalendar {...props}/></>));await ready(view);fireEvent.press(view.getByLabelText('共有TODO：共有TODO'));fireEvent.press(view.getByText('完了にする'));
 await waitFor(()=>expect(f.api.persistTodo).toHaveBeenCalledWith(root,{id:todo.recordName,title:todo.fields.title,done:true,dueAt:now.getTime()}));
});
test('完了直前のreadOnly化では古いUIから送信しない',async()=>{
 const f=fixture(),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><TaskScheduleCalendar {...props}/></>));await ready(view);fireEvent.press(view.getByLabelText('共有TODO：共有TODO'));
 f.api.snapshot.mockResolvedValue(ok({...f.snapshot,access:[{...access,permission:'readOnly'}]}));fireEvent.press(view.getByText('完了にする'));await waitFor(()=>expect(view.getByText(/共有を確認できませんでした/)).toBeTruthy());expect(f.api.persistTodo).not.toHaveBeenCalled();
});
test('共有の同一レコードは重複させず、失効時はデータを返さない',()=>{
 const f=fixture({records:[root,event,event]});expect(sharingItems(f.snapshot,root)).toHaveLength(1);expect(sharingItems({...f.snapshot,access:[{...access,verified:false}]},root)).toEqual([]);
});
test('共有の終日暦日と日跨ぎ、期日なしTODOを正しく日付へ割り当てる',()=>{
 const allDay=record('終日','SharedEvent','peer',{allDay:1,startDate:'2026-11-27',endDateExclusive:'2026-11-29'});expect(sharingItemOnDate(allDay,'2026-11-28',day)).toBe(true);expect(sharingItemOnDate(allDay,'2026-11-29',day)).toBe(false);expect(sharingItemOnDate(event,'2026-11-28',day)).toBe(true);expect(sharingItemOnDate(noDate,day,day)).toBe(true);expect(sharingItemOnDate(noDate,'2026-11-29',day)).toBe(false);
});
test('pending/null IDを個別フィルターの実メンバーへ捏造しない',()=>{expect(acceptedSharingMembers([...members,{...members[1],id:null}])).toHaveLength(2);});

test.each(['minimal','dark','chic','photo'])('%sのスケジュールは個人タイムラインを初期表示し共有一覧へ切り替える',async designMode=>{
 const f=fixture(),view=render(tree(f,<><FamilySettingsCard designMode={designMode}/><ScheduleSharingView now={now} designMode={designMode}><Text>既存タイムライン</Text></ScheduleSharingView></>,designMode));await ready(view);
 expect(view.getByText('既存タイムライン')).toBeTruthy();expect(view.queryByTestId('everyone-today-card')).toBeNull();
 fireEvent.press(view.getByLabelText('スケジュール：みんなの今日'));expect(view.queryByText('既存タイムライン')).toBeNull();expect(view.getByText('期日なし共有TODO')).toBeTruthy();
 fireEvent.press(view.getByLabelText('スケジュール：自分の予定'));expect(view.getByText('既存タイムライン')).toBeTruthy();expect(view.queryByTestId('everyone-today-card')).toBeNull();expect(f.api.persistTodo).not.toHaveBeenCalled();
});
test('未利用・失効とプレビューでは切り替えを出さず個人タイムラインを維持',async()=>{
 const f=fixture({records:[],access:[]}),view=render(tree(f,<ScheduleSharingView now={now} designMode="minimal"><Text>既存タイムライン</Text></ScheduleSharingView>));
 await waitFor(()=>expect(f.api.snapshot).toHaveBeenCalled());expect(view.queryByTestId('schedule-sharing-switch')).toBeNull();expect(view.getByText('既存タイムライン')).toBeTruthy();
 const active=fixture();view.rerender(tree(active,<ScheduleSharingView now={now} designMode="minimal" preview><Text>プレビュータイムライン</Text></ScheduleSharingView>));await waitFor(()=>expect(active.api.members).toHaveBeenCalled());expect(view.queryByTestId('schedule-sharing-switch')).toBeNull();expect(view.getByText('プレビュータイムライン')).toBeTruthy();
});
test('共有一覧を開いた後の失効では直ちに個人表示へ戻す',async()=>{
 const f=fixture(),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><ScheduleSharingView now={now} designMode="minimal"><Text>既存タイムライン</Text></ScheduleSharingView></>));await ready(view);fireEvent.press(view.getByLabelText('スケジュール：みんなの今日'));
 act(()=>f.replace({access:[{...access,status:'revoked',verified:false,permission:'none'}]}));
 await waitFor(()=>expect(f.api.snapshot).toHaveBeenCalledTimes(2));
 await waitFor(()=>expect(view.queryByTestId('schedule-sharing-switch')).toBeNull());expect(view.getByText('既存タイムライン')).toBeTruthy();expect(view.queryByText('期日なし共有TODO')).toBeNull();
});
test('ToDoの今には共有カード/入口を接続せず、スケジュール分岐にのみ切り替えを置く',()=>{
 const fs=require('fs'),path=require('path');
 const home=fs.readFileSync(path.join(__dirname,'../screens/HomeScreen.tsx'),'utf8');
 expect(home).not.toMatch(/EveryoneTodayCard|ScheduleSharingView|みんなの今日|sharingEnabled/);
 const timeline=fs.readFileSync(path.join(__dirname,'../screens/TimelineScreen.tsx'),'utf8');
 expect(timeline.indexOf('<ScheduleSharingView')).toBeGreaterThan(timeline.indexOf("timeTab === 'deadline' ?"));
 expect(timeline).toMatch(/<DailyScheduleTimeline[\s\S]*?<\/ScheduleSharingView>/);
});

test.each(['minimal','dark','chic','photo'])('%sで共有TODO追加は既存Nativeへ一度だけ送信し個人データを変えない',async designMode=>{
 const f=fixture(),before=JSON.stringify(props.tasks),view=render(tree(f,<><FamilySettingsCard designMode={designMode}/><EveryoneTodayCard now={now} designMode={designMode}/></>,designMode));await ready(view);
 fireEvent.press(view.getByText('共有TODOを追加'));fireEvent.changeText(view.getByLabelText('共有TODOのタイトル'),'共有だけの買い物');fireEvent.changeText(view.getByLabelText('共有TODOの期日'),day);
 fireEvent.press(view.getByText('共有TODOを保存'));fireEvent.press(view.getByText('共有TODOを保存'));
 await waitFor(()=>expect(f.api.persistTodo).toHaveBeenCalledTimes(1));expect(f.api.persistTodo.mock.calls[0]).toEqual([root,{title:'共有だけの買い物',done:false,dueAt:new Date(`${day}T23:59:00`).getTime()}]);
 expect(JSON.stringify(props.tasks)).toBe(before);expect(f.api.persistEvent).not.toHaveBeenCalled();
});
test('共有予定は既存フォームを再利用し出発・逆算モードを提供しない',async()=>{
 const f=fixture(),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><EveryoneTodayCard now={now} designMode="minimal"/></>));await ready(view);fireEvent.press(view.getByText('共有予定を追加'));
 const form=view.UNSAFE_getByType(DeparturePlanForm);expect(form.props.sharedOnly).toBe(true);expect(form.props.plan.title).toBe('');expect(form.props.plans).toEqual([]);expect(form.props.behaviorEvents).toEqual([]);expect(view.queryByText('出発時刻')).toBeNull();
 act(()=>form.props.onChange({...form.props.plan,title:'みんなの予定',date:day,endDate:day,arrival:'12:00',endAt:'13:00'}));
 await act(async()=>{await view.UNSAFE_getByType(DeparturePlanForm).props.onSubmit();});
 expect(f.api.persistEvent).toHaveBeenCalledTimes(1);expect(Object.keys(f.api.persistEvent.mock.calls[0][1]).sort()).toEqual(['allDay','endAt','location','note','startAt','timeZoneID','title']);
});
test('共有TODOの編集は同じID・完了状態・期日を維持する',async()=>{
 const f=fixture(),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><TaskScheduleCalendar {...props}/></>));await ready(view);fireEvent.press(view.getByLabelText('共有TODO：完了済み共有TODO'));fireEvent.press(view.getByText('共有データを編集する'));
 fireEvent.changeText(view.getByLabelText('共有TODOのタイトル'),'完了状態を保持した編集');fireEvent.press(view.getByText('共有TODOを保存'));
 await waitFor(()=>expect(f.api.persistTodo).toHaveBeenCalledWith(root,{id:done.recordName,title:'完了状態を保持した編集',done:true,dueAt:now.getTime()}));
});
test('保存失敗時は入力を残して同期成功とは扱わない',async()=>{
 const f=fixture();f.api.persistTodo.mockResolvedValue({ok:false,code:'failed'});
 const view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><EveryoneTodayCard now={now} designMode="minimal"/></>));await ready(view);fireEvent.press(view.getByText('共有TODOを追加'));fireEvent.changeText(view.getByLabelText('共有TODOのタイトル'),'保持する入力');fireEvent.press(view.getByText('共有TODOを保存'));
 await waitFor(()=>expect(view.getByText(/保存できませんでした。入力は残しています/)).toBeTruthy());expect(view.getByLabelText('共有TODOのタイトル').props.value).toBe('保持する入力');
 expect(view.getByText(/重複を避けるため再送を止めています/)).toBeTruthy();fireEvent.press(view.getByText('共有TODOを保存'));expect(f.api.persistTodo).toHaveBeenCalledTimes(1);
});
test('削除は確認キャンセルで無変更、確定するとcommitItemのremoveRecordを呼ぶ',async()=>{
 const alert=jest.spyOn(Alert,'alert').mockImplementation(()=>{}),f=fixture(),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><TaskScheduleCalendar {...props}/></>));await ready(view);fireEvent.press(view.getByLabelText('共有TODO：共有TODO'));fireEvent.press(view.getByText('共有データを削除する'));
 expect(alert).toHaveBeenCalledWith('この共有データを削除しますか？',expect.any(String),expect.any(Array));expect(f.api.persistRemove).not.toHaveBeenCalled();
 const actions=alert.mock.calls.at(-1)[2];expect(actions.find(a=>a.text==='キャンセル').style).toBe('cancel');await act(async()=>{await actions.find(a=>a.text==='削除する').onPress();});await waitFor(()=>expect(f.api.persistRemove).toHaveBeenCalledWith(todo));
});
test.each(['readOnly','none'])('保存直前の%s化でNativeへ書き込まない',async permission=>{
 const f=fixture(),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><EveryoneTodayCard now={now} designMode="minimal"/></>));await ready(view);fireEvent.press(view.getByText('共有TODOを追加'));fireEvent.changeText(view.getByLabelText('共有TODOのタイトル'),'送らない');
 f.api.snapshot.mockResolvedValue(ok({...f.snapshot,access:[{...access,permission}]}));fireEvent.press(view.getByText('共有TODOを保存'));
 await waitFor(()=>expect(f.api.snapshot.mock.calls.length).toBeGreaterThanOrEqual(3),{timeout:5000});
 if(permission==='none')await waitFor(()=>expect(view.queryByTestId('shared-item-editor')).toBeNull(),{timeout:5000});else await waitFor(()=>expect(view.getByText(/共有を確認できませんでした/)).toBeTruthy(),{timeout:5000});
 expect(f.api.persistTodo).not.toHaveBeenCalled();
});
test('編集中にリモート変更または削除済みなら上書きしない',async()=>{
 const f=fixture(),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><TaskScheduleCalendar {...props}/></>));await ready(view);fireEvent.press(view.getByLabelText('共有TODO：共有TODO'));fireEvent.press(view.getByText('共有データを編集する'));
 f.api.snapshot.mockResolvedValue(ok({...f.snapshot,records:f.snapshot.records.map(r=>r===todo?{...r,fields:{...r.fields,title:'他端末が更新'}}:r)}));fireEvent.press(view.getByText('共有TODOを保存'));
 await waitFor(()=>expect(view.getByText(/保存できませんでした。入力は残しています/)).toBeTruthy());expect(f.api.persistTodo).not.toHaveBeenCalled();
});
test('閲覧専用では追加/編集/削除を提供しない',async()=>{
 const f=fixture({access:[{...access,role:'participant',permission:'readOnly'}]}),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><EveryoneTodayCard now={now} designMode="minimal"/></>));await ready(view);expect(view.queryByText('共有予定を追加')).toBeNull();expect(view.queryByText('共有TODOを追加')).toBeNull();fireEvent.press(view.getByLabelText('共有TODO：共有TODO'));expect(view.queryByText('共有データを編集する')).toBeNull();expect(view.queryByText('共有データを削除する')).toBeNull();
});
test('登録先の初期値は個人で、共有の入力へ個人の値を自動コピーしない',()=>{
 const fs=require('fs'),path=require('path'),source=fs.readFileSync(path.join(__dirname,'../screens/TimelineScreen.tsx'),'utf8');
 expect(source).toContain('registrationTarget={!previewMode && !plan.id ? <SharingRegistrationTarget');expect(source).toContain('onDismiss={finishPlanDismiss}');expect(source).toContain("sharing.openCreate('event')");
});
test.each(['2028-02-29','2026-12-31'])('終日範囲は暦日のまま往復する：%s',date=>{
 const original=record('all-day','SharedEvent','peer',{allDay:1,startDate:date,endDateExclusive:shiftSharedDate(date,3)}),plan=sharedEventPlan(original),input=sharedEventInput(plan,'メモ',original);
 expect(input.startDate).toBe(date);expect(input.endDateExclusive).toBe(original.fields.endDateExclusive);expect(input.allDay).toBe(true);expect(input.startAt).toBeUndefined();
});
test('タイトルだけの編集では元の時刻精度/タイムゾーンを落とさない',()=>{
 const original={...event,fields:{...event.fields,startAt:event.fields.startAt+1234,endAt:event.fields.endAt+4321,timeZoneID:'America/New_York'}};
 const input=sharedEventInput({...sharedEventPlan(original),title:'新しい名前'},'変更メモ',original);expect(input).toMatchObject({startAt:original.fields.startAt,endAt:original.fields.endAt,timeZoneID:'America/New_York'});
});
test.each([['2026-02-30','12:00'],['2026-11-28','25:00'],['','12:00']])('不正なTODO期日を拒否：%s %s',(day,time)=>{expect(()=>sharedTodoInput('予定',day,time)).toThrow();});
test('終了日逆転・タイムゾーン・不正な日付は送信前に検証する',()=>{
 const plan={...sharedEventPlan(undefined,now),date:day,endDate:'2026-11-27',allDay:true};expect(()=>sharedEventInput(plan,'')).toThrow();expect(()=>shiftSharedDate('2026-02-30',1)).toThrow();
 expect(unchangedSharedItem(todo,{...todo,fields:{...todo.fields,isDeleted:1}})).toBe(false);expect(unchangedSharedItem(todo,todo)).toBe(true);
});
test('閲覧専用でも個人取り込みは可能で、共有Sheetのdismiss完了後に広告/取り込みへ渡す',async()=>{
 const f=fixture({access:[{...access,role:'participant',permission:'readOnly'}]}),onImport=jest.fn(async()=>{}),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><TaskScheduleCalendar {...props}/></>,'minimal',onImport));await ready(view);fireEvent.press(view.getByLabelText('共有予定：メンバー予定'));
 expect(view.queryByText('共有データを編集する')).toBeNull();expect(view.getByText(/予定名・日時・場所・メモを個人予定へ/)).toBeTruthy();fireEvent.press(view.getByText('自分の予定に取り込む'));expect(onImport).not.toHaveBeenCalled();expect(view.UNSAFE_getByType(Modal).props.visible).toBe(false);
 act(()=>view.UNSAFE_getByType(Modal).props.onDismiss());await waitFor(()=>expect(onImport).toHaveBeenCalledWith({record:event,group:root,userId:'me'}));expect(f.api.persistEvent).not.toHaveBeenCalled();
});
test('期日なし完了TODOも折りたたみ一覧から詳細と完了取消へ戻れる',async()=>{
 const complete={...noDate,fields:{...noDate.fields,done:1,completedBy:'me'}},f=fixture({records:[root,complete]}),view=render(tree(f,<><FamilySettingsCard designMode="minimal"/><EveryoneTodayCard now={now} designMode="minimal"/></>));await ready(view);
 expect(view.queryByText('✓ 期日なし共有TODO')).toBeNull();fireEvent.press(view.getByLabelText('完了した共有TODO'));fireEvent.press(view.getByLabelText('共有TODO：期日なし共有TODO'));expect(view.getByText('完了を取り消す')).toBeTruthy();fireEvent.press(view.getByText('完了を取り消す'));
 await waitFor(()=>expect(f.api.persistTodo).toHaveBeenCalledWith(root,{id:noDate.recordName,title:noDate.fields.title,done:false}));
});
