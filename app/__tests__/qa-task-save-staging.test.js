jest.mock('../storage/rhythmStorage',()=>({saveRhythmState:jest.fn(async()=>{})}));
const React=require('react'),{renderHook,act,cleanup}=require('@testing-library/react-native');
const {useRhythmPersistence}=require('../storage/useRhythmPersistence'),{saveRhythmState}=require('../storage/rhythmStorage');
const {Alert}=require('react-native');
const months={},base={id:'base',title:'既存'},added={id:'new',title:'新規'};
function mount(){return renderHook(()=>{
 const [tasks,setTasks]=React.useState([base]),[showCompleted,setFlag]=React.useState(false),hydratedRef=React.useRef(true);
 const createSnapshot=React.useCallback(()=>({tasks,showCompleted,wishMonths:months}),[tasks,showCompleted]);
 const persistence=useRhythmPersistence({hydrated:true,hydratedRef,createSnapshot,wishMonths:months,setSavedJournalMonths:()=>{}});
 return{...persistence,tasks,setTasks,setFlag};
});}
const flush=()=>act(async()=>{jest.advanceTimersByTime(100);await Promise.resolve();});
beforeEach(()=>{jest.useFakeTimers();saveRhythmState.mockReset().mockResolvedValue(undefined);jest.spyOn(Alert,'alert').mockImplementation(()=>{});});
afterEach(()=>{cleanup();jest.useRealTimers();jest.restoreAllMocks();});
test('単体ドラフトはroot保存receiptの成功後だけlive状態へ公開する',async()=>{
 const v=mount();await flush();let release;saveRhythmState.mockImplementationOnce(()=>new Promise(r=>release=r));const apply=current=>[added,...current.filter(t=>t.id!==added.id)];let done;
 act(()=>{done=v.result.current.persistTaskMutation(apply,()=>v.result.current.setTasks(apply));});await flush();expect(v.result.current.tasks).toEqual([base]);expect(saveRhythmState.mock.calls.at(-1)[0].tasks).toEqual([added,base]);await act(async()=>release());await done;expect(v.result.current.tasks).toEqual([added,base]);
});
test('単体保存失敗のrollbackは、待機中に更新された別設定を古いclosureで巻き戻さない',async()=>{
 const v=mount();await flush();let fail;saveRhythmState.mockImplementationOnce(()=>new Promise((_,reject)=>fail=reject));const publish=jest.fn();let outcome;
 act(()=>{void v.result.current.persistTaskMutation(current=>[added,...current.filter(t=>t.id!==added.id)],publish).catch(error=>{outcome=error;});});await flush();act(()=>v.result.current.setFlag(true));await act(async()=>fail(Error('disk')));
 expect(outcome).toBeInstanceOf(Error);expect(publish).not.toHaveBeenCalled();expect(Alert.alert).not.toHaveBeenCalled();expect(v.result.current.tasks).toEqual([base]);expect(v.result.current.latestPersistedStateRef.current.showCompleted).toBe(true);await flush();expect(saveRhythmState.mock.calls.at(-1)[0]).toEqual(expect.objectContaining({tasks:[base],showCompleted:true}));
});
