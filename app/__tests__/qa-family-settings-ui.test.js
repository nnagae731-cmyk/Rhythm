const React=require('react');
const {render,fireEvent,waitFor,act,cleanup}=require('@testing-library/react-native');
const {Alert,Modal}=require('react-native');
const {FamilySettingsCard}=require('../features/sharing/FamilySettingsCard');
const {familySettingsGroups,familySettingsSyncLabel,familySettingsMembers}=require('../features/sharing/familySettingsModel');
const {getChicThemePalette}=require('../theme');
const root={scope:'private',ownerName:'owner',zoneName:'family-zone',recordName:'group',type:'FamilyGroup',fields:{name:'実グループ',isDeleted:0}};
const access={group:root,role:'owner',permission:'readWrite',status:'accepted',verified:true,checkedAt:1};
const snap=(extra={})=>({userId:'me',records:[root],access:[access],pendingCount:0,syncStates:[],...extra});
const member=(extra={})=>({id:'me',role:'owner',status:'accepted',permission:'readWrite',displayName:'自分の名前',color:'#123456',...extra});
const ok=value=>({ok:true,value});
function service(snapshot=snap()){
 return {availability:jest.fn(async()=>ok({available:true,localItemCommitVersion:1,groupAdmissionVersion:1,groupMetadataVersion:1})),snapshot:jest.fn(async()=>ok(snapshot)),members:jest.fn(async()=>ok([member()])),subscribe:jest.fn(()=>({remove:jest.fn()})),
 createGroup:jest.fn(async()=>ok(root)),setProfile:jest.fn(async()=>ok(root)),setMemberProfile:jest.fn(async()=>ok(root)),presentInvite:jest.fn(async()=>ok(true)),leaveGroup:jest.fn(async()=>ok(true)),stopGroup:jest.fn(async()=>ok(true)),acceptURL:jest.fn(async()=>ok(true)),sync:jest.fn(async()=>ok(true))};
}
// availability -> snapshot -> members -> React commit can exceed the default
// 1s on the shared Windows runner; retain the same ready-state requirement.
async function open(api,props={}){const view=render(<FamilySettingsCard api={api} designMode="minimal" {...props}/>);fireEvent.press(view.getByLabelText('共有設定を開く'));await waitFor(()=>expect(view.queryByText('共有を確認しています…')).toBeNull(),{timeout:5000});if(view.queryByText('自分のプロフィール'))fireEvent.press(view.getByText('自分のプロフィール'));return view;}
afterEach(()=>{cleanup();jest.restoreAllMocks();});

test('共有設定の見出しを表示し、未展開ならNativeを呼ばない',()=>{const api=service();const view=render(<FamilySettingsCard api={api} designMode="minimal"/>);expect(view.getByText('共有設定')).toBeTruthy();expect(view.queryByText('共有')).toBeNull();expect(api.snapshot).not.toHaveBeenCalled();expect(api.availability).not.toHaveBeenCalled();expect(view.queryByText('実グループ')).toBeNull();});

test.each(['minimal','dark','chic','photo'])('ownerだけが参加済みreadOnlyメンバーの名前/色を代理保存できる：%s',async designMode=>{
 const api=service(),peer=member({id:'peer',role:'participant',permission:'readOnly',displayName:'検証B',color:'#F58B8B'});
 api.members.mockResolvedValue(ok([member(),peer,member({id:'pending',role:'participant',status:'pending',displayName:'招待中'})]));
 const view=await open(api,{designMode,chicPalette:getChicThemePalette('cool')});
 expect(view.queryByLabelText('招待中のプロフィールを変更')).toBeNull();fireEvent.press(view.getByLabelText('検証Bのプロフィールを変更'));
 fireEvent.changeText(view.getByLabelText('代理設定する表示名'),'Bの新しい名前');fireEvent.press(view.getByLabelText('代理設定：赤色'));fireEvent.press(view.getByText('メンバーのプロフィールを保存'));fireEvent.press(view.getByText('メンバーのプロフィールを保存'));
 await waitFor(()=>expect(api.setMemberProfile).toHaveBeenCalledWith(root,'peer','Bの新しい名前','#F58B8B'));
 expect(api.setMemberProfile).toHaveBeenCalledTimes(1);expect(api.setProfile).not.toHaveBeenCalled();expect(api.presentInvite).not.toHaveBeenCalled();
});
test.each(['readOnly','readWrite'])('参加者%sには他人のプロフィール代理設定UIを出さない',async permission=>{
 const api=service(snap({access:[{...access,role:'participant',permission}]}));api.members.mockResolvedValue(ok([member({role:'participant',permission}),member({id:'peer',role:'participant',displayName:'B'})]));
 const view=await open(api);expect(view.queryByLabelText('Bのプロフィールを変更')).toBeNull();expect(api.setMemberProfile).not.toHaveBeenCalled();
});
test.each(['owner-lost','member-left','account-changed'])('代理保存直前の%sでは古いUIからNativeへ書き込まない',async kind=>{
 const api=service();api.members.mockResolvedValue(ok([member(),member({id:'peer',role:'participant',displayName:'B'})]));const view=await open(api);fireEvent.press(view.getByLabelText('Bのプロフィールを変更'));
 fireEvent.changeText(view.getByLabelText('代理設定する表示名'),'保存してはいけない');
 await waitFor(()=>expect(view.getByRole('button',{name:'メンバーのプロフィールを保存'}).props.accessibilityState.disabled).toBe(false),{timeout:5000});
 if(kind==='member-left')api.members.mockResolvedValue(ok([member()]));
 else api.snapshot.mockResolvedValue(ok(snap(kind==='account-changed'?{userId:'other'}:{access:[{...access,role:'participant'}]})));
 fireEvent.press(view.getByText('メンバーのプロフィールを保存'));
 if(kind==='account-changed')await waitFor(()=>expect(view.queryByLabelText('代理設定する表示名')).toBeNull(),{timeout:5000});
 else await waitFor(()=>expect(view.getByText(/共有を確認できませんでした/)).toBeTruthy(),{timeout:5000});
 expect(api.setMemberProfile).not.toHaveBeenCalled();
},20000);
test('代理保存失敗では入力を保持し保存成功・権限変更と案内しない',async()=>{
 const api=service();api.members.mockResolvedValue(ok([member(),member({id:'peer',role:'participant',displayName:'B'})]));api.setMemberProfile.mockResolvedValue({ok:false,code:'failed'});const view=await open(api);fireEvent.press(view.getByLabelText('Bのプロフィールを変更'));
 fireEvent.changeText(view.getByLabelText('代理設定する表示名'),'残す下書き');fireEvent.press(view.getByText('メンバーのプロフィールを保存'));
 await waitFor(()=>expect(view.getByText(/共有を確認できませんでした/)).toBeTruthy());expect(view.getByLabelText('代理設定する表示名').props.value).toBe('残す下書き');expect(view.queryByText(/メンバーのプロフィール保存を受け付け/)).toBeNull();
});
test.each(['minimal','dark','chic'])('%sで実グループ/権限/メンバーを表示し、Sheetを閉じてから招待をNativeへ渡す',async designMode=>{
 const api=service();const view=await open(api,{designMode,chicPalette:getChicThemePalette('cool')});
 expect(view.getByText('実グループ')).toBeTruthy();expect(view.getByText('自分の名前（自分）')).toBeTruthy();expect(view.UNSAFE_getByType(Modal).props.visible).toBe(true);
 fireEvent.press(view.getByText('メンバーを招待・管理'));expect(api.presentInvite).not.toHaveBeenCalled();act(()=>view.UNSAFE_getByType(Modal).props.onDismiss());await waitFor(()=>expect(api.presentInvite).toHaveBeenCalledWith(root));
});
test('利用不可なら既存データを表示せず作成も呼ばない',async()=>{const api=service();api.availability.mockResolvedValue(ok({available:false}));const view=await open(api);expect(view.getByText(/この環境ではiCloud/)).toBeTruthy();expect(api.snapshot).not.toHaveBeenCalled();expect(api.createGroup).not.toHaveBeenCalled();expect(view.queryByText('グループを作成する')).toBeNull();});

test.each(['localItemCommitVersion','groupAdmissionVersion','groupMetadataVersion'].flatMap(field=>[undefined,2].map(value=>[field,value])))('最新Native契約の%s=%sでは更新案内に制限し、共有データを読書きしない',async(field,value)=>{
 const api=service();api.availability.mockResolvedValue(ok({available:true,localItemCommitVersion:1,groupAdmissionVersion:1,groupMetadataVersion:1,[field]:value}));
 const view=await open(api);expect(view.getByText(/共有機能には最新の開発ビルドが必要/)).toBeTruthy();
 expect(api.snapshot).not.toHaveBeenCalled();expect(api.createGroup).not.toHaveBeenCalled();expect(api.setProfile).not.toHaveBeenCalled();expect(view.queryByText('実グループ')).toBeNull();
});
test('未参加は名前/色/グループ名を明示して作成し二重タップを防ぐ',async()=>{
 const api=service(snap({records:[],access:[]}));const view=await open(api);
 fireEvent.changeText(view.getByLabelText('共有のグループ名'),'共有の予定');fireEvent.changeText(view.getByLabelText('共有の表示名'),'私');fireEvent.press(view.getByLabelText('緑色を選ぶ'));
 fireEvent.press(view.getByText('グループを作成する'));fireEvent.press(view.getByText('グループを作成する'));
 await waitFor(()=>expect(api.createGroup).toHaveBeenCalledWith('共有の予定','私','#7DCEA8',{ownerLimit:1}));expect(api.createGroup).toHaveBeenCalledTimes(1);
});
test('閲覧専用は自分のプロフィールを変更せず、管理もオーナーに限定する',async()=>{
 const api=service(snap({access:[{...access,role:'participant',permission:'readOnly'}]}));api.members.mockResolvedValue(ok([member({role:'participant',permission:'readOnly'})]));
 const view=await open(api);expect(view.getByText(/現在は閲覧専用/)).toBeTruthy();expect(view.queryByText('自分のプロフィールを保存')).toBeNull();expect(view.queryByText('メンバーを招待・管理')).toBeNull();expect(api.setProfile).not.toHaveBeenCalled();
});
test('自分の既存色を保って名前を更新する',async()=>{
 const api=service();const view=await open(api);await waitFor(()=>expect(require('react-native').StyleSheet.flatten(view.getByLabelText('現在のメンバーカラー').props.style).backgroundColor).toBe('#123456'));
 fireEvent.changeText(view.getByLabelText('共有の表示名'),'新しい名前');fireEvent.press(view.getByText('自分のプロフィールを保存'));
 await waitFor(()=>expect(api.setProfile).toHaveBeenCalledWith(root,'新しい名前','#123456'));
});
test.each([['owner','共有を停止する','共有を停止','stopGroup'],['participant','共有グループから退出する','退出する','leaveGroup']])('%sの停止/退出は確認を経て実APIだけを呼ぶ',async(role,label,confirm,method)=>{
 const api=service(snap({access:[{...access,role}]}));const alert=jest.spyOn(Alert,'alert').mockImplementation(()=>{});const view=await open(api);
 fireEvent.press(view.getByText(label));expect(api[method]).not.toHaveBeenCalled();const buttons=alert.mock.calls.at(-1)[2];buttons.find(b=>b.style==='cancel').onPress?.();expect(api[method]).not.toHaveBeenCalled();
 act(()=>buttons.find(b=>b.text===confirm).onPress());await waitFor(()=>expect(api[method]).toHaveBeenCalledWith(root));
});
test('新仕様：複数の実グループを一覧表示し、選択したグループだけを管理する',async()=>{
 const other={...root,zoneName:'other'};const api=service(snap({records:[root,other],access:[access,{...access,group:other}]}));const view=await open(api);expect(view.queryByText(/このバージョンは1グループ/)).toBeNull();expect(view.getAllByLabelText(/^グループ管理：実グループ/)).toHaveLength(2);expect(view.getByText('グループを作成')).toBeTruthy();expect(view.getByText('招待から参加')).toBeTruthy();expect(api.members).toHaveBeenCalledWith(root);expect(api.members).toHaveBeenCalledWith(other);expect(view.queryByText('共有を停止する')).toBeNull();fireEvent.press(view.getAllByLabelText(/^グループ管理：実グループ/)[1]);expect(view.getByText('共有を停止する')).toBeTruthy();
});
test('作成直前に別端末で参加済みになった場合は重複作成しない',async()=>{
 const api=service(snap({records:[],access:[]}));const view=await open(api);fireEvent.changeText(view.getByLabelText('共有のグループ名'),'予定');fireEvent.changeText(view.getByLabelText('共有の表示名'),'私');api.snapshot.mockResolvedValue(ok(snap()));
 fireEvent.press(view.getByText('グループを作成する'));await waitFor(()=>expect(view.getByText('実グループ')).toBeTruthy());expect(api.createGroup).not.toHaveBeenCalled();
});
test('招待中の参加者は参加済みにしない、名前不明を架空名で補わない',async()=>{
 const api=service();api.members.mockResolvedValue(ok([member(),member({id:null,status:'pending',displayName:null,color:null,role:'participant',permission:'readOnly'})]));const view=await open(api);expect(view.getByText('名前未設定')).toBeTruthy();expect(view.getByText('招待中 · 参加者 · 閲覧専用')).toBeTruthy();
});
test('保存失敗を成功表示にせず再読込後もエラーを残す',async()=>{
 const api=service();api.setProfile.mockResolvedValue({ok:false,code:'failed'});const view=await open(api);await waitFor(()=>expect(view.getByLabelText('共有の表示名').props.value).toBe('自分の名前'));fireEvent.press(view.getByText('自分のプロフィールを保存'));
 await waitFor(()=>expect(view.getByText(/共有を確認できませんでした/)).toBeTruthy());expect(view.queryByText(/プロフィールの保存を受け付け/)).toBeNull();
});
test('同期失敗や未送信を同期済みと表示しない',()=>{expect(familySettingsSyncLabel(snap({pendingCount:1}))).toBe('同期待ち');expect(familySettingsSyncLabel(snap({syncStates:[{state:'failed'}]}))).toBe('同期失敗');expect(familySettingsSyncLabel(snap())).toBe('同期済み');});
test.each(['left','revoked','stopped'])('%sのアクセスから実グループを表示しない',status=>{expect(familySettingsGroups(snap({access:[{...access,status}]}))).toEqual([]);});
test('verifiedなし・tombstone・プロフィール単独ではグループ扱いしない',()=>{expect(familySettingsGroups(snap({access:[{...access,verified:false}]}))).toEqual([]);expect(familySettingsGroups(snap({records:[{...root,fields:{...root.fields,isDeleted:1}}]}))).toEqual([]);expect(familySettingsGroups(snap({records:[{...root,type:'FamilyMember'}]}))).toEqual([]);});
test('色名の付いたボタンで色を選びNativeプロフィールへ保存する',async()=>{
 const api=service();const view=await open(api);await waitFor(()=>expect(view.getByLabelText('共有の表示名').props.value).toBe('自分の名前'));
 fireEvent.press(view.getByLabelText('緑色を選ぶ'));expect(view.getByLabelText('緑色を選ぶ').props.accessibilityState.checked).toBe(true);
 fireEvent.press(view.getByText('自分のプロフィールを保存'));await waitFor(()=>expect(api.setProfile).toHaveBeenCalledWith(root,'自分の名前','#7DCEA8'));
});
test('リンク受付だけでは参加済みを捏造しない',async()=>{
 const api=service(snap({records:[],access:[]}));const view=await open(api);fireEvent.changeText(view.getByLabelText('共有の招待リンク'),'https://www.icloud.com/share/abc');fireEvent.press(view.getByText('招待リンクから参加する'));
 await waitFor(()=>expect(api.acceptURL).toHaveBeenCalledWith('https://www.icloud.com/share/abc'));expect(view.queryByText('実グループ')).toBeNull();expect(view.queryByText('メンバーを招待・管理')).toBeNull();
});
test('再読込は入力中の名前や色を勝手に上書きしない',async()=>{
 const api=service();let emit;api.subscribe.mockImplementation(callback=>{emit=callback;return{remove:jest.fn()};});const view=await open(api);await waitFor(()=>expect(view.getByLabelText('共有の表示名').props.value).toBe('自分の名前'));
 fireEvent.changeText(view.getByLabelText('共有の表示名'),'入力途中');fireEvent.press(view.getByLabelText('緑色を選ぶ'));act(()=>emit());await waitFor(()=>expect(api.snapshot.mock.calls.length).toBeGreaterThan(1));
 expect(view.getByLabelText('共有の表示名').props.value).toBe('入力途中');expect(require('react-native').StyleSheet.flatten(view.getByLabelText('現在のメンバーカラー').props.style).backgroundColor).toBe('#7DCEA8');
});
test('閉じて再度開いた後に古い応答が来ても新しい表示を消さない',async()=>{
 const api=service();let resolveOld;api.snapshot.mockImplementationOnce(()=>new Promise(resolve=>{resolveOld=resolve;}));const view=render(<FamilySettingsCard api={api} designMode="minimal"/>);
 fireEvent.press(view.getByLabelText('共有設定を開く'));await waitFor(()=>expect(api.snapshot).toHaveBeenCalledTimes(1));fireEvent.press(view.getByLabelText('共有設定を閉じる'));fireEvent.press(view.getByLabelText('共有設定を開く'));
 await waitFor(()=>expect(view.getByText('実グループ')).toBeTruthy());await act(async()=>resolveOld(ok(snap({records:[],access:[]}))));expect(view.getByText('実グループ')).toBeTruthy();
});
test('操作直前にAccountが変わった場合は以前のプロフィールを送信しない',async()=>{
 const api=service();const view=await open(api);await waitFor(()=>expect(view.getByLabelText('共有の表示名').props.value).toBe('自分の名前'));api.snapshot.mockResolvedValue(ok(snap({userId:'different',records:[],access:[]})));
 fireEvent.press(view.getByText('自分のプロフィールを保存'));await waitFor(()=>expect(view.getByText('グループを作成する')).toBeTruthy());expect(api.setProfile).not.toHaveBeenCalled();expect(view.getByLabelText('共有の表示名').props.value).toBe('');
});
test('手動同期の失敗をキャッシュの同期済み表示で覆い隠さない',async()=>{
 const api=service();api.sync.mockResolvedValue({ok:false,code:'failed'});const view=await open(api);fireEvent.press(view.getByText('同期して再確認する'));
 await waitFor(()=>expect(view.getByTestId('sharing-sheet-status').props.children[0]).toBe('再確認が必要です'));expect(view.queryByText('同期済み')).toBeNull();
});
test.each(['minimal','dark'])('Mono %sは明るい色候補にしても文字はテーマ色、家族/コード/灰色候補は出さない',async designMode=>{
 const api=service();const view=await open(api,{designMode});const {Text,TextInput,StyleSheet}=require('react-native');
 expect(view.queryAllByText(/家族|色コード|#[0-9a-f]{6}/i)).toHaveLength(0);
 expect(view.UNSAFE_getAllByType(TextInput).some(node=>/^#[0-9a-f]{6}$/i.test(node.props.value||''))).toBe(false);
 expect(view.queryByLabelText('灰色を選ぶ')).toBeNull();expect(view.getByLabelText('赤色を選ぶ')).toBeTruthy();
 const label=view.getByLabelText('緑色を選ぶ').findByType(Text);
 expect(StyleSheet.flatten(label.props.style).color).toBe(require('../theme').getThemeTokens(designMode).colors.primaryText);
});

const ownProfile=(extra={})=>({...root,type:'FamilyMember',recordName:'member-me',fields:{userId:'me',displayName:'アプリの表示名',color:'#123456',isDeleted:0},...extra});
test('オーナー別名は表示だけ本人プロフィールへ対応させ、ID/権限は変更しない',()=>{
 const source=snap({records:[root,ownProfile()]}),original=member({id:'__defaultOwner__',displayName:null,color:null}),before=JSON.stringify([source,original]);
 const result=familySettingsMembers(source,root,[original]);
 expect(result[0]).toMatchObject({id:'__defaultOwner__',isSelf:true,displayName:'アプリの表示名',color:'#123456',role:'owner',permission:'readWrite'});
 expect(JSON.stringify([source,original])).toBe(before);
});
test('参加者側ではオーナーの別名を自分と推測しない',()=>{
 const shared={...root,scope:'shared'},source=snap({records:[shared,{...ownProfile(),scope:'shared'}],access:[{...access,group:shared,role:'participant'}]});
 const result=familySettingsMembers(source,shared,[member({id:'__defaultOwner__',displayName:null,color:null}),member({role:'participant'})]);
 expect(result[0].isSelf).toBe(false);expect(result[0].displayName).toBeNull();expect(result[1].isSelf).toBe(true);
});
test('招待中の行は本人・参加済みと推測しない',()=>{expect(familySettingsMembers(snap(),root,[member({id:null,status:'pending'})])[0].isSelf).toBe(false);});
test('失効したaccessから本人プロフィールを表示用に関連付けない',()=>{
 const source=snap({records:[root,ownProfile()],access:[{...access,status:'revoked',verified:false}]});
 const result=familySettingsMembers(source,root,[member({id:'__defaultOwner__',displayName:null})]);expect(result[0].isSelf).toBe(false);expect(result[0].displayName).toBeNull();
});
test('他のzone/ownerの同じuserIdのプロフィールを混ぜない',()=>{
 const source=snap({records:[root,ownProfile({zoneName:'other'}),ownProfile({ownerName:'other'})]});
 const result=familySettingsMembers(source,root,[member({id:'__defaultOwner__',displayName:null,color:null})]);expect(result[0].displayName).toBeNull();expect(result[0].color).toBeNull();
});
test('複数オーナー等の不整合な一覧で別名の本人推測をしない',()=>{
 const result=familySettingsMembers(snap({records:[root,ownProfile()]}),root,[member({id:'alias-a',displayName:null}),member({id:'alias-b',displayName:null})]);expect(result.every(m=>!m.isSelf&&m.displayName===null)).toBe(true);
});
test('実機相当の別名でも本人名/色を表示し、選び直さなければ保存値を保つ',async()=>{
 const api=service(snap({records:[root,ownProfile()]}));api.members.mockResolvedValue(ok([member({id:'__defaultOwner__',displayName:null,color:null})]));
 const view=await open(api);await waitFor(()=>expect(view.getByText('アプリの表示名（自分）')).toBeTruthy());
 expect(view.getByLabelText('共有の表示名').props.value).toBe('アプリの表示名');
 expect(require('react-native').StyleSheet.flatten(view.getByLabelText('現在のメンバーカラー').props.style).backgroundColor).toBe('#123456');
 fireEvent.press(view.getByText('自分のプロフィールを保存'));await waitFor(()=>expect(api.setProfile).toHaveBeenCalledWith(root,'アプリの表示名','#123456'));
});
test('本人プロフィールが遅れて取得できた場合は未編集の入力だけを初期化する',async()=>{
 const api=service(snap({records:[root]}));api.members.mockResolvedValue(ok([member({id:'__defaultOwner__',displayName:null,color:null})]));let emit;api.subscribe.mockImplementation(callback=>{emit=callback;return{remove:jest.fn()};});
 const view=await open(api);expect(view.getByLabelText('共有の表示名').props.value).toBe('');
 api.snapshot.mockResolvedValue(ok(snap({records:[root,ownProfile()]})));act(()=>emit());
 await waitFor(()=>expect(view.getByLabelText('共有の表示名').props.value).toBe('アプリの表示名'));
 fireEvent.changeText(view.getByLabelText('共有の表示名'),'入力を保持');fireEvent.press(view.getByLabelText('赤色を選ぶ'));act(()=>emit());
 await waitFor(()=>expect(api.snapshot.mock.calls.length).toBeGreaterThan(2));expect(view.getByLabelText('共有の表示名').props.value).toBe('入力を保持');
 expect(require('react-native').StyleSheet.flatten(view.getByLabelText('現在のメンバーカラー').props.style).backgroundColor).toBe('#F58B8B');
});
