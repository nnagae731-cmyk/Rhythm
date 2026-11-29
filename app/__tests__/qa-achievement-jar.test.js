const React = require('react');
const { render, cleanup } = require('@testing-library/react-native');
const Svg = require('react-native-svg').default;
const { AchievementJar } = require('../components/AchievementJar');
const { TodayWinStrip } = require('../components/TodayWinStrip');
const { jarTreasures, completedTreasureIds, JAR_ITEM_LIMIT, MONO_BAR_LIMIT } = require('../features/feedback/achievementModel');
const { getChicThemePalette } = require('../theme');
const { getNightSkyPalette } = require('../features/design/designVisuals');
const { dateKey } = require('../features/schedule/dateTimeUtils');
const ids = Array.from({ length: 20 }, (_, index) => `todo-${index}`);
const colors = palette => ({ accent: palette.accent, strong: palette.accentStrong, soft: palette.accentSoft, surface: palette.cardSurface, border: palette.border });
afterEach(cleanup);
test('同じID列は同じ種類・座標・サイズ・角度になり、12個で上限', () => {
  const first = jarTreasures(ids); expect(first).toEqual(jarTreasures(JSON.parse(JSON.stringify(ids)))); expect(first).toHaveLength(12); expect(JAR_ITEM_LIMIT).toBe(12); expect(MONO_BAR_LIMIT).toBe(8);
  expect(new Set(first.map(item => item.kind))).toEqual(new Set(['star', 'gem', 'pearl'])); expect(new Set(first.map(item => item.rotation)).size).toBeGreaterThan(3);
  for (const item of first) { expect(item.x - item.size / 2).toBeGreaterThan(30); expect(item.x + item.size / 2).toBeLessThan(130); expect(item.y + item.size / 2).toBeLessThan(171); }
});
test('取消・再追加は表示だけを戻し、元IDや順番を変更しない', () => {
  const before = JSON.stringify(ids), previous = jarTreasures(ids.slice(0, 5)); expect(jarTreasures(ids.slice(0, 4))).toEqual(previous.slice(0, 4)); expect(jarTreasures(ids.slice(0, 5))).toEqual(previous); expect(JSON.stringify(ids)).toBe(before); expect(jarTreasures(['same', 'same'])).toHaveLength(1);
});
test('日付・個人ToDoのみを抽出し、ルーティンと未完了は蓄積しない', () => {
  const now = new Date(), completedAt = now.toISOString(), task = { id: 't', title: '個人', done: true, completedAt, category: 'その他', priority: '中' };
  expect(completedTreasureIds([task, { ...task, id: 'routine', isRoutine: true }, { ...task, id: 'not-done', done: false }, { ...task, id: 'old', completedAt: '2020-01-01T00:00:00Z' }], dateKey(now), dateKey)).toEqual([JSON.stringify(['t'])]);
});
test('旧subtasksの達成数・IDを保ち、入力順に依存せず並べる', () => {
  const now = new Date(), a = { id: 'a', done: true, completedAt: now.toISOString(), subtasks: [{ id: '1', done: true }, { id: '2', done: false }] }, b = { id: 'b', done: true, completedAt: now.toISOString() };
  expect(completedTreasureIds([b, a], dateKey(now), dateKey)).toEqual(completedTreasureIds([a, b], dateKey(now), dateKey)); expect(completedTreasureIds([a, b], dateKey(now), dateKey)).toHaveLength(2);
});
test.each(['monochrome', 'cool', 'warm', 'green', 'orange', 'yellow', 'blue', 'lightBlue', 'pink', 'nightSky-cool', 'nightSky-warm', 'nightSky-green', 'nightSky-monochrome', 'nightSky-pink'])('瓶は既存パレット%sを使用し、同じ描画を拡大できる', paletteId => {
  const palette = paletteId.startsWith('nightSky-') ? getNightSkyPalette(getChicThemePalette(paletteId.slice(9))) : getChicThemePalette(paletteId), view = render(<AchievementJar ids={ids} colors={colors(palette)} />);
  expect(view.UNSAFE_getByType(Svg).props.width).toBe(82); expect(view.getAllByTestId('achievement-treasure', { includeHiddenElements: true })).toHaveLength(12);
  const json = JSON.stringify(view.toJSON()); expect(view.UNSAFE_getByType(AchievementJar).props.colors.accent).toBe(palette.accent); expect(json.indexOf('jar-back')).toBeLessThan(json.indexOf('jar-treasures')); expect(json.indexOf('jar-treasures')).toBeLessThan(json.indexOf('jar-front')); expect(json.indexOf('jar-front')).toBeLessThan(json.indexOf('jar-ribbon'));
  view.rerender(<AchievementJar ids={ids} colors={colors(palette)} width={246} height={234} />); expect(view.getAllByTestId('achievement-treasure', { includeHiddenElements: true })).toHaveLength(12); expect(view.UNSAFE_getByType(Svg).props.viewBox).toBe('0 0 160 184');
});
test('落下中の同じ項目は蓄積側に二重表示せず、着地で戻せる', () => {
  const palette = getChicThemePalette('cool'), view = render(<AchievementJar ids={ids.slice(0, 3)} colors={colors(palette)} omitId={ids[2]} />); expect(view.getAllByTestId('achievement-treasure', { includeHiddenElements: true })).toHaveLength(2); view.rerender(<AchievementJar ids={ids.slice(0, 3)} colors={colors(palette)} />); expect(view.getAllByTestId('achievement-treasure', { includeHiddenElements: true })).toHaveLength(3);
});
test('飛行中も同じ描画の前後レイヤーを分離してガラス内部へ入れられる', () => {
  const palette = getChicThemePalette('cool'), props = { ids: ids.slice(0, 3), colors: colors(palette) }, view = render(<AchievementJar {...props} layer="back" />);
  expect(view.queryByTestId('jar-front', { includeHiddenElements: true })).toBeNull(); expect(view.getAllByTestId('achievement-treasure', { includeHiddenElements: true })).toHaveLength(3);
  view.rerender(<AchievementJar {...props} layer="front" />); expect(view.getByTestId('jar-front', { includeHiddenElements: true })).toBeTruthy(); expect(view.queryByTestId('jar-back', { includeHiddenElements: true })).toBeNull(); expect(view.queryByTestId('achievement-treasure', { includeHiddenElements: true })).toBeNull();
});
test.each(['minimal', 'dark', 'chic', 'photo'])('既存カードの達成数と確認導線を維持：%s', designMode => {
  const palette = getChicThemePalette('cool'), now = new Date(), tasks = ids.map(id => ({ id, title: id, done: true, completedAt: now.toISOString(), category: 'その他', priority: '中' }));
  const view = render(<TodayWinStrip tasks={tasks} designMode={designMode} chicPattern="plain" chicPalette={palette} onRestore={() => {}} />); expect(view.getByRole('button', { name: '今日できたことを確認' })).toBeTruthy();
  if (designMode === 'minimal' || designMode === 'dark') { expect(view.getByText('20')).toBeTruthy(); expect(view.queryByTestId('achievement-jar')).toBeNull(); } else expect(view.getAllByTestId('achievement-treasure', { includeHiddenElements: true })).toHaveLength(12);
});
