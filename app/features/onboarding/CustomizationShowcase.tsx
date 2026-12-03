import React, { useMemo, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { TodayWinStrip } from '../../components/TodayWinStrip';
import { PhotoGlassProvider, getPhotoGlassTokens } from '../../components/PhotoGlass';
import { ChicPatternDecor } from '../../components/PatternDecor';
import { getChicThemePalette, getThemeTokens, type DesignMode, type ChicThemePalette } from '../../theme';
import type { Task } from '../../types';

const noop = () => undefined;
/** Presentation controls only: never applies settings or accesses personal photos. */
export function CustomizationShowcase({ initialMode = 'minimal', palette, interactive = true }: { initialMode?: DesignMode; palette?: ChicThemePalette; interactive?: boolean }) {
  const [mode, setMode] = useState<DesignMode>(initialMode === 'photo' ? 'minimal' : initialMode);
  const [photo, setPhoto] = useState(true);
  const fallback = useMemo(() => getChicThemePalette('warm'), []), p = palette ?? fallback;
  const c = getThemeTokens(mode, p.id).colors;
  const glass = useMemo(() => photo ? getPhotoGlassTokens(mode, p) : undefined, [photo, mode, p]);
  const tasks = useMemo<Task[]>(() => [{ id: 'showcase-local-todo', title: '週末の楽しみをひとつ決める', done: false, category: 'その他', priority: '中', bucket: 'now' }], []);
  return <View testID="customization-showcase" style={{ gap: 10, padding: 10, borderRadius: 16, backgroundColor: c.screenBackground }}>
    {interactive&&<View accessibilityRole="tablist" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(['minimal', 'dark', 'chic'] as const).map(value => <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: mode === value }} onPress={() => setMode(value)} style={{ minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', borderRadius: 10, borderWidth: mode === value ? 2 : 1, borderColor: mode === value ? c.primaryAccent : c.border, backgroundColor: c.surface }}><Text style={{ color: c.primaryText, fontSize: 12 }}>{value === 'minimal' ? 'mono Light' : value === 'dark' ? 'mono Dark' : 'design'}</Text></Pressable>)}</View>}
    <View style={{ borderRadius: 16, overflow: 'hidden', padding: 10, backgroundColor: c.screenBackground }}>
      {photo ? <Image accessible={false} source={require('../../assets/photo-samples/cafe.jpg')} resizeMode="cover" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} /> : mode === 'chic' ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}><ChicPatternDecor pattern="floral" accent={p.accent} warm={p.accentSoft} checkColor="warm" preview /></View> : null}
      <PhotoGlassProvider value={glass}><View pointerEvents="none"><TodayWinStrip tasks={tasks} designMode={mode} chicPattern={mode === 'chic' ? 'floral' : 'plain'} chicPalette={p} onRestore={noop} detailsEnabled={false} /></View></PhotoGlassProvider>
    </View>
    {interactive&&<Pressable accessibilityRole="switch" accessibilityLabel="紹介用の写真カスタマイズ" accessibilityState={{ checked: photo }} onPress={() => setPhoto(value => !value)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 }}><Text style={{ color: c.primaryAccent, fontSize: 13 }}>写真を添える：{photo ? 'ON' : 'OFF'}</Text></Pressable>}
    <Text style={{ color: c.secondaryText, fontSize: 12, lineHeight: 20 }}>monoにもdesignにも、好きな写真を。表示サンプルで、設定は変わりません。</Text>
  </View>;
}
