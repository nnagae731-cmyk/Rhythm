const React = require('react');
const { render, fireEvent, cleanup } = require('@testing-library/react-native');
const { View, Text, StyleSheet } = require('react-native');
const { PhotoGlassProvider, PhotoGlassSurface, getPhotoGlassTokens } = require('../components/PhotoGlass');
const { PhotoReadableBand, SurfaceFade } = require('../components/SurfaceFade');
const { HomeScreen } = require('../screens/HomeScreen');
const { TodayWinStrip } = require('../components/TodayWinStrip');
const { AchievementJar } = require('../components/AchievementJar');
const { BottomNav } = require('../components/BottomNav');
const { styles } = require('../styles/appStyles');
const theme = require('../theme');
const dates = require('../features/schedule/dateTimeUtils');
const noop = () => {};
const modes = ['minimal', 'dark', 'chic'];
const now = new Date(), day = dates.dateKey(now);
const tasks = [{ id: 'one', title: '海辺で散歩する', done: false, category: 'その他', priority: '中', bucket: 'now', scheduledDate: day }, { id: 'two', title: '写真を整理する', done: false, category: 'その他', priority: '中', bucket: 'now', scheduledDate: day }];
const palette = theme.getChicThemePalette('warm');
function homeProps(mode) { return { tasks, allTasks: tasks, now, designMode: mode, chicPalette: palette, completionIcon: '✓', photoBackgroundVisible: true, selectionMode: false, selectedTaskIds: [], styles, helpers: { ...dates, getThemeTokens: theme.getThemeTokens }, renderTodayWinStrip: () => <Text>TODAY</Text>, onAdd: jest.fn(), onOpenFocus: noop, onToggle: jest.fn(), onToggleSubtask: noop, onUpdateTaskList: noop, onCompleteParent: noop, onEdit: noop, onToggleSelection: noop, onSelectionMode: noop, onCompleteSelected: noop, onDeleteSelected: noop, onDelete: noop, onSkip: noop, onDuplicate: noop, onSaveTemplate: noop, onPostpone: noop, onBucket: noop }; }
afterEach(() => { cleanup(); jest.restoreAllMocks(); });

test.each(modes)('面の重要度でalphaを分離、文字・子要素にopacityを適用しない: %s', mode => {
  const glass = getPhotoGlassTokens(mode, palette);
  expect(new Set(Object.values(glass.surfaces).map(s => s.backgroundColor)).size).toBe(6);
  for (const s of Object.values(glass.surfaces)) { expect(s.opacity).toBeUndefined(); expect(s.backgroundColor).toMatch(/^rgba\(/); }
  if (mode === 'dark') expect(glass.surfaces.quiet.backgroundColor).toBe('rgba(24,31,46,0.86)');
});

test.each(modes)('見出しフェードを面に置換、OFF/未接続では従来の描画に戻る: %s', mode => {
  const glass = getPhotoGlassTokens(mode, palette);
  const view = render(<PhotoGlassProvider value={glass}><PhotoReadableBand enabled testID="photo-header-band"><Text>見出し</Text></PhotoReadableBand></PhotoGlassProvider>);
  expect(StyleSheet.flatten(view.getByTestId('photo-header-band').props.style)).toMatchObject(glass.surfaces.header);
  expect(view.UNSAFE_queryByType(SurfaceFade)).toBeNull();
  view.rerender(<PhotoGlassProvider value={undefined}><PhotoReadableBand enabled testID="photo-header-band"><Text>見出し</Text></PhotoReadableBand></PhotoGlassProvider>);
  expect(view.UNSAFE_getByType(SurfaceFade)).toBeTruthy();
  view.rerender(<PhotoGlassProvider value={glass}><PhotoReadableBand enabled={false} testID="photo-header-band"><Text>見出し</Text></PhotoReadableBand></PhotoGlassProvider>);
  expect(view.queryByTestId('photo-header-band')).toBeNull();
});

test.each(modes)('ToDoのチェック/追加/一覧/操作メニューを維持し、見出しとカードに面を適用: %s', mode => {
  const props = homeProps(mode), glass = getPhotoGlassTokens(mode, palette);
  const view = render(<PhotoGlassProvider value={glass}><HomeScreen {...props} /></PhotoGlassProvider>);
  expect(StyleSheet.flatten(view.getByTestId('home-journal-card').props.style).backgroundColor).toBe(glass.surfaces.card.backgroundColor);
  expect(StyleSheet.flatten(view.getByTestId('photo-home-date-band').props.style)).toMatchObject(glass.surfaces.quiet);
  fireEvent.press(view.getByLabelText('タスクを追加')); expect(props.onAdd).toHaveBeenCalledWith(false);
  fireEvent.press(view.getAllByRole('checkbox')[0], { stopPropagation: noop }); expect(props.onToggle).toHaveBeenCalledWith('two');
  fireEvent.press(view.getByText('一覧')); expect(view.getByText('今日のタスク')).toBeTruthy();
  fireEvent.press(view.getByText('海辺で散歩する')); expect(view.getByText('タスクの操作')).toBeTruthy();
  expect(JSON.stringify(tasks)).not.toContain('backgroundColor');
});

test.each(modes)('Todayのグラフ/瓶・写真なしの素の描画とナビ操作を維持: %s', mode => {
  const glass = getPhotoGlassTokens(mode, palette), onChange = jest.fn();
  const element = value => <PhotoGlassProvider value={value}><TodayWinStrip tasks={tasks} designMode={mode} chicPalette={palette} chicPattern="plain" onRestore={noop} detailsEnabled={false} /><BottomNav screen="home" designMode={mode} chicPalette={palette} onChange={onChange} photoGlass={value} /></PhotoGlassProvider>;
  const view = render(element(undefined)), before = view.toJSON();
  const jar = mode === 'chic' ? view.UNSAFE_getByType(AchievementJar).props : undefined;
  view.rerender(element(glass));
  expect(view.UNSAFE_getAllByType(View).some(v => StyleSheet.flatten(v.props.style)?.backgroundColor === glass.surfaces.card.backgroundColor)).toBe(true);
  if (jar) { expect(view.UNSAFE_getByType(AchievementJar).props.colors).toEqual(jar.colors); expect(view.UNSAFE_getByType(AchievementJar).props.ids).toEqual(jar.ids); }
  fireEvent.press(view.getByRole('tab', { name: '設定' })); expect(onChange).toHaveBeenCalledWith('settings');
  view.rerender(element(undefined)); expect(view.toJSON()).toEqual(before);
});

test('未接続の共通面は新しいViewや余白を作らない', () => {
  const view = render(<PhotoGlassSurface testID="unused"><Text>既存画面</Text></PhotoGlassSurface>);
  expect(view.queryByTestId('unused')).toBeNull(); expect(view.UNSAFE_queryByType(View)).toBeNull();
});

function rgb(color) { return color.startsWith('#') ? color.slice(1).match(/../g).map(x => parseInt(x, 16)) : color.match(/[\d.]+/g).map(Number); }
function luminance(rgb) { return rgb.map(n => { const c = n / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }).reduce((s, n, i) => s + n * [.2126,.7152,.0722][i], 0); }
test.each(modes)('白・黒・高彩度の背景に対する本文/補助文字のコントラスト: %s', mode => {
  const glass = getPhotoGlassTokens(mode, palette);
  for (const surface of Object.values(glass.surfaces)) for (const pixel of [[0,0,0],[255,255,255],[230,60,130]]) for (const color of [glass.text,glass.muted]) {
    const [r,g,b,a] = rgb(surface.backgroundColor), bg = luminance([r,g,b].map((n,i) => n*a + pixel[i]*(1-a))), fg = luminance(rgb(color));
    expect((Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05)).toBeGreaterThanOrEqual(4.5);
  }
});
