const React = require('react');
const { render, fireEvent, cleanup } = require('@testing-library/react-native');
const { View, StyleSheet, Image } = require('react-native');
const { getPhotoGlassTokens } = require('../components/PhotoGlass');
const { getApprovedPhotoGlassTokens } = require('../components/PhotoGlassApprovedPreview');
const { PhotoFixedHeader, PhotoHeaderBackdrop, photoHeaderExtent } = require('../components/PhotoFixedHeader');
const { PhotoReadableBand, SurfaceFade } = require('../components/SurfaceFade');
const { Header } = require('../components/Header');
const { getThemeTokens, getChicThemePalette } = require('../theme');
const cases = [['minimal','cool'],['dark','cool'],['chic','warm'],['chic','cool'],['chic','green'],['chic','monochrome']];
afterEach(() => { cleanup(); jest.restoreAllMocks(); });

test.each(cases)('固定面はSafe Areaから連続し、角丸/枠/影がなく、従来の内側座標と高さを保持: %s/%s', (mode, color) => {
  const p = getChicThemePalette(color), glass = getPhotoGlassTokens(mode,p), measured = jest.fn();
  const view = render(<PhotoFixedHeader glass={glass} enabled onLayout={measured}><Header designMode={mode} chicPalette={p} now={new Date('2026-12-02T10:00:00')} /></PhotoFixedHeader>);
  const frame = view.getByTestId('photo-header-band'), style = StyleSheet.flatten(frame.props.style);
  expect(style).toMatchObject({ borderWidth: 1, borderColor: 'transparent', borderRadius: 0, shadowOpacity: 0 });
  expect(style.backgroundColor).toBeUndefined();
  expect(style.paddingTop).toBe(8); expect(style.paddingHorizontal).toBe(0); expect(style.marginBottom).toBe(10);
  fireEvent(frame,'layout',{ nativeEvent: { layout: { x:0,y:0,width:390,height:88 } } }); expect(measured).toHaveBeenCalledTimes(1);
  view.unmount();
  const backdrop = render(<PhotoHeaderBackdrop glass={glass} extent={photoHeaderExtent(59,88)} />);
  expect(backdrop.getByTestId('photo-status-surface').props.style.height).toBe(147);
  expect(backdrop.getByTestId('photo-header-backdrop').props.pointerEvents).toBe('none');
  expect(backdrop.getByTestId('photo-header-edge').props.style.height).toBe(20);
  expect(backdrop.UNSAFE_getByType(SurfaceFade).props.edgeOpacity).toBe(.97);
  expect(backdrop.UNSAFE_queryByType(Image)).toBeNull();
});

test.each(cases)('承認済みのナビは無変更、Dark/designのカード・補助・操作・Modalの値も保持: %s/%s', (mode,color) => {
  const p = getChicThemePalette(color), old = getApprovedPhotoGlassTokens(mode,p), current = getPhotoGlassTokens(mode,p);
  expect(current.surfaces.navigation).toEqual(old.surfaces.navigation);
  expect(current.accent).toBe(old.accent);
  if (mode !== 'minimal') for(const role of ['card','quiet','control','modal']) expect(current.surfaces[role]).toEqual(old.surfaces[role]);
  else { expect(current.surfaces.card.backgroundColor).toBe('rgba(243,244,246,0.95)'); expect(current.indicatorAccent).toBe(getThemeTokens('minimal').colors.primaryAccent); expect(current.contentAccent).toBe('#3658C5'); expect(current.veil.opacity).toBe(.06); }
});

test.each(cases)('背景OFFは従来のヘッダー/面に戻り、Premiumと音声の操作・44pt領域を維持: %s/%s', (mode,color) => {
  jest.spyOn(require('react-native'),'useWindowDimensions').mockReturnValue({ width:320,height:667,fontScale:1.5,scale:2 });
  const p = getChicThemePalette(color), glass = getPhotoGlassTokens(mode,p), premium = jest.fn(), voice = jest.fn();
  const header = <Header photoGlass={glass} designMode={mode} chicPalette={p} now={new Date()} onVoice={voice} onPremium={premium} />;
  const view = render(<PhotoFixedHeader enabled glass={glass}>{header}</PhotoFixedHeader>);
  fireEvent.press(view.getByLabelText('Rhythm Premium')); fireEvent.press(view.getByLabelText('共通音声入力'));
  expect(premium).toHaveBeenCalledTimes(1); expect(voice).toHaveBeenCalledTimes(1);
  expect(StyleSheet.flatten(view.getByLabelText('共通音声入力').props.style)).toMatchObject({ width:44,height:44 });
  view.rerender(<PhotoFixedHeader enabled={false} glass={glass}>{header}</PhotoFixedHeader>);
  expect(view.queryByTestId('photo-header-band')).toBeNull(); expect(view.UNSAFE_getByType(PhotoReadableBand)).toBeTruthy();
  view.unmount(); const backdrop=render(<PhotoHeaderBackdrop extent={147} />); expect(backdrop.UNSAFE_queryByType(View)).toBeNull();
});

test.each([[0,88,88],[59,88,147],[0,0,0],[44,120,164],[NaN,88,0],[44,NaN,0]])('safeTop=%s/headerEnd=%s のレイアウト値だけで背面範囲を計算', (top,end,expected) => expect(photoHeaderExtent(top,end)).toBe(expected));

test.each(['floral','nightSky'])('RGBAを持つ既存テーマもヘッダーのalphaを二重適用せず、カードは保持: %s', id => {
  const p=id==='nightSky'?require('../features/design/designVisuals').getNightSkyPalette(getChicThemePalette('cool')):require('../theme').getDesignPatternThemeTokens('floral','cool');
  const glass=getPhotoGlassTokens('chic',p), old=getApprovedPhotoGlassTokens('chic',p);
  expect(glass.headerChrome.color).toMatch(/,1\)$/);
  expect(glass.headerChrome.opacity).toBe(.97);
  expect(glass.headerChrome.statusBar).toBe(id==='nightSky'?'light':'dark');
  expect(glass.surfaces.card).toEqual(old.surfaces.card);
});

const rgb = s => s.startsWith('#') ? s.slice(1).match(/../g).map(n=>parseInt(n,16)) : s.match(/[\d.]+/g).map(Number);
const lum = rgb => rgb.map(n=>{const c=n/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;}).reduce((s,n,i)=>s+n*[.2126,.7152,.0722][i],0);
const contrast = (a,b) => (Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
const composite = (color,pixel,opacity) => {const [r,g,b,a]=rgb(color);return [r,g,b].map((n,i)=>n*(opacity??a)+pixel[i]*(1-(opacity??a)));};
test.each(cases)('明/暗/高彩度背景で時計/本文は4.5、チェック枠/未達成グラフは3以上: %s/%s', (mode,color) => {
  const g=getPhotoGlassTokens(mode,getChicThemePalette(color));
  for(const pixel of [[0,0,0],[255,255,255],[20,180,80],[230,30,130]]) {
    const chrome=g.headerChrome;
    expect(contrast(rgb(chrome.statusBar==='light'?'#FFFFFF':'#000000'),composite(chrome.color,pixel,chrome.opacity))).toBeGreaterThanOrEqual(4.5);
    const card=composite(g.surfaces.card.backgroundColor,pixel);
    expect(contrast(rgb(g.text),card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(rgb(g.unchecked.borderColor),card)).toBeGreaterThanOrEqual(3);
    if(mode!=='chic')expect(contrast(rgb(g.graphTrack),card)).toBeGreaterThanOrEqual(3);
  }
});
