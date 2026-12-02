import React, { useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { PhotoGlassScreenPreview, type PhotoGlassPreviewScreen } from './PhotoGlassScreenPreview';
import type { TimeTab } from '../types';
import { Header } from './Header';
import { HomeScreen } from '../screens/HomeScreen';
import { TodayWinStrip } from './TodayWinStrip';
import { PhotoEntrySheet, PhotoTopEntry } from './PhotoEntry';
import { TaskModal } from './TaskModal';
import { CompactNumberSetting } from './SettingsControls';
import { hasPremiumAccess } from '../premiumAccess';
import * as dates from '../features/schedule/dateTimeUtils';
import { BottomNav, getBottomNavTopOffset } from './BottomNav';
import { PhotoFixedHeader, PhotoHeaderBackdrop, photoHeaderExtent } from './PhotoFixedHeader';
import { getApprovedPhotoGlassTokens } from './PhotoGlassApprovedPreview';
import { PhotoGlassProvider, getPhotoGlassTokens } from './PhotoGlass';
import { PhotoCameraSurfaceProvider } from './PhotoCameraSurface';
import { PhotoReadableBand } from './SurfaceFade';
import { styles } from '../styles/appStyles';
import { getChicThemePalette, getThemeTokens, type DesignMode, type ChicCheckColor } from '../theme';
import { dateKey } from '../features/schedule/dateTimeUtils';
import type { Task } from '../types';

const noop = () => undefined;
const now = new Date('2026-12-02T10:00:00+09:00');
const tasks: Task[] = [
  { id: 'preview-1', title: '旅行の持ち物を確認する', category: 'その他', priority: '中', bucket: 'now', done: false, scheduledDate: dateKey(now) },
  { id: 'preview-2', title: 'カフェで読書する', category: 'その他', priority: '中', bucket: 'now', done: false, scheduledDate: dateKey(now) },
];
const photos = [
  { label: '明るい海', source: require('../assets/photo-samples/sea.jpg') },
  { label: '暗めのカフェ', source: require('../assets/photo-samples/cafe.jpg') },
  { label: '情報量の多い花', source: require('../assets/photo-samples/flowers.jpg') },
] as const;

/** Existing inert preview host only; production camera/Header/HomeScreen, fake
 * tasks and bundled samples. No access to storage, purchases, ads or CloudKit. */
export function PhotoCameraPreview({ glassComparison = false }: { glassComparison?: boolean }) {
  const [screen,setScreen]=useState<PhotoGlassPreviewScreen>('home');
  const [timeTab,setTimeTab]=useState<TimeTab>('departure'),[premium,setPremium]=useState(false);
  const [mode, setMode] = useState<DesignMode>('minimal');
  const [color, setColor] = useState<ChicCheckColor>('cool'), [photo, setPhoto] = useState(0);
  const [enabled, setEnabled] = useState(true), [top, setTop] = useState(false), [narrow, setNarrow] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [editor, setEditor] = useState<'before' | 'after'>();
  const [sheet, setSheet] = useState<'before' | 'after'>();
  const palette = getChicThemePalette(color), colors = getThemeTokens(mode, palette.id).colors;
  const comparisonPhotos = glassComparison ? [...photos, { label: '暗い夜景', source: { uri: '/photo-glass/night.jpg' } }, { label: '森林・木々', source: { uri: '/photo-glass/forest.jpg' } }] : photos;
  const selectedPhoto = comparisonPhotos[photo] ?? photos[0];
  const glass = React.useMemo(() => getPhotoGlassTokens(mode, palette), [mode, palette]);
  const approvedGlass = React.useMemo(() => getApprovedPhotoGlassTokens(mode, palette), [mode, palette]);
  const uri = Image.resolveAssetSource(selectedPhoto.source).uri, width = narrow ? 320 : 390;
  const control = (label: string, onPress: () => void) => <Pressable key={label} accessibilityRole="button" onPress={onPress} style={{ minHeight: 44, padding: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 8, justifyContent: 'center' }}><Text style={{ color: colors.primaryText }}>{label}</Text></Pressable>;
  return <View style={{ flex: 1, backgroundColor: colors.screenBackground }}>
    <View style={{ padding: 8, gap: 6 }}><Text style={{ color: colors.primaryText }}>{glassComparison ? 'B-2：全5タブ ガラス風UI比較' : 'B-2追加：カメラ入口の比較（他のサーフェスは未調整）'}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
        {glassComparison && <>{(['home','timeline','analysis','wish','settings'] as const).map((id,i)=>control(['ToDo','予定','分析','叶えたいこと','設定'][i]!,()=>setScreen(id)))}{(['departure','deadline','calendar','focus'] as const).map((id,i)=>control(['出発','スケジュール','予定表','集中'][i]!,()=>{setScreen('timeline');setTimeTab(id);} ))}{control(premium?'Premium':'Free',()=>setPremium(!premium))}</>}
        {control('mono Light', () => setMode('minimal'))}{control('mono Dark', () => setMode('dark'))}
        {control('design寒色', () => { setMode('chic'); setColor('cool'); })}{control('design暖色', () => { setMode('chic'); setColor('warm'); })}
        {glassComparison && control('design緑', () => { setMode('chic'); setColor('green'); })}{glassComparison && control('designモノトーン', () => { setMode('chic'); setColor('monochrome'); })}
        {comparisonPhotos.map((item, index) => control(item.label, () => setPhoto(index)))}
        {control(enabled ? '背景ON' : '背景OFF', () => setEnabled(!enabled))}{control(top ? 'トップ写真あり' : 'トップ写真なし', () => setTop(!top))}{control(narrow ? '320px' : '390px', () => setNarrow(!narrow))}
      </View>
    </View>
    <ScrollView horizontal contentContainerStyle={{ flexDirection: 'row', gap: 12, padding: 8, alignItems: 'flex-start' }}>
      {(['before', 'after'] as const).map(version => <View testID="photo-preview-phone" key={version} style={{ width, minWidth: width, flexShrink: 0, height: 760, overflow: 'hidden', borderRadius: 16, backgroundColor: colors.screenBackground }}>
        <Text style={{ padding: 8, color: colors.primaryText }}>{version === 'before' ? '変更前' : '変更後'}・{width}px</Text>
        <View style={{ flex: 1 }}>
          {enabled && <Image source={selectedPhoto.source} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" />}
          {glassComparison && (version === 'after' || screen === 'home') && enabled && glass.veil && <View pointerEvents="none" style={{ position: 'absolute', width: '100%', height: '100%', backgroundColor: glass.veil.color, opacity: glass.veil.opacity }} />}
          {glassComparison && (version === 'after' || screen === 'home') && enabled && <PhotoHeaderBackdrop glass={glass} extent={photoHeaderExtent(44, headerHeight)} />}
          {glassComparison && <View testID="preview-safe-area" style={{ height: 44 }} />}
          <PhotoGlassProvider value={glassComparison && enabled && (version === 'after' || screen === 'home') ? glass : undefined}>
          <PhotoCameraSurfaceProvider value={(glassComparison || version === 'after') && enabled}>
            {glassComparison && (version === 'after' || screen === 'home') ? <PhotoFixedHeader glass={enabled ? glass : undefined} enabled={enabled} color={colors.surface} onLayout={event => { const height = event.nativeEvent.layout.height; setHeaderHeight(current => current === height ? current : height); }}><Header photoGlass={enabled ? glass : undefined} designMode={mode} chicPalette={palette} now={now} onVoice={noop} onPremium={noop} /></PhotoFixedHeader> : <PhotoReadableBand testID="photo-header-band" glass={glassComparison && enabled && screen==='home' ? glass : undefined} enabled={enabled} color={colors.surface}><Header photoGlass={glassComparison && enabled && screen==='home' ? glass : undefined} designMode={mode} chicPalette={palette} now={now} onVoice={glassComparison ? noop : undefined} onPremium={glassComparison ? noop : undefined} /></PhotoReadableBand>}
            <PhotoTopEntry label="ホームのトップ画" onPress={() => setSheet(version)} uri={top ? uri : undefined} designMode={mode} chicPalette={palette} style={styles.photoThemeTopImage} imageStyle={styles.photoThemeTopImageContent} />
            <ScrollView testID={'photo-preview-scroll-'+version} style={glassComparison && enabled && version==='after'?{marginBottom:getBottomNavTopOffset(mode),overflow:'hidden'}:undefined} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: glassComparison ? enabled && version==='after' ? 24 : 110 : 32 }}>
              {screen !== 'home' ? <PhotoGlassScreenPreview screen={screen} mode={mode} color={color} palette={palette} now={now} tasks={tasks} timeTab={timeTab} premium={premium} /> :
              <HomeScreen tasks={tasks} allTasks={tasks} now={now} completionIcon="✓" designMode={mode} chicPalette={palette} photoBackgroundVisible={enabled} selectionMode={false} selectedTaskIds={[]}
                onAdd={glassComparison ? () => setEditor(version) : noop} onOpenFocus={noop} onToggle={noop} onToggleSubtask={noop} onUpdateTaskList={noop} onCompleteParent={noop} onEdit={noop} onToggleSelection={noop} onSelectionMode={noop} onCompleteSelected={noop} onDeleteSelected={noop} onDelete={noop} onSkip={noop} onDuplicate={noop} onSaveTemplate={noop} onPostpone={noop} onBucket={noop}
                styles={styles} helpers={{ dateKey, getThemeTokens }} renderTodayWinStrip={items => <TodayWinStrip tasks={items} designMode={mode} chicPalette={palette} chicPattern="plain" onRestore={noop} detailsEnabled={false} />} /> }
            </ScrollView>
            {glassComparison && <BottomNav photoGlass={enabled ? version === 'after' || screen==='home' ? glass : undefined : undefined} screen={screen} designMode={mode} chicPalette={palette} onChange={setScreen} />}
          </PhotoCameraSurfaceProvider>
          </PhotoGlassProvider>
        </View>
      </View>)}
    </ScrollView>
    {glassComparison && editor && <TaskModal visible photoGlass={enabled ? editor === 'after' ? glass : approvedGlass : undefined} designMode={mode} chicPalette={palette} planTier="premium" templates={[]} savedTemplates={[]} onPremium={noop} onClose={() => setEditor(undefined)} onSave={() => false} styles={styles} helpers={{ ...dates, getThemeTokens, hasPremiumAccess, summarizePremiumTaskTemplate: () => '' }} components={{ CompactNumberSetting }} />}
    <PhotoEntrySheet visible={Boolean(sheet)} initialTarget="home" photoTheme={{ placement: 'background', backgroundEnabled: enabled, imageUri: uri, topImageUris: top ? { home: uri } : {} }} designMode={mode} chicPalette={palette} onClose={() => setSheet(undefined)} onPick={noop} onAdjust={noop} onRemove={noop} onBackgroundEnabled={setEnabled} canChooseWithoutReward={() => true} />
  </View>;
}

export function PhotoGlassPreview() {
  return <PhotoCameraPreview glassComparison />;
}
