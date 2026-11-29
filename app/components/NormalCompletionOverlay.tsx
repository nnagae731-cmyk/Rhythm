import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Dimensions, Easing, StyleSheet, View } from 'react-native';
import Svg from 'react-native-svg';
import { AchievementJar, AchievementTreasure, type AchievementColors } from './AchievementJar';
import { jarTreasures, MONO_BAR_LIMIT, type Treasure } from '../features/feedback/achievementModel';
import { canAnimateNormal, normalFlightPath, validAchievementRect, type AchievementRect, type NormalCompletionPulse } from '../features/feedback/normalCompletion';

type NativeMeasure = { measureInWindow(callback: (x: number, y: number, width: number, height: number) => void): void };
/** Native layout, not guessed coordinates. A missing target is not animated. */
export function measureAchievementView(view: NativeMeasure | null): Promise<AchievementRect | undefined> {
  return new Promise(resolve => {
    if (!view?.measureInWindow) { resolve(undefined); return; }
    const timer = setTimeout(() => resolve(undefined), 150);
    try {
      view.measureInWindow((x, y, width, height) => { clearTimeout(timer); const rect = { x, y, width, height }; resolve(validAchievementRect(rect) ? rect : undefined); });
    } catch { clearTimeout(timer); resolve(undefined); }
  });
}
export function useAchievementReducedMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (alive) setReduced(value); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { alive = false; subscription.remove(); };
  }, []);
  return reduced;
}
export type NormalFlight = { pulse: NormalCompletionPulse; origin: { x: number; y: number }; mouth: { x: number; y: number }; landing: { x: number; y: number }; bottle: AchievementRect; item: Treasure; mono: boolean; reduced: boolean; landed: boolean; previousCount: number };
export function useNormalCompletion({ pulse, premium, blocked, mono, themeKey, host, target, ids, count, reduced }: { pulse?: NormalCompletionPulse; premium: boolean; blocked: boolean; mono: boolean; themeKey: string; host: React.RefObject<View | null>; target: React.RefObject<View | null>; ids: readonly string[]; count: number; reduced: boolean }) {
  const progress = useRef(new Animated.Value(1)).current, last = useRef(pulse?.id), generation = useRef(0), current = useRef<Animated.CompositeAnimation | undefined>(undefined);
  const [flight, setFlight] = useState<NormalFlight>();
  const latest = useRef({ ids, count }); latest.current = { ids, count };
  const stop = () => { generation.current++; current.current?.stop(); current.current = undefined; setFlight(undefined); };
  useEffect(() => {
    const state = AppState.addEventListener('change', next => { if (next !== 'active') stop(); });
    return () => { state.remove(); generation.current++; current.current?.stop(); };
  }, []);
  useEffect(() => { stop(); }, [premium, blocked, mono, themeKey, reduced]);
  useEffect(() => {
    if (!flight) return;
    // Undo/delete/sync that changes this displayed achievement cancels it.
    if (count !== flight.previousCount + flight.pulse.delta || !ids.includes(flight.pulse.treasureId)) stop();
  }, [count, ids]);
  useEffect(() => {
    if (!pulse || pulse.id === last.current) return;
    last.current = pulse.id;
    stop();
    if (!canAnimateNormal(pulse, premium, blocked, Date.now())) return;
    const token = generation.current;
    void Promise.all([measureAchievementView(host.current), measureAchievementView(target.current)]).then(([frame, destination]) => {
      if (token !== generation.current || !frame || !destination || !canAnimateNormal(pulse, premium, blocked, Date.now())) return;
      const window = Dimensions.get('window');
      if (destination.x + destination.width <= 0 || destination.y + destination.height <= 0 || destination.x >= window.width || destination.y >= window.height) return;
      const item = jarTreasures([pulse.treasureId])[0]!;
      const placed = jarTreasures(latest.current.ids).find(entry => entry.id === pulse.treasureId);
      const scale = destination.height / 184, inset = (destination.width - 160 * scale) / 2;
      const bar = Math.max(0, Math.min(MONO_BAR_LIMIT - 1, latest.current.count - 1));
      const mouth = mono ? { x: destination.x - frame.x + destination.width - (MONO_BAR_LIMIT * 5 + (MONO_BAR_LIMIT - 1) * 4) + bar * 9 + 2.5, y: destination.y - frame.y + destination.height - (9 + bar * 4) / 2 } : { x: destination.x - frame.x + destination.width / 2, y: destination.y - frame.y + 23 * scale };
      const landing = mono ? mouth : { x: destination.x - frame.x + inset + (placed?.x ?? 80) * scale, y: destination.y - frame.y + (placed?.y ?? 157) * scale };
      setFlight({ pulse, origin: { x: pulse.origin.x - frame.x, y: pulse.origin.y - frame.y }, mouth, landing, bottle: { ...destination, x: destination.x - frame.x, y: destination.y - frame.y }, item, mono, reduced, landed: false, previousCount: latest.current.count - pulse.delta });
      progress.setValue(0);
      const run = (toValue: number, duration: number, next: () => void) => { current.current = Animated.timing(progress, { toValue, duration, easing: Easing.linear, useNativeDriver: true }); current.current.start(({ finished }) => { if (finished && token === generation.current) next(); }); };
      if (reduced) { setFlight(value => value && { ...value, landed: true }); run(1, 300, () => setFlight(undefined)); }
      else run(0.7, mono ? 430 : 640, () => run(0.82, mono ? 100 : 150, () => { setFlight(value => value && { ...value, landed: true }); run(1, mono ? 170 : 210, () => setFlight(undefined)); }));
    });
  }, [pulse?.id]);
  return { flight, progress };
}

export function jarLandingRotation(progress: Animated.Value, reduced: boolean) {
  return progress.interpolate({ inputRange: [0, 0.82, 0.87, 0.92, 0.97, 1], outputRange: reduced ? ['0deg', '0deg', '0deg', '0deg', '0deg', '0deg'] : ['0deg', '0deg', '-1.2deg', '0.8deg', '-0.3deg', '0deg'] });
}

export function AchievementGraph({ count, flight, progress, accent, muted, textColor, numberStyle, barsStyle, barStyle, celebration }: { count: number; flight?: NormalFlight; progress: Animated.Value; accent: string; muted: string; textColor: string; numberStyle: object; barsStyle: object; barStyle: object; celebration?: { reduced: boolean } }) {
  const displayed = flight && !flight.landed ? flight.previousCount : count;
  return <><Animated.Text testID="achievement-number" style={[numberStyle, { color: textColor }, flight && { opacity: progress.interpolate({ inputRange: [0, 0.7, 0.82, 1], outputRange: [0.8, 0.8, 1, 1] }) }]}>{String(displayed).padStart(2, '0')}</Animated.Text><View style={barsStyle}>{Array.from({ length: MONO_BAR_LIMIT }, (_, index) => {
    const height = index < count ? 9 + index * 4 : 4, newlyAdded = flight && !flight.reduced && index >= flight.previousCount && index < count;
    const glowAt = celebration?.reduced ? 0.36 : 0.32 + index * 0.035;
    return <Animated.View key={index} testID="achievement-bar" style={[barStyle, { height, backgroundColor: index < Math.min(MONO_BAR_LIMIT, count) ? accent : muted }, newlyAdded ? { transform: [{ translateY: progress.interpolate({ inputRange: [0, 0.7, 0.82, 0.92, 1], outputRange: [height * 0.475, height * 0.475, -height * 0.04, height * 0.015, 0] }) }, { scaleY: progress.interpolate({ inputRange: [0, 0.7, 0.82, 0.92, 1], outputRange: [0.05, 0.05, 1.08, 0.97, 1] }) }] } : undefined]}>
      {celebration && index < Math.min(MONO_BAR_LIMIT, count) && <Animated.View testID="achievement-bar-glow" pointerEvents="none" style={{ position: 'absolute', left: -1, right: -1, top: -1, bottom: -1, borderRadius: 2, backgroundColor: accent, shadowColor: accent, shadowOpacity: 0.85, shadowRadius: 5, opacity: progress.interpolate({ inputRange: [0, glowAt, glowAt + 0.05, glowAt + 0.14, 1], outputRange: [0, 0, 0.85, 0, 0] }) }} />}
    </Animated.View>;
  })}</View></>;
}

export function NormalCompletionOverlay({ flight, progress, colors }: { flight?: NormalFlight; progress: Animated.Value; colors: AchievementColors }) {
  if (!flight) return null;
  const { origin, mouth, landing, item, mono, reduced } = flight;
  const path = normalFlightPath(origin, mouth, landing, mono);
  const fly = { transform: [{ translateX: progress.interpolate({ inputRange: path.input, outputRange: path.x.map(x => x - 16) }) }, { translateY: progress.interpolate({ inputRange: path.input, outputRange: path.y.map(y => y - 16) }) }, { scale: progress.interpolate({ inputRange: [0, 0.15, 0.7, 0.82, 1], outputRange: mono ? [0.7, 1, 0.6, 0.2, 0.01] : [0.75, 1.05, 0.65, 78 / 184, 78 / 184] }) }, { rotate: progress.interpolate({ inputRange: [0, 0.62, 0.82, 1], outputRange: mono ? ['0deg', '0deg', '0deg', '0deg'] : ['0deg', '110deg', '0deg', '0deg'] }) }] };
  return <View testID="normal-completion-overlay" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { overflow: 'visible', zIndex: 20 }]}>
    {!reduced && <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: 32, height: 32 }, fly]}>{mono ? <View style={{ margin: 11, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent, shadowColor: colors.accent, shadowOpacity: 1, shadowRadius: 8 }} /> : <Svg width={32} height={32} viewBox="-16 -16 32 32"><AchievementTreasure item={{ ...item, x: 0, y: 0, rotation: item.rotation }} colors={colors} /></Svg>}</Animated.View>}
    {!mono && <Animated.View testID="normal-jar-foreground" style={{ position: 'absolute', left: flight.bottle.x, top: flight.bottle.y, width: flight.bottle.width, height: flight.bottle.height, transform: [{ rotate: jarLandingRotation(progress, reduced) }] }}><AchievementJar ids={[]} colors={colors} width={flight.bottle.width} height={flight.bottle.height} layer="front" /></Animated.View>}
    <Animated.View style={{ position: 'absolute', left: landing.x - 13, top: landing.y - 13, width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: colors.accent, opacity: progress.interpolate({ inputRange: reduced ? [0, 0.35, 1] : [0, 0.7, 0.85, 1], outputRange: reduced ? [0, 0.65, 0] : [0, 0, 0.75, 0] }), transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: reduced ? [1, 1.05] : [0.5, 1.4] }) }] }} />
    {mono && <Animated.Text style={{ position: 'absolute', left: landing.x - 8, top: landing.y - 42, color: colors.accent, fontSize: 12, fontWeight: '700', opacity: progress.interpolate({ inputRange: [0, 0.7, 0.82, 1], outputRange: [0, 0, 1, 0] }), transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: reduced ? [0, 0] : [8, -7] }) }] }}>＋{flight.pulse.delta}</Animated.Text>}
  </View>;
}
