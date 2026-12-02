import {CalendarMarkPopover} from './CalendarMarkPopover';
import {planCalendarRange,calendarRangeInfo,externalCalendarPlan,type CalendarAnchor,type CalendarRange} from '../features/schedule/calendarRanges';
import {sharedEventPlan} from '../features/sharing/sharedItemDraft';
import {triggerHaptic} from '../features/feedback/haptics';
import {planDayTimes,planRangeLabel} from '../features/schedule/planCalendarDates';
import { formatJapaneseDateKey } from '../features/schedule/dateDisplay';
import { usePhotoGlass, usePhotoGlassTheme, PhotoGlassCopy } from './PhotoGlass';
import React, { useEffect, useMemo, useState } from 'react';
import { BehaviorEvent } from '../behaviorEvents';
import { getPreparationPresentation } from '../features/departure/departureSupportState';
import { DepartureCheckIn } from '../departureCheckIn';
import { getDeparturePlanMode, getPlanScheduledTime, isArrivalReversePlan } from '../features/departure/departurePlanMode';
import { dateForReminder, dateKey, formatLiveTime, getTargetDate, parseClock } from '../features/schedule/dateTimeUtils';
import { getDepartureMoments, isPlanOnDate, isRegularVisibleTask, normalizePlanDate, planDateKey } from '../features/schedule/scheduleConflict';
import { categories } from '../features/tasks/taskUtils';
import { PlanTier } from '../premiumAccess';
import { PremiumGuideFeatureId } from '../premiumGuide';
import { styles } from '../styles/appStyles';
import { ChicPattern, ChicThemePalette, DesignMode, getThemeTokens } from '../theme';
import { CalendarMarks, Category, DeparturePlan, DeparturePreparationStatus, Task } from '../types';
import { DesignCalendarPlanActions } from './CalendarMarkPicker';
import { Pressable, Text, View } from 'react-native';
import { useSharedUI } from '../features/sharing/FamilySettingsCard';
import { SharingMemberFilters, SharingAgendaItem, SharingGroupFilters } from '../features/sharing/SharingViews';
import { integratedSharingItems, sharedRecordGroup, sharingGroupColor } from '../features/sharing/sharedGroupModel';
import { acceptedSharingMembers, sharingAuthor, sharingItemOnDate, matchesSharingMember, type SharingMemberFilter } from '../features/sharing/sharingCalendarModel';
import { recordKey } from '../features/sharing/records';
import { CompactMonthGrid } from './CompactMonthGrid';
import {CalendarLegend} from './CalendarLegend';
import type {CalendarDot} from '../features/schedule/calendarDisplay';
import { externalEventOnDate, uniqueCalendarEvents } from '../features/schedule/monthCalendar';
import type * as Calendar from 'expo-calendar';

export function DailyScheduleTimeline({ date, tasks, plans, externalEvents, now, designMode, chicPalette, planTier, onEditTask, onEditPlan, visibleStartHour, visibleEndHour, showHeading = true }: { date: string; tasks: Task[]; plans: DeparturePlan[]; externalEvents: Calendar.Event[]; now: Date; designMode: DesignMode; chicPalette?: ChicThemePalette; planTier: PlanTier; onEditTask: (task: Task) => void; onEditPlan: (plan: DeparturePlan) => void; visibleStartHour?: number; visibleEndHour?: number; showHeading?: boolean }) {
  const theme = usePhotoGlassTheme(getThemeTokens(designMode, chicPalette?.id ?? 'cool'));
  const glass = usePhotoGlass();
  const isDark = designMode === 'dark';
  const categoryColors = Object.fromEntries(categories.map((category) => [category, designMode === 'chic' && chicPalette ? chicPalette.accentStrong : theme.colors.primaryAccent])) as Record<Category, string>;
  type ScheduleItem = { id: string; time?: string; endTime?: string; title: string; meta?: string; kind: 'task' | 'plan' | 'external' | 'done'; onPress?: () => void };
  const items: ScheduleItem[] = [];
  tasks.filter((task) => isRegularVisibleTask(task)).filter((task) => {
    const dates = [task.scheduledDate, task.deadlineDate, task.remindDate, task.done && task.completedAt ? dateKey(task.completedAt) : undefined];
    return dates.includes(date);
  }).forEach((task) => {
    const time = task.scheduledTime;
    if (!time) return;
    items.push({ id: `task-${task.id}`, time, endTime: task.endAt, title: task.title, meta: task.done ? '完了' : task.category, kind: task.done ? 'done' : 'task', onPress: task.done ? undefined : () => onEditTask(task) });
  });
  plans.filter((plan) => isPlanOnDate(plan, date)).forEach((plan, index) => {
    const mode = getDeparturePlanMode(plan);
    const {time,endTime}=planDayTimes(plan,date);
    const canUseReversePlan = isArrivalReversePlan(plan) && planTier === 'premium';
    const meta = mode === 'calendar_only'
      ? time ? undefined : '終日'
      : mode === 'departure_reminder'
        ? `出発 ${time}`
        : canUseReversePlan
          ? `出発 ${formatLiveTime(getDepartureMoments(plan).leave)} ・ 準備 ${formatLiveTime(getDepartureMoments(plan).prepare)}`
          : '到着からの逆算 ・ Premium';
    items.push({ id: `plan-${plan.id ?? index}`, time, endTime, title: plan.title, meta:planRangeLabel(plan)||meta, kind: 'plan', onPress: () => onEditPlan(plan) });
  });
  externalEvents.filter((event) => dateKey(new Date(event.startDate)) === date).forEach((event) => {
    const eventStart = new Date(event.startDate);
    items.push({ id: `external-${event.id}`, time: event.allDay ? undefined : formatLiveTime(eventStart), title: event.title || 'カレンダー予定', meta: event.allDay ? '終日' : undefined, kind: 'external' });
  });
  const allDayItems = items.filter((item) => !item.time);
  const timed = items.filter((item) => item.time).sort((a, b) => parseClock(a.time!) - parseClock(b.time!));
  const currentDate = dateKey(now);
  // Include each plan's end time when building the axis so the timeline
  // continues through the full displayed time range, not only its start hour.
  const axisHours = timed.flatMap((item) => {
    const startMinutes = parseClock(item.time!);
    const endMinutes = item.endTime ? Math.max(startMinutes, parseClock(item.endTime)) : startMinutes;
    return [Math.floor(startMinutes / 60), Math.ceil(endMinutes / 60)];
  });
  const firstHour = Math.min(visibleStartHour ?? 7, ...axisHours);
  const lastHour = Math.max(visibleEndHour ?? 22, ...axisHours);
  const timelineHours = Array.from({ length: lastHour - firstHour + 1 }, (_, index) => firstHour + index);
  const hourHeight = 64;
  const axisStartMinutes = firstHour * 60;
  const timelineHeight = timelineHours.length * hourHeight;
  const placements = timed.reduce<Array<ScheduleItem & { startMinutes: number; endMinutes: number; column: number }>>((result, item) => {
    const startMinutes = parseClock(item.time!);
    const minimumCardMinutes = designMode === 'chic' ? 96 : item.kind === 'external' ? 45 : 30;
    const endMinutes = item.endTime ? Math.max(startMinutes + minimumCardMinutes, parseClock(item.endTime)) : startMinutes + minimumCardMinutes;
    let column = 0;
    while (result.some((placed) => placed.column === column && startMinutes < placed.endMinutes && endMinutes > placed.startMinutes)) column += 1;
    result.push({ ...item, startMinutes, endMinutes, column });
    return result;
  }, []);
  const columnCount = Math.max(1, ...placements.map((item) => item.column + 1));
  return <View style={{ marginTop: 12, marginBottom: 8 }}>
    {allDayItems.length > 0 && <View style={{ marginBottom: 10, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.secondarySurface }}><Text style={{ color: theme.colors.primaryText, fontSize: 11, fontWeight: '800', marginBottom: 6 }}>終日の予定</Text>{allDayItems.map((item) => { const content = <View key={`all-day-${item.id}`} style={{ paddingVertical: 6, borderTopWidth: 1, borderTopColor: theme.colors.border }}><Text style={{ color: theme.colors.primaryText, fontSize: 13, fontWeight: '800' }}>{item.title}</Text><Text style={{ color: theme.colors.secondaryText, fontSize: 10, marginTop: 2 }}>{item.meta}</Text></View>; return item.onPress ? <Pressable key={`all-day-press-${item.id}`} onPress={item.onPress}>{content}</Pressable> : content; })}</View>}
    {showHeading && <View style={{ ...(glass ? { ...glass.surfaces.quiet, padding: 8, borderRadius: 10 } : {}), flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 8 }}><Text style={[styles.sectionTitle, { color: isDark ? '#F4F7FC' : theme.colors.primaryText }]}>今日の流れ</Text><Text style={{ color: theme.colors.primaryAccent, fontSize: isDark ? 12 : 11, fontWeight: '800' }}>{date === currentDate ? '今日のタイムライン' : '1日の予定'}</Text></View>}
    <View style={{ backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: designMode === 'minimal' || isDark ? 16 : 18, overflow: 'hidden', height: timelineHeight, position: 'relative' }}>
      {timelineHours.map((hour) => {
        const isCurrentHour = date === currentDate && now.getHours() === hour;
        const hourItems = timed.filter((item) => Math.floor(parseClock(item.time!) / 60) === hour);
        return <View key={`timeline-hour-${hour}`} style={{ flexDirection: 'row', height: hourHeight, minHeight: hourHeight, borderBottomColor: theme.colors.border, borderBottomWidth: 1 }}>
          <View style={{ width: 66, paddingTop: 11, alignItems: 'center' }}><Text style={{ color: isCurrentHour ? theme.colors.primaryAccent : theme.colors.secondaryText, fontSize: isDark ? 12 : 11, fontWeight: '700' }}>{String(hour).padStart(2, '0')}:00</Text></View>
          <View style={{ flex: 1, borderLeftWidth: 1, borderLeftColor: theme.colors.border, paddingBottom: hourItems.length > 0 ? 7 : 0 }}>
            <View style={{ marginTop: 23, borderTopWidth: 1, borderTopColor: isCurrentHour ? theme.colors.primaryAccent : theme.colors.border, opacity: isCurrentHour ? 0.9 : 0.65 }} />
          </View>
        </View>;
      })}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 66, right: 0, top: 0, bottom: 0 }}>
      {placements.map((item) => {
        const accent = item.kind === 'plan' ? theme.colors.primaryAccent : item.kind === 'external' ? theme.colors.secondaryAccent : item.kind === 'done' ? theme.colors.secondaryText : categoryColors[tasks.find((task) => `task-${task.id}` === item.id)?.category ?? categories[0]!];
        const top = ((item.startMinutes - axisStartMinutes) / 60) * hourHeight + 4;
        const height = Math.max(designMode === 'chic' ? 96 : item.kind === 'external' ? 68 : 58, ((item.endMinutes - item.startMinutes) / 60) * hourHeight - 8);
        const content = <View style={{ flex: 1, padding: designMode === 'chic' ? 10 : 7, borderLeftWidth: 4, borderLeftColor: accent, borderRadius: 10, backgroundColor: theme.colors.secondarySurface, opacity: item.kind === 'done' ? 0.58 : 1, justifyContent: 'flex-start' }}><Text style={{ color: accent, fontSize: 10, lineHeight: 12, fontWeight: '900' }}>{item.time}</Text><Text numberOfLines={designMode === 'chic' ? 3 : 2} ellipsizeMode="tail" style={{ color: theme.colors.primaryText, fontSize: designMode === 'chic' ? 13 : 14, lineHeight: designMode === 'chic' ? 18 : 17, fontWeight: '800', marginTop: 2, flexShrink: 1 }}>{item.kind === 'done' ? '✓ ' : ''}{item.title}</Text></View>;
        const card = item.onPress ? <Pressable onPress={item.onPress} style={{ flex: 1 }}>{content}</Pressable> : <View style={{ flex: 1 }}>{content}</View>;
        return <View key={`timeline-item-${item.id}`} style={{ position: 'absolute', top, left: `${(item.column * 100) / columnCount}%`, width: `${100 / columnCount}%`, height, paddingHorizontal: 4 }}>{card}</View>;
      })}
      </View>
    </View>
  </View>;
}

export function CalendarPlanActions({ plan, isDark, onEdit, onDelete, onOpenMap }: { plan: DeparturePlan; isDark: boolean; onEdit: (plan: DeparturePlan) => void; onDelete: (id: string) => void; onOpenMap: (plan: DeparturePlan) => void }) {
  const theme = getThemeTokens(isDark ? 'dark' : 'minimal').colors;
  const buttonStyle = { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' as const, borderRadius: 10, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.secondarySurface };
  return <View style={[styles.scheduleAgendaActions, { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }]}>
    {plan.destination?.trim() && <Pressable hitSlop={6} style={buttonStyle} onPress={(event) => { event.stopPropagation(); onOpenMap(plan); }}><Text style={{ color: theme.primaryAccent, fontSize: 10, fontWeight: '900' }}>地図</Text></Pressable>}
    <Pressable hitSlop={6} style={buttonStyle} onPress={(event) => { event.stopPropagation(); onEdit(plan); }}><Text style={{ color: theme.primaryText, fontSize: 10, fontWeight: '900' }}>編集</Text></Pressable>
    {plan.id && <Pressable accessibilityRole="button" accessibilityLabel={`${plan.title}の予定を削除`} hitSlop={6} style={[buttonStyle, { borderColor: isDark ? '#754657' : '#E3B9BF', backgroundColor: isDark ? '#35222D' : '#FFF7F7' }]} onPress={(event) => { event.stopPropagation(); onDelete(plan.id!); }}><Text style={{ color: isDark ? '#FF8F9C' : '#B85060', fontSize: 10, fontWeight: '900' }}>削除</Text></Pressable>}
  </View>;
}

export function ScheduleFilterChips({ value, designMode, chicPalette, onChange, compact = false }: { value: 'all' | 'tasks' | 'plans'; designMode: DesignMode; chicPalette?: ChicThemePalette; onChange: (value: 'all' | 'tasks' | 'plans') => void; compact?: boolean }) {
  const theme = usePhotoGlassTheme(getThemeTokens(designMode, chicPalette?.id ?? 'cool'));
  const glass = usePhotoGlass();
  return <View style={[styles.scheduleFilterRow, compact && styles.scheduleFilterRowInCalendar, designMode === 'dark' && styles.darkSurface, designMode === 'chic' && chicPalette && { backgroundColor: chicPalette.surfaceSubtle, borderColor: chicPalette.border }]}>{([['all', 'すべて'], ['tasks', 'やること'], ['plans', '予定']] as const).map(([id, label]) => <Pressable key={id} onPress={() => onChange(id)} style={[styles.scheduleFilterChip, value === id && styles.scheduleFilterChipActive, value === id && designMode === 'minimal' && { backgroundColor: theme.colors.primaryAccent, borderColor: theme.colors.primaryAccent }, value === id && designMode === 'dark' && styles.scheduleFilterChipActiveDark, value === id && designMode === 'chic' && chicPalette && { backgroundColor: chicPalette.accent, borderColor: chicPalette.accent }]}><Text style={[styles.scheduleFilterText, designMode === 'dark' && { color: theme.colors.secondaryText, fontSize: 13 }, value === id && styles.scheduleFilterTextActive, value === id && designMode === 'minimal' && { color: '#FFFFFF' }, value === id && designMode === 'dark' && styles.scheduleFilterTextActiveDark, value === id && designMode === 'chic' && chicPalette && { color: chicPalette.onAccent }, value !== id && designMode === 'chic' && chicPalette && { color: chicPalette.textSecondary }]}>{label}</Text></Pressable>)}</View>;
}

export function TaskScheduleCalendar({ tasks, plans, externalEvents, now, designMode, chicPattern, chicPalette, planTier, focusDate, calendarMarks, onSetCalendarMark, onPremium, onEditTask, onDeleteTask, onEditPlan, onDeletePlan, onOpenMap, behaviorEvents, departureCheckIns, departurePreparationStatuses, onVisibleMonthChange, onAddPlan, hapticsEnabled=false }: { hapticsEnabled?:boolean; onAddPlan?: (date: string) => void; onVisibleMonthChange?: (year: number, month: number) => void; tasks: Task[]; plans: DeparturePlan[]; externalEvents: Calendar.Event[]; now: Date; designMode: DesignMode; chicPattern: ChicPattern; chicPalette?: ChicThemePalette; planTier: PlanTier; focusDate?: string; calendarMarks: CalendarMarks; onSetCalendarMark: (date: string, mark?: string) => void; onPremium: (featureId?: PremiumGuideFeatureId) => void; onEditTask: (task: Task) => void; onDeleteTask: (id: string) => void; onEditPlan: (plan: DeparturePlan) => void; onDeletePlan: (id: string) => void; onOpenMap: (plan: DeparturePlan) => void; behaviorEvents: BehaviorEvent[]; departureCheckIns: DepartureCheckIn[]; departurePreparationStatuses: Record<string, DeparturePreparationStatus> }) {
  const theme = usePhotoGlassTheme(getThemeTokens(designMode, chicPalette?.id ?? 'cool'));
  const glass = usePhotoGlass();
  const isDark = designMode === 'dark';
  const designPlanAccent = designMode === 'chic' && chicPalette ? chicPalette.accent : theme.colors.primaryAccent;
  const designExternalAccent = designMode === 'chic' && chicPalette ? chicPalette.patternStripe : theme.colors.secondaryAccent;
  const categoryColors = Object.fromEntries(categories.map((category) => [category, designMode === 'chic' && chicPalette ? chicPalette.accent : theme.colors.primaryAccent])) as Record<Category, string>;
  const chicAgendaStyle = glass?.surfaces.card ?? (designMode === 'chic' && chicPalette ? { backgroundColor: chicPalette.taskBackground, borderColor: chicPalette.border } : undefined);
  const [monthDate, setMonthDate] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(dateKey(now));
  const [markDate,setMarkDate]=useState<string>();
  const [markAnchor,setMarkAnchor]=useState<CalendarAnchor>();
  const [scheduleFilter, setScheduleFilter] = useState<'all' | 'tasks' | 'plans'>('all');
  const sharing = useSharedUI();
  const [selectedGroup, setSelectedGroup] = useState('all');
  const [selectedMember, setSelectedMember] = useState<SharingMemberFilter>('all');
  const groupKey = JSON.stringify([sharing?.snapshot?.userId, sharing?.groups.map(recordKey).sort()]);
  const chosenGroup = sharing?.groups.find(group => recordKey(group) === selectedGroup);
  const groupFilter = selectedGroup === 'personal' ? 'personal' : chosenGroup ? { group: chosenGroup } : 'all';
  const memberGroup = chosenGroup ?? (sharing?.groups.length === 1 ? sharing.groups[0] : undefined);
  useEffect(() => { setSelectedMember('all'); }, [groupKey, selectedGroup]);
  const groupMembers = memberGroup && sharing ? sharing.membersByGroup[recordKey(memberGroup)] ?? [] : [];
  const memberOptions = acceptedSharingMembers(groupMembers).filter(member => !member.isSelf).map(member => `member:${member.id}`);
  const memberFilter: SharingMemberFilter = memberGroup && selectedGroup !== 'personal' && (selectedMember === 'all' || selectedMember === 'self' || memberOptions.includes(selectedMember)) ? selectedMember : 'all';
  const showPersonal = !chosenGroup && (memberFilter === 'all' || memberFilter === 'self');
  const personalTasks = showPersonal ? tasks : [];
  const personalPlans = showPersonal ? plans : [];
  const sharedRecords = integratedSharingItems(sharing?.snapshot, groupFilter).filter(record => matchesSharingMember(record, memberFilter, sharing?.snapshot?.userId ?? '') && (scheduleFilter === 'all' || (scheduleFilter === 'tasks' ? record.type === 'SharedTodo' : record.type === 'SharedEvent')));
  const selectedSharedRecords = sharedRecords.filter(record => sharingItemOnDate(record, selectedDate, dateKey(now)));
  useEffect(() => {
    if (!focusDate) return;
    const date = dateForReminder(focusDate, '12:00');
    setMonthDate(new Date(date.getFullYear(), date.getMonth(), 1));
    setSelectedDate(normalizePlanDate(focusDate));
  }, [focusDate]);
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  useEffect(() => { onVisibleMonthChange?.(year, month); }, [year, month, onVisibleMonthChange]);
  useEffect(()=>{setMarkDate(undefined);},[year,month,selectedGroup,selectedMember,scheduleFilter,focusDate]);

  const taskDates = (task: Task) => Array.from(new Set([
    task.scheduledDate ?? dateKey(now),
    task.deadlineDate,
    task.remindDate,
    task.done && task.completedAt ? dateKey(task.completedAt) : undefined,
  ].filter((value): value is string => Boolean(value))));
  const selectedTasks = personalTasks.filter((task) => isRegularVisibleTask(task) && !task.done && taskDates(task).includes(selectedDate));
  const selectedCompletedTasks = personalTasks.filter((task) => isRegularVisibleTask(task) && task.done && taskDates(task).includes(selectedDate));
  const selectedPlans = personalPlans.filter((item) => isPlanOnDate(item, selectedDate));
  const calendarExternalEvents = useMemo(() => showPersonal ? uniqueCalendarEvents(externalEvents) : [], [externalEvents, showPersonal]);
  const rangePlans=useMemo(()=>scheduleFilter==='tasks'?[]:personalPlans.map((plan,index)=>({plan,range:planCalendarRange(plan,'plan-'+(plan.id??index))})),[personalPlans,scheduleFilter]);
  const sharedDisplay=(record:typeof sharedRecords[number])=>{const group=sharing?.snapshot&&sharedRecordGroup(sharing.snapshot,record),author=sharingAuthor(record,sharing?.snapshot,group?sharing?.membersByGroup[recordKey(group)]??[]:[]);return{color:author.color??(group?sharingGroupColor(group):theme.colors.primaryAccent),ownerKey:String(record.fields.creatorId??'unknown'),ownerLabel:author.name};};
  const sharedRanges=sharedRecords.filter(record=>record.type==='SharedEvent').flatMap(record=>{const range=planCalendarRange(sharedEventPlan(record),recordKey(record),true);return range?[{...range,shared:true,...sharedDisplay(record),onPress:()=>sharing?.openItem(record)}]:[];});
  const externalRanges=useMemo(()=>scheduleFilter==='tasks'?[]:calendarExternalEvents.map(event=>{const range=planCalendarRange(externalCalendarPlan(event),'external-'+event.id+'-'+new Date(event.startDate).getTime());return range?{...range,onPress:()=>setSelectedDate(range.start>dateKey(new Date(year,month,1))?range.start:dateKey(new Date(year,month,1)))}:undefined;}).filter((r):r is CalendarRange & {onPress:()=>void}=>Boolean(r)),[calendarExternalEvents,scheduleFilter,year,month]);
  const calendarRanges:CalendarRange[]=useMemo(()=>[...rangePlans.filter(item=>item.range).map(item=>({...item.range!,onPress:()=>onEditPlan(item.plan)})),...sharedRanges,...externalRanges],[rangePlans,sharedRanges,externalRanges,onEditPlan]);
  const selectedExternalEvents = calendarExternalEvents.filter((event) => externalEventOnDate(event, selectedDate));
  // Month browsing is free; do not truncate the selected day's personal plans.
  const visibleSelectedTasks = scheduleFilter === 'plans' ? [] : selectedTasks;
  const visibleSelectedCompletedTasks = scheduleFilter === 'plans' ? [] : selectedCompletedTasks;
  const selectedPlanEntries = scheduleFilter === 'tasks' ? [] : selectedPlans;
  const visibleSelectedPlans = selectedPlanEntries;
  const visibleSelectedExternalEvents = scheduleFilter === 'tasks' ? [] : selectedExternalEvents;
  const planDayState = useMemo(() => {
    const checkIns = new Set<string>();
    const departed = new Set<string>();
    departureCheckIns.forEach((record) => checkIns.add(`${record.planId}:${normalizePlanDate(record.date)}`));
    behaviorEvents.forEach((event) => {
      if (event.type === 'departure_started' && event.departurePlanId && event.departurePlanDate) {
        departed.add(`${event.departurePlanId}:${normalizePlanDate(event.departurePlanDate)}`);
      }
    });
    return { checkIns, departed };
  }, [behaviorEvents, departureCheckIns]);
  const getPlanStatus = (item: DeparturePlan) => {
    if (!isArrivalReversePlan(item) || planTier !== 'premium') return undefined;
    const key = item.id ? `${item.id}:${planDateKey(item)}` : undefined;
    const checkIn = Boolean(key && planDayState.checkIns.has(key));
    const departed = Boolean(key && planDayState.departed.has(key));
    const preparation = getPreparationPresentation(behaviorEvents, item.id ?? '', planDateKey(item), item.id ? departurePreparationStatuses[item.id] : undefined);
    return checkIn ? '出発済み' : departed ? '移動中' : preparation.status === 'prepared' ? '準備完了' : preparation.status === 'preparing' ? '準備中' : preparation.needsConfirmation ? '準備状態を確認' : '未準備';
  };
  const getStatusPalette = (status: string) => status === '出発済み'
      ? { backgroundColor: isDark ? '#203A35' : '#DDF3E5', color: isDark ? '#7ED6C4' : '#27714A' }
    : status === '移動中'
      ? { backgroundColor: isDark ? '#26365F' : '#E8E0FA', color: isDark ? '#8EA6FF' : '#5A3E9B' }
      : status === '準備完了'
        ? { backgroundColor: isDark ? '#20334D' : '#E4F0FF', color: isDark ? '#8EA6FF' : '#356AA5' }
        : status === '準備中'
          ? { backgroundColor: isDark ? '#3A3323' : '#FFF0D6', color: isDark ? '#E8B878' : '#9A641E' }
          : { backgroundColor: isDark ? '#20293A' : '#F0EDF2', color: isDark ? '#9CA8BC' : '#6D6672' };
  const renderPlanAgenda = (item: DeparturePlan, index: number) => {
    const mode = getDeparturePlanMode(item);
    const status = getPlanStatus(item);
    const palette = status && designMode === 'chic' && chicPalette
      ? { backgroundColor: chicPalette.accentSoft, color: chicPalette.accentStrong }
      : status ? getStatusPalette(status) : undefined;
    const canUseReversePlan = isArrivalReversePlan(item) && planTier === 'premium';
    const period=calendarRangeInfo(item,selectedDate);
    const endSuffix = item.endAt ? ` 〜 ${item.endAt}` : '';
    const scheduledTime = getPlanScheduledTime(item);
    const timeLabel = planRangeLabel(item) || (item.allDay ? '終日' : scheduledTime ? `${scheduledTime}${endSuffix}` : '終日');
    const meta = mode === 'calendar_only'
      ? timeLabel
      : mode === 'departure_reminder'
        ? `出発時刻 ・ ${timeLabel}`
        : canUseReversePlan
          ? `到着 ${item.arrival} ・ 出発 ${formatLiveTime(getDepartureMoments(item).leave)}`
          : '到着からの逆算 ・ Premium';
    return <Pressable key={item.id ?? `${item.title}-${index}`} style={[styles.scheduleAgendaItem, isDark && styles.scheduleAgendaItemDark, chicAgendaStyle, glass?.surfaces.card]} onPress={() => onEditPlan(item)}>
      <View style={[styles.scheduleAgendaDot, { backgroundColor: designPlanAccent }]} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.scheduleAgendaTitle, isDark && styles.darkBodyText, designMode === 'chic' && chicPalette && { color: chicPalette.textPrimary }]}>{item.title}</Text>
        {item.note ? <Text numberOfLines={3} style={{ color: designMode === 'chic' && chicPalette ? chicPalette.textSecondary : theme.colors.secondaryText, fontSize: 12, marginTop: 4 }}>{item.note}</Text> : null}
        <View style={styles.schedulePlanMetaRow}>
          <Text style={[styles.scheduleAgendaMeta, isDark && styles.darkAccentText, designMode === 'chic' && chicPalette && { color: chicPalette.textSecondary }]}>{period?.period||meta}</Text>{period&&<Text style={{color:theme.colors.secondaryText,fontSize:12}}>{period.progress}</Text>}
          {status && palette && <View style={[styles.scheduleStatusBadge, { backgroundColor: palette.backgroundColor }]}><Text style={[styles.scheduleStatusBadgeText, { color: palette.color }]}>{status}</Text></View>}
        </View>
      </View>
      {designMode === 'chic' && chicPalette ? <DesignCalendarPlanActions plan={item} chicPalette={chicPalette} onEdit={onEditPlan} onDelete={onDeletePlan} onOpenMap={onOpenMap} /> : <CalendarPlanActions plan={item} isDark={isDark} onEdit={onEditPlan} onDelete={onDeletePlan} onOpenMap={onOpenMap} />}
    </Pressable>;
  };
  const moveMonth = (amount: number) => {
    const next = new Date(year, month + amount, 1);
    setMonthDate(next);
    setSelectedDate(dateKey(next));
  };
  const showingCurrentMonth = year === now.getFullYear() && month === now.getMonth();
  const returnToToday = () => {
    setMonthDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDate(dateKey(now));
  };


  return <>
      <View testID="schedule-month-card" style={[styles.scheduleCalendarCard, styles.scheduleMonthCalendarCardWide, designMode !== 'chic' && styles.scheduleCalendarCardMinimal, isDark && styles.darkSurface, { paddingTop: 10, paddingBottom: 6, marginBottom: 6, backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: designMode !== 'chic' ? 16 : theme.radius.large }]}>
        <View style={[styles.scheduleCalendarHeader, { marginBottom: 4, paddingBottom: 4, borderBottomColor: theme.colors.border, flexWrap: 'wrap', gap: 8 }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="前の月" style={[styles.scheduleMonthArrow, isDark && styles.scheduleMonthArrowDark, { width: 44, minHeight: 44, height: undefined }]} onPress={() => moveMonth(-1)}><Text style={[styles.scheduleMonthArrowText, isDark && styles.scheduleMonthArrowTextDark]}>‹</Text></Pressable>
        <View style={{ flexShrink: 1 }}><Text style={[styles.scheduleMonthTitle, isDark && styles.darkCalendarText, designMode === 'chic' && chicPalette && { color: chicPalette.textPrimary }]}>{year}年 {month + 1}月</Text></View>
        <View style={styles.scheduleMonthNavigation}>
          {!showingCurrentMonth && <Pressable accessibilityRole="button" accessibilityLabel="今日に戻る" style={[styles.scheduleTodayButton, { height: undefined, minHeight: 44, paddingVertical: 6, backgroundColor: designMode === 'chic' && chicPalette ? chicPalette.cardTint : theme.colors.secondarySurface, borderColor: designMode === 'chic' && chicPalette ? chicPalette.border : theme.colors.border }]} onPress={returnToToday}><Text style={[styles.scheduleTodayButtonText, { color: designMode === 'chic' && chicPalette ? chicPalette.accentStrong : theme.colors.primaryAccent }]}>今日</Text></Pressable>}
          <Pressable accessibilityRole="button" accessibilityLabel="次の月" style={[styles.scheduleMonthArrow, isDark && styles.scheduleMonthArrowDark, { width: 44, minHeight: 44, height: undefined }]} onPress={() => moveMonth(1)}><Text style={[styles.scheduleMonthArrowText, isDark && styles.scheduleMonthArrowTextDark]}>›</Text></Pressable>
        </View>
      </View>
      <ScheduleFilterChips value={scheduleFilter} designMode={designMode} chicPalette={chicPalette} onChange={setScheduleFilter} compact />
      <SharingGroupFilters value={chosenGroup ? selectedGroup : selectedGroup === 'personal' ? 'personal' : 'all'} onChange={setSelectedGroup} designMode={designMode} chicPalette={chicPalette} />
      {selectedGroup !== 'personal' && <SharingMemberFilters group={memberGroup} value={memberFilter} onChange={setSelectedMember} designMode={designMode} chicPalette={chicPalette} />}
      <CompactMonthGrid ranges={calendarRanges} onLongPressFeedback={()=>triggerHaptic(hapticsEnabled,12)} onLongPress={(key,anchor)=>{setSelectedDate(key);setMarkAnchor(anchor);setMarkDate(key);}} year={year} month={month} selectedDate={selectedDate} today={dateKey(now)} designMode={designMode} chicPalette={chicPalette} marks={calendarMarks} onSelect={(key) => { setSelectedDate(key); const date = dateForReminder(key, '12:00'); setMonthDate(new Date(date.getFullYear(), date.getMonth(), 1)); }} dotItems={key=>{
        const dots:CalendarDot[]=[];
        if(scheduleFilter!=='plans')personalTasks.filter(task=>isRegularVisibleTask(task)&&taskDates(task).includes(key)).forEach(task=>dots.push({id:'task-'+task.id,color:designPlanAccent,kind:'todo',label:task.title}));
        if(scheduleFilter!=='tasks'){
          personalPlans.forEach((plan,index)=>{if(!planCalendarRange(plan,'dot')&&isPlanOnDate(plan,key))dots.push({id:'plan-'+(plan.id??index),color:designPlanAccent,kind:'plan',label:plan.title});});
          calendarExternalEvents.forEach(event=>{if(!planCalendarRange(externalCalendarPlan(event),'dot')&&externalEventOnDate(event,key))dots.push({id:'external-'+event.id+'-'+new Date(event.startDate).getTime(),color:designPlanAccent,kind:'plan',label:event.title||'カレンダー予定'});});
        }
        sharedRecords.filter(record=>!sharedRanges.some(range=>range.id===recordKey(record))&&sharingItemOnDate(record,key,dateKey(now))).forEach(record=>dots.push({id:recordKey(record),shared:true,...sharedDisplay(record),kind:record.type==='SharedTodo'?'todo':'plan',label:String(record.fields.title??'')}));
        return dots;
      }}/>
      <CalendarLegend designMode={designMode} chicPalette={chicPalette} sharedColor={sharedRecords[0]?sharedDisplay(sharedRecords[0]).color:undefined}/>

    </View>

    <View style={[styles.scheduleAgendaHeader,{backgroundColor:glass?.surfaces.quiet.backgroundColor??'transparent',borderRadius:12,padding:glass?8:0,flexWrap:'wrap',gap:6,marginBottom:6}]}>
      <View style={{flex:1,minWidth:140}}><Text style={[styles.sectionTitle,{color:theme.colors.primaryText}]}>{formatJapaneseDateKey(selectedDate)} の予定</Text><Text style={[styles.sectionSub,{color:theme.colors.secondaryText}]}>{visibleSelectedTasks.length+visibleSelectedCompletedTasks.length+visibleSelectedPlans.length+visibleSelectedExternalEvents.length+selectedSharedRecords.length}件</Text></View>
      {onAddPlan&&<Pressable accessibilityRole="button" accessibilityLabel="選択日に個人予定を追加" onPress={()=>onAddPlan(selectedDate)} style={{minHeight:44,paddingHorizontal:8,justifyContent:'center'}}><Text style={{color:theme.colors.primaryAccent,fontSize:13,fontWeight:'800'}}>＋ 予定を追加</Text></Pressable>}
    </View>
    <CalendarMarkPopover date={markDate} anchor={markAnchor} mark={markDate?calendarMarks[markDate]:undefined} onSet={onSetCalendarMark} onClose={()=>setMarkDate(undefined)} designMode={designMode} chicPalette={chicPalette}/>
    {visibleSelectedTasks.length === 0 && visibleSelectedCompletedTasks.length === 0 && visibleSelectedPlans.length === 0 && visibleSelectedExternalEvents.length === 0 && selectedSharedRecords.length === 0 ? <View style={[styles.departureEmpty, isDark && styles.darkEmptyCard, glass?.surfaces.card]}><Text style={[styles.emptyCopy, isDark && styles.darkMutedText, isDark && styles.darkReadableCopy]}>この日はまだ空いています。</Text></View> : <>
      {visibleSelectedTasks.map((task) => {
        const overdue = Boolean(task.deadlineDate && getTargetDate(task) && getTargetDate(task)!.getTime() < now.getTime());
        return <Pressable key={task.id} style={[styles.scheduleAgendaItem, isDark && styles.scheduleAgendaItemDark, chicAgendaStyle, overdue && styles.scheduleAgendaDanger, overdue && isDark && styles.scheduleAgendaDangerDark]} onPress={() => onEditTask(task)}>
          <View style={[styles.scheduleAgendaDot, { backgroundColor: categoryColors[task.category] }]} />
          <View style={{ flex: 1, minWidth: 0 }}><Text style={[styles.scheduleAgendaTitle, isDark && styles.darkBodyText]}>{task.title}</Text><Text style={[styles.scheduleAgendaMeta, isDark && styles.darkAccentText]}>{task.category} ・ {task.deadlineDate ? `期限 ${task.deadlineTime ?? ''}` : task.repeatRule && task.repeatRule !== 'none' ? 'ルーティン' : `リマインド ${task.remindAt ?? ''}`}</Text></View>
          <View style={styles.scheduleAgendaActions}><Text style={[styles.scheduleAgendaEdit, { color: overdue ? theme.colors.danger : designMode === 'chic' && chicPalette ? chicPalette.accent : theme.colors.primaryAccent }, isDark && styles.darkAccentText]}>{overdue ? '期限超過' : '編集 ›'}</Text><Pressable onPress={(event) => { event.stopPropagation(); onDeleteTask(task.id); }}><Text style={styles.timelineTaskDelete}>削除</Text></Pressable></View>
        </Pressable>;
      })}
      {visibleSelectedCompletedTasks.map((task) => <View key={`completed-${task.id}`} style={[styles.scheduleAgendaItem, styles.scheduleCompletedAgendaItem, isDark && styles.scheduleCompletedAgendaItemDark, chicAgendaStyle, glass?.surfaces.card]}><View style={[styles.scheduleAgendaDot, styles.scheduleCompletedDot]} /><View style={{ flex: 1, minWidth: 0 }}><Text style={[styles.scheduleAgendaTitle, styles.scheduleCompletedTitle, isDark && styles.scheduleCompletedTitleDark]}>✓ {task.title}</Text><Text style={[styles.scheduleAgendaMeta, styles.scheduleCompletedMeta, isDark && styles.scheduleCompletedMetaDark]}>完了したタスク ・ {task.completedAt ? formatLiveTime(new Date(task.completedAt)) : '記録あり'}</Text></View><Text style={[styles.scheduleCompletedLabel, isDark && styles.scheduleCompletedLabelDark]}>完了</Text></View>)}
      {visibleSelectedPlans.map(renderPlanAgenda)}
      {visibleSelectedExternalEvents.map((event) => <View key={`external-agenda-${event.id}-${new Date(event.startDate).getTime()}`} style={[styles.scheduleAgendaItem, isDark && styles.scheduleAgendaItemDark, chicAgendaStyle, glass?.surfaces.card]}><View style={[styles.scheduleAgendaDot, { backgroundColor: designExternalAccent }]} /><View style={{ flex: 1, minWidth: 0 }}><Text style={[styles.scheduleAgendaTitle, isDark && styles.darkBodyText]}>{event.title || 'カレンダー予定'}</Text><Text style={[styles.scheduleAgendaMeta, { color: designMode === 'chic' && chicPalette ? chicPalette.textSecondary : theme.colors.secondaryText }, isDark && styles.darkAccentText]}>{calendarRangeInfo(externalCalendarPlan(event),selectedDate)?.period||(event.allDay ? '終日' : formatLiveTime(new Date(event.startDate)))}</Text>{calendarRangeInfo(externalCalendarPlan(event),selectedDate)&&<Text style={{color:theme.colors.secondaryText,fontSize:12}}>{calendarRangeInfo(externalCalendarPlan(event),selectedDate)!.progress}</Text>}</View></View>)}
      {selectedSharedRecords.map(record => <SharingAgendaItem key={recordKey(record)} record={record} selectedDate={selectedDate} designMode={designMode} chicPalette={chicPalette} />)}
    </>}
  </>;
}
