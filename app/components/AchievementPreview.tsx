import React, { useEffect, useRef, useState } from 'react';
import { AppState, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { TodayWinStrip } from './TodayWinStrip';
import { AchievementCeremonyStage, useCeremonyPlayback } from './AchievementCeremonyStage';
import { measureAchievementView, useAchievementReducedMotion } from './NormalCompletionOverlay';
import { normalCompletionPulse, type CompletionOrigin, type NormalCompletionPulse } from '../features/feedback/normalCompletion';
import { completedTreasureIds } from '../features/feedback/achievementModel';
import { dateKey } from '../features/schedule/dateTimeUtils';
import { getChicThemePalette, getThemeTokens, type ChicThemePalette, type ChicPattern, type DesignMode } from '../theme';
import type { Task } from '../types';

function sampleTasks(): Task[] {
  return [0, 1, 2].map(index => ({ id: `achievement-sample-${index}`, title: index === 2 ? 'サンプルToDo' : 'サンプルの達成', done: index < 2, completedAt: index < 2 ? new Date().toISOString() : undefined, scheduledDate: dateKey(), category: 'その他', priority: '中' }));
}

/** Own ephemeral samples only. No production task callbacks, account lookup,
 * daily ledger, purchases, sound, notifications, storage or sync are injected. */
export function AchievementPreview({ designMode, chicPalette, chicPattern = 'plain', photoUri, onClose }: { designMode: DesignMode; chicPalette?: ChicThemePalette; chicPattern?: ChicPattern; photoUri?: string; onClose(): void }) {
  const [mode, setMode] = useState<DesignMode>(designMode), [tasks, setTasks] = useState(sampleTasks);
  const [pulse, setPulse] = useState<NormalCompletionPulse>();
  const current = useRef(tasks); current.current = tasks;
  const sequence = useRef(0), operation = useRef(0), origin = useRef<CompletionOrigin | undefined>(undefined);
  const anchor = useRef<View>(null), host = useRef<View>(null), normalButton = useRef<View>(null);
  const reduced = useAchievementReducedMotion(), playback = useCeremonyPlayback(reduced);
  const mono = mode === 'minimal' || mode === 'dark', palette = chicPalette ?? getChicThemePalette('cool');
  const theme = getThemeTokens(mode, palette.id), dark = mode === 'dark' || (!mono && palette.id === 'nightSky');
  const colors = mono ? { accent: theme.colors.primaryAccent, strong: theme.colors.primaryText, soft: theme.colors.softAccent, surface: theme.colors.surface, border: theme.colors.border } : { accent: palette.accent, strong: palette.accentStrong, soft: palette.accentSoft, surface: palette.cardSurface, border: palette.border };
  const text = mono ? theme.colors.primaryText : palette.textPrimary, secondaryText = mono ? theme.colors.secondaryText : palette.textSecondary;
  const key = `${mode}:${palette.id}`, latestKey = useRef(key); latestKey.current = key;
  useEffect(() => { operation.current++; playback.stop(); setPulse(undefined); }, [key, playback.stop]);
  useEffect(() => {
    const background = AppState.addEventListener('change', state => { if (state !== 'active') operation.current++; });
    return () => { operation.current++; background.remove(); };
  }, []);
  const saveSample = (next: Task[]) => { current.current = next; setTasks(next); };
  const completeSample = async () => {
    const token = ++operation.current, startedTheme = key;
    playback.stop();
    let point = origin.current; origin.current = undefined;
    if (!point || Date.now() - point.at > 1000) {
      const measured = await measureAchievementView(normalButton.current);
      point = measured ? { x: measured.x + measured.width / 2, y: measured.y + measured.height / 2, at: Date.now() } : undefined;
    }
    if (token !== operation.current || startedTheme !== latestKey.current || AppState.currentState !== 'active') return;
    const next = current.current.slice(), id = ++sequence.current;
    const task = next.find(item => !item.done) ?? { ...sampleTasks()[2]!, id: `achievement-sample-extra-${id}` };
    const completed = { ...task, done: true, completedAt: new Date().toISOString() };
    const result = next.filter(item => item.id !== task.id);
    result.push(completed, { ...task, id: `achievement-sample-next-${id}`, done: false, completedAt: undefined });
    saveSample(result);
    setPulse(normalCompletionPulse({ id, now: Date.now(), premiumVerified: true, foreground: true, uiOperation: true, source: 'manual', completed: [completed], origin: point }));
  };
  const celebrateSample = async () => {
    const token = ++operation.current, startedTheme = key;
    playback.stop(); setPulse(undefined);
    const [source, frame] = await Promise.all([measureAchievementView(anchor.current), measureAchievementView(host.current)]);
    if (token !== operation.current || startedTheme !== latestKey.current || AppState.currentState !== 'active') return;
    const done = current.current.map(task => task.done ? task : { ...task, done: true, completedAt: new Date().toISOString() });
    saveSample(done);
    const ids = completedTreasureIds(done, dateKey(), dateKey), id = ++sequence.current;
    playback.start({ candidate: { id, at: Date.now(), day: dateKey(), lastRoutine: false, treasureId: ids[ids.length - 1] }, ids, count: ids.length, hasTasks: true, hasRoutines: false, source: source && frame ? { ...source, x: source.x - frame.x, y: source.y - frame.y } : undefined });
  };
  const button = { minHeight: 48, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.border, justifyContent: 'center' as const, alignItems: 'center' as const };
  return <View testID="achievement-preview" onTouchStart={event => { const point = event.nativeEvent; origin.current = Number.isFinite(point.pageX) && Number.isFinite(point.pageY) ? { x: point.pageX, y: point.pageY, at: Date.now() } : undefined; }} style={{ flex: 1, backgroundColor: mono ? theme.colors.screenBackground : palette.background }} accessibilityViewIsModal>
    {mode === 'photo' && photoUri && <Image testID="achievement-preview-photo" accessibilityElementsHidden source={{ uri: photoUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
    <View style={{ padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: mode === 'photo' ? palette.cardSurface : undefined }}>
      <Text accessibilityRole="header" style={{ color: text, fontSize: 18, fontWeight: '800', flexShrink: 1 }}>達成演出プレビュー</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="達成演出プレビューを閉じる" onPress={() => { operation.current++; playback.stop(); onClose(); }} style={button}><Text style={{ color: text }}>閉じる</Text></Pressable>
    </View>
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Text style={{ color: secondaryText, backgroundColor: mode === 'photo' ? palette.cardSurface : undefined, padding: mode === 'photo' ? 8 : 0, fontSize: 13, lineHeight: 21 }}>サンプル専用です。実際のToDo・達成履歴・1日1回の記録には影響しません。広告や購入は不要です。</Text>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 16 }}>
        {([{ value: designMode === 'photo' ? 'photo' : 'chic', label: 'Design／Photo' }, { value: 'minimal', label: 'Mono Light' }, { value: 'dark', label: 'Mono Dark' }] as const).map(item => <Pressable key={item.value} accessibilityRole="tab" accessibilityState={{ selected: mode === item.value }} onPress={() => setMode(item.value)} style={[button, { backgroundColor: mode === item.value ? colors.soft : colors.surface }]}><Text style={{ color: colors.strong }}>{item.label}</Text></Pressable>)}
      </View>
      <View ref={normalButton} collapsable={false}><Pressable accessibilityRole="button" accessibilityLabel="通常完了演出を試す" onPress={() => { void completeSample(); }} style={[button, { backgroundColor: colors.surface, marginBottom: 10 }]}><Text style={{ color: colors.strong, fontWeight: '700' }}>通常完了を試す</Text></Pressable></View>
      <Pressable accessibilityRole="button" accessibilityLabel="全完了セレモニーを試す" onPress={() => { void celebrateSample(); }} style={[button, { backgroundColor: colors.surface, marginBottom: 20 }]}><Text style={{ color: colors.strong, fontWeight: '700' }}>全完了を試す</Text></Pressable>
      <TodayWinStrip key={key} tasks={tasks} designMode={mode} chicPattern={chicPattern} chicPalette={palette} onRestore={() => undefined} onToggleTask={() => { void completeSample(); }} premiumVisuals completionPulse={pulse} ceremonyAnchor={anchor} ceremonyActive={Boolean(playback.presentation)} visualsBlocked={Boolean(playback.presentation)} detailsEnabled={false} />
    </ScrollView>
    <AchievementCeremonyStage {...playback} reduced={reduced} mono={mono} dark={dark} colors={colors} host={host} onSkip={() => { operation.current++; playback.stop(); }} />
  </View>;
}
