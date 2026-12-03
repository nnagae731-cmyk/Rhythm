import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Dimensions, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg from 'react-native-svg';
import { ceremonyPalette, ceremonyLayout, CEREMONY_MAIN_MESSAGE, CEREMONY_SUB_MESSAGE } from '../features/feedback/allDone';
import { jarTreasures } from '../features/feedback/achievementModel';
import { type AchievementRect } from '../features/feedback/normalCompletion';
import { AchievementJar, AchievementTreasure, type AchievementColors } from './AchievementJar';
import {ceremonyDropPath,ceremonyLandingDelay,CEREMONY_IMPACT,CEREMONY_DROP_END} from '../features/feedback/ceremonyVisuals';
import {CeremonyLight} from './CeremonyLight';
import { AchievementGraph } from './NormalCompletionOverlay';

export type CeremonyCandidate = { id: number; at: number; day: string; lastRoutine: boolean; treasureId?: string };
export type CeremonyPresentation = { candidate: CeremonyCandidate; ids: string[]; count: number; hasTasks: boolean; hasRoutines: boolean; source?: AchievementRect; targetIds?: string[] };

/** Shared UI playback for production and isolated samples. No account, storage,
 * task mutation, entitlement grant, notification, or sync operations here. */
export function useCeremonyPlayback(reduced: boolean, onActive?: (active: boolean) => void) {
  const progress = useRef(new Animated.Value(0)).current;
  const [presentation, setPresentation] = useState<CeremonyPresentation>();
  const [landed, setLanded] = useState(false);
  const active = useRef(onActive); active.current = onActive;
  const generation = useRef(0), animation = useRef<Animated.CompositeAnimation | undefined>(undefined);
  const landingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const stop = useCallback(() => {
    generation.current++; animation.current?.stop(); animation.current = undefined;
    clearTimeout(landingTimer.current); landingTimer.current=undefined; setPresentation(undefined); active.current?.(false);
  }, []);
  const start = useCallback((next: CeremonyPresentation) => {
    stop(); const token = generation.current;
    setLanded(next.candidate.lastRoutine || reduced || !jarTreasures(next.ids).some(item => item.id === next.candidate.treasureId));
    progress.setValue(0); setPresentation(next); active.current?.(true);
    // Keep the approved entrance/landing speed; add reading time and a softer return.
    const entrance = reduced ? 836 : 1216;
    const hold = reduced ? 1264 : 1804;
    const exit = reduced ? 900 : 1180;
    animation.current = Animated.sequence([
      Animated.timing(progress, { toValue: 0.38, duration: entrance, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(progress, { toValue: 0.7, duration: hold, easing:Easing.linear, useNativeDriver: true }),
      Animated.timing(progress, { toValue: 1, duration: exit, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
    ]);
    if(!reduced&&!next.candidate.lastRoutine&&jarTreasures(next.ids).some(item=>item.id===next.candidate.treasureId))landingTimer.current = setTimeout(() => { landingTimer.current=undefined;if (token === generation.current) setLanded(true); }, ceremonyLandingDelay(false));
    animation.current.start(({ finished }) => { clearTimeout(landingTimer.current); if (finished && token === generation.current) stop(); });
  }, [progress, reduced, stop]);
  useEffect(() => { stop(); }, [reduced, stop]);
  useEffect(() => {
    const background = AppState.addEventListener('change', state => { if (state !== 'active') stop(); });
    const resize = Dimensions.addEventListener('change', stop);
    return () => { generation.current++; animation.current?.stop(); clearTimeout(landingTimer.current); background.remove(); resize.remove(); };
  }, [stop]);
  return { presentation, landed, progress, start, stop };
}

export function AchievementCeremonyStage({ presentation, progress, landed, reduced, mono, dark = false, colors, host, onSkip }: {
  presentation?: CeremonyPresentation; progress: Animated.Value; landed: boolean; reduced: boolean; mono: boolean; dark?: boolean; colors: AchievementColors;
  host?: React.RefObject<View | null>; onSkip(): void;
}) {
  const [bounds, setBounds] = useState(() => Dimensions.get('window'));
  const size = bounds;
  const { centerX, centerY, scale, messageY } = ceremonyLayout(size.width, size.height, mono, Dimensions.get('window').fontScale ?? 1);
  const ink = ceremonyPalette(colors, dark, mono);
  const source = presentation?.source, x = source?.x ?? centerX, y = source?.y ?? centerY;
  const movement = { transform: [{ translateX: progress.interpolate({ inputRange: [0, 0.27, 0.72, 1], outputRange: reduced ? [centerX, centerX, centerX, centerX] : [x, centerX, centerX, x] }) }, { translateY: progress.interpolate({ inputRange: [0, 0.27, 0.72, 1], outputRange: reduced ? [centerY, centerY, centerY, centerY] : [y, centerY, centerY, y] }) }, { scale: progress.interpolate({ inputRange: [0, 0.27, 0.72, 1], outputRange: reduced ? [scale, scale, scale, scale] : [source ? 1 : 0.85, scale, scale, source ? 1 : 0.85] }) }, { rotate: progress.interpolate({ inputRange: [0, 0.28, 0.33, 0.37, 0.42, 1], outputRange: reduced || mono ? ['0deg', '0deg', '0deg', '0deg', '0deg', '0deg'] : ['0deg', '0deg', '-1.2deg', '0.8deg', '0deg', '0deg'] }) }] };
  const lastItem = presentation&&!presentation.candidate.lastRoutine ? jarTreasures(presentation.ids).find(item => item.id === presentation.candidate.treasureId) : undefined;
  const treasurePath = lastItem ? ceremonyDropPath(lastItem) : undefined;
  const impact=reduced||!lastItem? .38:CEREMONY_IMPACT;
  return <View ref={host} collapsable={false} accessibilityViewIsModal={Boolean(presentation)} onLayout={event => { const { width, height } = event.nativeEvent.layout; if (width > 0 && height > 0) setBounds(current => current.width === width && current.height === height ? current : { ...current, width, height }); }} pointerEvents={presentation ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, { zIndex: 1000 }]}>
    {presentation && <View testID="all-done-ceremony" accessibilityViewIsModal style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: ink.backdrop, opacity: progress.interpolate({ inputRange: [0, 0.18, 0.78, 1], outputRange: [0, mono ? 1 : 0.94, mono ? 1 : 0.94, 0] }) }]} />
      <Animated.View testID={mono?'ceremony-mono-hero':'ceremony-design-hero'} pointerEvents="none" style={[{ position: 'absolute', width: 82, height: 78 }, movement]}>
        <Animated.View pointerEvents="none" testID="ceremony-halo" style={{position:'absolute',left:-12,top:-12,width:106,height:102,opacity:progress.interpolate({inputRange:[0,impact,impact+.08,.83,1],outputRange:[0,0,.85,.3,0]}),transform:[{scale:progress.interpolate({inputRange:[0,impact,.78,1],outputRange:reduced?[1,1,1,1]:[.86,.86,1.18,1.18]})}]}}><CeremonyLight colors={colors} mono={mono} dark={dark}/></Animated.View>
        {mono ? <View style={{ width: 82, height: 78, alignItems: 'center' }}><AchievementGraph count={presentation.count} progress={progress} accent={colors.accent} muted={colors.soft} textColor={ink.ink} celebration={{ reduced }} numberStyle={{ fontSize: 32, fontWeight: '300' }} barsStyle={{ height: 38, flexDirection: 'row', alignItems: 'flex-end', gap: 4 }} barStyle={{ width: 5, borderRadius: 1 }} /></View> : <>
          <AchievementJar ids={presentation.ids} colors={colors} layer="back" showRibbon={false} ceremony omitId={!landed && !presentation.candidate.lastRoutine ? lastItem?.id : undefined} />
          <Animated.View pointerEvents="none" style={{position:'absolute',left:0,top:0,width:82,height:78,opacity:progress.interpolate({inputRange:[0,impact,impact+.06,.82,1],outputRange:[0,0,.8,.2,0]})}}><CeremonyLight colors={colors} inside dark={dark} x={lastItem?.x??80} y={lastItem?.y??128}/></Animated.View>
          {!landed && lastItem && treasurePath && <Animated.View testID="ceremony-last-treasure" style={{opacity:progress.interpolate({inputRange:[0,.27,.3,CEREMONY_DROP_END,1],outputRange:[0,0,1,1,0]}), position: 'absolute', left: 0, top: 0, width: 32, height: 32, transform: [{ translateX: progress.interpolate({ inputRange: treasurePath.input, outputRange: treasurePath.x.map(value => value - 16) }) }, { translateY: progress.interpolate({ inputRange: treasurePath.input, outputRange: treasurePath.y.map(value => value - 16) }) }, { scale: 78 / 184 }, { rotate: progress.interpolate({ inputRange: [0, .30, CEREMONY_IMPACT, CEREMONY_DROP_END, 1], outputRange: ['-35deg', '55deg', '0deg', '0deg', '0deg'] }) }] }}><Svg width={32} height={32} viewBox="-16 -16 32 32"><AchievementTreasure item={{ ...lastItem, x: 0, y: 0 }} colors={colors} /></Svg></Animated.View>}
          <View pointerEvents="none" testID="ceremony-front-glass" style={StyleSheet.absoluteFill}><AchievementJar ids={[]} colors={colors} layer="front" showRibbon={false} ceremony /></View>
        </>}
        {mono ? <Animated.Text style={{ position: 'absolute', top: -24, left: 26, color: ink.glow, fontSize: 28, opacity: progress.interpolate({ inputRange: [0, impact, impact+.07, .84, 1], outputRange: [0, 0, 1, 1, 0] }) }}>✓</Animated.Text> : !reduced && Array.from({ length: 8 }, (_, index) => {
          const angle = index * Math.PI / 4;
          return <Animated.View testID="ceremony-light-particle" key={index} style={{ position: 'absolute', left: 39, top: 38, width: index % 2 ? 2 : 3, height: index % 2 ? 2 : 3, borderRadius: 2, backgroundColor: colors.accent, opacity: progress.interpolate({ inputRange: [0, impact, impact+.07, .84, 1], outputRange: [0, 0, 1, 0, 0] }), transform: [{ translateX: progress.interpolate({ inputRange: [0, impact, .84, 1], outputRange: [0, 0, Math.cos(angle) * 66, Math.cos(angle) * 66] }) }, { translateY: progress.interpolate({ inputRange: [0, impact, .84, 1], outputRange: [0, 0, Math.sin(angle) * 66, Math.sin(angle) * 66] }) }] }} />;
        })}
      </Animated.View>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', top: messageY, left: 24, right: 24, alignItems: 'center', opacity: progress.interpolate({ inputRange: [0, impact-.04, impact+.08, .84, 1], outputRange: [0, 0, 1, 1, 0] }) }}><Text accessibilityRole="header" accessibilityLabel={CEREMONY_MAIN_MESSAGE} style={{ color: ink.ink, fontSize: 32, lineHeight: 44, fontWeight: '600', letterSpacing:.5, textAlign: 'center' }}>{CEREMONY_MAIN_MESSAGE.replace('、', '、\n')}</Text><Text style={{ color: ink.ink, fontSize: 18, lineHeight: 28, marginTop: 12, textAlign: 'center' }}>{CEREMONY_SUB_MESSAGE}</Text></Animated.View>
      <Pressable accessibilityRole="button" accessibilityLabel="達成セレモニーをスキップ" onPress={onSkip} style={{ position: 'absolute', right: 20, top: 60, minWidth: 70, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24, backgroundColor: colors.surface }}><Text style={{ color: colors.strong }}>スキップ</Text></Pressable>
    </View>}
  </View>;
}
