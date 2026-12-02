const {createStoreOperationGate}=require('../features/purchases/storeOperationGate');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const tx=(productId='monthly',id='transaction')=>({productId,id,purchaseState:'purchased',transactionDate:Date.now()});
const tick=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
let gates=[];
function setup(extra={}){const owned=new Map(),changes=[];const deps={request:jest.fn(async sku=>tx(sku)),verifyTransaction:jest.fn(async purchase=>{owned.set(purchase.productId,purchase.id);}),owns:sku=>owned.has(sku),transactionId:sku=>owned.get(sku),recheck:jest.fn(async()=>({success:true,premium:false,designCustomize:false})),restore:jest.fn(async()=>({success:true,premium:false,designCustomize:false})),canPurchase:()=>true,onChange:value=>changes.push(value),...extra};const gate=createStoreOperationGate(deps);gates.push(gate);return{gate,deps,owned,changes};}
beforeEach(()=>{jest.useFakeTimers();jest.setSystemTime(new Date('2026-12-01T09:00:00Z'));});
afterEach(()=>{gates.forEach(g=>g.dispose());gates=[];jest.useRealTimers();});

test('連打と別商品の並行要求で先行Promiseを上書きせず、要求は1回だけ',async()=>{
 const native=deferred(),s=setup({request:jest.fn(()=>native.promise)}),first=s.gate.purchase('monthly',true);
 expect(await s.gate.purchase('monthly',true)).toEqual(expect.objectContaining({status:'busy'}));expect(await s.gate.purchase('design',false)).toEqual(expect.objectContaining({status:'busy'}));expect(s.deps.request).toHaveBeenCalledTimes(1);
 native.resolve(tx('monthly','first'));expect(await first).toEqual({success:true,status:'purchased',productId:'monthly',transactionId:'first'});expect(s.changes.at(-1).busy).toBe(false);
});
test('同じSKUの別更新取引がcacheにあっても、今回要求の取引IDを返す',async()=>{
 const s=setup({request:async()=>tx('monthly','requested-transaction'),transactionId:()=> 'another-renewal'});
 expect(await s.gate.purchase('monthly',true)).toEqual(expect.objectContaining({success:true,productId:'monthly',transactionId:'requested-transaction'}));
});

test('購入中の復元と、復元中の購入/再復元を両方向で拒否する',async()=>{
 const native=deferred(),s=setup({request:()=>native.promise});const p=s.gate.purchase('monthly',true);expect((await s.gate.restore()).success).toBe(false);expect(s.deps.restore).not.toHaveBeenCalled();native.resolve(tx());await p;
 const restore=deferred(),other=setup({restore:()=>restore.promise});const r=other.gate.restore();expect((await other.gate.purchase('design',false)).status).toBe('busy');expect((await other.gate.restore()).success).toBe(false);restore.resolve({success:true,premium:true,designCustomize:false});expect((await r).premium).toBe(true);
});
test('購入キャンセルはエラー/成功にせず、次の購入を受け付ける',async()=>{
 const s=setup({request:jest.fn().mockRejectedValueOnce({code:'user-cancelled'}).mockResolvedValue(tx('design','next'))});expect((await s.gate.purchase('monthly',true)).status).toBe('cancelled');expect(s.owned.size).toBe(0);expect((await s.gate.purchase('design',false)).success).toBe(true);
});
test.each(['pending','deferred'])('%sは承認待ちとしてPromiseを解決し、同じSKUを再要求しない',async state=>{
 const s=setup({request:jest.fn(async sku=>({...tx(sku),purchaseState:state}))});const result=await s.gate.purchase('monthly',true);expect(result).toEqual(expect.objectContaining({success:false,status:'pending'}));expect(s.deps.verifyTransaction).not.toHaveBeenCalled();expect((await s.gate.purchase('monthly',true)).status).toBe('pending');expect(s.deps.request).toHaveBeenCalledTimes(1);
 await s.gate.observe(tx('monthly','approved'));expect(s.owned.get('monthly')).toBe('approved');expect(s.changes.at(-1).pendingProducts).not.toContain('monthly');
});
test.each(['pending','deferred-payment'])('SDKの%s拒否も購入失敗ではなく保留とする',async code=>{
 const s=setup({request:async()=>{throw{code};}});expect((await s.gate.purchase('monthly',true)).status).toBe('pending');expect(s.owned.size).toBe(0);
});
test('別SKUの取引イベントで現在の購入Promiseを解決しない',async()=>{
 const native=deferred(),s=setup({request:()=>native.promise});let settled=false;const p=s.gate.purchase('monthly',true).then(value=>{settled=true;return value;});await s.gate.observe(tx('design','unrelated'));expect(settled).toBe(false);expect(s.changes.at(-1).busy).toBe(true);native.resolve(tx('monthly','correct'));expect((await p).transactionId).toBe('correct');
});
test('戻り値が別SKUでも成功扱いせず、対応する取引だけを確定する',async()=>{
 const s=setup({request:async()=>tx('design','wrong')});expect((await s.gate.purchase('monthly',true)).status).toBe('unconfirmed');expect(s.deps.verifyTransaction).not.toHaveBeenCalled();expect(s.owned.size).toBe(0);
});
test('応答が空でもPromiseを未解決にせず、未確認として返す',async()=>{
 const s=setup({request:async()=>null});expect((await s.gate.purchase('monthly',true)).status).toBe('unconfirmed');expect(s.changes.at(-1).busy).toBe(false);
});
test('SDKエラー後は権限再確認を行い、先行Promiseと排他を解放する',async()=>{
 const s=setup({request:jest.fn().mockRejectedValueOnce({code:'network-error'}).mockResolvedValue(tx('design'))});expect((await s.gate.purchase('monthly',true)).status).toBe('unconfirmed');await tick();expect(s.deps.recheck).toHaveBeenCalled();expect((await s.gate.purchase('design',false)).success).toBe(true);
});
test('タイムアウトは未確認として返すが、未解決Native要求を勝手に解除しない',async()=>{
 const native=deferred(),s=setup({request:()=>native.promise});let count=0;const p=s.gate.purchase('monthly',true).then(v=>{count++;return v;});jest.advanceTimersByTime(90_000);expect((await p).status).toBe('unconfirmed');expect((await s.gate.purchase('design',false)).status).toBe('busy');native.resolve(tx('monthly','late'));await tick();expect(count).toBe(1);expect(s.changes.at(-1).busy).toBe(false);expect(s.owned.get('monthly')).toBe('late');
});
test('復元タイムアウトもPromiseを解決し、実Native処理終了まで購入を抑止する',async()=>{
 const native=deferred(),s=setup({restore:()=>native.promise});const r=s.gate.restore();jest.advanceTimersByTime(90_000);expect((await r).success).toBe(false);expect((await s.gate.purchase('design',false)).status).toBe('busy');native.resolve({success:true,premium:false,designCustomize:true});await tick();expect(s.changes.at(-1).busy).toBe(false);
});
test('取得失敗中は新たな購入を要求せず、既に確認済みの購入を再購入しない',async()=>{
 const s=setup({canPurchase:()=>false});expect((await s.gate.purchase('monthly',true)).status).toBe('unconfirmed');s.owned.set('design','owned');expect((await s.gate.purchase('design',false)).status).toBe('already_owned');expect(s.deps.request).not.toHaveBeenCalled();
});
test('画面本体の破棄でも先行Promiseを未解決のまま残さない',async()=>{
 const native=deferred(),s=setup({request:()=>native.promise});const p=s.gate.purchase('monthly',true);s.gate.dispose();expect((await p).status).toBe('unconfirmed');native.resolve(null);await tick();
 const pending=deferred(),r=setup({restore:()=>pending.promise});const restoration=r.gate.restore();r.gate.dispose();expect((await restoration).success).toBe(false);pending.resolve({success:false});await tick();
});
