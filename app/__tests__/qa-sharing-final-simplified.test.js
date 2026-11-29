jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const React=require('react');
const {render,fireEvent,cleanup}=require('@testing-library/react-native');
const fs=require('fs'),path=require('path');
const {SharedItemEditor}=require('../features/sharing/SharedItemEditor');
const {DeparturePlanForm}=require('../components/DeparturePlanForm');
const {TaskScheduleCalendar}=require('../components/ScheduleCalendar');
const {PlanLocationActions}=require('../screens/TimelineScreen');
const {getChicThemePalette}=require('../theme');
const {sharedEventToPersonalPlan}=require('../features/sharing/sharedEventImport');
const {sharedEventInput}=require('../features/sharing/sharedItemDraft');
const {normalizeDeparturePlanForSave}=require('../features/departure/departurePlanMode');
const {saveRhythmState,loadRhythmState,readCommittedRhythmStateBody,adoptRemoteRhythmState}=require('../storage/rhythmStorage');
const storage=require('@react-native-async-storage/async-storage');
const {createFamilyDebugTools}=require('../features/sharing/familyDebug');
const {canUseFamily}=require('../features/sharing/records');
const {parseSharedEventLink,encodeSharedEventLink}=require('../features/shared/sharedUtils');
const root={scope:'shared',ownerName:'owner',zoneName:'rhythm-family-qa',recordName:'group'};
const source={...root,recordName:'event',type:'SharedEvent',fields:{title:'共有の予定',allDay:1,startDate:'2026-11-29',endDateExclusive:'2026-11-30',isDeleted:0,note:'共有のメモ\n2行目'}};
beforeEach(async()=>{await storage.clear();});
afterEach(()=>{cleanup();jest.restoreAllMocks();});

test.each(['minimal','dark','chic','photo'])('個人メモを閲覧・編集でき共有フォームへ二重追加しない：%s',designMode=>{
 const view=render(<SharedItemEditor kind="event" designMode={designMode} chicPalette={getChicThemePalette('cool')} onSave={jest.fn()} onCancel={jest.fn()}/>);
 expect(view.queryByLabelText('個人予定のメモ')).toBeNull();
 const props=view.UNSAFE_getByType(DeparturePlanForm).props;view.unmount();const onChange=jest.fn();
 const personal=render(<DeparturePlanForm {...props} sharedOnly={false} plan={{...props.plan,title:'個人予定',note:'自分だけのメモ'}} onChange={onChange}/>);
 expect(personal.queryByLabelText('個人予定のメモ')).toBeNull();fireEvent.press(personal.getByLabelText('予定のメモを開く'));
 expect(personal.getByLabelText('個人予定のメモ').props.value).toBe('自分だけのメモ');
 expect(personal.getByLabelText('個人予定のメモ').props.maxLength).toBe(10000);
 fireEvent.changeText(personal.getByLabelText('個人予定のメモ'),'編集後\n2行目');expect(onChange).toHaveBeenCalledWith(expect.objectContaining({note:'編集後\n2行目'}));
});
test('メモなしの旧データと任意メモを既存保存/復元/KVS採用経路で保持する',async()=>{
 const legacy=sharedEventToPersonalPlan({...source,fields:{...source.fields,note:undefined}});expect(legacy.note).toBeUndefined();
 const copy=normalizeDeparturePlanForSave(sharedEventToPersonalPlan(source));await saveRhythmState({departurePlans:[legacy,copy]});
 expect((await loadRhythmState()).departurePlans[1].note).toBe(source.fields.note);
 const previous=await readCommittedRhythmStateBody();const remote=JSON.stringify({departurePlans:[{...copy,note:'別の自分の端末のメモ'}]});
 expect(await adoptRemoteRhythmState(previous,remote,()=>true)).toBe('adopted');expect((await loadRhythmState()).departurePlans[0].note).toBe('別の自分の端末のメモ');
 expect(source.fields.note).toBe('共有のメモ\n2行目');
});
test.each(['minimal','dark','chic','photo'])('個人予定の選択日詳細にメモを表示し従来の編集へ渡す：%s',designMode=>{
 const copy=sharedEventToPersonalPlan(source),onEditPlan=jest.fn();
 const view=render(<TaskScheduleCalendar tasks={[]} plans={[copy]} externalEvents={[]} now={new Date(2026,10,29,12)} designMode={designMode} chicPattern="plain" chicPalette={getChicThemePalette('cool')} planTier="free" calendarMarks={{}} onSetCalendarMark={jest.fn()} onPremium={jest.fn()} onEditTask={jest.fn()} onDeleteTask={jest.fn()} onEditPlan={onEditPlan} onDeletePlan={jest.fn()} onOpenMap={jest.fn()} behaviorEvents={[]} departureCheckIns={[]} departurePreparationStatuses={{}}/>);
 fireEvent.press(view.getByText(source.fields.note));expect(onEditPlan).toHaveBeenCalledWith(expect.objectContaining({id:copy.id,note:source.fields.note}));
});
test.each([42,'x'.repeat(10001)])('不正な取り込みメモを黙って欠落させず拒否する',note=>{expect(()=>sharedEventToPersonalPlan({...source,fields:{...source.fields,note}})).toThrow('メモ');});
test('共有入力のallowlistへ個人のメモ/通知/住所/IDを自動混入させない',()=>{
 const privatePlan={...sharedEventToPersonalPlan(source),note:'PRIVATE_NOTE',homeAddress:'PRIVATE_HOME',notificationId:'PRIVATE_NOTIFY',taskId:'PRIVATE_TASK'};
 const payload=sharedEventInput(privatePlan,'明示入力した共有メモ');
 expect(payload.note).toBe('明示入力した共有メモ');expect(JSON.stringify(payload)).not.toMatch(/PRIVATE_|shared-import:/);
 expect(Object.keys(payload).sort()).toEqual(['allDay','endDateExclusive','location','note','startDate','title']);
});
test.each(['minimal','dark','chic','photo'])('Premiumでも個人予定の旧共有ボタンはなく地図操作を維持：%s',designMode=>{
 const map=jest.fn();const view=render(<PlanLocationActions plan={{destination:'目的地'}} designMode={designMode} styles={{}} onOpenMap={map}/>);
 expect(view.queryByText('共有')).toBeNull();expect(view.queryByText('共有リンク')).toBeNull();fireEvent.press(view.getByText('地図'));expect(map).toHaveBeenCalledTimes(1);
});
test('旧リンクはtoken/埋込payloadの読取り互換を残すがAppに生成/再送処理はない',()=>{
 const token=encodeSharedEventLink('old-token');expect(parseSharedEventLink(token).shareToken).toBe('old-token');
 const parsed=parseSharedEventLink(token+'?payload='+encodeURIComponent(JSON.stringify({shareToken:'old-token',title:'配布済みの予定',date:'2026-11-29',arrival:'10:00'})));
 expect(parsed.packet.title).toBe('配布済みの予定');
 const app=fs.readFileSync(path.join(__dirname,'../App.tsx'),'utf8');
 expect(app).not.toMatch(/createSharedEventPacket|createSharedEventToken|encodeSharedEventLink|Share\.share/);
 expect(app).toContain('parseSharedEventLink');expect(app).toContain('旧リンクの再共有は終了しました');
 const legacyScreen=fs.readFileSync(path.join(__dirname,'../SharedEventScreen.tsx'),'utf8');expect(legacyScreen).not.toMatch(/onPress=\{\(\) => onShareCurrentEvent/);
});
test('Native権限はcreatorIdではなく実CKShare/非公開/roleを検証する（ソース契約、実通信ではない）',()=>{
 const native=fs.readFileSync(path.join(__dirname,'../modules/rhythm-family/ios/FamilyStore.swift'),'utf8');
 expect(native).not.toMatch(/\["creatorId"\].*(?:==|!=)/);expect(native).toContain('share.publicPermission == .none');
 expect(native).toContain('participant.role == (address.scope == "private" ? .owner : .privateUser)');
 expect(native).toContain('metadata.participantRole == .privateUser');expect(native).toContain('try ownerGroup(a)');
 expect(native).toContain('if code == .networkUnavailable || code == .networkFailure');
 expect(native).toContain('scope: address.scope); throw error');expect(native).toContain('Refetch server values, not unauthorized optimistic edits');
 const module=fs.readFileSync(path.join(__dirname,'../modules/rhythm-family/ios/RhythmFamilyModule.swift'),'utf8');expect(module).toContain('invitation(address, managing: true)');
 const invite=native.slice(native.indexOf('  func invitation'),native.indexOf('  private func members'));expect(invite).not.toContain('CKShare(rootRecord:');expect(invite).not.toContain('modifyRecords(saving:');
});
test.each([{verified:'yes'},{permission:'unknown'},{role:'administrator'}])('不明な権限情報でUIの閲覧・編集を許可しない：%j',patch=>{
 const access={group:root,verified:true,status:'accepted',role:'participant',permission:'readWrite',...patch};
 expect(canUseFamily(access,Date.now())).toBe(false);expect(canUseFamily(access,Date.now(),true)).toBe(false);
});
test('破壊的ACL probeはQA専用確認を要求し、JS/Nativeでproduction経路から隔離する',async()=>{
 const adapter={perform:jest.fn(async()=>JSON.stringify({serverRejected:true,cloudKitErrorCode:10,unexpectedWrite:false}))};
 const api=createFamilyDebugTools(adapter,true);expect(()=>api.probeShareAuthority(root,'stopGroup','実グループ')).toThrow();expect(adapter.perform).not.toHaveBeenCalled();
 await api.probeShareAuthority(root,'elevateSelf','QA_SECURITY_only');expect(adapter.perform).toHaveBeenCalledWith('debugProbeShareAuthority',JSON.stringify({group:root,kind:'elevateSelf',confirmation:'QA_SECURITY_only'}));
 const disabled=createFamilyDebugTools(adapter,false);adapter.perform.mockClear();expect((await disabled.probeShareAuthority(root,'stopGroup','QA_SECURITY_only')).code).toBe('unavailable');expect(adapter.perform).not.toHaveBeenCalled();
 const native=fs.readFileSync(path.join(__dirname,'../modules/rhythm-family/ios/FamilyStore.swift'),'utf8');
 const probe=native.slice(native.indexOf('  private func probeShareAuthority'),native.indexOf('\n#endif',native.indexOf('  private func probeShareAuthority')));
 expect(native).toMatch(/#if DEBUG[\s\S]*private func probeShareAuthority/);expect(probe).toContain('confirmation == name');expect(probe).toContain('name.hasPrefix("QA_SECURITY_")');expect(probe).not.toMatch(/try put\(|enqueue\(/);
 expect(probe).toContain('specific?.code == .permissionFailure');expect(probe).toContain('"requiresOwnerRecovery": true');
});
test('未招待の参加否定probeもQA限定で、通信失敗やローカル拒否を合格扱いしない',async()=>{
 const adapter={perform:jest.fn(async()=>JSON.stringify({serverRejected:false,cloudKitErrorCode:4,unexpectedWrite:false}))};
 const api=createFamilyDebugTools(adapter,true);expect(()=>api.probeUninvitedAcceptance('https://www.icloud.com/share/qa','実グループ')).toThrow();
 const result=await api.probeUninvitedAcceptance('https://www.icloud.com/share/qa','QA_SECURITY_uninvited');expect(result.value.serverRejected).toBe(false);
 expect(adapter.perform).toHaveBeenCalledWith('debugProbeUninvitedAcceptance',JSON.stringify({url:'https://www.icloud.com/share/qa',confirmation:'QA_SECURITY_uninvited'}));
 const native=fs.readFileSync(path.join(__dirname,'../modules/rhythm-family/ios/FamilyStore.swift'),'utf8');
 const probe=native.slice(native.indexOf('  private func probeUninvitedAcceptance'),native.indexOf('  private func probeShareAuthority'));
 expect(probe).toContain('metadata.share[CKShare.SystemFieldKey.title] as? String == confirmation');expect(probe).toContain('metadata.participantStatus != .pending');expect(probe).toContain('container.accept(metadata)');expect(probe).toContain('code == .permissionFailure');expect(probe).not.toMatch(/enqueue\(|try put\(/);
});
