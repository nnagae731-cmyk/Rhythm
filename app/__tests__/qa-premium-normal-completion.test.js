const React = require('react');
const { render, renderHook, act, cleanup } = require('@testing-library/react-native');
const { Animated, View } = require('react-native');
const { normalCompletionPulse, canAnimateNormal, normalFlightPath } = require('../features/feedback/normalCompletion');
const { useNormalCompletion, NormalCompletionOverlay, AchievementGraph } = require('../components/NormalCompletionOverlay');
const { AchievementTreasure } = require('../components/AchievementJar');
const { jarTreasures } = require('../features/feedback/achievementModel');
const { dateKey } = require('../features/schedule/dateTimeUtils');
const fs = require('fs'), path = require('path');
const colors = { accent: '#778899', strong: '#223344', soft: '#CCDDEE', surface: '#FFFFFF', border: '#AABBCC' };
const now = () => Date.now();
const done = id => ({ id, title: id, done: true, completedAt: new Date().toISOString(), category: 'その他', priority: '中' });
function request(extra = {}) { return { id: 1, now: now(), premiumVerified: true, foreground: true, uiOperation: true, source: 'manual', completed: [done('a')], origin: { x: 40, y: 100, at: now() }, ...extra }; }
beforeEach(() => jest.useFakeTimers());
afterEach(() => { cleanup(); jest.useRealTimers(); jest.restoreAllMocks(); });
test.each([{ premiumVerified: false }, { foreground: false }, { uiOperation: false }, { source: 'notification' }, { origin: undefined }, { origin: { x: NaN, y: 100, at: 0 } }, { completed: [] }, { completed: [{ ...done('routine'), isRoutine: true }] }])('未認可/背景/同期等の無効な起点から演出を作らない %j', change => {
  expect(normalCompletionPulse(request(change))).toBeUndefined();
});
test('古い操作座標、未来の座標、別日の完了を採用しない', () => {
  for (const offset of [-1001, 1]) expect(normalCompletionPulse(request({ origin: { x: 0, y: 0, at: now() + offset } }))).toBeUndefined();
  expect(normalCompletionPulse(request({ completed: [{ ...done('old'), completedAt: '2000-01-01T00:00:00Z' }] }))).toBeUndefined();
});
test('一括の増加数は実際の個人分のみ。表示名や固定件数を信頼しない', () => {
  const pulse = normalCompletionPulse(request({ completed: [done('a'), done('b'), { ...done('r'), isRoutine: true }] })); expect(pulse.delta).toBe(2); expect(pulse.treasureId).toBe(JSON.stringify(['b']));
  expect(canAnimateNormal(pulse, true, false, now())).toBe(true); expect(canAnimateNormal(pulse, false, false, now())).toBe(false); expect(canAnimateNormal(pulse, true, true, now())).toBe(false); expect(canAnimateNormal(pulse, true, false, now() + 1600)).toBe(false);
});
test.each([false, true])('曲線は起点・瓶口・着地点を通り、着地まで消えず、Monoに跳ね返りを加えない mono=%s', mono => {
  const origin = { x: 20, y: 180 }, mouth = { x: 260, y: 40 }, landing = { x: 245, y: 110 }, result = normalFlightPath(origin, mouth, landing, mono);
  expect(result.input.length).toBeGreaterThan(40); expect(result.x[0]).toBe(20); expect(result.y[0]).toBe(180);
  expect(result.x[result.input.indexOf(0.7)]).toBeCloseTo(260); expect(result.y[result.input.indexOf(0.7)]).toBeCloseTo(41);
  expect(result.y[result.input.indexOf(0.82)]).toBeCloseTo(110); expect(result.x.at(-1)).toBe(245); expect(result.y.at(-1)).toBeCloseTo(110);
  expect(result.x.every(Number.isFinite)).toBe(true); expect(result.y.every(Number.isFinite)).toBe(true);
  if (mono) expect(new Set(result.y.filter((_, index) => result.input[index] >= 0.82)).size).toBe(1);
});
function hookMount(overrides = {}) {
  let queue = [], stops = 0;
  jest.spyOn(Animated, 'timing').mockImplementation((value, options) => ({ start: callback => queue.push(() => { value.setValue(options.toValue); callback?.({ finished: true }); }), stop: jest.fn(() => { stops++; }), reset() {} }));
  const host = { current: { measureInWindow: callback => callback(0, 0, 360, 240) } }, target = { current: { measureInWindow: callback => callback(260, 50, 82, 78) } };
  const initial = { pulse: undefined, premium: true, blocked: false, mono: false, themeKey: 'chic:cool', host, target, ids: [], count: 0, reduced: false, ...overrides };
  const hook = renderHook(props => useNormalCompletion(props), { initialProps: initial });
  return { ...hook, initial, next: () => act(() => queue.shift()?.()), get queue() { return queue; }, get stops() { return stops; } };
}
async function begin(hook, extra = {}) {
  const pulse = normalCompletionPulse(request()); const props = { ...hook.initial, pulse, ids: [pulse.treasureId], count: 1, ...extra };
  await act(async () => hook.rerender(props)); return props;
}
test('実測座標で開始し、着地後に数値を更新し、1000msの通常演出を終了する', async () => {
  const hook = hookMount(); await begin(hook); expect(hook.result.current.flight.landed).toBe(false); expect(hook.result.current.flight.origin).toEqual({ x: 40, y: 100 });
  hook.next(); expect(hook.result.current.flight.landed).toBe(false); hook.next(); expect(hook.result.current.flight.landed).toBe(true); hook.next(); expect(hook.result.current.flight).toBeUndefined();
  const durations = Animated.timing.mock.calls.map(call => call[1].duration); expect(durations).toEqual([640, 150, 210]); expect(Animated.timing.mock.calls.every(call => call[1].useNativeDriver)).toBe(true);
});
test('Monoは700ms、装飾アイテムを描かず実増分＋Nだけ表示する', async () => {
  const hook = hookMount({ mono: true }); await begin(hook); const view = render(<NormalCompletionOverlay {...hook.result.current} colors={colors} />);
  expect(view.UNSAFE_queryByType(AchievementTreasure)).toBeNull(); hook.next(); hook.next(); hook.next(); expect(Animated.timing.mock.calls.map(call => call[1].duration)).toEqual([430, 100, 170]);
});
test('Reduce Motionは移動/回転なしの短い発光に切り替える', async () => {
  const hook = hookMount({ reduced: true }); await begin(hook); expect(hook.result.current.flight.reduced).toBe(true); expect(hook.result.current.flight.landed).toBe(true);
  const view = render(<NormalCompletionOverlay {...hook.result.current} colors={colors} />); expect(view.UNSAFE_queryByType(AchievementTreasure)).toBeNull(); expect(Animated.timing.mock.calls[0][1].duration).toBe(300); hook.next(); expect(hook.result.current.flight).toBeUndefined();
});
test.each(['premium', 'blocked', 'theme', 'undo'])('権限/Modal/テーマ/取消で中断し、古いcallbackで復活しない：%s', async reason => {
  const hook = hookMount(), props = await begin(hook); expect(hook.result.current.flight).toBeTruthy();
  const change = reason === 'premium' ? { premium: false } : reason === 'blocked' ? { blocked: true } : reason === 'theme' ? { themeKey: 'dark' } : { count: 0, ids: [] };
  act(() => hook.rerender({ ...props, ...change })); expect(hook.result.current.flight).toBeUndefined(); hook.next(); expect(hook.result.current.flight).toBeUndefined(); expect(Animated.timing.mock.results.some(result => result.value.stop.mock.calls.length > 0)).toBe(true);
});
test('初期読込/同じpulse再表示/描画先なし・画面外では再生しない', async () => {
  const pulse = normalCompletionPulse(request()), initial = hookMount({ pulse, ids: [pulse.treasureId], count: 1 }); await act(async () => {}); expect(initial.result.current.flight).toBeUndefined(); expect(initial.queue).toHaveLength(0); initial.unmount();
  const missing = hookMount({ target: { current: null } }); await begin(missing); expect(missing.result.current.flight).toBeUndefined(); missing.unmount();
  const offscreen = hookMount({ target: { current: { measureInWindow: callback => callback(0, -200, 82, 78) } } }); await begin(offscreen); expect(offscreen.result.current.flight).toBeUndefined();
});
test('連続操作は最新1件へ置換し、演出の長い待機列を作らない', async () => {
  const hook = hookMount(), first = await begin(hook); const pulse = normalCompletionPulse(request({ id: 2, completed: [done('b')] }));
  await act(async () => hook.rerender({ ...first, pulse, ids: [first.pulse.treasureId, pulse.treasureId], count: 2 })); expect(hook.result.current.flight.pulse.id).toBe(2); hook.next(); expect(hook.result.current.flight.pulse.id).toBe(2);
});
test('同じ8本を使い、演出の前後で実数を水増ししない', () => {
  const pulse = normalCompletionPulse(request()), flight = { pulse, landed: false, previousCount: 2, reduced: false }, progress = new Animated.Value(0);
  const props = { count: 3, flight, progress, accent: colors.accent, muted: colors.soft, textColor: colors.strong, numberStyle: {}, barsStyle: {}, barStyle: {} }, view = render(<AchievementGraph {...props} />);
  expect(view.getAllByTestId('achievement-bar')).toHaveLength(8); expect(view.getByText('02')).toBeTruthy(); view.rerender(<AchievementGraph {...props} flight={{ ...flight, landed: true }} />); expect(view.getByText('03')).toBeTruthy();
});
test('Appは実Premium・実操作・touch座標を接続し、既存KVS/保存構造へpulseを追加しない', () => {
  const app = fs.readFileSync(path.join(__dirname, '../App.tsx'), 'utf8'), state = fs.readFileSync(path.join(__dirname, '../storage/rhythmState.ts'), 'utf8');
  expect(app).toContain('verifiedVisualPremiumRef.current = storePremiumAccess && storeKitEntitlementsResolved'); expect(app).toContain('uiVisual = false'); expect(app).toContain('foreground: AppState.currentState === \'active\''); expect(app).toContain('completionPulse={achievementPulse}'); expect(state).not.toContain('achievementPulse'); expect(app).not.toContain('setPlanTierForAnimation');
});

test('同じ達成数でも飛行対象が取消/置換されたら停止する', async () => {
 const hook = hookMount(), props = await begin(hook);
 act(()=>hook.rerender({...props,ids:[JSON.stringify(['replacement'])]}));
 expect(hook.result.current.flight).toBeUndefined(); hook.next(); expect(hook.result.current.flight).toBeUndefined();
});
test('着地の揺れは前後ガラス共通で、Reduce Motionでは回転しない',()=>{
 const {jarLandingRotation}=require('../components/NormalCompletionOverlay'),value=new Animated.Value(0);
 const rich=jarLandingRotation(value,false),reduced=jarLandingRotation(value,true);
 value.setValue(.87);expect(rich.__getValue()).toBe('-1.2deg');expect(reduced.__getValue()).toBe('0deg');
 value.setValue(1);expect(rich.__getValue()).toBe('0deg');
});
test('完了直後に描画先Native Viewが破棄されても、計測失敗を未処理例外にしない',async()=>{
 await expect(require('../components/NormalCompletionOverlay').measureAchievementView({measureInWindow:()=>{throw Error('unmounted');}})).resolves.toBeUndefined();
});
test('Monoの順次発光は実際に達成した棒だけ。0件/上限超過でも件数を水増ししない',()=>{
 const props={progress:new Animated.Value(.4),accent:colors.accent,muted:colors.soft,textColor:colors.strong,numberStyle:{},barsStyle:{},barStyle:{},celebration:{reduced:false}};
 const view=render(<AchievementGraph {...props} count={3}/>);expect(view.getAllByTestId('achievement-bar')).toHaveLength(8);expect(view.getAllByTestId('achievement-bar-glow')).toHaveLength(3);
 view.rerender(<AchievementGraph {...props} count={14}/>);expect(view.getAllByTestId('achievement-bar-glow')).toHaveLength(8);expect(view.getByText('14')).toBeTruthy();
 view.rerender(<AchievementGraph {...props} count={0}/>);expect(view.queryAllByTestId('achievement-bar-glow')).toHaveLength(0);
});
