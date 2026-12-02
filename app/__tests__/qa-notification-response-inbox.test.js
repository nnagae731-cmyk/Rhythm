jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const storage=require('@react-native-async-storage/async-storage');
const {createNotificationResponseInbox,RESPONSE_INBOX_KEY,notificationResponseKey}=require('../features/notifications/notificationResponseInbox');
const response=(id='one',action='DONE')=>({actionIdentifier:action,notification:{date:Date.now(),request:{identifier:id,content:{data:{taskId:'task'}}}}});
const read=async()=>JSON.parse(await storage.getItem(RESPONSE_INBOX_KEY));
let instances=[];
function inbox(extra={}){const options={ready:()=>true,process:jest.fn(async()=>{}),onError:jest.fn(),...extra};const value=createNotificationResponseInbox(options);instances.push(value);return{...value,options};}
beforeEach(async()=>{await storage.clear();});
afterEach(()=>{instances.forEach(i=>i.stop());instances=[];jest.restoreAllMocks();});

test('live/cacheの同時回収と再起動後の同一回答を一度だけ処理する',async()=>{
 const r=response(),a=inbox();await Promise.all([a.receive(r),a.receive(r)]);expect(a.options.process).toHaveBeenCalledTimes(1);
 const b=inbox();await b.receive(r);expect(b.options.process).not.toHaveBeenCalled();expect(Object.keys((await read()).completed)).toHaveLength(1);
});
test('hydration前は永続的に保留し、準備完了後のretryだけで処理する',async()=>{
 let ready=false;const a=inbox({ready:()=>ready}),r=response();await a.receive(r);expect(a.options.process).not.toHaveBeenCalled();expect((await read()).pending[notificationResponseKey(r)]).toBeTruthy();ready=true;await a.retry();expect(a.options.process).toHaveBeenCalledTimes(1);
});
test('処理失敗では消費せず、同じreceivedAtで再試行する',async()=>{
 const process=jest.fn().mockRejectedValueOnce(Error('save failed')).mockResolvedValue(undefined),a=inbox({process}),r=response();await a.receive(r);const at=(await read()).pending[notificationResponseKey(r)].receivedAt;
 expect(Object.keys((await read()).completed)).toHaveLength(0);await a.retry();expect(process).toHaveBeenLastCalledWith(r,at);expect(Object.keys((await read()).pending)).toHaveLength(0);
});
test('処理前に終了しても次回起動で保留回答を復元する',async()=>{
 const r=response(),a=inbox({ready:()=>false});await a.receive(r);a.stop();const b=inbox();await b.retry();expect(b.options.process).toHaveBeenCalledWith(r,expect.any(Number));
});
test('処理後の消費保存が失敗しても回答を失わず同一intentを再試行する',async()=>{
 const original=storage.setItem.getMockImplementation();let fail=true;
 jest.spyOn(storage,'setItem').mockImplementation((key,body)=>key===RESPONSE_INBOX_KEY&&Object.keys(JSON.parse(body).completed).length&&fail?(fail=false,Promise.reject(Error('receipt failed'))):original(key,body));
 const a=inbox(),r=response();await a.receive(r);expect((await read()).pending[notificationResponseKey(r)]).toBeTruthy();await a.retry();expect(a.options.process).toHaveBeenCalledTimes(2);expect(a.options.process.mock.calls[0][1]).toBe(a.options.process.mock.calls[1][1]);
});
test('inbox書込失敗では操作せず、入力をメモリに保持して再試行する',async()=>{
 const original=storage.setItem.getMockImplementation();jest.spyOn(storage,'setItem').mockRejectedValueOnce(Error('disk')).mockImplementation(original);
 const a=inbox();await a.receive(response());expect(a.options.process).not.toHaveBeenCalled();await a.retry();expect(a.options.process).toHaveBeenCalledTimes(1);
});
test('古い通知キャッシュは再実行せず、別action/dateは別の回答として扱う',async()=>{
 const a=inbox(),old=response();old.notification.date-=8*86400000;await a.receive(old);expect(a.options.process).not.toHaveBeenCalled();await a.receive(response('one','SNOOZE'));await a.receive(response('one','LATER'));expect(a.options.process).toHaveBeenCalledTimes(2);
});
test('inbox保存待ち中に到着した別回答も取りこぼさない',async()=>{
 const original=storage.setItem.getMockImplementation();let release,started;const begun=new Promise(r=>started=r),gate=new Promise(r=>release=r);
 jest.spyOn(storage,'setItem').mockImplementationOnce(async(...args)=>{started();await gate;return original(...args);});
 const a=inbox(),first=a.receive(response('first'));await begun;const second=a.receive(response('second'));release();await Promise.all([first,second]);expect(a.options.process).toHaveBeenCalledTimes(2);
});

test('一つの通知処理が失敗しても後続の別回答を妨げない',async()=>{
 const process=jest.fn(async r=>{if(r.notification.request.identifier==='failed')throw Error('native unavailable');});
 let ready=false;const a=inbox({process,ready:()=>ready});await a.receive(response('failed'));await a.receive(response('other'));ready=true;await a.retry();
 expect(process).toHaveBeenCalledTimes(2);expect(Object.keys((await read()).pending)).toHaveLength(1);expect(Object.keys((await read()).completed)).toHaveLength(1);
});

test('前の回答処理が待機中でも次の回答を先に永続化し、消費済み保存で上書きしない',async()=>{
 let release,started;const begun=new Promise(r=>started=r),gate=new Promise(r=>release=r);
 const a=inbox({process:jest.fn(async r=>{if(r.notification.request.identifier==='slow'){started();await gate;}})});
 const first=a.receive(response('slow'));await begun;const second=a.receive(response('next'));
 try{await new Promise(r=>setTimeout(r,20));expect(Object.values((await read()).pending).map(e=>e.response.notification.request.identifier)).toEqual(expect.arrayContaining(['slow','next']));}finally{release();}
 await Promise.all([first,second]);expect(Object.keys((await read()).completed)).toHaveLength(2);expect(Object.keys((await read()).pending)).toHaveLength(0);
});
