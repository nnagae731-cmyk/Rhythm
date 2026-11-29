const React = require('react');
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const { render, act, fireEvent, cleanup } = require('@testing-library/react-native');
const { AppState, Animated } = require('react-native');
const { allDoneTargets, becameAllDone, createCeremonyLedger } = require('../features/feedback/allDone');
const { dateKey } = require('../features/schedule/dateTimeUtils');
jest.mock('../features/sharing/familySharing', () => ({ familySharing: { snapshot: jest.fn() } }));
jest.mock('../features/sync/icloudStateSync', () => ({ subscribeToICloudStateChanges: jest.fn(() => ({ remove: jest.fn() })) }));
const { familySharing } = require('../features/sharing/familySharing');
const { AllDoneCeremony } = require('../components/AllDoneCeremony');
const { AchievementJar } = require('../components/AchievementJar');
const { AchievementGraph } = require('../components/NormalCompletionOverlay');
const storage = require('@react-native-async-storage/async-storage');
const day = () => dateKey();
const task = (id, extra = {}) => ({ id, title: id, done: false, category: 'その他', priority: '中', ...extra });
beforeEach(async () => { jest.useFakeTimers(); await storage.clear(); familySharing.snapshot.mockClear(); Object.defineProperty(AppState, 'currentState', { configurable: true, value: 'active' }); familySharing.snapshot.mockResolvedValue({ ok: true, value: { userId: 'account-a' } }); });
afterEach(() => { cleanup(); jest.useRealTimers(); jest.restoreAllMocks(); });
test('繰越・日付未設定・あとで・待ちも親単位の対象。未来/停止/skipは除外', () => {
 const items = [task('old', { scheduledDate: '2000-01-01' }), task('none'), task('later', { bucket: 'later' }), task('waiting', { bucket: 'waiting', subtasks: [{ done: true }] }), task('future', { scheduledDate: '2099-01-01' }), task('skip', { status: 'skipped' }), task('stopped', { isRoutine: true, routineEndedAt: day() })];
 expect(allDoneTargets(items, day()).map(t => t.id)).toEqual(['old','none','later','waiting']);
});
test('当日routineは系列ごと最新1件。過去/未来/最新skipを対象に復活させない', () => {
 const items = [task('older', { isRoutine: true, routineId: 'r', scheduledDate: day(), createdAt: '1' }), task('latest', { isRoutine: true, routineId: 'r', scheduledDate: day(), createdAt: '2', status: 'skipped' }), task('history', { isRoutine: true, scheduledDate: '2000-01-01' }), task('legacy', { isRoutine: true })];
 expect(allDoneTargets(items, day()).map(t => t.id)).toEqual(['legacy']);
});
test.each([false,true])('最後が個人ToDo/routineの場合だけ実完了遷移を認める routine=%s', isRoutine => {
 const before = [task('a', { isRoutine })], after = [{ ...before[0], done: true }];
 expect(becameAllDone(before, after, ['a'], day())).toBe(true);
 expect(becameAllDone(before, after, [], day())).toBe(false);
 expect(becameAllDone(after, after, ['a'], day())).toBe(false);
 expect(becameAllDone(before, [], ['a'], day())).toBe(false);
 expect(becameAllDone([], [], [], day())).toBe(false);
});
test('チェックリスト全チェックだけ、削除/延期/skip、未完了の途中追加では発火しない', () => {
 const a = task('a');
 for (const after of [[{ ...a, listItems: [{ checked: true }] }], [], [{ ...a, scheduledDate: '2099-01-01' }], [{ ...a, status: 'skipped' }], [{ ...a, done: true },task('new')]]) expect(becameAllDone([a], after, ['a'], day())).toBe(false);
});
test('永続化成功前はclaim未確定。連続claim/再生成/取消復完了で同日再演しない', async () => {
 let finish; const values = new Map(); const store = { getItem: async k => values.get(k) ?? null, setItem: (k,v) => new Promise(resolve => { finish = () => { values.set(k,v); resolve(); }; }) };
 const ledger = createCeremonyLedger(store); let resolved = false; const first = ledger.claim('a', day()).then(value => { resolved = true; return value; });
 await Promise.resolve(); await Promise.resolve(); expect(resolved).toBe(false); finish(); expect(await first).toEqual({ account:'a',day:day() });
 expect(await ledger.claim('a', day())).toBeUndefined(); expect(await createCeremonyLedger(store).claim('a', day())).toBeUndefined();
});
test('別アカウント/翌日は独立。未来の再生済み日や破損データは安全側に拒否', async () => {
 const values = new Map(); const store = { getItem: async k => values.get(k) ?? null, setItem: async (k,v) => { values.set(k,v); } }, ledger = createCeremonyLedger(store);
 expect(await ledger.claim('a','2026-01-01')).toBeTruthy(); expect(await ledger.claim('b','2026-01-01')).toBeTruthy(); expect(await ledger.claim('a','2026-01-02')).toBeTruthy(); expect(await ledger.claim('a','2026-01-01')).toBeUndefined();
 expect(await ledger.claim('',day())).toBeUndefined(); expect(await createCeremonyLedger({ ...store, getItem: async () => 'broken' }).claim('c',day())).toBeUndefined();
});
test('保存拒否で再生許可を返さず、queueは次回再試行できる', async () => {
 const store = { getItem: async () => null, setItem: jest.fn().mockRejectedValueOnce(Error('disk')).mockResolvedValueOnce() }, ledger = createCeremonyLedger(store);
 await expect(ledger.claim('a',day())).rejects.toThrow('disk'); expect(await ledger.claim('a',day())).toBeTruthy();
});
const colors = { accent:'#557799',strong:'#223344',soft:'#DDEEFF',surface:'#FFFFFF',border:'#8899AA' };
const base = () => ({ tasks:[task('a',{ done:true, completedAt:new Date().toISOString() })], premium:true, blocked:false, themeKey:'test', mono:false, colors, anchor:{ current:null }, onActive:jest.fn() });
async function start(props = {}) {
 jest.spyOn(require('../components/NormalCompletionOverlay'), 'measureAchievementView').mockResolvedValue(undefined);
 const p = { ...base(), ...props }, view = render(React.createElement(AllDoneCeremony,p));
 await act(async () => {});
 view.rerender(React.createElement(AllDoneCeremony,{ ...p,candidate:{ id:1,at:Date.now(),day:day(),lastRoutine:false } }));
 await act(async () => { for(let i=0;i<15;i++) await Promise.resolve(); });
 return { view,p };
}
test.each([{premium:false},{blocked:true}])('Free/権限確認中/他Modal中にUIも記録も追加しない %j', async props => {
 const { view } = await start(props); expect(view.queryByTestId('all-done-ceremony')).toBeNull(); expect(familySharing.snapshot).not.toHaveBeenCalled();
});
test('アカウント取得失敗ではセレモニーを出さず個人データへ書かない', async () => {
 familySharing.snapshot.mockResolvedValue({ok:false}); const {view}=await start(); expect(view.queryByTestId('all-done-ceremony')).toBeNull(); expect(await storage.getAllKeys()).toEqual([]);
});
test('共通瓶/実件数を使い、スキップ後も同日再生しない', async () => {
 const {view,p}=await start(); expect(view.getByTestId('all-done-ceremony')).toBeTruthy(); expect(view.UNSAFE_getAllByType(AchievementJar).length).toBeGreaterThan(0);
 fireEvent.press(view.getByLabelText('達成セレモニーをスキップ')); expect(view.queryByTestId('all-done-ceremony')).toBeNull();
 view.rerender(React.createElement(AllDoneCeremony,{...p,candidate:{id:2,at:Date.now(),day:day(),lastRoutine:false}})); await act(async()=>{}); expect(view.queryByTestId('all-done-ceremony')).toBeNull();
});
test('Monoは共通グラフだけを使い、星/宝石/瓶を追加しない', async () => {
 const {view}=await start({mono:true}); expect(view.UNSAFE_getByType(AchievementGraph).props.count).toBe(1); expect(view.UNSAFE_queryAllByType(AchievementJar)).toHaveLength(0);
});
test.each(['premium','theme','undo'])('Premium失効/テーマ変更/完了取消で中断し、再描画から再開しない %s', async change => {
 const {view,p}=await start(); expect(view.getByTestId('all-done-ceremony')).toBeTruthy();
 const changes = change === 'premium' ? {premium:false} : change === 'theme' ? {themeKey:'changed'} : {tasks:[task('a')]};
 view.rerender(React.createElement(AllDoneCeremony,{...p,...changes})); expect(view.queryByTestId('all-done-ceremony')).toBeNull();
 view.rerender(React.createElement(AllDoneCeremony,p)); expect(view.queryByTestId('all-done-ceremony')).toBeNull();
});
test('背景移行とアカウント変更で停止し、保留中の識別応答も復活させない', async () => {
 let background, account;
 jest.spyOn(AppState,'addEventListener').mockImplementation((event,listener)=>{background=listener;return {remove:jest.fn()};});
 require('../features/sync/icloudStateSync').subscribeToICloudStateChanges.mockImplementation(listener=>{account=listener;return {remove:jest.fn()};});
 let identity; familySharing.snapshot.mockImplementation(()=>new Promise(resolve=>{identity=resolve;}));
 const {view}=await start(); act(()=>{background('background');account({reason:'accountChange'});});
 await act(async()=>{identity({ok:true,value:{userId:'account-b'}});});
 expect(view.queryByTestId('all-done-ceremony')).toBeNull(); expect(await storage.getAllKeys()).toEqual([]);
});
test('実Homeへ通常演出を接続し、紹介/オンボーディングpreviewから発火させない', () => {
 const fs=require('fs'), path=require('path'), source=fs.readFileSync(path.join(__dirname,'../App.tsx'),'utf8');
 const real=source.split('\n').find(line=>line.includes('renderTodayWinStrip={(todayTasks, openFocus'));
 expect(real).toContain('completionPulse={achievementPulse}'); expect(real).toContain('ceremonyAnchor={ceremonyAnchor}');
 const preview=source.split('\n').find(line=>line.includes('renderTodayWinStrip={(todayTasks) =>'));
 expect(preview).not.toContain('completionPulse='); expect(source).toContain("source === 'manual'");
});
test.each(['delete','replace'])('同期/削除等で対象が変わったら、同じ達成数でも古いセレモニーを中断する %s',async change=>{
 const {view,p}=await start();expect(view.getByTestId('all-done-ceremony')).toBeTruthy();
 view.rerender(React.createElement(AllDoneCeremony,{...p,tasks:change==='delete'?[]:[task('b',{done:true,completedAt:new Date().toISOString()})]}));
 expect(view.queryByTestId('all-done-ceremony')).toBeNull();
});
