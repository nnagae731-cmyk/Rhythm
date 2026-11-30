import { getDepartureSupportFacts, getPreparationPresentation } from '../features/departure/departureSupportState';
import { departureCardPresentation, type DepartureCardAction } from '../features/departure/departureCardPresentation';
import type { DepartureNotificationTiming } from '../features/departure/departureSnooze';
import { chooseCountdown, planCountdownKey, type CountdownSelection } from '../features/departure/countdownSelection';
import { calculateArrivalEstimate, getDepartureEstimateContext } from '../features/departure/arrivalEstimate';
import { useMonthCalendarEvents } from '../features/schedule/useMonthCalendarEvents';
import { ScheduleSharingView, SharingRegistrationTarget } from '../features/sharing/SharingViews';
import { useSharedUI } from '../features/sharing/FamilySettingsCard';
import { formatJapaneseDateKey } from '../features/schedule/dateDisplay';
import * as Calendar from 'expo-calendar';
import { GuidanceCard } from '../components/GuidanceCard';
import { PhotoEntryButton } from '../components/PhotoEntry';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert, InteractionManager, Modal, Platform, Pressable, SafeAreaView, ScrollView, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { ICON_METRICS } from '../components/iconMetrics';
import { ChicThemePalette, DesignMode, getThemeTokens } from '../theme';
import { DeparturePlan, DeparturePreparationStatus, Task, TimeTab } from '../types';
import { DepartureCheckIn, hasRecordedArrival } from '../departureCheckIn';
import { BehaviorEvent } from '../behaviorEvents';
import { formatEstimateTime } from '../recovery';
import { PlanTier } from '../premiumAccess';
import { PremiumGuideFeatureId } from '../premiumGuide';
import { DeparturePlanForm } from '../components/DeparturePlanForm';
import { PlanBatchEditor } from '../components/PlanBatchEditor';
import { emptyPlanRegistration, MAX_PLAN_REGISTRATION_CARDS, type PlanRegistrationCard, type PlanRegistrationDraftSession } from '../features/schedule/planRegistration';
import { getDeparturePlanMode, isArrivalReversePlan, isDepartureReminderPlan } from '../features/departure/departurePlanMode';
import { TravelAppLaunchActions } from '../components/TravelAppLaunchActions';
import { TravelAppSettings } from '../features/travel/travelApps';

const EMPTY_ARRIVAL_SAVES: Record<string, 'saving' | 'failed'> = {};

type PlanCardProps = {
  plan: DeparturePlan;
  now: Date;
  planTier: PlanTier;
  completionIcon?: string;
  designMode: DesignMode;
  chicPalette?: ChicThemePalette;
  status?: DeparturePreparationStatus;
  prepared: boolean;
  preparationCompleted?: boolean;
  legacyPreparationNeedsConfirmation?: boolean;
  arrivalCompleted?: boolean;
  arrivalSaveStatus?: 'saving' | 'failed';
  estimateContext?: ReturnType<typeof getDepartureEstimateContext>;
  departed: boolean;
  checkIn?: DepartureCheckIn;
  styles: any;
  helpers: any;
  onPrepare: (id: string, status?: DeparturePreparationStatus) => void;
  onDepart: (id: string) => void;
  onArrive?: (id: string, date: string) => Promise<boolean> | void;
  onStill: (id: string, phase: 'preparation' | 'departure', timing?: DepartureNotificationTiming) => void;
  onRecover: (plan: DeparturePlan) => void;
  onPremium: (featureId?: PremiumGuideFeatureId) => void;
  onEdit: (plan: DeparturePlan) => void;
  onDelete: (id: string) => void;
  travelApps?: TravelAppSettings;
  onOpenTravelAppSettings?: () => void;
};

type TaskCountdownCardProps = {
  task: Task;
  now: Date;
  designMode: DesignMode;
  chicPalette?: ChicThemePalette;
  styles: any;
  onEdit: (task: Task) => void;
  onBucket?: (id: string, bucket: 'now' | 'later') => void;
};

type CountdownIconName = 'map' | 'edit' | 'trash';

function CountdownIcon({ name, color }: { name: CountdownIconName; color: string }) {
  const stroke = { stroke: color, strokeWidth: ICON_METRICS.strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  const content = name === 'map'
    ? <><Path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1114 0z" {...stroke} /><Circle cx="12" cy="10" r="2" {...stroke} /></>
    : name === 'edit'
        ? <><Path d="M4 20h4L19 9l-4-4L4 16v4z" {...stroke} /><Line x1="13.5" y1="6.5" x2="17.5" y2="10.5" {...stroke} /></>
        : <><Path d="M5 7h14M10 11v5M14 11v5M7 7l1 13h8l1-13M9 7l1-3h4l1 3" {...stroke} /></>;
  return <Svg width={ICON_METRICS.smallSize} height={ICON_METRICS.smallSize} viewBox="0 0 24 24" accessible={false}>{content}</Svg>;
}

function CountdownPin({ color, borderColor, highlightColor }: { color: string; borderColor: string; highlightColor: string }) {
  return <View pointerEvents="none" style={{ position: 'absolute', top: -10, alignSelf: 'center', width: 20, height: 25, alignItems: 'center' }}>
    <View style={{ position: 'absolute', bottom: 0, width: 3, height: 10, borderRadius: 2, backgroundColor: color, shadowColor: '#000000', shadowOpacity: 0.14, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 2 }} />
    <View style={{ position: 'absolute', top: 0, width: 18, height: 18, borderRadius: 9, backgroundColor: color, borderWidth: 2, borderColor, shadowColor: '#000000', shadowOpacity: 0.2, shadowRadius: 3, shadowOffset: { width: 0, height: 2 }, elevation: 3 }}>
      <View style={{ position: 'absolute', top: 3, left: 4, width: 5, height: 4, borderRadius: 3, backgroundColor: highlightColor, opacity: 0.62 }} />
    </View>
  </View>;
}

function CountdownCompactCard({ kind, title, detail, countdown, accent, text, muted, border, surface, onPress }: { kind: 'plan' | 'task'; title: string; detail: string; countdown: string; accent: string; text: string; muted: string; border: string; surface: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 68, marginTop: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, borderWidth: 1, borderColor: border, backgroundColor: surface, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
    <View style={{ width: 4, height: 34, borderRadius: 2, backgroundColor: accent }} />
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={{ color: accent, fontSize: 10, fontWeight: '900' }}>{kind === 'plan' ? '予定' : 'やること'}</Text>
      <Text numberOfLines={2} style={{ color: text, fontSize: 14, lineHeight: 19, fontWeight: '800', marginTop: 1 }}>{title}</Text>
      <Text numberOfLines={1} style={{ color: muted, fontSize: 10, lineHeight: 15, marginTop: 2 }}>{detail}</Text>
    </View>
    <View style={{ alignItems: 'flex-end', maxWidth: 116 }}><Text numberOfLines={2} style={{ color: accent, fontSize: 11, lineHeight: 16, fontWeight: '900', textAlign: 'right' }}>{countdown}</Text><Text style={{ color: muted, fontSize: 22, lineHeight: 23, fontWeight: '300' }}>›</Text></View>
  </Pressable>;
}

export const TaskCountdownCard = React.memo(function TaskCountdownCard({ task, now, designMode, chicPalette, styles, onEdit, onBucket }: TaskCountdownCardProps) {
  const theme = getThemeTokens(designMode, chicPalette?.id ?? 'cool');
  const isChic = designMode === 'chic' && !!chicPalette;
  const isDark = designMode === 'dark';
  const target = task.deadlineDate && task.deadlineTime ? new Date(`${task.deadlineDate}T${task.deadlineTime}:00`) : undefined;
  if (!target || Number.isNaN(target.getTime())) return null;
  const minutes = Math.max(0, Math.ceil((target.getTime() - now.getTime()) / 60000));
  const isOverdue = target.getTime() < now.getTime();
  const countdown = isOverdue ? '期限を過ぎています' : minutes < 60 ? `あと${minutes}分` : `あと${Math.floor(minutes / 60)}時間${minutes % 60 ? `${minutes % 60}分` : ''}`;
  const accent = isChic ? chicPalette!.accentStrong : theme.colors.secondaryAccent;
  const onAccent = isChic ? chicPalette!.onAccent : isDark ? theme.colors.screenBackground : theme.colors.surface;
  return <View style={[styles.departureCountdownCard, styles.planCountdownCardNew, { backgroundColor: isChic ? chicPalette!.cardSurface : theme.colors.surface, borderColor: isOverdue ? theme.colors.danger : theme.colors.border, borderLeftColor: isOverdue ? theme.colors.danger : accent }]}>
    <CountdownPin color={isOverdue ? theme.colors.danger : isChic ? chicPalette!.accentStrong : theme.colors.secondaryAccent} borderColor={theme.colors.surface} highlightColor={theme.colors.primaryText} />
    <View style={styles.planCardTopRow}><View style={{ flex: 1 }}><Text style={[styles.departureCountdownMeta, { color: isChic ? chicPalette!.textSecondary : theme.colors.secondaryText }]}>やること</Text><Text numberOfLines={2} style={[styles.departureCountdownTitle, { color: isChic ? chicPalette!.textPrimary : theme.colors.primaryText }]}>{task.title}</Text><Text style={[styles.departureCountdownDate, { color: isOverdue ? theme.colors.danger : accent }]}>今日 {task.deadlineTime}まで</Text></View><Text style={[styles.planTaskCountdownValue, { color: isOverdue ? theme.colors.danger : accent }]}>{countdown}</Text></View>
    <View style={[styles.planTaskNote, { backgroundColor: isChic ? chicPalette!.accentSoft : theme.colors.secondarySurface, borderColor: isOverdue ? theme.colors.danger : theme.colors.border }]}><Text style={[styles.planTaskNoteLabel, { color: isOverdue ? theme.colors.danger : accent }]}>進行中</Text><Text style={[styles.planTaskNoteText, { color: isChic ? chicPalette!.textPrimary : theme.colors.primaryText }]}>{isOverdue ? '期限を過ぎています' : `${countdown}で期限`}</Text></View>
    <View style={styles.planTaskActionRow}><Pressable style={[styles.planTaskActionPrimary, { backgroundColor: accent }]} onPress={() => onBucket?.(task.id, 'now')}><Text style={{ color: onAccent, fontSize: 12, fontWeight: '900' }}>今やる</Text></Pressable><Pressable style={[styles.planTaskActionSecondary, { borderColor: theme.colors.border, backgroundColor: theme.colors.secondarySurface }]} onPress={() => onBucket?.(task.id, 'later')}><Text style={{ color: isChic ? chicPalette!.textPrimary : theme.colors.primaryText, fontSize: 12, fontWeight: '900' }}>あとで</Text></Pressable><Pressable accessibilityLabel="タスクを編集" onPress={() => onEdit(task)} style={styles.planTaskEdit}><CountdownIcon name="edit" color={accent} /><Text style={{ color: accent, fontSize: 11, fontWeight: '900' }}>編集</Text></Pressable></View>
  </View>;
});

function departureCardTheme(mode: DesignMode, palette: ChicThemePalette | undefined, tokens = getThemeTokens) {
  const base = tokens(mode, palette?.id ?? 'cool');
  if (!palette || (mode !== 'chic' && mode !== 'photo')) return base;
  return { ...base, colors: { ...base.colors, primaryText: palette.textPrimary, secondaryText: palette.textSecondary,
    primaryAccent: palette.accent, surface: palette.cardSurface, secondarySurface: palette.accentSoft,
    softAccent: palette.accentSoft, border: palette.border } };
}

export function PlanLocationActions({ plan, designMode, chicPalette, styles, onOpenMap }: { plan: DeparturePlan; designMode: DesignMode; chicPalette?: ChicThemePalette; styles: any; onOpenMap: () => void }) {
  const theme = departureCardTheme(designMode, chicPalette);
  const accent = theme.colors.primaryAccent;
  const utilityStyle = { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1 };
  return <>
    {plan.destination?.trim() ? <Pressable accessibilityRole="button" style={[styles.planUtilityButton, utilityStyle]} onPress={onOpenMap}><CountdownIcon name="map" color={accent} /><Text style={[styles.planUtilityText, { color: accent }]}>地図</Text></Pressable> : null}
  </>;
}

export const DepartureCountdownCard = React.memo(function DepartureCountdownCard({ plan, now, planTier, designMode, chicPalette, status, prepared, preparationCompleted, legacyPreparationNeedsConfirmation, arrivalCompleted, arrivalSaveStatus, estimateContext, departed, checkIn, completionIcon, styles, helpers, onPrepare, onDepart, onArrive, onStill, onRecover, onPremium, onEdit, onDelete, travelApps, onOpenTravelAppSettings }: PlanCardProps) {
  const { getThemeTokens, planDateKey, formatLiveTime, getDepartureMoments, countdownToDate, getMapSearchTarget, openMapSearch, getPlanCountdownAt } = helpers;
  const theme = departureCardTheme(designMode, chicPalette, getThemeTokens);
  const isDark = designMode === 'dark';
  const isPremium = planTier === 'premium';
  const mode = getDeparturePlanMode(plan);
  const reverse = isArrivalReversePlan(plan);
  const direct = isDepartureReminderPlan(plan);
  const canUseReverse = reverse && isPremium;
  const validClock = Boolean(calculateArrivalEstimate(plan, now, 0, 0));
  const moments = reverse ? validClock ? getDepartureMoments(plan) : { arrival: new Date(NaN), leave: new Date(NaN), prepare: new Date(NaN) } : undefined;
  const countdownAt = getPlanCountdownAt(plan);
  const passed = countdownAt.getTime() <= now.getTime();
  const mapOpeningRef = useRef(false);
  const resolvedDestination = getMapSearchTarget(plan);
  const openMap = async () => {
    if (mapOpeningRef.current) return;
    mapOpeningRef.current = true;
    try { await openMapSearch(resolvedDestination); } finally { setTimeout(() => { mapOpeningRef.current = false; }, 700); }
  };
  const secondaryActionStyle = [styles.planActionSecondary, { backgroundColor: theme.colors.secondarySurface, borderColor: theme.colors.border }];
  // Keep every countdown label on the active palette. The base StyleSheet
  // still carries legacy fallback colors for older callers, so these inline
  // tokens must be supplied for both light and dark themes.
  const textPrimary = { color: theme.colors.primaryText };
  const textSecondary = { color: theme.colors.secondaryText };
  const accent = theme.colors.primaryAccent;
  const onAccent = (designMode === 'chic' || designMode === 'photo') && chicPalette ? chicPalette.onAccent : isDark ? theme.colors.screenBackground : theme.colors.surface;
  const actionStyle = [styles.planActionMain, { backgroundColor: accent }];
  const facts = { started: prepared || status === 'preparing', prepared: Boolean(preparationCompleted || status === 'prepared'), departed: Boolean(checkIn || departed), arrived: Boolean(arrivalCompleted || (!arrivalSaveStatus && hasRecordedArrival(checkIn))) };
  const actualDeparture = estimateContext?.departedAt ?? checkIn?.departedAt;
  const hasActualDeparture = Number.isFinite(Date.parse(actualDeparture ?? ''));
  const estimate = reverse && moments && (!facts.departed || hasActualDeparture) ? calculateArrivalEstimate(plan, now, estimateContext?.remainingPreparationMinutes ?? (facts.prepared ? 0 : plan.preparationMinutes), estimateContext?.travelMinutes ?? plan.travelMinutes, actualDeparture, estimateContext?.deferrals) : undefined;
  const presentation = reverse && moments ? departureCardPresentation(facts, now, moments, estimate) : undefined;
  const phase = presentation?.phase ?? 'single';
  const phaseLabel = presentation?.label ?? '';
  const statusLabel = reverse && !isPremium ? 'Premium' : direct ? (passed ? '出発を確認' : '出発予定') : phaseLabel;
  const phaseCopy = presentation?.copy ?? (passed ? '出発時刻を過ぎました' : countdownToDate(countdownAt, now));
  const immediateEstimate = reverse && !facts.departed ? calculateArrivalEstimate(plan, now, 0, estimateContext?.travelMinutes ?? plan.travelMinutes) : undefined;
  const cardActions = presentation?.actions.filter(action => action.id !== 'arrive' || Boolean(onArrive && plan.id)) ?? [];
  const runAction = (id: DepartureCardAction) => {
    if (id === 'details') { onEdit(plan); return; }
    if (id === 'map') { void openMap(); return; }
    if (!plan.id) return;
    if (id === 'prepare') onPrepare(plan.id);
    else if (id === 'prepared') onPrepare(plan.id, 'prepared');
    else if (id === 'depart') onDepart(plan.id);
    else if (id === 'recover') onRecover(plan);
    else if (id === 'snooze5' || id === 'snooze10') onStill(plan.id, 'preparation', id === 'snooze5' ? 5 : 10);
    else if (id === 'notifyScheduled') onStill(plan.id, 'departure', 'scheduled');
    else if (id === 'arrive') void onArrive?.(plan.id, planDateKey(plan));
  };
  const phaseNames = reverse && moments ? [{ label: '準備', time: moments.prepare, active: facts.started || facts.prepared }, { label: '出発', time: moments.leave, active: facts.departed }, { label: '到着', time: moments.arrival, active: Boolean(facts.arrived) }] : [];
  const phaseProgress = facts.arrived ? 1 : facts.departed ? 0.5 : 0;
  return <View style={[styles.departureCountdownCard, styles.planCountdownCardNew, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }, (designMode === 'chic' || designMode === 'photo') && chicPalette && { shadowColor: accent }, passed && !checkIn && !reverse && styles.departurePassed, { borderLeftColor: phase === 'late' ? theme.colors.danger : accent }]}>
    <CountdownPin color={phase === 'late' ? theme.colors.danger : accent} borderColor={theme.colors.surface} highlightColor={theme.colors.primaryText} />
    <View style={styles.planCardTopRow}>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={2} ellipsizeMode="tail" style={[styles.departureCountdownTitle, textPrimary]}>{plan.title}</Text>
        {plan.note ? <Text numberOfLines={3} style={[textSecondary, { fontSize: 12 }]}>{plan.note}</Text> : null}
        <Text style={[styles.departureCountdownDate, textSecondary]}>{formatJapaneseDateKey(planDateKey(plan))} {plan.destination ? `・ ${plan.destination}` : ''}</Text>
      </View>
      <View style={[styles.planStatusBadge, { backgroundColor: phase === 'late' ? theme.colors.secondarySurface : theme.colors.softAccent }]}><Text style={[styles.planStatusBadgeText, { color: phase === 'late' ? theme.colors.danger : accent }]}>{statusLabel}</Text></View>
    </View>

    {mode === 'departure_reminder' ? <View style={[styles.planTimeSingle, { borderColor: theme.colors.border }]}>
      <View><Text style={[styles.departureCountdownMeta, textSecondary]}>出発時刻</Text><Text style={[styles.planTimeSingleValue, textPrimary]}>{Number.isFinite(countdownAt.getTime()) ? formatLiveTime(countdownAt) : '時刻を確認してください'}</Text></View>
      <Text style={[styles.planCountdownValue, textPrimary]}>{phaseCopy}</Text>
    </View> : canUseReverse && moments ? <>
      <Text style={[textPrimary, { marginTop: 12, fontSize: 14, fontWeight: '700' }]}>約束の時刻 {validClock ? formatEstimateTime(moments.arrival, now) : '未設定'}</Text>
      <View style={[styles.planPhaseSummary, { backgroundColor: theme.colors.secondarySurface, borderColor: theme.colors.border }]}><Text style={[styles.planPhaseLabel, { color: phase === 'late' ? theme.colors.danger : accent }]}>{phaseLabel}</Text><Text accessibilityLiveRegion="polite" style={[styles.planCountdownValue, textPrimary, { fontSize: 22, lineHeight: 30, marginTop: 6 }]}>{phaseCopy}</Text></View>
      {phase === 'departure_due' && !facts.prepared ? <Text style={[textSecondary, { marginTop: 8, fontSize: 12 }]}>準備が済んでいなければ、残りの準備時間を確認してください。</Text> : null}
      {phase === 'late' ? <Text style={[textSecondary, { marginTop: 8, fontSize: 12 }]}>無理をせず、今からできる行動を選びましょう。</Text> : null}
      {phase === 'ready' && immediateEstimate ? <Text style={[textPrimary, { marginTop: 8, fontSize: 13 }]}>今出発すると {formatEstimateTime(immediateEstimate.estimatedAt, now)}ごろ到着の見込みです</Text> : null}
      {phase === 'travel' ? <Text style={[textPrimary, { marginTop: 8, fontSize: 13 }]}>{hasActualDeparture ? `実際の出発 ${formatEstimateTime(new Date(actualDeparture!), now)}` : '実際の出発時刻は未記録です'}</Text> : null}
      {estimate ? <Text style={[textPrimary, { marginTop: 8, fontSize: 13 }]}>到着見込み {formatEstimateTime(estimate.estimatedAt, now)}{estimate.lateMinutes > 0 ? ` ・ 約束より${estimate.lateMinutes}分後` : ` ・ 余裕${estimate.spareMinutes}分`}</Text> : null}
      {estimate && estimate.waitingMinutes > 0 ? <Text style={[textSecondary, { fontSize: 12 }]}>再通知の待ち 約{estimate.waitingMinutes}分を含む見込みです</Text> : null}
      {estimateContext?.preparationElapsedMinutes !== undefined && !facts.prepared && !facts.departed ? <Text style={[textSecondary, { fontSize: 12 }]}>準備の経過 {estimateContext.preparationElapsedMinutes}分（残りは目安です）</Text> : null}
      {estimateContext?.needsPreparationConfirmation && !facts.departed ? <Text style={[textSecondary, { fontSize: 12 }]}>準備が済んだか確認してください</Text> : null}
      {legacyPreparationNeedsConfirmation && !facts.started && !facts.prepared && !facts.departed ? <Text style={[textSecondary, { fontSize: 12 }]}>以前の準備状態は日付を確認できません。今の状態を選んでください。</Text> : null}
      <View style={styles.planPhaseTimeline}><View style={[styles.planPhaseTrack, { backgroundColor: theme.colors.border }]}><View style={[styles.planPhaseFill, { width: `${phaseProgress * 100}%`, backgroundColor: accent }]} /></View>{phaseNames.map((item, index) => <View key={item.label} style={styles.planPhaseItem}><View style={styles.planPhaseNodeRow}><View style={[styles.planPhaseNode, { borderColor: item.active ? accent : theme.colors.border, backgroundColor: item.active ? accent : theme.colors.surface }]}>{item.active ? <Text style={{ color: onAccent, fontSize: 10, fontWeight: '900' }}>{(designMode === 'chic' || designMode === 'photo') ? completionIcon ?? '✓' : '✓'}</Text> : null}</View>{index < phaseNames.length - 1 ? <View style={[styles.planPhaseConnector, { backgroundColor: phase === 'late' || item.active ? accent : theme.colors.border }]} /> : null}</View><Text style={[styles.planPhaseTime, { color: item.active ? accent : theme.colors.secondaryText }]}>{Number.isFinite(item.time.getTime()) ? formatLiveTime(item.time) : '未設定'}</Text><Text style={[styles.planPhaseName, { color: theme.colors.primaryText }]}>{item.label}</Text></View>)}</View>
    </> : null}

    {reverse && !isPremium && <Pressable accessibilityRole="button" style={[styles.planPremiumNotice, { borderColor: theme.colors.border, backgroundColor: theme.colors.secondarySurface }]} onPress={() => onPremium('route')}><Text style={[styles.planPremiumNoticeText, { color: accent }]}>到着からの逆算はPremiumで確認できます</Text></Pressable>}

    {reverse && isPremium && cardActions.length > 0 && <View style={[styles.planActionRow, { flexWrap: 'wrap' }]}>
      {cardActions.map((action, index) => {
        const primary = index === 0;
        const disabled = (action.id === 'arrive' && (arrivalSaveStatus === 'saving' || !hasActualDeparture)) || (!plan.id && action.id !== 'details' && action.id !== 'map');
        const label = action.id === 'arrive' ? arrivalSaveStatus === 'saving' ? '到着を保存中…' : arrivalSaveStatus === 'failed' ? '到着を再保存' : action.label : action.label;
        return <Pressable key={action.id} testID={`departure-action-${action.id}`} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled}
          style={[primary ? actionStyle : secondaryActionStyle, { minHeight: 52, minWidth: 120, paddingHorizontal: 10, paddingVertical: 12,
            ...(cardActions.length === 3 && primary ? { flexBasis: '100%' } : {}), opacity: disabled ? 0.6 : 1 }]}
          onPress={() => runAction(action.id)}><Text style={[primary ? styles.planActionMainText : styles.planActionSecondaryText,
            { color: primary ? onAccent : theme.colors.primaryText, textAlign: 'center', flexShrink: 1 }]}>{label}</Text></Pressable>;
      })}
    </View>}

    <View style={[styles.planUtilityRow, { flexWrap: 'wrap' }]}>
      {phase !== 'travel' && <PlanLocationActions plan={plan} designMode={designMode} chicPalette={chicPalette} styles={styles} onOpenMap={() => void openMap()} />}
      <Pressable accessibilityRole="button" style={[styles.planUtilityButton, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1 }]} onPress={() => onEdit(plan)}><CountdownIcon name="edit" color={accent} /><Text style={[styles.planUtilityText, { color: accent }]}>編集</Text></Pressable>
      {plan.id && <Pressable accessibilityRole="button" style={[styles.planUtilityButton, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1 }]} onPress={() => onDelete(plan.id!)}><CountdownIcon name="trash" color={theme.colors.danger} /><Text style={[styles.planDeleteText, { color: theme.colors.danger }]}>削除</Text></Pressable>}
      {plan.destination?.trim() ? <TravelAppLaunchActions settings={travelApps} category="transit" destination={resolvedDestination} planTier={planTier} designMode={designMode} chicPalette={chicPalette} onPremium={onPremium} onOpenSettings={onOpenTravelAppSettings} /> : null}
      <TravelAppLaunchActions settings={travelApps} category="taxi" destination={resolvedDestination} planTier={planTier} designMode={designMode} chicPalette={chicPalette} onPremium={onPremium} onOpenSettings={onOpenTravelAppSettings} />
    </View>
  </View>;
});

export function TimelineScreen({
  onPickFocusPhoto, plan, plans, planEditorOpen, onPlanEditorPresentationChange, planAuxiliaryState, departureCheckIns, departurePreparationStatuses, behaviorEvents, recoveryHistory = [], tasks, now, designMode, focusBackgroundUri, initialTab, chicPattern, chicPalette, planTier, completionIcon, focusCustomDurationMinutes, onFocusCustomDurationChange, focusVoiceRequest, focusPersistedState, focusRuntimeShared, onFocusStateChange, recoveryTargetPlanId, onChange, onSchedule, onScheduleBatch, registrationDraftSession, registrationDraftVersion=0, registrationDraftEpoch=0, onScheduleUsed, onTimeTabChange, onOpenNewPlan, onClosePlanEditor, onImportCalendarEvent, onEdit, onDelete, onEditTask, onDeleteTask, onTaskBucketChange, onPremium, onRecovery, onRecoveryOpened, onRecoveryClosed, onFocusCompleted, onFocusTaskFinished, onFocusStarted, onFocusNotificationPermission, onFocusRunningChange, onFocusActivityChange, focusTimerActive, onFocusNavigationBlocked, onBehaviorEvent, onDeparted, onArrived, arrivalSaves = EMPTY_ARRIVAL_SAVES, onPreparationStarted, onStill, calendarMarks, onSetCalendarMark, travelApps, onOpenTravelAppSettings, hapticsEnabled, previewCustomDurationOpen, previewMode, previewCalendarEvents, previewCalendarOptions, calendarImportCalendarIds, calendarImportKnownCalendarIds, onCalendarImportCalendarIdsChange, onCalendarImportKnownCalendarIdsChange, planEditorGuide, recoveryGuide, styles, helpers, components,
}: any) {
  const { getThemeTokens, dateKey, planDateKey, hasPremiumAccess, formatLiveDate, formatLiveTime, getDepartureMoments, countdownToDate, dateForReminder, getMapSearchTarget, openMapSearch, getPlanCountdownAt } = helpers;
  const { TimeTabButton, FocusMode, TaskScheduleCalendar, DailyScheduleTimeline, RecoveryModal } = components;
  const theme = getThemeTokens(designMode, chicPalette?.id ?? 'cool');
  const isDark = designMode === 'dark';
  const [timeTab, setTimeTab] = useState<TimeTab>(initialTab);
  const sharing = useSharedUI();
  const timelineAlive = useRef(true);
  useEffect(() => { timelineAlive.current = true; return () => { timelineAlive.current = false; }; }, []);
  const draftSession=registrationDraftSession as React.MutableRefObject<PlanRegistrationDraftSession>|undefined;
  const matchingDraft=()=>{const session=draftSession?.current;return session&&session.version===registrationDraftVersion&&session.epoch===registrationDraftEpoch?session:undefined;};
  const restoreCards=()=>matchingDraft()?.cards??[];
  const [cardDraft,setCardDraft]=useState(()=>({version:registrationDraftVersion,epoch:registrationDraftEpoch,cards:restoreCards()}));
  const planCards=cardDraft.version===registrationDraftVersion&&cardDraft.epoch===registrationDraftEpoch?cardDraft.cards:[];
  const setPlanCards:React.Dispatch<React.SetStateAction<PlanRegistrationCard[]>>=action=>setCardDraft(previous=>{
    const current=previous.version===registrationDraftVersion&&previous.epoch===registrationDraftEpoch?previous.cards:restoreCards();
    return {version:registrationDraftVersion,epoch:registrationDraftEpoch,cards:typeof action==='function'?action(current):action};
  });
  const initialRegistrationDate=useRef(matchingDraft()?.initialDate??plan.date);
  const registrationSequence=useRef(0),registrationPrefix=useRef('plan-card-'+Date.now()+'-'+Math.random().toString(16).slice(2));
  const nextRegistrationId=()=>registrationPrefix.current+'-'+(++registrationSequence.current);
  useLayoutEffect(()=>{
    if(!planEditorOpen){setCardDraft({version:registrationDraftVersion,epoch:registrationDraftEpoch,cards:[]});return;}
    const restored=restoreCards();
    initialRegistrationDate.current=matchingDraft()?.initialDate??plan.date;
    if(draftSession)draftSession.current={cards:restored,initialDate:initialRegistrationDate.current,epoch:registrationDraftEpoch,version:registrationDraftVersion};
    setCardDraft(previous=>previous.version===registrationDraftVersion&&previous.epoch===registrationDraftEpoch?previous:{version:registrationDraftVersion,epoch:registrationDraftEpoch,cards:restored});
  },[planEditorOpen,registrationDraftVersion,registrationDraftEpoch]);
  useLayoutEffect(()=>{
    if(planEditorOpen&&draftSession&&cardDraft.version===registrationDraftVersion&&cardDraft.epoch===registrationDraftEpoch){
      draftSession.current={cards:planCards,initialDate:initialRegistrationDate.current,epoch:registrationDraftEpoch,version:registrationDraftVersion};
    }
  },[planCards,planEditorOpen,draftSession,cardDraft.version,cardDraft.epoch,registrationDraftVersion,registrationDraftEpoch]);
  const addPlanCard=()=>{
    if(!onScheduleBatch||plan.id||previewMode)return;
    setPlanCards(current=>{
      const base:PlanRegistrationCard[]=current.length?current:[{id:nextRegistrationId(),plan:{...plan}}];
      if(base.length>=MAX_PLAN_REGISTRATION_CARDS)return base;
      return [...base,{id:nextRegistrationId(),plan:emptyPlanRegistration(initialRegistrationDate.current)}];
    });
  };
  const [planAuxiliarySuspended, setPlanAuxiliarySuspended] = useState(false);
  const [planPresentationActive, setPlanPresentationActive] = useState(Boolean(planEditorOpen));
  const planPresented = Boolean(planEditorOpen) && !planAuxiliarySuspended;
  useEffect(() => {
    if (planPresented) { setPlanPresentationActive(true); onPlanEditorPresentationChange?.(true); }
    else if (Platform.OS !== 'ios') {
      const task = InteractionManager.runAfterInteractions(() => { setPlanPresentationActive(false); onPlanEditorPresentationChange?.(false); });
      return () => task?.cancel?.();
    }
  }, [planPresented, onPlanEditorPresentationChange]);
  useEffect(() => () => onPlanEditorPresentationChange?.(false), [onPlanEditorPresentationChange]);
  const planAuxiliaryStarted = useRef(false), planAuxiliarySerial = useRef(0);
  const planIsOpen = useRef(Boolean(planEditorOpen)); planIsOpen.current = Boolean(planEditorOpen);
  const afterPlanDismiss = useRef<(() => void) | undefined>(undefined);
  const finishPlanDismiss = () => { setPlanPresentationActive(false); onPlanEditorPresentationChange?.(false); const action = afterPlanDismiss.current; afterPlanDismiss.current = undefined; action?.(); };
  useEffect(() => () => { afterPlanDismiss.current = undefined; }, []);
  useEffect(() => {
    if (!planEditorOpen) { setPlanAuxiliarySuspended(false); planAuxiliaryStarted.current = false; return; }
    if (planAuxiliarySuspended && planAuxiliaryStarted.current && !planAuxiliaryState?.active && planAuxiliaryState?.dismissed > planAuxiliarySerial.current) {
      planAuxiliaryStarted.current = false; setPlanAuxiliarySuspended(false);
    }
  }, [planEditorOpen, planAuxiliaryState?.active, planAuxiliaryState?.dismissed, planAuxiliarySuspended]);
  const requestPlanPremium = (featureId?: PremiumGuideFeatureId) => {
    if (!planIsOpen.current || afterPlanDismiss.current || planAuxiliarySuspended) return;
    planAuxiliarySerial.current = planAuxiliaryState?.dismissed ?? 0;
    afterPlanDismiss.current = () => {
      if (!planIsOpen.current) return;
      planAuxiliaryStarted.current = true; onPremium(featureId);
    };
    setPlanAuxiliarySuspended(true);
    if (Platform.OS !== 'ios') InteractionManager.runAfterInteractions(finishPlanDismiss);
  };
  const requestSharedPlan = () => {
    if (!sharing?.canWrite || afterPlanDismiss.current) return;
    afterPlanDismiss.current = () => sharing.openCreate('event');
    onClosePlanEditor();
    if (Platform.OS !== 'ios') InteractionManager.runAfterInteractions(finishPlanDismiss);
  };
  const [calendarEvents, setCalendarEvents] = useState<Calendar.Event[]>(previewMode ? (previewCalendarEvents ?? []) : []);
  const [calendarOptions, setCalendarOptions] = useState<Calendar.Calendar[]>(previewMode ? (previewCalendarOptions ?? []) : []);
  const [calendarSelectorOpen, setCalendarSelectorOpen] = useState(false);
  const [calendarImportOpen, setCalendarImportOpen] = useState(false);
  const pendingCalendarImport = useRef<Calendar.Event | undefined>(undefined);
  useEffect(() => () => { pendingCalendarImport.current = undefined; }, []);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarLoaded, setCalendarLoaded] = useState(Boolean(previewMode));
  const [calendarExcludedCount, setCalendarExcludedCount] = useState(0);
  const [calendarFocusDate, setCalendarFocusDate] = useState<string>();
  const [visibleCalendarMonth, setVisibleCalendarMonth] = useState(() => ({ year: now.getFullYear(), month: now.getMonth() }));
  const onVisibleCalendarMonthChange = React.useCallback((year: number, month: number) => {
    setVisibleCalendarMonth(current => current.year === year && current.month === month ? current : { year, month });
  }, []);
  const monthEvents = useMonthCalendarEvents(!previewMode && calendarLoaded && timeTab === 'calendar', calendarImportCalendarIds ?? calendarOptions.map(item => item.id), visibleCalendarMonth.year, visibleCalendarMonth.month);
  const [recoveryPlan, setRecoveryPlan] = useState<DeparturePlan>();
  const [recoveryClosing, setRecoveryClosing] = useState(false);
  const [countdownSelection, setCountdownSelection] = useState<CountdownSelection>({});
  useEffect(() => setTimeTab(initialTab), [initialTab]);
  useEffect(() => {
    if (!recoveryTargetPlanId) return;
    const target = plans.find((item: DeparturePlan) => item.id === recoveryTargetPlanId);
    if (target) { setRecoveryClosing(false); setRecoveryPlan(target); }
  }, [plans, recoveryTargetPlanId]);

  const { checkInsByPlanDay, preparedByPlanDay, preparationCompletedByPlanDay, departedByPlanDay } = useMemo(() => {
    const checkIns = new Map<string, DepartureCheckIn>();
    const prepared = new Set<string>();
    const preparationCompleted = new Set<string>();
    const departed = new Set<string>();
    departureCheckIns.forEach((item: DepartureCheckIn) => checkIns.set(`${item.planId}:${item.date}`, item));
    behaviorEvents.forEach((event: BehaviorEvent) => {
      if (!event.departurePlanId || !event.departurePlanDate) return;
      const key = `${event.departurePlanId}:${event.departurePlanDate}`;
      if (event.type === 'departure_preparation_started') prepared.add(key);
      if (event.type === 'departure_preparation_completed') preparationCompleted.add(key);
      if (event.type === 'departure_started') departed.add(key);
    });
    return { checkInsByPlanDay: checkIns, preparedByPlanDay: prepared, preparationCompletedByPlanDay: preparationCompleted, departedByPlanDay: departed };
  }, [behaviorEvents, departureCheckIns]);

  const todayKey = dateKey(now);
  const countdownPlans = useMemo(() => plans
    .filter((item: DeparturePlan) => {
      const mode = getDeparturePlanMode(item);
      const canShowCountdown = mode === 'departure_reminder' || (mode === 'arrival_reverse' && planTier === 'premium');
      const key = `${item.id}:${planDateKey(item)}`;
      const facts = getDepartureSupportFacts(behaviorEvents, item.id ?? '', planDateKey(item));
      const ended = (facts.arrived || hasRecordedArrival(checkInsByPlanDay.get(key))) && !arrivalSaves[key];
      const active = !ended && (facts.started || facts.prepared || facts.departed || checkInsByPlanDay.has(key));
      return canShowCountdown && !ended && (planDateKey(item) >= todayKey || active);
    })
    .sort((a: DeparturePlan, b: DeparturePlan) => getPlanCountdownAt(a).getTime() - getPlanCountdownAt(b).getTime()), [plans, planDateKey, todayKey, planTier, getPlanCountdownAt, behaviorEvents, arrivalSaves, checkInsByPlanDay]);
  const countdownTasks = useMemo(() => tasks
    .filter((task: Task) => task.isRoutine !== true && task.status !== 'skipped' && !task.done && task.deadlineDate === todayKey && Boolean(task.deadlineTime))
    .sort((a: Task, b: Task) => `${a.deadlineTime}`.localeCompare(`${b.deadlineTime}`)), [tasks, todayKey]);
  const countdownItems = useMemo(() => {
    const planItems = countdownPlans.map((plan: DeparturePlan) => {
      const facts = getDepartureSupportFacts(behaviorEvents, plan.id ?? '', planDateKey(plan));
      const departed = facts.departed || checkInsByPlanDay.has(`${plan.id}:${planDateKey(plan)}`);
      const active = Boolean(facts.started || facts.prepared || departed);
      const target = isArrivalReversePlan(plan) ? departed ? getDepartureMoments(plan).arrival : active ? getDepartureMoments(plan).leave : getDepartureMoments(plan).prepare : getPlanCountdownAt(plan);
      return { key: planCountdownKey(plan.id ?? '', planDateKey(plan)), kind: 'plan' as const, id: plan.id ?? '', target: target.getTime(), active };
    });
    const taskItems = countdownTasks.map((task: Task) => ({ key: `task:${task.id}`, kind: 'task' as const, id: task.id, target: new Date(`${task.deadlineDate}T${task.deadlineTime}:00`).getTime() }));
    return [...planItems, ...taskItems].sort((a, b) => a.target - b.target);
  }, [countdownPlans, countdownTasks, getPlanCountdownAt, getDepartureMoments, planDateKey, behaviorEvents, checkInsByPlanDay]);
  useEffect(() => {
    setCountdownSelection(current => {
      const next = chooseCountdown(countdownItems, current);
      return next?.key === current.key ? current : { key: next?.key, manual: false };
    });
  }, [countdownItems]);
  const selectedCountdown = chooseCountdown(countdownItems, countdownSelection);
  const renderPlanCountdown = (item: DeparturePlan) => {
    const key = `${item.id}:${planDateKey(item)}`;
    const preparation = getPreparationPresentation(behaviorEvents, item.id ?? '', planDateKey(item), item.id ? departurePreparationStatuses[item.id] : undefined);
    const arrived = (getDepartureSupportFacts(behaviorEvents, item.id ?? '', planDateKey(item)).arrived || hasRecordedArrival(checkInsByPlanDay.get(key))) && !arrivalSaves[key];
    return <DepartureCountdownCard key={key} plan={item} estimateContext={getDepartureEstimateContext(item, now, behaviorEvents, departureCheckIns, recoveryHistory)} now={now} planTier={planTier} designMode={designMode} chicPalette={chicPalette} status={preparation.status} legacyPreparationNeedsConfirmation={preparation.needsConfirmation} prepared={preparedByPlanDay.has(key)} preparationCompleted={preparationCompletedByPlanDay.has(key)} departed={departedByPlanDay.has(key)} arrivalCompleted={Boolean(arrived)} arrivalSaveStatus={arrivalSaves[key]} onArrive={onArrived} checkIn={checkInsByPlanDay.get(key)} completionIcon={completionIcon} styles={styles} helpers={{ getThemeTokens, planDateKey, formatLiveTime, getDepartureMoments, countdownToDate, getMapSearchTarget, openMapSearch, getPlanCountdownAt }} onPrepare={onPreparationStarted} onDepart={onDeparted} onStill={onStill} onRecover={(target) => { if (target.id) onRecoveryOpened?.(target.id); setRecoveryClosing(false); setRecoveryPlan(target); }} onPremium={() => onPremium('route')} onEdit={openPlanEditor} onDelete={onDelete} travelApps={travelApps} onOpenTravelAppSettings={onOpenTravelAppSettings} />;
  };

  const isBirthdayCalendar = (calendar: Calendar.Calendar) => String(calendar.type ?? '').toLowerCase() === 'birthdays' || String(calendar.source?.type ?? '').toLowerCase() === 'birthdays';
  const isSubscribedCalendar = (calendar: Calendar.Calendar) => String(calendar.type ?? '').toLowerCase() === 'subscribed' || String(calendar.source?.type ?? '').toLowerCase() === 'subscribed';
  const calendarEventOccurrenceKey = (event: Calendar.Event) => {
    const calendarId = String((event as Calendar.Event & { calendarId?: string }).calendarId ?? '');
    const start = new Date(event.startDate).toISOString();
    const end = event.endDate ? new Date(event.endDate).toISOString() : '';
    return `${calendarId}:${String(event.id)}:${start}:${end}`;
  };
  const normalizeCalendarTitle = (value: string | undefined) => (value ?? '').trim().replace(/\s+/gu, ' ').toLocaleLowerCase();
  const isAlreadyRegistered = (event: Calendar.Event) => {
    const start = new Date(event.startDate);
    const end = event.endDate ? new Date(event.endDate) : undefined;
    const endDate = end && !Number.isNaN(end.getTime()) ? dateKey(end) : '';
    const key = calendarEventOccurrenceKey(event);
    return plans.some((item: DeparturePlan) => {
      if (item.externalCalendarEventKey) return item.externalCalendarEventKey === key;
      if (item.externalCalendarEventId && item.externalCalendarEventId === event.id && !item.externalCalendarEventStartDate) return true;
      if (normalizeCalendarTitle(item.title) !== normalizeCalendarTitle(event.title)) return false;
      if (item.date !== dateKey(start) || Boolean(item.allDay) !== Boolean(event.allDay)) return false;
      if (!event.allDay && item.arrival !== formatLiveTime(start)) return false;
      const knownEndDate = item.endDate ?? item.externalCalendarEventEndDate;
      return !knownEndDate || knownEndDate === endDate;
    });
  };
  const resolveCalendarSelection = (calendars: Calendar.Calendar[]) => {
    const savedIds = Array.isArray(calendarImportCalendarIds) ? new Set(calendarImportCalendarIds) : undefined;
    const knownIds = new Set(calendarImportKnownCalendarIds ?? []);
    const selected = calendars.filter((calendar) => !isBirthdayCalendar(calendar) && (savedIds ? savedIds.has(calendar.id) || (!knownIds.has(calendar.id) && !isSubscribedCalendar(calendar)) : !isSubscribedCalendar(calendar))).map((calendar) => calendar.id);
    const known = calendars.map((calendar) => calendar.id);
    return { selected, known };
  };
  const fetchCalendarEvents = async (selectedIds: string[]) => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 30);
    const events = selectedIds.length > 0 ? await Calendar.getEventsAsync(selectedIds, start, end) : [];
    const available = events.filter((event) => !isAlreadyRegistered(event));
    setCalendarExcludedCount(events.length - available.length);
    setCalendarEvents(available.sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()));
    setCalendarLoaded(true);
  };
  const importCalendarEvents = async () => {
    setCalendarLoading(true);
    setCalendarLoaded(false);
    try {
      const permission = await Calendar.requestCalendarPermissionsAsync();
      if (!permission.granted) { Alert.alert('カレンダーへのアクセスが必要です', '設定からカレンダーへのアクセスを許可してください。'); return; }
      const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
      setCalendarOptions(calendars);
      const { selected, known } = resolveCalendarSelection(calendars);
      onCalendarImportCalendarIdsChange?.(selected);
      onCalendarImportKnownCalendarIdsChange?.(known);
      await fetchCalendarEvents(selected);
    } catch { Alert.alert('カレンダーを読み込めませんでした'); } finally { setCalendarLoading(false); }
  };
  const toggleCalendarSelection = async (calendar: Calendar.Calendar) => {
    const current = new Set(calendarImportCalendarIds ?? []);
    if (current.has(calendar.id)) current.delete(calendar.id); else current.add(calendar.id);
    const selected = calendarOptions.filter((item) => !isBirthdayCalendar(item) && current.has(item.id)).map((item) => item.id);
    onCalendarImportCalendarIdsChange?.(selected);
    setCalendarLoading(true);
    try { await fetchCalendarEvents(selected); } catch { Alert.alert('カレンダーを読み込めませんでした'); } finally { setCalendarLoading(false); }
  };
  const performCalendarImport = async (event: Calendar.Event) => {
    try {
      if (!await onImportCalendarEvent(event) || !timelineAlive.current) return;
      const key = calendarEventOccurrenceKey(event);
      setCalendarEvents((current) => current.filter((item) => calendarEventOccurrenceKey(item) !== key));
      setCalendarFocusDate(dateKey(new Date(event.startDate)));
      setTimeTab('calendar');
    } catch { if (timelineAlive.current) Alert.alert('取り込みを確認できませんでした', '保存状態を確認して再試行してください。'); }
  };
  const finishCalendarDismiss = () => {
    const event = pendingCalendarImport.current;
    pendingCalendarImport.current = undefined;
    if (event) void performCalendarImport(event);
  };
  const selectCalendarEvent = (event: Calendar.Event) => {
    if (previewMode || pendingCalendarImport.current) return;
    pendingCalendarImport.current = event;
    setCalendarImportOpen(false);
    if (Platform.OS !== 'ios') InteractionManager.runAfterInteractions(finishCalendarDismiss);
  };
  const openPlanEditor = (target: DeparturePlan) => { onEdit(target); setTimeTab('departure'); };
  // Capture previews must render directly from their fixed demo props.  The
  // production state is intentionally kept separate so opening the preview
  // cannot request permissions or mutate the user's calendar state.
  const displayedCalendarEvents: Calendar.Event[] = previewMode ? (previewCalendarEvents ?? []) : calendarEvents;
  const displayedCalendarOptions: Calendar.Calendar[] = previewMode ? (previewCalendarOptions ?? []) : calendarOptions;
  const displayedCalendarLoaded = previewMode ? true : calendarLoaded;
  const displayedCalendarImportIds: string[] | undefined = previewMode
    ? (calendarImportCalendarIds?.length
      ? calendarImportCalendarIds
      : displayedCalendarOptions.filter((item) => !isBirthdayCalendar(item)).map((item) => item.id))
    : calendarImportCalendarIds;
  const previewRecoveryPlan = previewMode && recoveryTargetPlanId
    ? plans.find((item: DeparturePlan) => item.id === recoveryTargetPlanId)
    : undefined;

  // Recovery capture is a modal-only preview.  Do not render the normal
  // timeline behind it, otherwise its date/time labels can leak into the
  // captured image.
  if (previewMode && previewRecoveryPlan) {
    return <RecoveryModal
      visible
      plan={previewRecoveryPlan}
      now={now}
      designMode={designMode}
      styles={styles}
      travelApps={travelApps}
      planTier={planTier}
      chicPalette={chicPalette}
      onOpenTravelAppSettings={onOpenTravelAppSettings}
      onPremium={(featureId?: PremiumGuideFeatureId) => onPremium(featureId ?? 'recovery')}
      onClose={() => undefined}
      onApply={() => undefined}
      inlinePreview
      readOnly
    />;
  }

  const calendarImportPanel = <>
      <Pressable style={[styles.calendarImportButton, designMode === 'minimal' && styles.calendarImportButtonMinimal, isDark && styles.calendarImportButtonDark, designMode === 'chic' && chicPalette && { backgroundColor: chicPalette.cardSurface, borderColor: chicPalette.border }]} onPress={previewMode ? undefined : importCalendarEvents}><Text style={[styles.calendarImportIcon, designMode !== 'chic' && styles.calendarImportIconMono, isDark && styles.calendarImportIconDark, designMode === 'chic' && chicPalette && { color: chicPalette.accent }]}>▣</Text><View style={{ flex: 1 }}><Text style={[styles.calendarImportTitle, isDark && styles.darkBodyText, designMode === 'chic' && chicPalette && { color: chicPalette.textPrimary }]}>{calendarLoading ? '読み込み中…' : 'いつものカレンダーとつなぐ'}</Text><Text style={[styles.calendarImportCopy, isDark && styles.darkMutedText, designMode === 'chic' && chicPalette && { color: chicPalette.textSecondary }]}>{hasPremiumAccess(planTier, 'external_calendar') ? '今日から30日先までの予定を選べます' : '今日から30日先まで表示・取り込みは広告で1回'}</Text></View><Text style={[styles.calendarImportArrow, designMode !== 'chic' && styles.calendarImportArrowMono, isDark && styles.calendarImportArrowDark, designMode === 'chic' && chicPalette && { color: chicPalette.accent }]}>›</Text></Pressable>
      {displayedCalendarLoaded && displayedCalendarOptions.filter((item) => !isBirthdayCalendar(item)).length > 0 && <Pressable style={[styles.calendarEventPicker, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }, { paddingVertical: 11 }, designMode === 'chic' && chicPalette && { backgroundColor: chicPalette.cardSurface, borderColor: chicPalette.border }]} onPress={previewMode ? undefined : () => setCalendarSelectorOpen(true)}><Text style={[styles.calendarEventPickerTitle, { color: theme.colors.primaryText }, designMode === 'chic' && chicPalette && { color: chicPalette.textPrimary }]}>取り込むカレンダー {displayedCalendarImportIds?.length ?? 0}件　変更する ›</Text></Pressable>}
      {calendarSelectorOpen && <View testID="calendar-import-selector" style={{ padding: 12, borderRadius: 14, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border }}><Text style={{ color: theme.colors.secondaryText, lineHeight: 20 }}>通常のカレンダーは初期選択、購読カレンダーは必要な場合だけ選択できます。</Text>{displayedCalendarOptions.filter(item => !isBirthdayCalendar(item)).map(calendar => { const selected = displayedCalendarImportIds?.includes(calendar.id) ?? false; return <Pressable key={calendar.id} accessibilityRole="checkbox" accessibilityLabel={calendar.title} accessibilityState={{ checked: selected }} disabled={calendarLoading || previewMode} onPress={() => void toggleCalendarSelection(calendar)} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 }}><Text style={{ color: theme.colors.primaryAccent }}>{selected ? '✓' : '○'}</Text><View style={{ flex: 1 }}><Text style={{ color: theme.colors.primaryText }}>{calendar.title}</Text><Text style={{ color: theme.colors.secondaryText, fontSize: 11 }}>{isSubscribedCalendar(calendar) ? '購読カレンダー' : '通常カレンダー'}</Text></View></Pressable>; })}<Pressable accessibilityRole="button" onPress={() => setCalendarSelectorOpen(false)} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: theme.colors.primaryAccent }}>選択を閉じる</Text></Pressable></View>}
      {displayedCalendarLoaded && displayedCalendarEvents.length === 0 && <View style={[styles.calendarEventPicker, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }, designMode === 'chic' && chicPalette && { backgroundColor: chicPalette.cardSurface, borderColor: chicPalette.border }]}><Text style={[styles.calendarEventPickerTitle, { color: theme.colors.primaryText }, designMode === 'chic' && chicPalette && { color: chicPalette.textPrimary }]}>新しく取り込める予定はありません</Text><Text style={[styles.calendarEventDate, designMode === 'chic' && chicPalette && { color: chicPalette.textSecondary }]}>{calendarExcludedCount > 0 ? '登録済みの予定は一覧から除外しています。' : '今日から30日以内のカレンダー予定がありません。'}</Text></View>}
      {displayedCalendarLoaded && displayedCalendarEvents.length > 0 && <View style={[styles.calendarEventPicker, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }, designMode === 'chic' && chicPalette && { backgroundColor: chicPalette.cardSurface, borderColor: chicPalette.border }]}><Text style={[styles.calendarEventPickerTitle, { color: theme.colors.primaryText }, designMode === 'chic' && chicPalette && { color: chicPalette.textPrimary }]}>取り込む予定を選択（{displayedCalendarEvents.length}件）</Text><Text style={[styles.calendarEventDate, designMode === 'chic' && chicPalette && { color: chicPalette.textSecondary }]}>登録済みの予定は表示されません。</Text>{displayedCalendarEvents.map((event) => { const eventStart = new Date(event.startDate); return <Pressable key={calendarEventOccurrenceKey(event)} style={[styles.calendarEventRow, designMode === 'chic' && chicPalette && { borderBottomColor: chicPalette.border }]} onPress={previewMode ? undefined : () => selectCalendarEvent(event)}><View style={{ flex: 1 }}><Text style={[styles.calendarEventTitle, designMode === 'chic' && chicPalette && { color: chicPalette.textPrimary }]}>{event.title || '名称なし'}</Text><Text style={[styles.calendarEventDate, designMode === 'chic' && chicPalette && { color: chicPalette.textSecondary }]}>{formatLiveDate(eventStart)} ・ {event.allDay ? '終日' : formatLiveTime(eventStart)}</Text></View><Text style={[styles.calendarImportArrow, designMode !== 'chic' && styles.calendarImportArrowMono, isDark && styles.calendarImportArrowDark, designMode === 'chic' && chicPalette && { color: chicPalette.accent }]}>＋</Text></Pressable>; })}</View>}
  </>;

  return <>
    <View style={[styles.timeTabs, designMode === 'minimal' && styles.timeTabsMinimal, designMode === 'chic' && styles.timeTabsChic, designMode === 'chic' && chicPalette && { backgroundColor: 'transparent', borderColor: chicPalette.border }]}>
      {(['departure', 'deadline', 'calendar', 'focus'] as TimeTab[]).map((tab) => <TimeTabButton key={tab} tab={tab} active={timeTab === tab} designMode={designMode} chicPattern={chicPattern} chicPalette={chicPalette} themeAccent={theme.colors.primaryAccent} secondaryText={theme.colors.secondaryText} onPress={() => { setTimeTab(tab); onTimeTabChange?.(tab); onScheduleUsed?.(); }} />)}
    </View>

    {timeTab === 'calendar' && monthEvents.loading && <Text style={{ color: theme.colors.secondaryText }}>予定を読み込んでいます…</Text>}
    {timeTab === 'calendar' && monthEvents.error && <Pressable accessibilityRole="button" onPress={() => { setTimeTab('deadline'); }}><Text style={{ color: theme.colors.secondaryText }}>予定を読み込めませんでした。スケジュールから再読み込みできます。</Text></Pressable>}
    {timeTab === 'focus' ? <>{onPickFocusPhoto && !previewMode && <View style={{ alignItems: 'flex-end', marginBottom: 8 }}><PhotoEntryButton label={focusBackgroundUri ? '背景写真を変更' : '背景に写真を設定'} onPress={onPickFocusPhoto} designMode={designMode} chicPalette={chicPalette} /></View>}<FocusMode sharedRuntime={focusRuntimeShared} tasks={tasks} designMode={designMode} chicPalette={chicPalette} backgroundImageUri={focusBackgroundUri} planTier={planTier} onPremium={onPremium} customDurationMinutes={focusCustomDurationMinutes} onCustomDurationChange={onFocusCustomDurationChange} voiceStartRequest={focusVoiceRequest} focusPersistedState={focusPersistedState} onFocusStateChange={onFocusStateChange} onFocusCompleted={onFocusCompleted} onFocusTaskFinished={onFocusTaskFinished} onFocusStarted={onFocusStarted} onFocusNotificationPermission={onFocusNotificationPermission} onFocusRunningChange={onFocusRunningChange} onFocusActivityChange={onFocusActivityChange} onBehaviorEvent={onBehaviorEvent} hapticsEnabled={hapticsEnabled} previewCustomDurationOpen={previewCustomDurationOpen} previewMode={previewMode} /></> : timeTab === 'calendar' ? <TaskScheduleCalendar hapticsEnabled={previewMode?false:hapticsEnabled} onAddPlan={previewMode ? undefined : onOpenNewPlan} tasks={tasks} plans={plans} externalEvents={previewMode ? displayedCalendarEvents : monthEvents.events.filter(event => !isAlreadyRegistered(event))} onVisibleMonthChange={onVisibleCalendarMonthChange} now={now} designMode={designMode} chicPalette={chicPalette} planTier={planTier} focusDate={calendarFocusDate} calendarMarks={calendarMarks} onSetCalendarMark={onSetCalendarMark} onPremium={onPremium} onEditTask={onEditTask} onDeleteTask={onDeleteTask} onEditPlan={openPlanEditor} onDeletePlan={onDelete} onOpenMap={(item: DeparturePlan) => void openMapSearch(getMapSearchTarget(item))} behaviorEvents={behaviorEvents} departureCheckIns={departureCheckIns} departurePreparationStatuses={departurePreparationStatuses} /> : timeTab === 'deadline' ? <>
      <ScheduleSharingView now={now} designMode={designMode} chicPalette={chicPalette} preview={Boolean(previewMode)}>
      {!previewMode && <View testID="personal-schedule-actions" style={{ marginBottom: 12, flexDirection: 'row', gap: 8 }}><Pressable accessibilityRole="button" accessibilityLabel="個人予定を追加" onPress={() => onOpenNewPlan(dateKey(now))} style={{ flex: 1, minHeight: 48, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: theme.colors.primaryAccent, fontWeight: '800', fontSize: 14 }}>＋ 予定を追加</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="iPhoneカレンダー取り込み" onPress={() => { setCalendarImportOpen(true); if (!calendarLoaded && !calendarLoading) void importCalendarEvents(); }} style={{ flex: 1, minHeight: 48, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: theme.colors.primaryAccent, fontWeight: '800', fontSize: 14 }}>カレンダー取り込み</Text></Pressable></View>}
      <View style={[styles.departureListHeader, { backgroundColor: 'transparent' }, designMode === 'chic' && chicPalette && { backgroundColor: 'transparent', borderColor: chicPalette.border }]}><View style={{ flex: 1, paddingRight: 12 }}><Text style={[styles.sectionTitle, isDark && styles.darkBodyText, designMode === 'chic' && chicPalette && { color: chicPalette.textPrimary }]}>今日のスケジュール</Text><Text style={[styles.sectionSub, isDark && styles.darkReadableMeta, isDark && styles.darkMutedText, designMode === 'chic' && chicPalette && { color: chicPalette.textSecondary }]}>予定がなくても時間の流れを確認できます</Text></View><Text style={[styles.sectionSub, isDark && styles.darkReadableMeta, isDark && styles.darkMutedText, designMode === 'chic' && chicPalette && { color: chicPalette.textSecondary }]}>{formatJapaneseDateKey(dateKey(now))}</Text></View>
      <DailyScheduleTimeline showHeading={false} date={dateKey(now)} tasks={tasks} plans={plans} externalEvents={displayedCalendarEvents} now={now} designMode={designMode} chicPalette={chicPalette} planTier={planTier} onEditTask={onEditTask} onEditPlan={openPlanEditor} />
      </ScheduleSharingView>
    </> : <>
      {previewMode && calendarImportPanel}
      {!previewMode && <><View style={[styles.departureListHeader, { backgroundColor: 'transparent' }, designMode === 'chic' && chicPalette && { backgroundColor: 'transparent', borderColor: chicPalette.border }]}><Text style={[styles.sectionTitle, isDark && styles.darkBodyText, designMode === 'chic' && chicPalette && { color: chicPalette.textPrimary }]}>カウントダウン</Text><Text style={[styles.sectionSub, isDark && styles.darkMutedText, designMode === 'chic' && chicPalette && { color: chicPalette.textSecondary }]}>{countdownItems.length}件</Text></View>
      {countdownItems.length === 0 ? <GuidanceCard testID="departure-guidance" title="出発までの時間を、ひと目で" description="出発サポートを設定した予定や、期限のあるToDoをここで確認できます。予定の登録はスケジュールから行えます。" actionLabel="スケジュールで予定を確認" onAction={() => { setTimeTab('deadline'); onTimeTabChange?.('deadline'); }} designMode={designMode} chicPalette={chicPalette} /> : <>
        {selectedCountdown?.kind === 'plan' ? renderPlanCountdown(countdownPlans.find((item: DeparturePlan) => planCountdownKey(item.id ?? '', planDateKey(item)) === selectedCountdown.key)!) : selectedCountdown?.kind === 'task' ? <TaskCountdownCard task={countdownTasks.find((item: Task) => `task:${item.id}` === selectedCountdown.key)!} now={now} designMode={designMode} chicPalette={chicPalette} styles={styles} onEdit={onEditTask} onBucket={onTaskBucketChange} /> : null}
        {countdownItems.filter((item) => item.key !== selectedCountdown?.key).map((item) => {
          if (item.kind === 'plan') {
            const planItem = countdownPlans.find((candidate: DeparturePlan) => planCountdownKey(candidate.id ?? '', planDateKey(candidate)) === item.key);
            if (!planItem) return null;
            const accent = designMode === 'chic' && chicPalette ? chicPalette.accent : theme.colors.primaryAccent;
            const surface = designMode === 'chic' && chicPalette ? chicPalette.cardSurface : theme.colors.surface;
            return <CountdownCompactCard key={item.key} kind="plan" title={planItem.title} detail={`${formatJapaneseDateKey(planDateKey(planItem))} ・ ${planItem.destination ?? '予定'}`} countdown={countdownToDate(getPlanCountdownAt(planItem), now)} accent={accent} text={designMode === 'chic' && chicPalette ? chicPalette.textPrimary : theme.colors.primaryText} muted={designMode === 'chic' && chicPalette ? chicPalette.textSecondary : theme.colors.secondaryText} border={designMode === 'chic' && chicPalette ? chicPalette.border : theme.colors.border} surface={surface} onPress={() => setCountdownSelection({ key: item.key, manual: true })} />;
          }
          const taskItem = countdownTasks.find((candidate: Task) => `task:${candidate.id}` === item.key);
          if (!taskItem || !taskItem.deadlineDate || !taskItem.deadlineTime) return null;
          const target = new Date(`${taskItem.deadlineDate}T${taskItem.deadlineTime}:00`);
          const minutes = Math.max(0, Math.ceil((target.getTime() - now.getTime()) / 60000));
          const taskOverdue = target.getTime() < now.getTime();
          const accent = taskOverdue ? theme.colors.danger : designMode === 'chic' && chicPalette ? chicPalette.accentStrong : theme.colors.secondaryAccent;
          const surface = designMode === 'chic' && chicPalette ? chicPalette.cardSurface : theme.colors.surface;
          return <CountdownCompactCard key={item.key} kind="task" title={taskItem.title} detail={`今日 ${taskItem.deadlineTime}まで`} countdown={taskOverdue ? '期限を過ぎています' : minutes < 60 ? `あと${minutes}分` : `あと${Math.floor(minutes / 60)}時間${minutes % 60 ? `${minutes % 60}分` : ''}`} accent={accent} text={designMode === 'chic' && chicPalette ? chicPalette.textPrimary : theme.colors.primaryText} muted={designMode === 'chic' && chicPalette ? chicPalette.textSecondary : theme.colors.secondaryText} border={designMode === 'chic' && chicPalette ? chicPalette.border : theme.colors.border} surface={surface} onPress={() => setCountdownSelection({ key: item.key, manual: true })} />;
        })}
      </>}</>}
    </>}

    <Modal testID="calendar-import-modal" visible={calendarImportOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setCalendarImportOpen(false)} onDismiss={finishCalendarDismiss}><SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.screenBackground }}><View style={{ paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text accessibilityRole="header" style={{ color: theme.colors.primaryText, fontSize: 19, fontWeight: '800' }}>カレンダー取り込み</Text><Pressable accessibilityRole="button" accessibilityLabel="カレンダー取り込みを閉じる" onPress={() => setCalendarImportOpen(false)} style={{ minHeight: 48, minWidth: 48, justifyContent: 'center' }}><Text style={{ color: theme.colors.primaryAccent }}>閉じる</Text></Pressable></View><ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }}>{calendarImportPanel}</ScrollView></SafeAreaView></Modal>

    {(planEditorOpen || planPresentationActive || Boolean(afterPlanDismiss.current)) && <Modal testID="personal-plan-editor" visible={Boolean(planEditorOpen) && !planAuxiliarySuspended} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClosePlanEditor} onDismiss={finishPlanDismiss}>
      <SafeAreaView style={[styles.planEditorModal, { backgroundColor: theme.colors.screenBackground, position: 'relative' }]}>
        {planCards.length>0?<PlanBatchEditor plans={plans} behaviorEvents={behaviorEvents} designMode={designMode} chicPattern={chicPattern} chicPalette={chicPalette} planTier={planTier} onClose={onClosePlanEditor} onPremium={onPremium} dateKey={dateKey} formatLiveDate={formatLiveDate} formatLiveTime={formatLiveTime} dateForReminder={dateForReminder} getDepartureMoments={getDepartureMoments} getMapSearchTarget={getMapSearchTarget} openMapSearch={openMapSearch} travelApps={travelApps} onOpenTravelAppSettings={onOpenTravelAppSettings} onRequestPremium={planAuxiliaryState ? requestPlanPremium : undefined} cards={planCards} onChangeCards={setPlanCards} onAddCard={addPlanCard} onSubmitCards={onScheduleBatch}/>
          :<DeparturePlanForm plans={plans} behaviorEvents={behaviorEvents} designMode={designMode} chicPattern={chicPattern} chicPalette={chicPalette} planTier={planTier} onClose={onClosePlanEditor} onPremium={onPremium} dateKey={dateKey} formatLiveDate={formatLiveDate} formatLiveTime={formatLiveTime} dateForReminder={dateForReminder} getDepartureMoments={getDepartureMoments} getMapSearchTarget={getMapSearchTarget} openMapSearch={openMapSearch} travelApps={travelApps} onOpenTravelAppSettings={onOpenTravelAppSettings} onRequestPremium={planAuxiliaryState ? requestPlanPremium : undefined} pageLayout registrationTarget={!previewMode && !plan.id ? <SharingRegistrationTarget designMode={designMode} chicPalette={chicPalette} onRequestShared={requestSharedPlan}/>:undefined}
            onAddCard={!previewMode&&!plan.id&&onScheduleBatch?addPlanCard:undefined} plan={plan} onChange={onChange} onSubmit={onSchedule}/>}
        {planEditorGuide?<View pointerEvents="box-none" style={{paddingHorizontal:12,paddingBottom:12,flexShrink:1}}>{planEditorGuide}</View>:null}
      </SafeAreaView>
    </Modal>}
    <RecoveryModal visible={Boolean(recoveryPlan) && !recoveryClosing} plan={recoveryPlan ? plans.find((item: DeparturePlan) => item.id === recoveryPlan?.id && planDateKey(item) === planDateKey(recoveryPlan)) ?? recoveryPlan : undefined} sourceCurrent={!recoveryPlan || plans.some((item: DeparturePlan) => item.id === recoveryPlan.id && planDateKey(item) === planDateKey(recoveryPlan))} now={now} behaviorEvents={behaviorEvents} departureCheckIns={departureCheckIns} recoveryHistory={recoveryHistory} designMode={designMode} styles={styles} travelApps={travelApps} planTier={planTier} chicPalette={chicPalette} onOpenTravelAppSettings={onOpenTravelAppSettings} onPremium={(featureId?: PremiumGuideFeatureId) => onPremium(featureId ?? 'recovery')} onClose={() => { setRecoveryClosing(true); onRecoveryClosed(); }} onDismiss={() => { setRecoveryPlan(undefined); setRecoveryClosing(false); }} onEditPlan={(target: DeparturePlan) => { const current = plans.find((item: DeparturePlan) => item.id === target.id); if (current) openPlanEditor(current); }} onApply={onRecovery} guideOverlay={recoveryGuide} inlinePreview={Boolean(previewMode && recoveryTargetPlanId)} />
  </>;
}
