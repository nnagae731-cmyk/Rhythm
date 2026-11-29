const React=require('react');
const {render,fireEvent,act,waitFor,cleanup,within}=require('@testing-library/react-native');
const {Text,Pressable,StyleSheet}=require('react-native');
const {FamilySharingProvider,useSharedUI}=require('../features/sharing/FamilySettingsCard');
const {SharedTodoSection}=require('../features/sharing/SharingViews');
const {recordKey}=require('../features/sharing/records');
const {getChicThemePalette}=require('../theme');
const now=new Date(2026,10,29,12),ok=value=>({ok:true,value});
const root=id=>({scope:'shared',zoneName:'group-'+id,ownerName:'owner-'+id,recordName:'group',type:'FamilyGroup',fields:{name:id,creatorId:'not-authority',createdAt:1,updatedAt:1,mutationId:'root',isDeleted:0}});
const a=root('A'),b=root('B');
const todo=(group,id)=>({...group,recordName:id,type:'SharedTodo',fields:{title:id,creatorId:'peer',done:0,updatedAt:1,mutationId:id+'-1',isDeleted:0}});
const first=todo(a,'1つ目'),second=todo(b,'2つ目');
const access=(group,permission='readWrite')=>({group,role:'participant',permission,status:'accepted',verified:true,checkedAt:1});
const deferred=()=>{let resolve;const promise=new Promise(done=>{resolve=done;});return{promise,resolve};};
function fixture(fast=true){
 let snapshot={userId:'me',records:[a,b,first,second],access:[access(a),access(b)],syncStates:[],pendingCount:0};
 function commit(request,change={}){
  const old=snapshot.records.find(r=>recordKey(r)===recordKey(request.original));
  const next={...old,fields:{...old.fields,...request.input,done:request.input.done?1:0,mutationId:old.fields.mutationId+'n'}};
  snapshot={...snapshot,records:snapshot.records.map(r=>recordKey(r)===recordKey(next)?next:r),pendingCount:1,syncStates:[{record:next,state:'pending'}],...change};return ok({record:next,snapshot});
 }
 const api={availability:jest.fn(async()=>ok({available:true,...(fast?{localItemCommitVersion:1}:{})})),snapshot:jest.fn(async()=>ok(snapshot)),members:jest.fn(async()=>ok([])),subscribe:jest.fn(()=>({remove(){}})),commitItem:jest.fn(async r=>commit(r)),saveTodo:jest.fn(async(group,input)=>ok(commit({original:snapshot.records.find(r=>r.recordName===input.id),input}).value.record)),saveEvent:jest.fn(),removeRecord:jest.fn()};
 return{api,commit,get snapshot(){return snapshot;},set(next){snapshot={...snapshot,...next};}};
}
function Probe(){const sharing=useSharedUI();return <><Text testID="state">{JSON.stringify(sharing.snapshot)}</Text><Text testID="status">{sharing.status}</Text><Pressable accessibilityLabel="同じ項目を直接2回要求" onPress={()=>{void sharing.toggleTodo(first);void sharing.toggleTodo(first);}}><Text>重複</Text></Pressable></>;}
async function open(f,extra={}){const view=render(<FamilySharingProvider api={f.api} designMode="minimal"><Probe/><SharedTodoSection now={now} mode="now" designMode="minimal" {...extra}/></FamilySharingProvider>);await waitFor(()=>expect(JSON.parse(view.getByTestId('state').props.children).userId).toBe('me'));await act(async()=>{});return view;}
afterEach(()=>{cleanup();jest.restoreAllMocks();});
test.each(['minimal','dark','chic','photo'])('チェックはカード内の56×76以上の独立した押下領域。詳細を誤タップしない %s',async designMode=>{
 const f=fixture(),v=await open(f,{designMode,chicPalette:getChicThemePalette('pink')});
 const checkbox=v.getByLabelText('共有ToDoの完了：1つ目'),style=StyleSheet.flatten(checkbox.props.style);expect(style.width).toBe(56);expect(style.minHeight).toBeGreaterThanOrEqual(76);
 expect(within(v.getByLabelText('共有TODO：A：1つ目')).queryByRole('checkbox')).toBeNull();
 expect(v.getAllByTestId('shared-todo-row')).toHaveLength(2);
});
test('保存の応答前から押下反応を表示するが、実完了件数や同期済みを先取りしない',async()=>{
 const f=fixture(),disk=deferred(),v=await open(f);f.api.commitItem.mockReturnValue(disk.promise);
 fireEvent.press(v.getByLabelText('共有ToDoの完了：1つ目'));
 expect(v.getByLabelText('共有ToDoの完了：1つ目').props.accessibilityState).toMatchObject({checked:true,busy:true,disabled:true});expect(v.getByText('保存中…')).toBeTruthy();
 expect(v.getByText('未完了 2件 · 個人の達成数には含みません')).toBeTruthy();expect(v.queryByText(/完了した共有ToDo/)).toBeNull();
 expect(v.getByLabelText('共有ToDoの完了：2つ目').props.accessibilityState.disabled).toBe(false);
 await waitFor(()=>expect(f.api.commitItem).toHaveBeenCalledTimes(1));expect(v.getByTestId('status').props.children).toBe('同期中');
 await act(async()=>{disk.resolve(f.commit(f.api.commitItem.mock.calls[0][0]));});
 await waitFor(()=>expect(v.getByText('未完了 1件 · 個人の達成数には含みません')).toBeTruthy());expect(v.getByTestId('status').props.children).toBe('未送信');
});
test('同じ項目の連打は二重送信せず、別グループの項目はそのまま順番に保存する',async()=>{
 const f=fixture(),disk=deferred(),v=await open(f);f.api.commitItem.mockReturnValueOnce(disk.promise);
 fireEvent.press(v.getByLabelText('共有ToDoの完了：1つ目'));fireEvent.press(v.getByLabelText('共有ToDoの完了：1つ目'));fireEvent.press(v.getByLabelText('共有ToDoの完了：2つ目'));
 await waitFor(()=>expect(f.api.commitItem).toHaveBeenCalledTimes(1));expect(v.getAllByText('保存中…')).toHaveLength(2);
 await act(async()=>{disk.resolve(f.commit(f.api.commitItem.mock.calls[0][0]));});await waitFor(()=>expect(f.api.commitItem).toHaveBeenCalledTimes(2));
 expect(f.api.commitItem.mock.calls.map(c=>c[0].group.zoneName)).toEqual([a.zoneName,b.zoneName]);expect(f.api.commitItem.mock.calls.every(c=>c[0].input.done)).toBe(true);
});
test('UIを経由しない同一項目の二重要求もProviderで拒否する',async()=>{
 const f=fixture(),disk=deferred(),v=await open(f);f.api.commitItem.mockReturnValue(disk.promise);fireEvent.press(v.getByLabelText('同じ項目を直接2回要求'));await waitFor(()=>expect(f.api.commitItem).toHaveBeenCalledTimes(1));
 await act(async()=>{disk.resolve(f.commit(f.api.commitItem.mock.calls[0][0]));});expect(f.api.commitItem).toHaveBeenCalledTimes(1);
});
test('保存失敗はチェックを戻し、後続キューを勝手に送らず再確認を案内する',async()=>{
 const f=fixture(),disk=deferred(),v=await open(f);f.api.commitItem.mockReturnValueOnce(disk.promise);
 fireEvent.press(v.getByLabelText('共有ToDoの完了：1つ目'));fireEvent.press(v.getByLabelText('共有ToDoの完了：2つ目'));await waitFor(()=>expect(f.api.commitItem).toHaveBeenCalledTimes(1));
 await act(async()=>{disk.resolve({ok:false,code:'failed'});});await waitFor(()=>expect(v.getByLabelText('共有ToDoの完了：1つ目').props.accessibilityState.busy).toBe(false));
 expect(v.getByLabelText('共有ToDoの完了：1つ目').props.accessibilityState.checked).toBe(false);expect(f.api.commitItem).toHaveBeenCalledTimes(1);expect(v.getByLabelText('共有ToDoの保存状態を再確認する')).toBeTruthy();
});
test('キュー待ち中に対象グループの権限がROになれば送信しない',async()=>{
 const f=fixture(),disk=deferred(),v=await open(f);f.api.commitItem.mockReturnValueOnce(disk.promise);
 fireEvent.press(v.getByLabelText('共有ToDoの完了：1つ目'));fireEvent.press(v.getByLabelText('共有ToDoの完了：2つ目'));await waitFor(()=>expect(f.api.commitItem).toHaveBeenCalledTimes(1));
 await act(async()=>{disk.resolve(f.commit(f.api.commitItem.mock.calls[0][0],{access:[access(a),access(b,'readOnly')]}));});
 await waitFor(()=>expect(v.getByLabelText('共有ToDoの完了：2つ目').props.accessibilityState.busy).toBe(false));expect(f.api.commitItem).toHaveBeenCalledTimes(1);expect(v.getByLabelText('共有ToDoの完了：2つ目').props.accessibilityState.disabled).toBe(true);
});
test('他メンバーが先に完了した場合、待機中の完了要求を取消へ反転しない',async()=>{
 const f=fixture(),disk=deferred(),v=await open(f);f.api.commitItem.mockReturnValueOnce(disk.promise);
 fireEvent.press(v.getByLabelText('共有ToDoの完了：1つ目'));fireEvent.press(v.getByLabelText('共有ToDoの完了：2つ目'));await waitFor(()=>expect(f.api.commitItem).toHaveBeenCalledTimes(1));
 const peer={...second,fields:{...second.fields,done:1,mutationId:'peer-done'}};f.set({records:f.snapshot.records.map(r=>r.recordName===second.recordName?peer:r)});
 await act(async()=>{disk.resolve(f.commit(f.api.commitItem.mock.calls[0][0]));});await waitFor(()=>expect(v.getByText(/完了した共有ToDo（2件）/)).toBeTruthy());expect(f.api.commitItem).toHaveBeenCalledTimes(1);expect(f.snapshot.records.find(r=>r.recordName===second.recordName).fields.done).toBe(1);
});
test('離脱/アンマウント後は保留した別項目を送らない',async()=>{
 const f=fixture(),disk=deferred(),v=await open(f);f.api.commitItem.mockReturnValueOnce(disk.promise);
 fireEvent.press(v.getByLabelText('共有ToDoの完了：1つ目'));fireEvent.press(v.getByLabelText('共有ToDoの完了：2つ目'));await waitFor(()=>expect(f.api.commitItem).toHaveBeenCalledTimes(1));v.unmount();
 await act(async()=>{disk.resolve(f.commit(f.api.commitItem.mock.calls[0][0]));});expect(f.api.commitItem).toHaveBeenCalledTimes(1);
});
test('保存後の遅い全体refreshを待たず次の項目をローカル永続化できる',async()=>{
 const f=fixture(),v=await open(f),network=deferred();f.api.snapshot.mockReturnValue(network.promise);
 fireEvent.press(v.getByLabelText('共有ToDoの完了：1つ目'));fireEvent.press(v.getByLabelText('共有ToDoの完了：2つ目'));await waitFor(()=>expect(f.api.commitItem).toHaveBeenCalledTimes(2));expect(v.getByText(/完了した共有ToDo（2件）/)).toBeTruthy();
});
test('完了取消も同じ大きなチェックから同じグループにのみ保存する',async()=>{
 const f=fixture();f.set({records:[a,b,{...first,fields:{...first.fields,done:1}},second]});const v=await open(f);fireEvent.press(v.getByText(/完了した共有ToDo（1件）/));fireEvent.press(v.getByLabelText('共有ToDoの完了：1つ目'));
 await waitFor(()=>expect(f.api.commitItem).toHaveBeenCalledTimes(1));expect(f.api.commitItem.mock.calls[0][0]).toMatchObject({group:a,input:{id:first.recordName,done:false}});expect(f.snapshot.records.find(r=>r.recordName===second.recordName).fields.done).toBe(0);
});
test('アカウントが変わった応答を採用せず、旧アカウントの後続要求も送らない',async()=>{
 const f=fixture(),disk=deferred(),v=await open(f);f.api.commitItem.mockReturnValueOnce(disk.promise);
 fireEvent.press(v.getByLabelText('共有ToDoの完了：1つ目'));fireEvent.press(v.getByLabelText('共有ToDoの完了：2つ目'));await waitFor(()=>expect(f.api.commitItem).toHaveBeenCalledTimes(1));
 f.set({userId:'other',records:[],access:[]});await act(async()=>{disk.resolve(ok({record:first,snapshot:f.snapshot}));});
 await waitFor(()=>expect(JSON.parse(v.getByTestId('state').props.children).userId).toBe('other'));expect(f.api.commitItem).toHaveBeenCalledTimes(1);expect(v.queryByText('1つ目')).toBeNull();
});
test('旧Native経路も権限snapshotと保存を待ち、反映待ちを完了件数へ先取りしない',async()=>{
 const f=fixture(false),v=await open(f),save=deferred(),network=deferred();f.api.saveTodo.mockReturnValue(save.promise);
 f.api.snapshot.mockResolvedValueOnce(ok(f.snapshot)).mockReturnValue(network.promise);
 fireEvent.press(v.getByLabelText('共有ToDoの完了：1つ目'));await waitFor(()=>expect(f.api.saveTodo).toHaveBeenCalledTimes(1));expect(f.api.commitItem).not.toHaveBeenCalled();
 expect(v.getByText('保存中…')).toBeTruthy();await act(async()=>{save.resolve(ok(first));});
 await waitFor(()=>expect(v.getByText('反映を確認中…')).toBeTruthy());expect(v.getByText('未完了 2件 · 個人の達成数には含みません')).toBeTruthy();
 const result=f.commit({original:first,input:{id:first.recordName,done:true}});await act(async()=>{network.resolve(ok(result.value.snapshot));});
 await waitFor(()=>expect(v.getByText('未完了 1件 · 個人の達成数には含みません')).toBeTruthy());expect(v.queryByText('反映を確認中…')).toBeNull();
});
