/** In-memory fixtures for the existing preview host; production screens only. */
import React from 'react';
import { TimelineScreen } from '../screens/TimelineScreen';
import { AnalysisScreen } from '../AnalysisScreen';
import { HistoryScreen } from '../screens/HistoryScreen';
import { SettingsPreview } from './SettingsPreview';
import { VisionIntegrationPreview } from '../features/vision/VisionIntegrationPreview';
import { TimeTabButton } from './TimeTabButton';
import { StandaloneFocusMode } from './FocusModeView';
import { TaskScheduleCalendar, DailyScheduleTimeline } from './ScheduleCalendar';
import { RecoveryModal } from './RecoveryModal';
import { AchievementVessel } from './AchievementVessel';
import { CalendarMarkPicker } from './CalendarMarkPicker';
import { styles } from '../styles/appStyles';
import { getThemeTokens, type DesignMode, type ChicThemePalette, type ChicCheckColor } from '../theme';
import { hasPremiumAccess } from '../premiumAccess';
import * as dates from '../features/schedule/dateTimeUtils';
import { getDepartureMoments, getPlanCountdownAt, normalizePlanDate, planDateKey } from '../features/schedule/scheduleConflict';
import type { DeparturePlan, Task, TimeTab } from '../types';

const noop = () => undefined;
const plans: DeparturePlan[] = [
  { id: 'glass-lunch', title: '友人とランチ', date: '2026-12-02', arrival: '12:00', planMode: 'departure_reminder', departureTime: '11:30', preparationMinutes: 30, travelMinutes: 20, bufferMinutes: 10 },
  { id: 'glass-trip', title: '家族で旅行', date: '2026-12-04', arrival: '09:00', endDate: '2026-12-07', endAt: '18:00', planMode: 'calendar_only', preparationMinutes: 0, travelMinutes: 0, bufferMinutes: 0 },
];
const helpers = { ...dates, getThemeTokens, hasPremiumAccess, getDepartureMoments, getPlanCountdownAt, normalizePlanDate, planDateKey, getMapSearchTarget: () => '', openMapSearch: noop };
const components = { TimeTabButton, FocusMode: StandaloneFocusMode, TaskScheduleCalendar, DailyScheduleTimeline, RecoveryModal };
export type PhotoGlassPreviewScreen = 'home' | 'timeline' | 'analysis' | 'wish' | 'settings';

export function PhotoGlassScreenPreview({ screen, mode, color, palette, now, tasks, timeTab, premium }: {
  screen: Exclude<PhotoGlassPreviewScreen, 'home'>; mode: DesignMode; color: ChicCheckColor; palette: ChicThemePalette;
  now: Date; tasks: Task[]; timeTab: TimeTab; premium: boolean;
}) {
  const tier = premium ? 'premium' : 'free';
  const [editor,setEditor]=React.useState(false),[draft,setDraft]=React.useState(plans[0]!);
  if (screen === 'settings') return <SettingsPreview embeddedTheme={{ mode, color, premium }} />;
  if (screen === 'wish') return <VisionIntegrationPreview embeddedTheme={{ mode, color, premium }} />;
  if (screen === 'analysis') return <AnalysisScreen now={now} events={[]} tasks={tasks} departurePlans={plans} routineArchives={[]} onRemoveRoutine={noop} onResumeRoutine={noop} onDeleteRoutineArchive={noop} designMode={mode} chicPalette={palette} planTier={tier} onPremium={noop} onAIShare={noop} onApplySuggestion={noop}
    recordContent={<HistoryScreen tasks={tasks} wishMonths={{}} calendarMarks={{}} onSetCalendarMark={noop} recoveryHistory={[]} focusSessions={[]} departureCheckIns={[]} departurePlans={plans} behaviorEvents={[]} completionIcon="✓" designMode={mode} chicPattern="plain" chicPalette={palette} planTier={tier} onPremium={noop} onSaveTemplate={noop} onRestore={noop} onSaveDailyReview={noop} onSaveMonthlyReflectionCard={noop} onUpdateReview={noop} onDeleteReview={noop} styles={styles} helpers={helpers} components={{ AchievementVessel, CalendarMarkPicker }} previewMode initialDate="2026-12-02" />} />;
  return <TimelineScreen key={timeTab} plan={draft} plans={plans} planEditorOpen={editor} tasks={tasks} now={now} initialTab={timeTab} designMode={mode} chicPattern="plain" chicPalette={palette} planTier={tier} completionIcon="✓" previewMode={timeTab !== 'departure'} hapticsEnabled={false}
    departureCheckIns={[]} departurePreparationStatuses={{}} behaviorEvents={[]} recoveryHistory={[]} calendarMarks={{}} onSetCalendarMark={noop} onChange={setDraft} onSchedule={()=>false} onClosePlanEditor={()=>setEditor(false)} onOpenNewPlan={()=>{setDraft({...plans[0]!,id:undefined,title:''});setEditor(true);}} onEdit={(plan:DeparturePlan)=>{setDraft(plan);setEditor(true);}} onDelete={noop} onEditTask={noop} onDeleteTask={noop} onPremium={noop} onRecovery={noop} onFocusCompleted={noop} onBehaviorEvent={noop} onDeparted={noop} onArrived={noop} onPreparationStarted={noop} onStill={noop} styles={styles} helpers={helpers} components={components} />;
}
