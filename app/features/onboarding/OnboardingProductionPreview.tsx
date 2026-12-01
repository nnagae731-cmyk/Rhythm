import React, { useMemo } from 'react';
import { Image, View } from 'react-native';
import { TodayWinStrip } from '../../components/TodayWinStrip';
import { DailyScheduleTimeline } from '../../components/ScheduleCalendar';
import { HistoryScreen } from '../../screens/HistoryScreen';
import { DesignAppliedPreview } from '../../screens/SettingsScreen';
import { AchievementVessel } from '../../components/AchievementVessel';
import { CalendarMarkPicker } from '../../components/CalendarMarkPicker';
import { ChicPatternDecor } from '../../components/PatternDecor';
import { BThemeRibbonDecoration } from '../../components/BThemeRibbonDecoration';
import { CThemeRibbonDecoration } from '../../components/CThemeRibbonDecoration';
import { styles } from '../../styles/appStyles';
import { getThemeTokens, getChicCheckColor, type ChicCheckColor, type ChicThemePalette, type DesignMode, type ChicPattern } from '../../theme';
import { dateKey, formatLiveTime } from '../schedule/dateTimeUtils';
import { getChicPatternVisual, getNightSkyPalette } from '../design/designVisuals';
import { designFloralAssets } from '../design/designAssets';
import { OnboardingVisionPreview } from './OnboardingVisionPreview';
import type { IntroCardId } from './onboardingSteps';
import type { Task } from '../../types';
const noop = () => undefined;

/** Shared by the real intro and the existing preview host. Bundled samples
 * only. None of these callbacks can save, purchase, notify or request access. */
export function OnboardingProductionPreview({ id, designMode, chicPalette, chicPattern = 'plain', chicCheckColor = 'cool' }: {
  id: IntroCardId; designMode: DesignMode; chicPalette: ChicThemePalette; chicPattern?: ChicPattern; chicCheckColor?: ChicCheckColor;
}) {
  const now = useMemo(() => new Date(), []), day = dateKey(now);
  const sea = useMemo(() => Image.resolveAssetSource(require('../../assets/photo-samples/sea.jpg')), []);
  const tasks = useMemo<Task[]>(() => [
    { id: 'intro-sample-now', title: '自分のための時間をつくる', done: false, category: 'その他', priority: '中', bucket: 'now', scheduledDate: day },
    { id: 'intro-sample-done', title: '今日の小さな一歩', done: true, status: 'completed', category: 'その他', priority: '中', bucket: 'now', scheduledDate: day, completedAt: now.toISOString() },
  ], [day, now]);
  if (id === 'today') return <View pointerEvents="none" style={{ padding: 8 }}><TodayWinStrip tasks={tasks} designMode={designMode} chicPattern={chicPattern} chicPalette={chicPalette} onRestore={noop} detailsEnabled={false} /></View>;
  if (id === 'schedule') return <View pointerEvents="none" style={{ padding: 8 }}><DailyScheduleTimeline date={day} tasks={[]} plans={[
    { id: 'intro-schedule-1', title: '朝の打ち合わせ', date: day, arrival: '09:30', planMode: 'calendar_only', travelMinutes: 0, preparationMinutes: 0, bufferMinutes: 0 },
    { id: 'intro-schedule-2', title: '自分の時間', date: day, arrival: '11:00', planMode: 'calendar_only', travelMinutes: 0, preparationMinutes: 0, bufferMinutes: 0 },
  ]} externalEvents={[]} now={now} designMode={designMode} chicPalette={chicPalette} planTier="premium" onEditTask={noop} onEditPlan={noop} visibleStartHour={9} visibleEndHour={12} /></View>;
  if (id === 'vision') return <OnboardingVisionPreview designMode={designMode} palette={chicPalette.id} />;
  if (id === 'records') return <View pointerEvents="none" style={{ height: 460, overflow: 'hidden' }}><HistoryScreen previewMode previewJournal tasks={tasks} wishMonths={{ [day.slice(0,7)]: { wishes: [], actions: [], review: {}, reviews: [{ id: 'intro-sample-journal', date: day, shortNote: '自分のペースで、一歩進めた。', photo: sea.uri, photos: [sea.uri] }] } }} calendarMarks={{}} onSetCalendarMark={noop} recoveryHistory={[]} focusSessions={[]} departureCheckIns={[]} departurePlans={[]} behaviorEvents={[]} completionIcon="✓" designMode={designMode} chicPattern={chicPattern} chicPalette={chicPalette} planTier="premium" onPremium={noop} onSaveTemplate={noop} onRestore={noop} onSaveDailyReview={noop} onSaveMonthlyReflectionCard={noop} onUpdateReview={noop} onDeleteReview={noop} styles={styles} helpers={{ dateKey, formatLiveTime, getThemeTokens }} components={{ AchievementVessel, CalendarMarkPicker }} /></View>;
  if (id === 'customize') {
    const c = getThemeTokens(designMode, chicPalette.id).colors;
    return <DesignAppliedPreview showcase showcaseBackground={designFloralAssets.floral.source} tab="chic" selectedMode="chic" designMode={designMode} monoAppearance={designMode === 'dark' ? 'dark' : 'light'} monoPattern="plain" chicPattern="floral" chicCheckColor={chicCheckColor} chicPalette={chicPalette} photoTheme={{ placement: 'background' }} colors={{ background:c.screenBackground,surface:c.surface,border:c.border,text:c.primaryText,muted:c.secondaryText,accent:c.primaryAccent,soft:c.softAccent,onAccent:designMode==='dark'?c.screenBackground:'#FFFFFF' }} styles={styles} helpers={{getThemeTokens,getChicPatternVisual,getChicCheckColor,getNightSkyPalette}} components={{ChicPatternDecor,BThemeRibbonDecoration,CThemeRibbonDecoration}} />;
  }
  return null;
}
