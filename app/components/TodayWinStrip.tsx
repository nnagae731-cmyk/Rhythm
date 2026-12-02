import { usePhotoGlass } from './PhotoGlass';
import React, { useEffect, useState } from 'react';
import Svg from 'react-native-svg';
import { AchievementGraph, NormalCompletionOverlay, jarLandingRotation, useAchievementReducedMotion, useNormalCompletion } from './NormalCompletionOverlay';
import { canAnimateNormal, type NormalCompletionPulse } from '../features/feedback/normalCompletion';
import { AchievementJar, AchievementTreasure } from './AchievementJar';
import { completedTreasureIds, jarTreasures, JAR_ITEM_LIMIT } from '../features/feedback/achievementModel';
import { BThemeRibbonDecoration } from './BThemeRibbonDecoration';
import { CThemeRibbonDecoration } from './CThemeRibbonDecoration';
import { dateKey } from '../features/schedule/dateTimeUtils';
import { isRegularVisibleTask, normalizeTaskDateKey } from '../features/schedule/scheduleConflict';
import { isTaskSkippedOnDate } from '../features/tasks/repeatUtils';
import { selectCurrentTask } from '../features/tasks/taskSelectors';
import { styles } from '../styles/appStyles';
import { ChicPattern, ChicThemePalette, getThemeTokens } from '../theme';
import { Task, ThemeMode } from '../types';
import { Animated, Easing, Modal, Pressable, Text, View } from 'react-native';

export function TodayWinStrip({ tasks, designMode, chicPattern, chicPalette, onRestore, onOpenCompleted, onOpenFocus, onToggleTask, onOpenTaskActions, selectionMode = false, selectedTaskIds = [], completionPulse, premiumVisuals = false, visualsBlocked = false, ceremonyAnchor, ceremonyActive = false, detailsEnabled = true }: { tasks: Task[]; designMode: ThemeMode; chicPattern: ChicPattern; chicPalette: ChicThemePalette; onRestore: (id: string) => void; onOpenCompleted?: () => void; onOpenFocus?: () => void; onToggleTask?: (id: string) => void; onOpenTaskActions?: (task: Task) => void; selectionMode?: boolean; selectedTaskIds?: string[]; ceremonyAnchor?: React.RefObject<View | null>; ceremonyActive?: boolean; detailsEnabled?: boolean; completionPulse?: NormalCompletionPulse; premiumVisuals?: boolean; visualsBlocked?: boolean }) {
  const glass = usePhotoGlass();
  const theme = getThemeTokens(designMode, chicPalette.id);
  // Completed-task cards use a light surface even when the surrounding sheet
  // is Mono Dark. Keep the card copy on the matching dark-on-light palette.
  const completedCardText = designMode === 'dark'
    ? getThemeTokens('minimal', chicPalette.id).colors
    : theme.colors;
  const now = new Date();
  const todayKey = dateKey(now);
  const scheduledToday = tasks.filter((task) => isRegularVisibleTask(task) && (!task.scheduledDate || normalizeTaskDateKey(task.scheduledDate)! <= todayKey)).filter((task) => !isTaskSkippedOnDate(task, todayKey));
  const completedToday = tasks.filter((task) => !task.isRoutine && task.done && task.completedAt && dateKey(task.completedAt) === todayKey);
  const count = completedToday.reduce((sum, task) => sum + (task.subtasks?.length ? task.subtasks.filter((item) => item.done).length : 1), 0);
  const treasureIds = completedTreasureIds(tasks, todayKey, dateKey);
  const lastTreasure = jarTreasures(treasureIds).slice(-1)[0];
  const jarScale = 78 / 184, jarInsetX = (82 - 160 * jarScale) / 2;
  const landingX = lastTreasure ? jarInsetX + lastTreasure.x * jarScale : 41;
  const landingY = lastTreasure ? lastTreasure.y * jarScale : 63;
  const isMono = designMode === 'minimal' || designMode === 'dark';
  const achievementColors = isMono ? { accent: theme.colors.primaryAccent, strong: theme.colors.primaryText, soft: theme.colors.softAccent, surface: theme.colors.surface, border: theme.colors.border } : { accent: chicPalette.accent, strong: chicPalette.accentStrong, soft: chicPalette.accentSoft, surface: chicPalette.cardSurface, border: chicPalette.border };
  const host = React.useRef<View>(null), target = React.useRef<View>(null);
  const reduced = useAchievementReducedMotion();
  const drop = React.useRef(new Animated.Value(1)).current;
  const previous = React.useRef(count);
  const [dropVisible, setDropVisible] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const nextNowTask = selectCurrentTask(
    scheduledToday.filter((task) => !task.done && (task.bucket ?? 'now') === 'now'),
    now,
  );
  const nextNowTaskSelected = Boolean(nextNowTask && selectionMode && selectedTaskIds.includes(nextNowTask.id));
  const nextNowTaskChecked = selectionMode ? nextNowTaskSelected : Boolean(nextNowTask?.done);
  const remainingNow = scheduledToday.filter((task) => !task.done && (task.bucket ?? 'now') === 'now').reduce((sum, task) => sum + (task.subtasks?.length ? task.subtasks.filter((item) => !item.done).length : 1), 0);
  const normal = useNormalCompletion({ pulse: completionPulse, premium: premiumVisuals, blocked: ceremonyActive || visualsBlocked || selectionMode || detailsOpen, mono: isMono, themeKey: `${designMode}:${chicPalette.id}`, host, target, ids: treasureIds, count, reduced });
  const richPulse = canAnimateNormal(completionPulse, premiumVisuals, visualsBlocked || selectionMode || detailsOpen, Date.now());
  useEffect(() => {
    let animation: Animated.CompositeAnimation | undefined;
    if (!reduced && !richPulse && count > previous.current && count <= JAR_ITEM_LIMIT) {
      setDropVisible(true); drop.setValue(0);
      animation = Animated.sequence([Animated.timing(drop, { toValue: 1, duration: 620, easing: Easing.bounce, useNativeDriver: true }), Animated.timing(drop, { toValue: 0.88, duration: 120, useNativeDriver: true }), Animated.timing(drop, { toValue: 1, duration: 120, useNativeDriver: true })]);
      animation.start(({ finished }) => { if (finished) setDropVisible(false); });
    } else setDropVisible(false);
    previous.current = count;
    return () => animation?.stop();
  }, [count, drop, reduced, richPulse]);

  const fallingStyle = { position: 'absolute' as const, left: 0, top: 0, width: 32, height: 32, transform: [{ translateX: drop.interpolate({ inputRange: [0, 1], outputRange: [25, landingX - 16] }) }, { translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-30, landingY - 16] }) }, { scale: drop.interpolate({ inputRange: [0, 1], outputRange: [0.6, jarScale] }) }] };
  const details = (
    <Modal visible={detailsOpen && detailsEnabled} transparent animationType="slide" onRequestClose={() => setDetailsOpen(false)}>
      <Pressable style={styles.modalBackdrop} onPress={() => setDetailsOpen(false)}>
        <Pressable style={[styles.modalSheet, { backgroundColor: theme.colors.screenBackground, borderRadius: theme.radius.modal }, glass?.surfaces.modal]} onPress={(event) => event.stopPropagation()}>
          <View style={styles.modalHandle} />
          <Text style={[styles.modalTitle, { color: theme.colors.primaryText }]}>今日できたこと</Text>
          {completedToday.length === 0 ? (
            <Text style={[styles.emptyCopy, { color: glass?.muted ?? theme.colors.secondaryText }]}>完了したタスクはまだありません。</Text>
          ) : completedToday.map((task) => (
            <View key={task.id} style={[styles.completedDetailRow, designMode === 'minimal' && styles.completedDetailRowMinimal]}>
              <Text style={[styles.completedDetailIcon, { color: theme.colors.primaryAccent }]}>{designMode !== 'chic' ? '✓' : '✿'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={[styles.taskTitle, { color: completedCardText.primaryText }]}>{task.title}</Text>
                <Text style={[styles.taskMeta, { color: completedCardText.secondaryText }]}>{task.category}</Text>
              </View>
              <Pressable style={[styles.restoreButton, { backgroundColor: theme.colors.softAccent }]} onPress={() => onRestore(task.id)}>
                <Text style={[styles.restoreButtonText, { color: theme.colors.primaryAccent }]}>元に戻す</Text>
              </Pressable>
            </View>
          ))}
        <Pressable style={[styles.primaryButton, { backgroundColor: theme.colors.primaryAccent, borderRadius: theme.radius.button }]} onPress={() => setDetailsOpen(false)}>
            <Text style={[styles.primaryButtonText, { color: designMode === 'chic' && chicPalette ? chicPalette.onAccent : designMode === 'dark' ? theme.colors.screenBackground : '#FFFFFF' }]}>閉じる</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
  if (designMode !== 'chic' && designMode !== 'photo') {
    return (
      <>
        <View ref={host} collapsable={false} style={{ position: 'relative' }}>
        <View style={[styles.todayHeroCard, styles.todayHeroCardMinimal, designMode === 'dark' && styles.todayHeroCardMinimalDark, glass && { ...glass.surfaces.card, shadowOpacity: 0 }]}>
          <View style={styles.todayHeroMinimalLayout}>
            <View style={styles.todayHeroMinimalLeft}>
              <Text style={[styles.todayHeroMinimalKicker, designMode === 'dark' && styles.todayHeroMinimalKickerDark, glass?.contentAccent && { color: glass.contentAccent }]}>TODAY</Text>
              <Text style={[styles.todayHeroMinimalNowLabel, designMode === 'dark' && styles.todayHeroMinimalTextDark]}>今はこれ</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Pressable disabled={!nextNowTask || !onToggleTask} onPress={(event) => { event.stopPropagation(); if (nextNowTask) onToggleTask?.(nextNowTask.id); }} style={[styles.check, designMode === 'dark' && styles.checkDark, nextNowTaskChecked && styles.checkDone, nextNowTaskSelected && styles.selectionChecked, !nextNowTaskChecked && glass?.unchecked]}><Text style={styles.checkMark}>{nextNowTaskChecked ? '✓' : ''}</Text></Pressable><Pressable disabled={!nextNowTask || !onOpenTaskActions} onPress={(event) => { event.stopPropagation(); if (nextNowTask) onOpenTaskActions?.(nextNowTask); }} style={styles.todayTaskTextButton}><Text testID="today-current-task-title" numberOfLines={nextNowTask ? 2 : undefined} ellipsizeMode="tail" adjustsFontSizeToFit={false} style={[styles.todayHeroMinimalTask, designMode === 'dark' && styles.todayHeroMinimalTextDark]}>{nextNowTask ? nextNowTask.title : scheduledToday.length === 0 ? '今日はまだ未登録' : remainingNow === 0 ? scheduledToday.some((task) => !task.done) ? '今やる分は完了。あとで・待ちは一覧へ' : '今日の分は完了。いい感じ' : '次にやる1つをここで決めます'}</Text></Pressable></View>
              <Text style={[styles.todayHeroMinimalStats, designMode === 'dark' && styles.todayHeroMinimalStatsDark, glass && { color: glass.muted }]}>完了 {count} / 今やる残り {remainingNow}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="今日できたことを確認" disabled={!detailsEnabled} onPress={() => { onOpenCompleted?.(); setDetailsOpen(true); }} style={styles.todayUnifiedAchievementMinimal}>
              <Text style={[styles.todayHeroMinimalKicker, { color: glass?.contentAccent ?? theme.colors.primaryAccent }]}>達成グラフ</Text>
              <View ref={node => { target.current = node; if (ceremonyAnchor) ceremonyAnchor.current = node; }} collapsable={false} style={{ alignItems: 'flex-end', opacity: ceremonyActive ? 0 : 1 }}><AchievementGraph count={count} flight={normal.flight} progress={normal.progress} accent={theme.colors.primaryAccent} muted={glass?.graphTrack ?? theme.colors.secondarySurface} textColor={theme.colors.primaryText} numberStyle={styles.todayHeroMinimalNumber} barsStyle={styles.minimalAchievementBars} barStyle={styles.minimalAchievementBar} /></View>
              <Text style={[styles.todayHeroMinimalStats, { color: glass?.muted ?? theme.colors.secondaryText }]}>今日できたことを確認</Text>
            </Pressable>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="集中する" onPress={(event) => { event.stopPropagation(); onOpenFocus?.(); }} style={{ minHeight: 46, marginTop: 12, borderTopWidth: 1, borderTopColor: theme.colors.border, borderRadius: 12, backgroundColor: theme.colors.softAccent, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: glass?.contentAccent ?? theme.colors.primaryAccent, fontSize: 13, fontWeight: '900' }}>集中する</Text><Text style={{ color: theme.colors.primaryAccent, fontSize: 20 }}>›</Text></Pressable>
        </View>
        <NormalCompletionOverlay flight={normal.flight} progress={normal.progress} colors={achievementColors} />
        </View>
        {details}
      </>
    );
  }
  return (
    <>
      <View ref={host} collapsable={false} style={{ position: 'relative' }}>
      <View style={[styles.todayHeroCard, styles.todayHeroCardChic, { backgroundColor: chicPalette.cardSurface, borderColor: chicPalette.border, shadowColor: chicPalette.accent }, glass && { ...glass.surfaces.card, shadowOpacity: 0 }]}>
        {designMode === 'chic' && chicPattern === 'checkLavenderSatin' && <BThemeRibbonDecoration today />}
        {designMode === 'chic' && chicPattern === 'checkBeigeNoir' && <CThemeRibbonDecoration today />}
        <View style={styles.todayHeroChicLayout}>
          <View style={[styles.todayHeroChicPlate, { backgroundColor: glass ? 'transparent' : chicPalette.cardSurface }] }>
            <View style={[styles.todayChicMark, { backgroundColor: chicPalette.accentSoft }]}><Text style={[styles.todayChicMarkText, { color: chicPalette.accent }]}>✿</Text></View>
            <Text style={[styles.todayHeroKicker, { color: glass?.muted ?? chicPalette.textSecondary }]}>今はこれ</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Pressable disabled={!nextNowTask || !onToggleTask} onPress={(event) => { event.stopPropagation(); if (nextNowTask) onToggleTask?.(nextNowTask.id); }} style={[styles.check, nextNowTaskChecked && styles.checkDone, nextNowTaskSelected && { backgroundColor: chicPalette.accent, borderColor: chicPalette.accent }, { borderColor: chicPalette.accent }, !nextNowTaskChecked && glass?.unchecked]}><Text style={styles.checkMark}>{nextNowTaskChecked ? '✓' : ''}</Text></Pressable><Pressable disabled={!nextNowTask || !onOpenTaskActions} onPress={(event) => { event.stopPropagation(); if (nextNowTask) onOpenTaskActions?.(nextNowTask); }} style={styles.todayTaskTextButton}><Text testID="today-current-task-title" numberOfLines={nextNowTask ? 2 : undefined} ellipsizeMode="tail" adjustsFontSizeToFit={false} style={[styles.todayHeroCopy, { color: chicPalette.textPrimary }]}>{nextNowTask ? nextNowTask.title : scheduledToday.length === 0 ? '今日はまだ未登録' : remainingNow === 0 ? scheduledToday.some((task) => !task.done) ? '今やる分は完了。あとで・待ちは一覧へ' : '今日の分は完了。いい感じ' : '次にやる1つをここで決めます'}</Text></Pressable></View>
            <Text style={[styles.todayHeroStats, { color: glass?.muted ?? chicPalette.textSecondary }]}>完了 {count}　今やる残り {remainingNow}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="今日できたことを確認" disabled={!detailsEnabled} onPress={() => { onOpenCompleted?.(); setDetailsOpen(true); }} style={styles.todayHeroJarWrap}>
            <View ref={node => { target.current = node; if (ceremonyAnchor) ceremonyAnchor.current = node; }} collapsable={false} style={[styles.miniJarWrap, { opacity: ceremonyActive ? 0 : 1 }]}>
              <Animated.View style={[{ width: 82, height: 78 }, normal.flight && { transform: [{ rotate: jarLandingRotation(normal.progress, reduced) }] }]}>
              <AchievementJar ids={treasureIds} colors={achievementColors} layer={normal.flight || dropVisible ? 'back' : 'all'} omitId={normal.flight?.pulse.treasureId ?? (dropVisible ? lastTreasure?.id : undefined)} />
              {dropVisible && lastTreasure && <Animated.View pointerEvents="none" style={fallingStyle}><Svg width={32} height={32} viewBox="-16 -16 32 32"><AchievementTreasure item={{ ...lastTreasure, x: 0, y: 0 }} colors={achievementColors} /></Svg></Animated.View>}
              {dropVisible && !normal.flight && <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0 }}><AchievementJar ids={[]} colors={achievementColors} layer="front" /></View>}
              </Animated.View>
            </View>
            <Text style={[styles.todayHeroProgressLabel, { color: glass?.muted ?? chicPalette.textSecondary }]}>今日の進み</Text>
            <Text style={[styles.todayHeroJarHint, { color: glass?.muted ?? chicPalette.textMuted }]}>タップして今日できたことを見る</Text>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="集中する" onPress={(event) => { event.stopPropagation(); onOpenFocus?.(); }} style={{ minHeight: 46, marginTop: 12, paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: chicPalette.border, borderRadius: 12, backgroundColor: chicPalette.accentSoft, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: chicPalette.accentStrong, fontSize: 13, fontWeight: '900' }}>集中する</Text><Text style={{ color: chicPalette.accent, fontSize: 20 }}>›</Text></Pressable>
      </View>
      <NormalCompletionOverlay flight={normal.flight} progress={normal.progress} colors={achievementColors} />
      </View>
      {details}
    </>
  );
}
