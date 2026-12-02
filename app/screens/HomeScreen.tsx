import React, { useEffect, useRef, useState } from 'react';
import { GuidanceCard } from '../components/GuidanceCard';
import { PhotoGlassSurface, usePhotoGlass } from '../components/PhotoGlass';
import { PhotoReadableBand } from '../components/SurfaceFade';
import { InteractionManager, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { ChicThemePalette, DesignMode } from '../theme';
import { Category, Priority, Task, TaskBucket, TaskListItem } from '../types';
import { categories } from '../features/tasks/taskUtils';
import { OnboardingHint } from '../features/onboarding/OnboardingHint';
import { TaskListSheet } from '../components/TaskListSheet';
import { selectCurrentTask, selectNextUpcomingItem } from '../features/tasks/taskSelectors';
import { SharedTodoSection } from '../features/sharing/SharingViews';
type TaskSortOrder = 'recommended' | 'scheduled' | 'priority' | 'created';
const taskSortOptions: { id: TaskSortOrder; label: string }[] = [
  { id: 'recommended', label: 'おすすめ' },
  { id: 'scheduled', label: '実行日が近い順' },
  { id: 'priority', label: '優先度順' },
  { id: 'created', label: '登録順' },
];
export function HomeScreen({
  tasks,
  allTasks,
  now,
  completionIcon,
  designMode,
  chicPalette,
  selectionMode,
  selectedTaskIds,
  onAdd,
  onSyncEditingChange,
  onOpenFocus,
  initialTab = 'now',
  onVisibleTabChange,
  photoBackgroundVisible = false,
  todayReviewExists = false,

  todayReviewSummary,
  todayReviewPhotoUri,
  todayReviewSaveStatus,
  onOpenTodayRecord,
  onOpenSchedule,
  onToggle,
  onToggleSubtask,
  onUpdateTaskList,
  onCompleteParent,
  onRestore,
  onEdit,
  onToggleSelection,
  onSelectionMode,
  onClearSelection,
  onCompleteSelected,
  onDeleteSelected,
  onDelete,
  onSkip,
  onRemoveRoutine,
  onOpenSkipBonusReward,
  skipBonusAdded = 0,
  skipBonusMax = 2,
  onDuplicate,
  onSaveTemplate,
  onPostpone,
  departurePlans = [],
  canShowArrivalReverseCountdown = true,
  onBucket,
  styles,
  renderTodayWinStrip,
  showTodoOnboarding,
  onTodoOnboardingAction,
  showTodoCompleteOnboarding,
  showCompletedTasksOnboarding,
  showTaskBucketsOnboarding,
  showTaskDetailsOnboarding,
  helpers,
}: {
  tasks: Task[];
  allTasks: Task[];
  now: Date;
  designMode: DesignMode;
  chicPalette: ChicThemePalette;
  completionIcon: string;
  selectionMode: boolean;
  selectedTaskIds: string[];
  onAdd: (routine?: boolean) => void;
  onSyncEditingChange?: (editing: boolean) => void;
  onOpenFocus: () => void;
  initialTab?: 'now' | 'list' | 'routine';
  onVisibleTabChange?: (tab: 'now' | 'list' | 'routine') => void;
  photoBackgroundVisible?: boolean;
  todayReviewExists?: boolean;

  todayReviewSummary?: string;
  todayReviewPhotoUri?: string;
  todayReviewSaveStatus?: 'saving' | 'error';
  onOpenTodayRecord?: () => void;
  onOpenSchedule?: () => void;
  onToggle: (id: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onUpdateTaskList: (taskId: string, items: TaskListItem[]) => void;
  onCompleteParent: (taskId: string) => void;
  onRestore?: (taskId: string) => void;
  onEdit: (task: Task) => void;
  onToggleSelection: (id: string) => void;
  onSelectionMode: () => void;
  onClearSelection?: () => void;
  onCompleteSelected: () => void;
  onDeleteSelected: () => void;
  onDelete: (id: string) => void;
  onSkip: (id: string) => void;
  onRemoveRoutine?: (id: string) => void;
  onOpenSkipBonusReward?: () => void;
  skipBonusAdded?: number;
  skipBonusMax?: number;
  onDuplicate: (task: Task) => void;
  onSaveTemplate: (task: Task) => void;
  onPostpone: (id: string, targetDate?: string) => void;
  departurePlans?: import('../types').DeparturePlan[];
  canShowArrivalReverseCountdown?: boolean;
  onBucket: (id: string, bucket: TaskBucket) => void;
  styles: any;
  renderTodayWinStrip: (tasks: Task[], onOpenFocus?: () => void, onToggleNowTask?: (id: string) => void, onOpenTaskActions?: (task: Task) => void, selectionMode?: boolean, selectedTaskIds?: string[]) => React.ReactNode;
  showTodoOnboarding?: boolean;
  onTodoOnboardingAction?: () => void;
  showTodoCompleteOnboarding?: boolean;
  showCompletedTasksOnboarding?: boolean;
  showTaskBucketsOnboarding?: boolean;
  showTaskDetailsOnboarding?: boolean;
  helpers: any;
}) {
  const glass = usePhotoGlass();
  const { dateKey } = helpers;
  const priorityOrder: Record<Priority, number> = { 高: 0, 中: 1, 低: 2 };
  const isDark = designMode === 'dark';
  const isMonoLight = designMode === 'minimal';
  const theme = helpers.getThemeTokens?.(designMode);
  const [categoryFilter, setCategoryFilter] = useState<'すべて' | Category>('すべて');
  const [bucketFilter, setBucketFilter] = useState<TaskBucket | 'all'>('now');
  const [bucketTask, setBucketTask] = useState<Task | null>(null);
  const [actionTask, setActionTask] = useState<Task | null>(null);
  const afterActionDismissRef = useRef<(() => void) | undefined>(undefined);
  const finishActionDismiss = () => {
    const next = afterActionDismissRef.current;
    afterActionDismissRef.current = undefined;
    next?.();
  };
  const closeActionThen = (next: () => void) => {
    if (afterActionDismissRef.current) return;
    afterActionDismissRef.current = next;
    setActionTask(null);
    if (Platform.OS !== 'ios') InteractionManager.runAfterInteractions(finishActionDismiss);
  };
  useEffect(() => () => { afterActionDismissRef.current = undefined; }, []);
  const [tomorrowOpen, setTomorrowOpen] = useState(false);
  const [expandedSubtasks, setExpandedSubtasks] = useState<Record<string, boolean>>({});
  const [listTask, setListTask] = useState<Task | undefined>();
  const [homeTab, setHomeTab] = useState<'now' | 'list' | 'routine'>(initialTab);
  useEffect(()=>{onVisibleTabChange?.(homeTab);},[homeTab,onVisibleTabChange]);
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);
  const [sortPickerOpen, setSortPickerOpen] = useState(false);
  const [sortOrder, setSortOrder] = useState<TaskSortOrder>('recommended');
  const [postponeTask, setPostponeTask] = useState<Task | null>(null);
  const [postponeDateTask, setPostponeDateTask] = useState<Task | null>(null);
  const syncEditing = Boolean(bucketTask || actionTask || tomorrowOpen || listTask || categoryPickerOpen || sortPickerOpen || postponeTask || postponeDateTask);
  useEffect(() => { onSyncEditingChange?.(syncEditing); }, [onSyncEditingChange, syncEditing]);
  useEffect(() => () => onSyncEditingChange?.(false), [onSyncEditingChange]);
  useEffect(() => {
    setHomeTab(initialTab);
    onClearSelection?.();
    if (initialTab === 'list') setBucketFilter('all');
  }, [initialTab]);
  const nonRoutineTasks = tasks.filter((task) => task.isRoutine !== true);
  const allNonRoutineTasks = allTasks.filter((task) => task.isRoutine !== true);
  const bucketTasks = bucketFilter === 'all' ? nonRoutineTasks.filter((task) => !task.done) : nonRoutineTasks.filter((task) => (task.bucket ?? 'now') === bucketFilter);
  const categoryTasks = categoryFilter === 'すべて' ? bucketTasks : bucketTasks.filter((task) => task.category === categoryFilter);
  const displayTasks = [...categoryTasks].sort((a, b) => {
    if (sortOrder === 'priority') return priorityOrder[a.priority] - priorityOrder[b.priority];
    if (sortOrder === 'created') return tasks.indexOf(a) - tasks.indexOf(b);
    const aDate = a.scheduledDate ?? '9999-99-99';
    const bDate = b.scheduledDate ?? '9999-99-99';
    const dateResult = (aDate + (a.scheduledTime ?? '99:99')).localeCompare(bDate + (b.scheduledTime ?? '99:99'));
    if (sortOrder === 'scheduled' && dateResult !== 0) return dateResult;
    if (sortOrder === 'recommended' && dateResult !== 0) return dateResult;
    return priorityOrder[a.priority] - priorityOrder[b.priority] || tasks.indexOf(a) - tasks.indexOf(b);
  });
  const focusShortcutBackground = glass ? String(glass.surfaces.control.backgroundColor) : designMode === 'chic' ? chicPalette.cardSurface : theme?.colors?.surface ?? '#FFFFFF';
  const focusShortcutBorder = glass?.border ?? (designMode === 'chic' ? chicPalette.border : theme?.colors?.border ?? '#DCE2EC');
  const focusShortcutAccent = glass?.contentAccent ?? glass?.accent ?? (designMode === 'chic' ? chicPalette.accent : theme?.colors?.primaryAccent ?? '#4F6FED');
  const focusShortcutText = glass?.text ?? (designMode === 'chic' ? chicPalette.textPrimary : theme?.colors?.primaryText ?? '#182235');
  const focusShortcutMuted = glass?.muted ?? (designMode === 'chic' ? chicPalette.textSecondary : theme?.colors?.secondaryText ?? '#68748A');
  const selectionSurface = glass ? String(glass.surfaces.control.backgroundColor) : designMode === 'chic' ? chicPalette.cardSurface : theme?.colors?.surface ?? '#FFFFFF';
  const selectionBorder = glass?.border ?? (designMode === 'chic' ? chicPalette.border : theme?.colors?.border ?? '#DCE2EC');
  const selectionAccent = glass?.accent ?? (designMode === 'chic' ? chicPalette.accent : theme?.colors?.primaryAccent ?? '#4F6FED');
  const selectionDanger = theme?.colors?.danger ?? '#C65E67';
  const selectionOnAccent = designMode === 'chic' ? chicPalette.onAccent : designMode === 'dark' ? theme?.colors?.screenBackground ?? '#FFFFFF' : '#FFFFFF';
  const popupSurface = glass ? String(glass.surfaces.modal.backgroundColor) : designMode === 'chic' ? chicPalette.cardSurface : theme?.colors?.surface ?? '#FFFFFF';
  const popupBorder = glass?.border ?? (designMode === 'chic' ? chicPalette.border : theme?.colors?.border ?? '#DCE2EC');
  const popupText = glass?.text ?? (designMode === 'chic' ? chicPalette.textPrimary : theme?.colors?.primaryText ?? '#182235');
  const popupMuted = glass?.muted ?? (designMode === 'chic' ? chicPalette.textSecondary : theme?.colors?.secondaryText ?? '#68748A');
  const popupAccent = glass?.accent ?? (designMode === 'chic' ? chicPalette.accent : theme?.colors?.primaryAccent ?? '#4F6FED');
  const popupSoft = designMode === 'chic' ? chicPalette.accentSoft : theme?.colors?.softAccent ?? '#E8EEFF';
  const popupDanger = theme?.colors?.danger ?? '#C65E67';
  const selectionBar = selectionMode ? <View style={[styles.batchBar, { backgroundColor: selectionSurface, borderColor: selectionBorder }]}>
    <Text style={[styles.batchCount, { color: focusShortcutText }]}>{selectedTaskIds.length}件を選択中</Text>
    <View style={styles.batchActions}>
      <Pressable disabled={selectedTaskIds.length === 0} style={[styles.batchComplete, { backgroundColor: selectionAccent, borderColor: selectionAccent }, selectedTaskIds.length === 0 && styles.batchDisabled]} onPress={onCompleteSelected}><Text style={[styles.batchCompleteText, { color: selectionOnAccent }]}>選択した項目を完了</Text></Pressable>
      <Pressable disabled={selectedTaskIds.length === 0} style={[styles.batchDelete, { backgroundColor: selectionSurface, borderColor: selectionDanger }, selectedTaskIds.length === 0 && styles.batchDisabled]} onPress={onDeleteSelected}><Text style={[styles.batchDeleteText, { color: selectionDanger }]}>選択した項目を削除</Text></Pressable>
    </View>
  </View> : null;
  const tomorrowDate = new Date(now);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowKey = dateKey(tomorrowDate);
  const weekendDate = new Date(now);
  const daysUntilSaturday = (6 - weekendDate.getDay() + 7) % 7 || 7;
  weekendDate.setDate(weekendDate.getDate() + daysUntilSaturday);
  const weekendKey = dateKey(weekendDate);
  const tomorrowTasks = allNonRoutineTasks.filter((task) => task.scheduledDate === tomorrowKey && !task.done && task.status !== 'skipped').sort((a, b) => (a.scheduledTime ?? '99:99').localeCompare(b.scheduledTime ?? '99:99'));
  const todayKey = dateKey(now);
  const nextUpcoming = selectNextUpcomingItem(allNonRoutineTasks, departurePlans, now, canShowArrivalReverseCountdown);
  const nextTimeLabel = (value: Date) => `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`;
  const nextScheduledLabel = nextUpcoming ? nextTimeLabel(nextUpcoming.displayAt) : '';
  const nextArrivalLabel = nextUpcoming?.arrivalAt ? nextTimeLabel(nextUpcoming.arrivalAt) : '';
  const nextPlanTimeCopy = nextUpcoming?.sourceType === 'departurePlan' && nextUpcoming.leaveAt && nextUpcoming.arrivalAt
    ? `${nextScheduledLabel} 出発 / ${nextArrivalLabel} 到着`
    : nextScheduledLabel;
  const nowTasks = nonRoutineTasks.filter((task) => (task.bucket ?? 'now') === 'now');
  const featuredNowTask = selectCurrentTask(nowTasks.filter((task) => !task.done && (!task.scheduledDate || task.scheduledDate <= todayKey)), now);
  const remainingNowTasks = nowTasks.filter((task) => !task.done && task.id !== featuredNowTask?.id);
  // The memo area is intentionally separate from the featured "今はこれ"
  // card. It only follows today's actionable now-bucket tasks and never
  // changes the task list/card layout itself.
  const nowMemoTaskCandidates = nowTasks
    .filter((task) => !task.done && task.status !== 'skipped' && (!task.scheduledDate || task.scheduledDate <= todayKey));
  const nowMemoTasks = nowMemoTaskCandidates
    .map((task) => ({ task, items: (task.listItems ?? []).slice().sort((a, b) => a.order - b.order).filter((item) => item.text.trim() && !item.checked) }))
    .filter(({ items }) => items.length > 0);
  const completedNowMemoTasks = nowMemoTaskCandidates
    .map((task) => ({ task, items: (task.listItems ?? []).slice().sort((a, b) => a.order - b.order).filter((item) => item.text.trim() && item.checked) }))
    .filter(({ items }) => items.length > 0);
  // A repeating routine can leave completed historical instances in the
  // store. Show only the latest instance due today for each routine, while
  // keeping the existing task object as the source of truth for actions.
  const routineTasks = Array.from(allTasks.reduce((byRoutine, task) => {
    if (task.isRoutine !== true) return byRoutine;
    const scheduledDate = task.scheduledDate ?? '';
    // The routine tab is a today view. Legacy routines without a date are
    // still eligible, but historical dated instances must stay in History /
    // Analysis instead of resurfacing here.
    if (scheduledDate && scheduledDate !== todayKey) return byRoutine;
    const routineKey = task.routineId ?? task.id;
    const current = byRoutine.get(routineKey);
    if (!current || (current.createdAt ?? '') < (task.createdAt ?? '')) byRoutine.set(routineKey, task);
    return byRoutine;
  }, new Map<string, Task>()).values());
  const routineCompletedCount = routineTasks.filter((task) => task.done || task.status === 'completed').length;
  const handleTaskCheck = (id: string) => {
    if (selectionMode) {
      onToggleSelection(id);
      return;
    }
    const task = allTasks.find((item) => item.id === id);
    if (task?.subtasks?.some((item) => !item.done)) onCompleteParent(id);
    else onToggle(id);
  };
  const clearSelectionForViewChange = () => onClearSelection?.();
  const weekdayLabels = ['日', '月', '火', '水', '木', '金', '土'];
  return (
    <>
      <PhotoReadableBand enabled={photoBackgroundVisible} testID="photo-home-date-band" color={theme?.colors.surface}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, ...(glass && { flexWrap: 'wrap' as const, gap: 8 }) }}>
        <Text style={{ color: designMode === 'chic' ? chicPalette.textPrimary : theme?.colors?.primaryText ?? '#182235', fontSize: 18, fontWeight: '900' }}>{now.getMonth() + 1}月{now.getDate()}日（{weekdayLabels[now.getDay()]}）</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="タスクを追加" onPress={() => onAdd(homeTab === 'routine')} style={{ minHeight: 40, paddingHorizontal: 13, borderRadius: 12, borderWidth: 1, borderColor: focusShortcutBorder, backgroundColor: designMode === 'chic' ? chicPalette.accentSoft : theme?.colors?.softAccent ?? '#E8EEFF', justifyContent: 'center' }}><Text style={{ color: focusShortcutAccent, fontSize: 13, fontWeight: '900' }}>＋追加</Text></Pressable>
          {homeTab !== 'routine' && <Pressable accessibilityRole="button" accessibilityLabel={selectionMode ? '選択を終了' : 'タスクを選択'} onPress={onSelectionMode} style={{ minHeight: 40, paddingHorizontal: 13, borderRadius: 12, borderWidth: 1, borderColor: selectionMode ? focusShortcutAccent : focusShortcutBorder, backgroundColor: selectionMode ? focusShortcutAccent : focusShortcutBackground, justifyContent: 'center' }}><Text style={{ color: selectionMode ? (designMode === 'chic' ? chicPalette.onAccent : theme?.colors?.screenBackground ?? '#FFFFFF') : focusShortcutText, fontSize: 13, fontWeight: '900' }}>{selectionMode ? '取消' : '選択'}</Text></Pressable>}
        </View>
      </View>
      </PhotoReadableBand>
       <Pressable testID="home-journal-card" accessibilityRole="button" accessibilityLabel={todayReviewExists ? '今日の日記を見る' : '今日の日記を書く'} accessibilityValue={{ text: todayReviewSaveStatus === 'error' ? '変更は未保存です。保存を再試行してください' : todayReviewSaveStatus === 'saving' ? '日記を保存中…' : todayReviewSummary || (todayReviewExists ? '保存済み' : 'ひと言日記') }} disabled={!onOpenTodayRecord} onPress={onOpenTodayRecord} style={{ minHeight: 48, marginBottom: 14, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: focusShortcutBorder, backgroundColor: glass ? String(glass.surfaces.card.backgroundColor) : designMode === 'chic' ? chicPalette.cardSurface : theme?.colors?.surface ?? (isDark ? '#181F2E' : '#FFFFFF'), flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text numberOfLines={1} style={{ color: focusShortcutText, fontSize: 16, lineHeight: 22, fontWeight: '800' }}>ひと言日記</Text>
        <Text numberOfLines={1} ellipsizeMode="tail" accessibilityLiveRegion="polite" style={{ flex: 1, minWidth: 0, color: todayReviewSaveStatus ? focusShortcutAccent : focusShortcutMuted, fontSize: 13, lineHeight: 20 }}>{todayReviewSaveStatus === 'error' ? '変更は未保存です。保存を再試行してください' : todayReviewSaveStatus === 'saving' ? '日記を保存中…' : todayReviewSummary || (todayReviewExists ? '今日の日記を見る' : '今日の日記を書く')}</Text>
        {todayReviewExists && !todayReviewSaveStatus && <Text style={{ color: focusShortcutAccent, fontSize: 11, lineHeight: 18, fontWeight: '700' }}>保存済み</Text>}
        <Text style={{ color: focusShortcutAccent, fontSize: 20 }}>›</Text>
      </Pressable>
      <PhotoReadableBand enabled={photoBackgroundVisible} testID="photo-home-tabs-band" color={theme?.colors.surface}>
      <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: focusShortcutBorder, marginBottom: 14 }}>
        {(['now', 'list', 'routine'] as const).map((tab) => <Pressable key={tab} onPress={() => { clearSelectionForViewChange(); setHomeTab(tab); if (tab === 'now') setBucketFilter('now'); else if (tab === 'list') setBucketFilter('all'); }} style={{ flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderBottomWidth: homeTab === tab ? 2 : 0, borderBottomColor: glass?.indicatorAccent ?? focusShortcutAccent }}><Text style={{ color: homeTab === tab ? focusShortcutAccent : focusShortcutMuted, fontSize: 13, fontWeight: homeTab === tab ? '900' : '700' }}>{tab === 'now' ? '今' : tab === 'list' ? '一覧' : 'ルーティン'}</Text></Pressable>)}
       </View>
      </PhotoReadableBand>
       {homeTab !== 'routine' && selectionBar}
      {homeTab === 'now' && <>
      {renderTodayWinStrip(allTasks.filter((task) => task.isRoutine !== true), onOpenFocus, handleTaskCheck, (task) => selectionMode ? onToggleSelection(task.id) : setActionTask(task), selectionMode, selectedTaskIds)}
      {remainingNowTasks.length > 0 && <View style={{ marginTop: 12, paddingHorizontal: 4 }}><Text style={{ color: focusShortcutMuted, fontSize: 11, fontWeight: '800', marginBottom: 4, ...(glass && { backgroundColor: glass.surfaces.quiet.backgroundColor, borderRadius: 6, padding: 6, alignSelf: 'flex-start' as const }) }}>今やる</Text>{remainingNowTasks.map((task) => <TodoTaskRow key={`now-task-${task.id}`} task={task} styles={styles} designMode={designMode} chicPalette={chicPalette} isDark={isDark} selected={selectedTaskIds.includes(task.id)} selectionMode={selectionMode} completionIcon={completionIcon} textColor={focusShortcutText} accentColor={focusShortcutAccent} borderColor={focusShortcutBorder} onPress={() => selectionMode ? onToggleSelection(task.id) : setActionTask(task)} onCheck={() => handleTaskCheck(task.id)} />)}</View>}
      <TaskListItemsSection groups={nowMemoTasks} completedGroups={completedNowMemoTasks} textColor={focusShortcutText} mutedColor={focusShortcutMuted} accentColor={focusShortcutAccent} borderColor={focusShortcutBorder} isDark={isDark} designMode={designMode} chicPalette={chicPalette} onToggle={(taskId, itemId) => { const task = tasks.find((item) => item.id === taskId); const items = task?.listItems ?? []; onUpdateTaskList(taskId, items.map((item) => item.id === itemId ? { ...item, checked: !item.checked } : item)); }} />
      <View style={{ ...(glass && { ...glass.surfaces.quiet, borderRadius: 14, marginTop: 8 }), minHeight: 58, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: focusShortcutBorder }}>
        <Text style={{ color: focusShortcutMuted, fontSize: 11, fontWeight: '800' }}>次の予定</Text>
        {nextUpcoming ? <Pressable onPress={onOpenSchedule} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 5 }}><Text numberOfLines={2} style={{ color: focusShortcutText, fontSize: 14, fontWeight: '800', flex: 1 }}>{nextPlanTimeCopy}　{nextUpcoming.title}</Text><Text style={{ marginLeft: 'auto', color: focusShortcutAccent, fontSize: 20 }}>›</Text></Pressable> : <Text style={{ color: focusShortcutMuted, fontSize: 13, marginTop: 5 }}>今日の次の予定はありません</Text>}
      </View>
      <Pressable onPress={() => setTomorrowOpen(true)} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: glass ? 12 : 4, marginTop: 8, ...(glass && { ...glass.surfaces.quiet, borderRadius: 14 }) }}><Text style={{ color: focusShortcutText, fontSize: 13, fontWeight: '800' }}>明日の予定を見る</Text><Text style={{ color: focusShortcutAccent, fontSize: 20 }}>›</Text></Pressable>

      </>}
      {homeTab === 'routine' && <>
        <PhotoGlassSurface><View style={{ paddingHorizontal: 4, marginBottom: 8 }}><Text style={{ color: focusShortcutText, fontSize: 16, fontWeight: '900' }}>今日のルーティン</Text><Text style={{ color: focusShortcutMuted, fontSize: 12, marginTop: 3 }}>{routineCompletedCount} / {routineTasks.length} 完了</Text></View></PhotoGlassSurface>
        {routineTasks.length === 0 ? <GuidanceCard testID="home-routine-guidance" title="毎日の小さな習慣を、ここに" description="登録したルーティンをここで確認・チェックできます。登録画面の「ルーティン」で、繰り返す間隔を選んでみましょう。" actionLabel="ルーティンを追加する" onAction={() => onAdd(true)} designMode={designMode} chicPalette={chicPalette} /> : routineTasks.map((task) => <RoutineTaskRow key={`routine-${task.routineId ?? task.id}`} task={task} styles={styles} designMode={designMode} chicPalette={chicPalette} isDark={isDark} completionIcon={completionIcon} textColor={focusShortcutText} accentColor={focusShortcutAccent} borderColor={focusShortcutBorder} onPress={() => setActionTask(task)} onCheck={() => { const current = allTasks.find((item) => item.id === task.id); if (!current || current.status === 'skipped') return; if (current.done) { onRestore?.(current.id); return; } if (current.subtasks?.some((item) => !item.done)) onCompleteParent(current.id); else onToggle(current.id); }} onSkip={() => onSkip(task.id)} />)}
      </>}
      {homeTab === 'list' && <>
      {showTodoOnboarding && (
       <View style={{ marginBottom: 12 }}>
        <OnboardingHint
          featureId="todo"
          designMode={designMode}
          chicPalette={chicPalette}
          onAction={onTodoOnboardingAction}
     />
      </View>
      )}
      {showTodoCompleteOnboarding && (
       <View style={{ marginBottom: 12 }}>
        <OnboardingHint featureId="todoComplete" designMode={designMode} chicPalette={chicPalette} />
       </View>
      )}
      {showCompletedTasksOnboarding && (
       <View style={{ marginBottom: 12 }}>
        <OnboardingHint featureId="completedTasks" designMode={designMode} chicPalette={chicPalette} />
       </View>
      )}
      {showTaskBucketsOnboarding && (
       <View style={{ marginBottom: 12 }}>
        <OnboardingHint featureId="taskBuckets" designMode={designMode} chicPalette={chicPalette} />
       </View>
      )}
      {showTaskDetailsOnboarding && (
       <View style={{ marginBottom: 12 }}>
        <OnboardingHint featureId="taskDetails" designMode={designMode} chicPalette={chicPalette} />
       </View>
      )}
      <View style={[styles.sectionHeader, designMode === 'minimal' && styles.sectionHeaderMinimal, isDark && styles.darkPanel, designMode === 'chic' && { backgroundColor: chicPalette.cardSurface, borderColor: chicPalette.border }, glass?.surfaces.quiet]}>
        <View>
          <Text style={[styles.sectionTitle, isDark && styles.darkBodyText, designMode === 'chic' && { color: chicPalette.textPrimary }]}>今日のタスク</Text>
        </View>
      </View>

      <View style={styles.bucketTabs}>{([{ id: 'all', label: 'すべて' }, { id: 'now', label: '今やる' }, { id: 'later', label: 'あとで' }, { id: 'waiting', label: '待ち' }] as { id: TaskBucket | 'all'; label: string }[]).map((item) => {
        const count = item.id === 'all' ? nonRoutineTasks.filter((task) => !task.done).length : nonRoutineTasks.filter((task) => (task.bucket ?? 'now') === item.id).length;
        const activeChic = designMode === 'chic' && bucketFilter === item.id;
        return <Pressable key={item.id} style={[styles.bucketTab, designMode === 'minimal' && styles.bucketTabMinimal, designMode === 'chic' && styles.bucketTabChic, isDark && styles.darkSurface, designMode === 'chic' && { backgroundColor: activeChic ? chicPalette.accent : chicPalette.cardSurface, borderColor: activeChic ? chicPalette.accent : chicPalette.border }, bucketFilter === item.id && styles.bucketTabActive, bucketFilter === item.id && isDark && styles.bucketTabActiveDark, bucketFilter === item.id && designMode === 'chic' && styles.bucketTabActiveChic, activeChic && { backgroundColor: chicPalette.accent, borderColor: chicPalette.accent }, isMonoLight && { backgroundColor: bucketFilter === item.id ? focusShortcutAccent : '#FFFFFF', borderColor: bucketFilter === item.id ? focusShortcutAccent : '#C8D6F5', borderRadius: 999 }]} onPress={() => { clearSelectionForViewChange(); setBucketFilter(item.id); }}><Text style={[styles.bucketTabText, isDark && styles.darkBodyText, bucketFilter === item.id && styles.bucketTabTextActive, designMode === 'chic' && { color: activeChic ? chicPalette.onAccent : chicPalette.textSecondary }, activeChic && { color: chicPalette.onAccent }, isMonoLight && { color: bucketFilter === item.id ? '#FFFFFF' : focusShortcutAccent }]}>{item.label} {count}</Text></Pressable>;
      })}</View>

      <Pressable accessibilityRole="button" onPress={() => setCategoryPickerOpen(true)} style={{ ...(glass && { ...glass.surfaces.quiet, borderRadius: 12 }), minHeight: 44, marginBottom: glass ? 6 : 2, paddingHorizontal: glass ? 12 : 4, borderBottomWidth: 1, borderBottomColor: focusShortcutBorder, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: focusShortcutText, fontSize: 13, fontWeight: '800' }}>絞り込み</Text><Text style={{ color: focusShortcutAccent, fontSize: 13, fontWeight: '800' }}>{categoryFilter} ›</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={() => setSortPickerOpen(true)} style={{ ...(glass && { ...glass.surfaces.quiet, borderRadius: 12 }), minHeight: 44, marginBottom: 10, paddingHorizontal: glass ? 12 : 4, borderBottomWidth: 1, borderBottomColor: focusShortcutBorder, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: focusShortcutText, fontSize: 13, fontWeight: '800' }}>並び順</Text><Text style={{ color: focusShortcutAccent, fontSize: 13, fontWeight: '800' }}>{taskSortOptions.find((item) => item.id === sortOrder)?.label ?? 'おすすめ'} ›</Text></Pressable>

      {displayTasks.map((task) => { const taskSubtasks = task.subtasks?.slice().sort((a, b) => a.order - b.order) ?? []; const hasSubtasks = taskSubtasks.length > 0; const isSubtasksExpanded = expandedSubtasks[task.id] === true; const completedSubtaskCount = taskSubtasks.filter((item) => item.done).length; return (
        <React.Fragment key={task.id}>
        <TodoTaskRow task={task} styles={styles} designMode={designMode} chicPalette={chicPalette} isDark={isDark} selected={selectedTaskIds.includes(task.id)} selectionMode={selectionMode} completionIcon={completionIcon} textColor={focusShortcutText} accentColor={focusShortcutAccent} borderColor={focusShortcutBorder} onPress={() => selectionMode ? onToggleSelection(task.id) : setActionTask(task)} onCheck={() => handleTaskCheck(task.id)} />
        {hasSubtasks && <Pressable accessibilityRole="button" style={[{ minHeight: 40, marginTop: 8, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, isDark ? styles.darkSurface : styles.filterChip, designMode === 'chic' && { backgroundColor: chicPalette.accentSoft, borderColor: chicPalette.border }]} onPress={() => { clearSelectionForViewChange(); setExpandedSubtasks((current) => ({ ...current, [task.id]: !isSubtasksExpanded })); }}><Text style={[styles.taskMeta, isDark && styles.darkBodyText, designMode === 'chic' && { color: chicPalette.accentStrong }]}>サブタスク {taskSubtasks.length}件 ・ 完了 {completedSubtaskCount}件</Text><Text style={[styles.taskMeta, isDark && styles.darkAccentText, designMode === 'chic' && { color: chicPalette.accent }]}>{isSubtasksExpanded ? '閉じる' : '開く'}⌄</Text></Pressable>}
         {isSubtasksExpanded && <ScrollView nestedScrollEnabled style={{ maxHeight: 280, marginTop: 2 }} showsVerticalScrollIndicator={taskSubtasks.length > 6}>{taskSubtasks.map((item) => <Pressable key={`${task.id}:${item.id}`} style={[styles.taskCard, designMode === 'minimal' && styles.taskCardMinimal, isDark && styles.darkSurface, designMode === 'chic' && styles.taskCardChic, { marginLeft: 18, borderLeftWidth: 3, borderLeftColor: designMode === 'chic' ? chicPalette.accent : theme?.colors?.primaryAccent ?? '#68748A' }, item.done && styles.taskCardDone]} onPress={() => onToggleSubtask(task.id, item.id)}><View style={[styles.taskCardInner, designMode === 'chic' && styles.taskCardInnerChic, designMode === 'chic' && { backgroundColor: chicPalette.cardSurface }]}><Pressable style={[styles.check, isDark && styles.checkDark, item.done && styles.checkDone, item.done && isDark && styles.checkDoneDark, designMode === 'chic' && { backgroundColor: item.done ? chicPalette.accent : chicPalette.cardTint, borderColor: chicPalette.accent }]} onPress={() => onToggleSubtask(task.id, item.id)}><Text style={styles.checkMark}>{item.done ? completionIcon : ''}</Text></Pressable><View style={styles.taskBody}><Text style={[styles.taskTitle, item.done && styles.taskTitleDone, isDark && styles.darkBodyText, designMode === 'chic' && { color: chicPalette.textPrimary }]}>{item.title}</Text><Text style={[styles.taskMeta, isDark && styles.darkMutedText, designMode === 'chic' && { color: chicPalette.taskMeta }]}>サブタスク ・ 親: {task.title}</Text><View style={styles.taskInfoRow}><View style={[styles.categoryPill, isDark && styles.darkSurface, designMode === 'chic' && { backgroundColor: chicPalette.accentSoft, borderColor: chicPalette.border }]}><Text style={[styles.categoryText, isDark && styles.darkBodyText, designMode === 'chic' && { color: chicPalette.textSecondary }]}>次の一歩</Text></View><Text style={[styles.taskMeta, isDark && styles.darkAccentText, designMode === 'chic' && { color: chicPalette.taskMeta }]}>{(task.bucket ?? 'now') === 'now' ? '今やる' : task.bucket === 'later' ? 'あとで' : '待ち'}</Text></View></View></View></Pressable>)}</ScrollView>}
        </React.Fragment>
      ); })}
      </>}
      {homeTab !== 'routine' && <SharedTodoSection selectionMode={selectionMode} now={now} mode={homeTab === 'now' ? 'now' : 'list'} designMode={designMode} chicPalette={chicPalette} />}
      <Modal visible={categoryPickerOpen} transparent animationType="fade" onRequestClose={() => setCategoryPickerOpen(false)}>
        <Pressable style={styles.bucketModalBackdrop} onPress={() => setCategoryPickerOpen(false)}>
          <Pressable style={[styles.bucketModalCard, { backgroundColor: popupSurface, borderColor: popupBorder }]} onPress={(event) => event.stopPropagation()}>
            <Text style={[styles.bucketModalTitle, { color: popupText }]}>絞り込み</Text>
            {(['すべて', ...categories] as const).map((category) => <Pressable key={category} style={{ minHeight: 42, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: popupBorder }} onPress={() => { clearSelectionForViewChange(); setCategoryFilter(category); setCategoryPickerOpen(false); }}><Text style={{ color: categoryFilter === category ? popupAccent : popupText, fontSize: 14, fontWeight: categoryFilter === category ? '800' : '500' }}>{category}{categoryFilter === category ? '  ✓' : ''}</Text></Pressable>)}
          </Pressable>
        </Pressable>
      </Modal>
      <Modal visible={sortPickerOpen} transparent animationType="fade" onRequestClose={() => setSortPickerOpen(false)}>
        <Pressable style={styles.bucketModalBackdrop} onPress={() => setSortPickerOpen(false)}>
          <Pressable style={[styles.bucketModalCard, { backgroundColor: popupSurface, borderColor: popupBorder }]} onPress={(event) => event.stopPropagation()}>
            <Text style={[styles.bucketModalTitle, { color: popupText }]}>並び順</Text>
            {taskSortOptions.map((option) => <Pressable key={option.id} style={{ minHeight: 42, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: popupBorder }} onPress={() => { setSortOrder(option.id); setSortPickerOpen(false); }}><Text style={{ color: sortOrder === option.id ? popupAccent : popupText, fontSize: 14, fontWeight: sortOrder === option.id ? '800' : '500' }}>{option.label}{sortOrder === option.id ? '  ✓' : ''}</Text></Pressable>)}
          </Pressable>
        </Pressable>
      </Modal>
      <Modal visible={Boolean(bucketTask)} transparent animationType="fade" onRequestClose={() => setBucketTask(null)}>
        <Pressable style={styles.bucketModalBackdrop} onPress={() => setBucketTask(null)}>
          <Pressable style={[styles.bucketModalCard, { backgroundColor: popupSurface, borderColor: popupBorder }]} onPress={(event) => event.stopPropagation()}>
            <Text style={[styles.bucketModalTitle, { color: popupText }]}>どこに振り分ける？</Text>
            <Text numberOfLines={1} style={[styles.bucketModalTask, { color: popupText }]}>{bucketTask?.title}</Text>
            {([{ id: 'now', label: '今やる', copy: '今日、優先して取り組む' }, { id: 'later', label: 'あとで', copy: '今日中だけど、今ではない' }, { id: 'waiting', label: '待ち', copy: '返事や条件が揃うまで保留' }] as { id: TaskBucket; label: string; copy: string }[]).map((item) => <Pressable key={item.id} style={[styles.bucketModalOption, { backgroundColor: popupSoft, borderColor: popupBorder }, (bucketTask?.bucket ?? 'now') === item.id && { borderColor: popupAccent }]} onPress={() => { if (bucketTask) onBucket(bucketTask.id, item.id); clearSelectionForViewChange(); setBucketTask(null); setBucketFilter(item.id); }}><View><Text style={[styles.bucketModalOptionTitle, { color: popupText }]}>{item.label}</Text><Text style={[styles.bucketModalOptionCopy, { color: popupMuted }]}>{item.copy}</Text></View><Text style={[styles.bucketModalOptionCheck, { color: popupAccent }]}>{(bucketTask?.bucket ?? 'now') === item.id ? '✓' : '›'}</Text></Pressable>)}
          </Pressable>
        </Pressable>
      </Modal>
      <Modal testID="task-action-modal" visible={Boolean(actionTask)} transparent animationType="fade" onDismiss={finishActionDismiss} onRequestClose={() => setActionTask(null)}>
        <Pressable style={styles.bucketModalBackdrop} onPress={() => setActionTask(null)}>
          <Pressable style={[styles.taskActionCard, { backgroundColor: popupSurface, borderColor: popupBorder }]} onPress={(event) => event.stopPropagation()}>
            <Text numberOfLines={1} style={[styles.bucketModalTitle, { color: popupText }]}>{actionTask?.title}</Text>
            <Text style={[styles.taskActionHint, { color: popupMuted }]}>タスクの操作</Text>
            {actionTask?.isRoutine ? <>
              <View style={styles.taskActionGrid}>
                <Pressable style={[styles.taskActionOption, { backgroundColor: popupSoft, borderColor: popupBorder }]} onPress={() => { const target = actionTask; if (target) closeActionThen(() => onEdit(target)); }}><Text style={[styles.taskActionIcon, { color: popupAccent }]}>✎</Text><Text style={[styles.taskActionLabel, { color: popupText }]}>編集</Text></Pressable>
                {actionTask.status !== 'skipped' && !actionTask.done && <Pressable style={[styles.taskActionOption, { backgroundColor: popupSoft, borderColor: popupBorder }]} onPress={() => { if (actionTask) onSkip(actionTask.id); setActionTask(null); }}><Text style={[styles.taskActionIcon, { color: popupAccent }]}>◌</Text><Text style={[styles.taskActionLabel, { color: popupText }]}>今日は休む</Text></Pressable>}
                {onRemoveRoutine && <Pressable style={[styles.taskActionOption, styles.taskActionDelete, { backgroundColor: popupSurface, borderColor: popupDanger }]} onPress={() => { const target = actionTask; if (target) closeActionThen(() => onRemoveRoutine?.(target.id)); }}><Text style={[styles.taskActionIcon, styles.taskActionDeleteText, { color: popupDanger }]}>×</Text><Text style={[styles.taskActionLabel, styles.taskActionDeleteText, { color: popupDanger }]}>ルーティンを解除</Text></Pressable>}
              </View>
            </> : <>
              <View style={styles.taskActionGrid}>
                <Pressable style={[styles.taskActionOption, { backgroundColor: popupSoft, borderColor: popupBorder }]} onPress={() => { const target = actionTask; if (target) closeActionThen(() => onEdit(target)); }}><Text style={[styles.taskActionIcon, { color: popupAccent }]}>✎</Text><Text style={[styles.taskActionLabel, { color: popupText }]}>編集</Text></Pressable>
                <Pressable style={[styles.taskActionOption, { backgroundColor: popupSoft, borderColor: popupBorder }]} onPress={() => { if (actionTask) onDuplicate(actionTask); setActionTask(null); }}><Text style={[styles.taskActionIcon, { color: popupAccent }]}>▣</Text><Text style={[styles.taskActionLabel, { color: popupText }]}>複製</Text></Pressable>
                <Pressable style={[styles.taskActionOption, { backgroundColor: popupSoft, borderColor: popupBorder }]} onPress={() => { const target = actionTask; if (target) closeActionThen(() => setPostponeTask(target)); }}><Text style={[styles.taskActionIcon, { color: popupAccent }]}>→</Text><View><Text style={[styles.taskActionLabel, { color: popupText }]}>延期する</Text><Text style={[styles.taskActionSubcopy, { color: popupMuted }]}>明日・週末・日付を指定</Text></View></Pressable>
                <Pressable style={[styles.taskActionOption, styles.taskActionDelete, { backgroundColor: popupSurface, borderColor: popupDanger }]} onPress={() => { const target = actionTask; if (target) closeActionThen(() => onDelete(target.id)); }}><Text style={[styles.taskActionIcon, styles.taskActionDeleteText, { color: popupDanger }]}>×</Text><Text style={[styles.taskActionLabel, styles.taskActionDeleteText, { color: popupDanger }]}>削除</Text></Pressable>
              </View>
              <View style={styles.taskActionGrid}>
                <Pressable style={[styles.taskActionOption, { backgroundColor: popupSoft, borderColor: popupBorder }]} onPress={() => { const target = actionTask; if (target) closeActionThen(() => setListTask(target)); }}><Text style={[styles.taskActionIcon, { color: popupAccent }]}>☷</Text><Text style={[styles.taskActionLabel, { color: popupText }]}>リスト・メモ{actionTask?.listItems?.length ? ` ${actionTask.listItems.length}件` : ''}</Text></Pressable>
                <Pressable style={[styles.taskActionOption, { backgroundColor: popupSoft, borderColor: popupBorder }]} onPress={() => { const target = actionTask; if (target) closeActionThen(() => setBucketTask(target)); }}><Text style={[styles.taskActionIcon, { color: popupAccent }]}>⇄</Text><View><Text style={[styles.taskActionLabel, { color: popupText }]}>振り分ける</Text><Text style={[styles.taskActionSubcopy, { color: popupMuted }]}>今やる・あとで・待ち</Text></View></Pressable>
              </View>
              <Pressable style={[styles.taskTemplateSaveAction, { backgroundColor: popupSoft, borderColor: popupBorder }]} onPress={() => { if (actionTask) onSaveTemplate(actionTask); setActionTask(null); }}><View><Text style={[styles.taskTemplateSaveTitle, { color: popupText }]}>設定ごとひな型に保存</Text><Text style={[styles.taskTemplateSaveCopy, { color: popupMuted }]}>カテゴリ・通知・間に合うナビも再利用</Text></View><Text style={[styles.taskTemplateSavePremium, { color: popupAccent }]}>Premium</Text></Pressable>
            </>}
          </Pressable>
        </Pressable>
      </Modal>
      <Modal visible={Boolean(postponeTask)} transparent animationType="fade" onRequestClose={() => setPostponeTask(null)}>
        <Pressable style={styles.bucketModalBackdrop} onPress={() => setPostponeTask(null)}>
          <Pressable style={[styles.bucketModalCard, { backgroundColor: popupSurface, borderColor: popupBorder }]} onPress={(event) => event.stopPropagation()}>
            <Text style={[styles.bucketModalTitle, { color: popupText }]}>延期する</Text>
            <Text numberOfLines={1} style={[styles.bucketModalTask, { color: popupText }]}>{postponeTask?.title}</Text>
            <Pressable style={[styles.bucketModalOption, { backgroundColor: popupSoft, borderColor: popupBorder }]} onPress={() => { if (postponeTask) onPostpone(postponeTask.id, tomorrowKey); setPostponeTask(null); }}><View><Text style={[styles.bucketModalOptionTitle, { color: popupText }]}>明日</Text><Text style={[styles.bucketModalOptionCopy, { color: popupMuted }]}>翌日に延期</Text></View><Text style={[styles.bucketModalOptionCheck, { color: popupAccent }]}>›</Text></Pressable>
            <Pressable style={[styles.bucketModalOption, { backgroundColor: popupSoft, borderColor: popupBorder }]} onPress={() => { if (postponeTask) onPostpone(postponeTask.id, weekendKey); setPostponeTask(null); }}><View><Text style={[styles.bucketModalOptionTitle, { color: popupText }]}>週末</Text><Text style={[styles.bucketModalOptionCopy, { color: popupMuted }]}>次の土曜日へ延期</Text></View><Text style={[styles.bucketModalOptionCheck, { color: popupAccent }]}>›</Text></Pressable>
            <Pressable style={[styles.bucketModalOption, { backgroundColor: popupSoft, borderColor: popupBorder }]} onPress={() => { setPostponeDateTask(postponeTask); setPostponeTask(null); }}><View><Text style={[styles.bucketModalOptionTitle, { color: popupText }]}>日付を選ぶ</Text><Text style={[styles.bucketModalOptionCopy, { color: popupMuted }]}>カレンダーから指定</Text></View><Text style={[styles.bucketModalOptionCheck, { color: popupAccent }]}>›</Text></Pressable>
          </Pressable>
        </Pressable>
      </Modal>
      <TaskListSheet visible={Boolean(listTask)} task={listTask} designMode={designMode} chicPalette={chicPalette} styles={styles} onClose={() => setListTask(undefined)} onSave={onUpdateTaskList} />
      <Modal visible={Boolean(postponeDateTask)} transparent animationType="fade" onRequestClose={() => setPostponeDateTask(null)}>
        <Pressable style={styles.bucketModalBackdrop} onPress={() => setPostponeDateTask(null)}>
          <Pressable style={[styles.bucketModalCard, { backgroundColor: popupSurface, borderColor: popupBorder }]} onPress={(event) => event.stopPropagation()}>
            <Text style={[styles.bucketModalTitle, { color: popupText }]}>日付を選ぶ</Text>
            <DateTimePicker locale="ja-JP" value={postponeDateTask?.scheduledDate ? new Date(`${postponeDateTask.scheduledDate}T12:00:00`) : now} mode="date" display="spinner" onChange={(_, value) => { if (!value || !postponeDateTask) return; onPostpone(postponeDateTask.id, dateKey(value)); setPostponeDateTask(null); }} />
            <Pressable style={[styles.taskTemplateSaveAction, { marginTop: 10, backgroundColor: popupSoft, borderColor: popupBorder }]} onPress={() => setPostponeDateTask(null)}><Text style={[styles.taskTemplateSaveTitle, { color: popupText }]}>キャンセル</Text></Pressable>
          </Pressable>
        </Pressable>
      </Modal>
      <Modal visible={tomorrowOpen} transparent animationType="fade" onRequestClose={() => setTomorrowOpen(false)}>
        <Pressable style={styles.bucketModalBackdrop} onPress={() => setTomorrowOpen(false)}>
          <Pressable style={[styles.bucketModalCard, { backgroundColor: popupSurface, borderColor: popupBorder }]} onPress={(event) => event.stopPropagation()}>
            <Text style={[styles.bucketModalTitle, { color: popupText }]}>明日のタスク</Text>
            <Text style={[styles.taskMeta, { color: popupMuted }]}>{tomorrowKey.replace('-', '/')} ・ {tomorrowTasks.length}件</Text>
            <ScrollView style={{ maxHeight: 420, marginTop: 12 }} showsVerticalScrollIndicator={false}>
              {tomorrowTasks.length === 0 ? <Text style={[styles.emptyCopy, { color: popupMuted }]}>明日のタスクはまだありません。</Text> : tomorrowTasks.map((task) => <View key={task.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: popupBorder }}><Text style={[styles.taskTitle, { color: popupText }]}>{task.title}</Text><Text style={[styles.taskMeta, { color: popupMuted }]}>{task.scheduledTime ?? '時間指定なし'} ・ {(task.bucket ?? 'now') === 'now' ? '今やる' : task.bucket === 'later' ? 'あとで' : '待ち'}{task.subtasks?.length ? ` ・ サブタスク${task.subtasks.filter((item) => item.done).length}/${task.subtasks.length}` : ''}</Text></View>)}
            </ScrollView>
            <Pressable style={[styles.taskTemplateSaveAction, { marginTop: 14, backgroundColor: popupSoft, borderColor: popupBorder }]} onPress={() => setTomorrowOpen(false)}><Text style={[styles.taskTemplateSaveTitle, { color: popupText }]}>閉じる</Text></Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

function TaskListItemsSection({ groups, completedGroups, textColor, mutedColor, accentColor, borderColor, isDark, designMode, chicPalette, onToggle }: { groups: Array<{ task: Task; items: NonNullable<Task['listItems']> }>; completedGroups: Array<{ task: Task; items: NonNullable<Task['listItems']> }>; textColor: string; mutedColor: string; accentColor: string; borderColor: string; isDark: boolean; designMode: DesignMode; chicPalette: ChicThemePalette; onToggle: (taskId: string, itemId: string) => void }) {
  const glass = usePhotoGlass();
  const [showCompleted, setShowCompleted] = useState(false);
  const completedCount = completedGroups.reduce((total, group) => total + group.items.length, 0);
  if (groups.length === 0 && completedCount === 0) return null;
  return <View style={{ ...(glass && { ...glass.surfaces.quiet, borderRadius: 14, paddingBottom: 8 }), marginTop: 16, paddingTop: 12, paddingHorizontal: glass ? 12 : 4, borderTopWidth: 1, borderTopColor: borderColor }}>
    <Text style={{ color: mutedColor, fontSize: 12, fontWeight: '900', marginBottom: 8 }}>関連メモ</Text>
    {groups.map(({ task, items }) => <View key={`memo-group-${task.id}`} style={{ marginBottom: 10, paddingLeft: 8 }}>
      <Text numberOfLines={1} style={{ color: mutedColor, fontSize: 11, fontWeight: '800', marginBottom: 3 }}>{task.title}</Text>
      {items.map((item) => <Pressable key={`${task.id}:${item.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: item.checked }} onPress={() => onToggle(task.id, item.id)} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 30, paddingVertical: 3 }}>
        <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: accentColor, alignItems: 'center', justifyContent: 'center', marginRight: 8, backgroundColor: designMode === 'chic' ? chicPalette.cardTint : isDark ? '#20293A' : 'transparent' }}><Text style={{ color: accentColor, fontSize: 11, fontWeight: '900' }}>{item.checked ? '✓' : ''}</Text></View>
        <Text numberOfLines={2} style={{ flex: 1, color: textColor, fontSize: 13, fontWeight: '600' }}>{item.text}</Text>
      </Pressable>)}
    </View>)}
    {completedCount > 0 && <>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: showCompleted }} onPress={() => setShowCompleted((current) => !current)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 34, marginTop: 2, paddingHorizontal: 8, borderTopWidth: 1, borderTopColor: borderColor }}>
        <Text style={{ color: mutedColor, fontSize: 11, fontWeight: '800' }}>完了した関連メモ {completedCount}件</Text>
        <Text style={{ color: accentColor, fontSize: 16 }}>{showCompleted ? '⌃' : '›'}</Text>
      </Pressable>
      {showCompleted && completedGroups.map(({ task, items }) => <View key={`completed-memo-group-${task.id}`} style={{ marginBottom: 8, paddingLeft: 8 }}>
        <Text numberOfLines={1} style={{ color: mutedColor, fontSize: 11, fontWeight: '700', marginBottom: 2 }}>{task.title}</Text>
        {items.map((item) => <Pressable key={`${task.id}:completed:${item.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: item.checked }} onPress={() => onToggle(task.id, item.id)} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 30, paddingVertical: 3 }}>
          <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: accentColor, alignItems: 'center', justifyContent: 'center', marginRight: 8, backgroundColor: accentColor }}><Text style={{ color: isDark ? '#182235' : '#FFFFFF', fontSize: 11, fontWeight: '900' }}>✓</Text></View>
          <Text numberOfLines={2} style={{ flex: 1, color: mutedColor, fontSize: 13, fontWeight: '500', textDecorationLine: 'line-through', opacity: glass?.unchecked ? 1 : 0.78 }}>{item.text}</Text>
        </Pressable>)}
      </View>)}
    </>}
  </View>;
}

function TodoTaskRow({ task, styles, designMode, chicPalette, isDark, selected, selectionMode, completionIcon, textColor, accentColor, borderColor, onPress, onCheck }: { task: Task; styles: any; designMode: DesignMode; chicPalette: ChicThemePalette; isDark: boolean; selected: boolean; selectionMode: boolean; completionIcon: string; textColor: string; accentColor: string; borderColor: string; onPress: () => void; onCheck: () => void }) {
  const glass = usePhotoGlass();
  return <Pressable accessibilityRole="button" onPress={onPress} style={{ ...(glass && { ...glass.surfaces.card, borderRadius: 14, paddingHorizontal: 12, marginBottom: 8 }), minHeight: 48, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: borderColor, paddingVertical: 4 }}>
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selectionMode ? selected : task.done }} onPress={(event) => { event.stopPropagation(); onCheck(); }} style={[styles.check, isDark && styles.checkDark, task.done && !selectionMode && styles.checkDone, selected && styles.selectionChecked, designMode === 'chic' && (selected || task.done) && { backgroundColor: chicPalette.accent, borderColor: chicPalette.accent }, !task.done && !selected && glass?.unchecked]}><Text style={styles.checkMark}>{selectionMode ? (selected ? '✓' : '') : (task.done ? completionIcon : '')}</Text></Pressable>
    <Text numberOfLines={2} style={{ flex: 1, color: textColor, fontSize: 13, fontWeight: '700', marginLeft: 9 }}>{task.title}</Text>
    <Text style={{ color: accentColor, fontSize: 18, marginLeft: 8 }}>›</Text>
  </Pressable>;
}

function RoutineTaskRow({ task, styles, designMode, chicPalette, isDark, completionIcon, textColor, accentColor, borderColor, onPress, onCheck, onSkip }: { task: Task; styles: any; designMode: DesignMode; chicPalette: ChicThemePalette; isDark: boolean; completionIcon: string; textColor: string; accentColor: string; borderColor: string; onPress: () => void; onCheck: () => void; onSkip: () => void }) {
  const glass = usePhotoGlass();
  const completed = task.done || task.status === 'completed';
  const skipped = task.status === 'skipped';
  const canSkip = !completed && !skipped;
  return <View style={{ ...(glass && { ...glass.surfaces.card, borderRadius: 14, paddingHorizontal: 12, marginBottom: 8 }), minHeight: 50, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: borderColor, paddingVertical: 5 }}>
    <Pressable disabled={skipped} accessibilityRole="checkbox" accessibilityState={{ checked: completed, disabled: skipped }} onPress={(event) => { event.stopPropagation(); onCheck(); }} style={[styles.check, isDark && styles.checkDark, completed && styles.checkDone, skipped && { opacity: glass?.unchecked ? 1 : 0.5 }, designMode === 'chic' && completed && { backgroundColor: chicPalette.accent, borderColor: chicPalette.accent }, !completed && glass?.unchecked]}><Text style={styles.checkMark}>{completed ? completionIcon : ''}</Text></Pressable>
    <Pressable accessibilityRole="button" onPress={onPress} style={{ flex: 1, minHeight: 40, justifyContent: 'center', paddingLeft: 9, paddingRight: 8 }}><Text numberOfLines={2} style={{ color: textColor, fontSize: 13, fontWeight: '700', textDecorationLine: completed ? 'line-through' : 'none', opacity: glass?.unchecked ? 1 : completed ? 0.62 : skipped ? 0.7 : 1 }}>{task.title}</Text></Pressable>
    {skipped && <View accessibilityLabel="お休み" style={{ minHeight: 30, paddingHorizontal: 8, borderRadius: 9, borderWidth: 1, borderColor, backgroundColor: designMode === 'chic' ? chicPalette.surfaceSubtle : isDark ? '#20293A' : '#F5F7FB', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: textColor, fontSize: 11, fontWeight: '800' }}>お休み</Text></View>}
    {canSkip && <Pressable accessibilityRole="button" accessibilityLabel={`${task.title}をスキップ`} onPress={onSkip} hitSlop={8} style={{ minHeight: 36, paddingHorizontal: 9, borderRadius: 10, borderWidth: 1, borderColor: borderColor, backgroundColor: designMode === 'chic' ? chicPalette.accentSoft : isDark ? '#20293A' : '#F5F7FB', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: accentColor, fontSize: 12, fontWeight: '800' }}>スキップ</Text></Pressable>}
  </View>;
}
