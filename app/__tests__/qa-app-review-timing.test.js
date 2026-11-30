const React=require('react');
const {renderHook,act,cleanup}=require('@testing-library/react-native');
const {AppState}=require('react-native');
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-constants',()=>({__esModule:true,default:{expoConfig:{version:'1'}}}));
jest.mock('expo-store-review',()=>({isAvailableAsync:jest.fn(async()=>true),requestReview:jest.fn(async()=>{})}));
const storage=require('@react-native-async-storage/async-storage');
const api=require('expo-store-review');
const {useAppReview}=require('../features/reviews/useAppReview');
const {REVIEW_STORAGE_KEY,DAY_MS}=require('../features/reviews/reviewPolicy');
const {beginFullscreenAd,endFullscreenAd}=require('../services/adSessionGate');
const NOW=Date.parse('2026-11-30T12:00:00Z');
const snapshot={tasks:[{id:'t',done:true,completedAt:new Date(NOW).toISOString()}],visionBoard:{achievementEvents:{v:{status:'achieved',at:new Date(NOW).toISOString()}}}};
let listeners;
const flush=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};
const advance=async(ms)=>act(async()=>{jest.advanceTimersByTime(ms);await flush();});
function mount(extra={}) {
 const options={ready:true,blocked:false,scene:'home',epoch:1,snapshot:()=>snapshot,enabled:true,...extra};
 return {...renderHook(props=>useAppReview(props),{initialProps:options}),options};
}
async function complete(view,op={matches:s=>s.tasks.some(t=>t.id==='t'&&t.done)}) {
 await act(async()=>{view.result.current.stage(op);view.result.current.onCommitted(snapshot);await flush();});
}
beforeEach(async()=>{
 jest.useFakeTimers();jest.setSystemTime(NOW);jest.clearAllMocks();listeners=[];
 Object.defineProperty(AppState,'currentState',{configurable:true,writable:true,value:'active'});
 jest.spyOn(AppState,'addEventListener').mockImplementation((_event,fn)=>{listeners.push(fn);return{remove:()=>{listeners=listeners.filter(l=>l!==fn);}};});
 await storage.clear();await storage.setItem(REVIEW_STORAGE_KEY,JSON.stringify({version:1,firstUsedAt:NOW-5*DAY_MS,usedDays:['2026-11-26','2026-11-27','2026-11-30'],allDoneDays:[],qualified:true,attempts:[]}));
});
afterEach(()=>{cleanup();endFullscreenAd('rewarded');jest.restoreAllMocks();jest.useRealTimers();});

test('startup, hydration and sync snapshots cannot request',async()=>{
 const view=mount();await advance(31_000);await act(async()=>{view.result.current.onCommitted(snapshot);await flush();});await advance(10_000);expect(api.requestReview).not.toHaveBeenCalled();
});
test('only successful saved explicit operation plus 3.5s idle can request',async()=>{
 const view=mount();await advance(31_000);await complete(view);await advance(3499);expect(api.requestReview).not.toHaveBeenCalled();await advance(1);expect(api.requestReview).toHaveBeenCalledTimes(1);
});
test('unsaved/mismatched operation cannot request',async()=>{
 const view=mount();await advance(31_000);await complete(view,{matches:()=>false});await advance(10_000);expect(api.requestReview).not.toHaveBeenCalled();
});
test('successful operation immediately after launch is skipped',async()=>{
 const view=mount();await complete(view);await advance(3500);expect(api.requestReview).not.toHaveBeenCalled();await advance(31_000);expect(api.requestReview).not.toHaveBeenCalled();
});
test.each(['ceremony','ad','focus','urgent departure','error','purchase','other modal'])('%s conflict cancels safe timing',async()=>{
 const view=mount();await advance(31_000);await complete(view);view.rerender({...view.options,blocked:true});await advance(25_000);view.rerender(view.options);await advance(4000);expect(api.requestReview).not.toHaveBeenCalled();
});
test('Vision completion waits until crop/playback closes, never during it',async()=>{
 const view=mount({blocked:true});await advance(31_000);await act(async()=>{view.result.current.visionCommitted(snapshot);await flush();});await advance(8000);expect(api.requestReview).not.toHaveBeenCalled();view.rerender({...view.options,blocked:false});await advance(3500);expect(api.requestReview).toHaveBeenCalledTimes(1);
});
test.each(['navigation','epoch','interaction','background','unmount'])('%s invalidates pending request',async(kind)=>{
 const view=mount();await advance(31_000);await complete(view);
 if(kind==='navigation')view.rerender({...view.options,scene:'settings'});
 if(kind==='epoch')view.rerender({...view.options,epoch:2});
 if(kind==='interaction')act(()=>view.result.current.touch());
 if(kind==='background')act(()=>{AppState.currentState='background';listeners.forEach(fn=>fn('background'));});
 if(kind==='unmount')view.unmount();
 await advance(4000);expect(api.requestReview).not.toHaveBeenCalled();
});
test('global fullscreen ad gate is rechecked even without a render',async()=>{
 const view=mount();await advance(31_000);await complete(view);beginFullscreenAd('rewarded');await advance(3500);expect(api.requestReview).not.toHaveBeenCalled();
});
test('restart cannot repeat an API reservation',async()=>{
 let view=mount();await advance(31_000);await complete(view);await advance(3500);expect(api.requestReview).toHaveBeenCalledTimes(1);view.unmount();
 view=mount();await advance(31_000);await complete(view);await advance(3500);expect(api.requestReview).toHaveBeenCalledTimes(1);
});
test('all-done day only records explicit durable transition, once per local day',async()=>{
 const view=mount();await complete(view,{matches:()=>true,allDoneDay:'2026-11-30'});await complete(view,{matches:()=>true,allDoneDay:'2026-11-30'});
 expect(JSON.parse(await storage.getItem(REVIEW_STORAGE_KEY)).allDoneDays).toEqual(['2026-11-30']);
});
test('development default never invokes real review API',async()=>{
 const view=mount({enabled:undefined});await advance(31_000);await complete(view);await advance(3500);expect(api.requestReview).not.toHaveBeenCalled();
});
test('foreground use records distinct days, background time does not',async()=>{
 const view=mount();await act(flush);const initial=JSON.parse(await storage.getItem(REVIEW_STORAGE_KEY));
 expect(initial.usedDays).toHaveLength(3);act(()=>{AppState.currentState='background';listeners.forEach(fn=>fn('background'));});await advance(2*DAY_MS);
 expect(JSON.parse(await storage.getItem(REVIEW_STORAGE_KEY)).usedDays).toEqual(initial.usedDays);
});
test('new foreground day is counted once, not once per operation',async()=>{
 const state=JSON.parse(await storage.getItem(REVIEW_STORAGE_KEY));state.usedDays=[];await storage.setItem(REVIEW_STORAGE_KEY,JSON.stringify(state));
 const view=mount();await act(flush);expect(JSON.parse(await storage.getItem(REVIEW_STORAGE_KEY)).usedDays).toHaveLength(1);
 act(()=>{view.result.current.touch();view.result.current.touch();});await act(flush);expect(JSON.parse(await storage.getItem(REVIEW_STORAGE_KEY)).usedDays).toHaveLength(1);
 act(()=>{AppState.currentState='background';listeners.forEach(fn=>fn('background'));});await advance(DAY_MS);
 expect(JSON.parse(await storage.getItem(REVIEW_STORAGE_KEY)).usedDays).toHaveLength(1);
 await act(async()=>{AppState.currentState='active';listeners.forEach(fn=>fn('active'));await flush();});
 expect(JSON.parse(await storage.getItem(REVIEW_STORAGE_KEY)).usedDays).toHaveLength(2);expect(api.requestReview).not.toHaveBeenCalled();
});
