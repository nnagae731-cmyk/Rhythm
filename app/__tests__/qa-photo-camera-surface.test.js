const React = require('react');
const { render, fireEvent, cleanup } = require('@testing-library/react-native');
const { StyleSheet, View } = require('react-native');
const { PhotoTopEntry, PhotoEntryButton, CameraBadge } = require('../components/PhotoEntry');
const { PhotoCameraSurfaceProvider, getPhotoCameraSurface } = require('../components/PhotoCameraSurface');
const { getChicThemePalette } = require('../theme');
const { styles } = require('../styles/appStyles');
afterEach(cleanup);

const modes = [['minimal', 'cool'], ['dark', 'cool'], ['chic', 'cool'], ['chic', 'warm']];
test.each(modes)('背景ONのみ44ptの面と文字色アイコン。位置・操作を保持: %s/%s', (mode, id) => {
  const palette = getChicThemePalette(id), press = jest.fn();
  const element = enabled => <PhotoCameraSurfaceProvider value={enabled}><PhotoTopEntry label="ホームのトップ画" onPress={press} designMode={mode} chicPalette={palette} /></PhotoCameraSurfaceProvider>;
  const view = render(element(false));
  const button = () => view.getByLabelText('ホームのトップ画を設定');
  const before = StyleSheet.flatten(button().props.style);
  expect(before.backgroundColor).toBeUndefined();
  view.rerender(element(true));
  const after = StyleSheet.flatten(button().props.style);
  expect(after).toMatchObject({ minHeight: 44, width: 44, marginRight: before.marginRight, alignSelf: before.alignSelf, borderWidth: 1, ...getPhotoCameraSurface(mode, palette).style });
  expect(view.UNSAFE_getByType(CameraBadge).props.color).toBe(getPhotoCameraSurface(mode, palette).icon);
  fireEvent.press(button()); fireEvent(button(), 'longPress'); expect(press).toHaveBeenCalledTimes(2);
  view.rerender(element(false)); expect(StyleSheet.flatten(button().props.style)).toEqual(before);
});

test.each(modes)('既存iconOnly入口・トップ画像内のバッジも同じ面、写真styleは不変: %s/%s', (mode, id) => {
  const palette = getChicThemePalette(id), surface = getPhotoCameraSurface(mode, palette);
  const view = render(<PhotoCameraSurfaceProvider value><PhotoEntryButton label="既存カメラ" iconOnly onPress={() => {}} designMode={mode} chicPalette={palette} /><PhotoTopEntry label="トップ" uri="file:///sample.jpg" onPress={() => {}} designMode={mode} chicPalette={palette} style={styles.photoThemeTopImage} imageStyle={styles.photoThemeTopImageContent} /></PhotoCameraSurfaceProvider>);
  expect(StyleSheet.flatten(view.getByLabelText('既存カメラ').props.style)).toMatchObject({ minHeight: 44, minWidth: 44, ...surface.style });
  expect(view.getByLabelText('トップを変更').props.style).toEqual(styles.photoThemeTopImage);
  expect(view.UNSAFE_getAllByType(View).some(node => {
    const style = StyleSheet.flatten(node.props.style);
    return style?.width === 44 && style?.height === 44 && style?.backgroundColor === surface.style.backgroundColor;
  })).toBe(true);
});

function luminance(rgb) {
  return rgb.map(n => { const s = n / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; }).reduce((sum, n, i) => sum + n * [.2126, .7152, .0722][i], 0);
}
test.each(modes)('明暗・複雑背景の各画素を想定したカメラのコントラスト: %s/%s', (mode, id) => {
  const surface = getPhotoCameraSurface(mode, getChicThemePalette(id));
  const [r, g, b, alpha] = surface.style.backgroundColor.match(/[\d.]+/g).map(Number);
  const icon = surface.icon.match(/[a-f\d]{2}/gi).map(s => parseInt(s, 16));
  for (const pixel of [[255, 255, 255], [0, 0, 0], [60, 175, 80], [240, 70, 100]]) {
    const a = luminance([r,g,b].map((n, i) => n * alpha + pixel[i] * (1 - alpha))), c = luminance(icon);
    expect((Math.max(a,c) + .05) / (Math.min(a,c) + .05)).toBeGreaterThanOrEqual(4.5);
  }
});
