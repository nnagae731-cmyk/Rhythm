import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import type { PhotoGlassTokens } from './PhotoGlass';
import React, { useEffect, useRef, useState } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { Alert, InteractionManager, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, SafeAreaView, Switch, Text, TextInput, View } from 'react-native';
import { ChicThemePalette, DesignMode } from '../theme';
import { Category, NudgeMode, Priority, RepeatRule, Subtask, Task, TaskListItem } from '../types';
import { taskWithUnifiedMemos } from '../features/tasks/taskMemos';
import { PlanTier } from '../premiumAccess';
import { PremiumGuideFeatureId } from '../premiumGuide';
import { PremiumTaskTemplate } from '../taskTemplates';
import { categories, normalizeEstimatedMinutes, priorities, repeatOptions } from '../features/tasks/taskUtils';
import { parseSmartTaskInput, SmartTaskParseResult } from '../features/tasks/smartTaskInput';
import { useSharedUI } from '../features/sharing/FamilySettingsCard';
import { sharingGroupAccess } from '../features/sharing/sharedGroupModel';
import type { VoiceParseResult } from '../features/voiceParser';
import { emptyTaskRegistrationDraft, prepareTaskRegistration, taskDraftHasContent, MAX_TASK_REGISTRATION_CARDS, type TaskRegistrationCard, type TaskRegistrationDraft, type TaskRegistrationEntry } from '../features/tasks/taskRegistration';
function TaskInputIcon({ kind, color }: { kind: 'voice' | 'template'; color: string }) {
  return <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {kind === 'voice' ? <><Rect x={9} y={2} width={6} height={12} rx={3} /><Path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8" /></> : <><Rect x={4} y={3} width={16} height={18} rx={2} /><Path d="M8 8h8M8 12h8M8 16h5" /></>}
  </Svg>;
}
function TaskSettingRow({ id, label, description, value, expanded, onPress, primary, secondary, accent, border }: { id: string; label: string; description: string; value: string; expanded: boolean; onPress: () => void; primary: string; secondary: string; accent: string; border: string }) {
  return <Pressable testID={`task-setting-${id}`} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded }} onPress={onPress} style={{ minHeight: 48, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: border, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 6 }}>
    <View style={{ flex: 1, minWidth: 150 }}><Text style={{ color: primary, fontSize: 15, lineHeight: 23, fontWeight: '700' }}>{label}</Text>{expanded && <Text style={{ color: secondary, fontSize: 13, lineHeight: 20, marginTop: 2 }}>{description}</Text>}</View>
    <Text style={{ color: accent, fontSize: 15, lineHeight: 23, flexShrink: 1 }}>{value} {expanded ? '⌃' : '›'}</Text>
  </Pressable>;
}

export function TaskModal({ visible, task, templates, savedTemplates, designMode, chicPalette, planTier, onPremium, onClose, onEditorDismissed, onSaveBatch, onOpenVoice, auxiliaryState, onSave, initialDraft, readOnlyPreview = false, previewSection, guideOverlay, styles: baseStyles, helpers, components, photoGlass }: { photoGlass?: PhotoGlassTokens; task?: Task; visible: boolean; templates: string[]; savedTemplates: PremiumTaskTemplate[]; designMode: DesignMode; chicPalette?: ChicThemePalette; planTier: PlanTier; onPremium: (featureId?: PremiumGuideFeatureId) => void; onClose: () => void; onEditorDismissed?: () => void; onSaveBatch?: (entries: TaskRegistrationEntry[]) => Promise<boolean>; onOpenVoice?: (receive?: (result: VoiceParseResult) => void) => void; auxiliaryState?: { active: boolean; dismissed: number }; onSave: (title: string, category: Category, priority: Priority, remindDate?: string, remindAt?: string, deadlineDate?: string, deadlineTime?: string, deadlineNotifyBefore?: number, navigationEnabled?: boolean, preparationMinutes?: number, travelMinutes?: number, bufferMinutes?: number, repeatRule?: RepeatRule, nudgeMode?: NudgeMode, scheduledDate?: string, scheduledTime?: string, endAt?: string, isRoutine?: boolean, subtasks?: Subtask[], estimatedMinutes?: number, listItems?: TaskListItem[]) => unknown; initialDraft?: { title?: string; scheduledDate?: string; scheduledTime?: string; repeatRule?: RepeatRule; priority?: Priority; isRoutine?: boolean }; readOnlyPreview?: boolean; previewSection?: 'savedTemplates'; guideOverlay?: React.ReactNode; styles: any; helpers: any; components: any }) {
  const sharing = useSharedUI();
  const [auxiliarySuspended, setAuxiliarySuspended] = useState(false);
  const auxiliaryAction = useRef<(() => void) | undefined>(undefined);
  const auxiliaryStarted = useRef(false), auxiliaryStartSerial = useRef(0);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; auxiliaryAction.current = undefined; }; }, []);
  const finishAuxiliaryDismiss = () => {
    const action = auxiliaryAction.current;
    auxiliaryAction.current = undefined;
    if (action && mounted.current) { auxiliaryStarted.current = true; action(); }
  };
  useEffect(() => {
    if (!auxiliaryState || !auxiliarySuspended || !auxiliaryStarted.current || auxiliaryState.active || auxiliaryState.dismissed <= auxiliaryStartSerial.current) return;
    auxiliaryStarted.current = false; setAuxiliarySuspended(false);
  }, [auxiliaryState?.active, auxiliaryState?.dismissed, auxiliarySuspended]);

  useEffect(()=>{if(visible||Platform.OS==='ios'||!onEditorDismissed)return;const job=InteractionManager.runAfterInteractions(onEditorDismissed);return()=>job?.cancel?.();},[visible,onEditorDismissed]);
  const [closingForShared, setClosingForShared] = useState(false);
  const pendingShared = useRef<(() => void) | undefined>(undefined);
  useEffect(() => { if (visible) { setClosingForShared(false); pendingShared.current = undefined; } }, [visible]);
  const finishSharedDismiss = () => { const action = pendingShared.current; pendingShared.current = undefined; if (action) { onClose(); action(); } };
  const requestSharedTodo = () => {
    if (!sharing || pendingShared.current || !sharing.groups.some(group => sharing.snapshot && sharingGroupAccess(sharing.snapshot, group, true))) return;
    // Keep this component mounted until its own native onDismiss fires. Never
    // copy the personal draft into the shared editor or stack native modals.
    const proceed = () => {
      pendingShared.current = () => sharing.openCreate('todo'); setClosingForShared(true);
      if (Platform.OS !== 'ios') InteractionManager.runAfterInteractions(finishSharedDismiss);
    };
    if (title.trim() || memoItems.length || newMemo.trim()) {
      Alert.alert('共有ToDoの登録に切り替えますか？', '共有用の画面を開きます。今の個人用の入力内容や設定は引き継がれません。', [{ text: '戻る', style: 'cancel' }, { text: '切り替える', onPress: proceed }]);
    } else proceed();
  };
  const { getThemeTokens, todayInputValue, hasPremiumAccess, dateForReminder, dateKey, formatLiveTime, summarizePremiumTaskTemplate } = helpers;
  const { CompactNumberSetting } = components;
  const theme = getThemeTokens(designMode, chicPalette?.id ?? 'cool');
  const isDark = designMode === 'dark';
  const isChic = designMode === 'chic' && !!chicPalette;
  const usesDarkInputSurface = isDark || (isChic && chicPalette?.id === 'nightSky');
  const taskAccent = isChic && chicPalette ? chicPalette.accent : theme.colors.primaryAccent;
  const taskBorder = isChic && chicPalette ? chicPalette.border : theme.colors.border;
  const taskTemplateSurface = isChic && chicPalette ? chicPalette.surfaceSubtle : theme.colors.secondarySurface;
  const taskTemplateText = isChic && chicPalette ? chicPalette.accentStrong : theme.colors.primaryAccent;
  const closeThenPresent = (action?: () => void) => {
    if (!action || retryPending) return;
    if (auxiliaryState) {
      if (auxiliarySuspended || auxiliaryAction.current || saving) return;
      auxiliaryStartSerial.current = auxiliaryState.dismissed;
      auxiliaryStarted.current = false; auxiliaryAction.current = action; setAuxiliarySuspended(true);
      if (Platform.OS !== 'ios') InteractionManager.runAfterInteractions(finishAuxiliaryDismiss);
    } else {
      // Compatibility for callers outside the app's auxiliary flow.
      closeForm();
      InteractionManager.runAfterInteractions(() => requestAnimationFrame(() => requestAnimationFrame(action)));
    }
  };
  // Accent colors in the dark and Design themes can be light enough that
  // white text loses contrast. Keep the foreground paired with the active
  // theme token instead of relying on the legacy shared button style.
  const taskOnAccent = isChic && chicPalette ? chicPalette.onAccent : isDark ? theme.colors.screenBackground : '#FFFFFF';
  const taskPrimaryText = { color: theme.colors.primaryText };
  const taskSecondaryText = { color: theme.colors.secondaryText };
  const styles = {
    ...baseStyles,
    modalTitle: [baseStyles.modalTitle, taskPrimaryText],
    fieldLabel: [baseStyles.fieldLabel, taskPrimaryText],
    switchTitle: [baseStyles.switchTitle, taskPrimaryText],
    switchCopy: [baseStyles.switchCopy, taskSecondaryText],
    voiceAddHint: [baseStyles.voiceAddHint, taskSecondaryText],
    voiceAddMicText: [baseStyles.voiceAddMicText, taskPrimaryText],
    cancelText: [baseStyles.cancelText, taskSecondaryText],
    templateGroupLabel: [baseStyles.templateGroupLabel, taskPrimaryText],
    savedTemplateEmpty: [baseStyles.savedTemplateEmpty, taskSecondaryText],
    savedTemplateChipTitle: [baseStyles.savedTemplateChipTitle, taskPrimaryText],
    savedTemplateChipCopy: [baseStyles.savedTemplateChipCopy, taskSecondaryText],
    savedTemplateLockedTitle: [baseStyles.savedTemplateLockedTitle, taskPrimaryText],
    savedTemplateLockedCopy: [baseStyles.savedTemplateLockedCopy, taskSecondaryText],
  };
  const [title, setTitle] = useState('');
  const [remind, setRemind] = useState(false);
  const [time, setTime] = useState('09:00');
  const [remindDate, setRemindDate] = useState(todayInputValue());
  const [category, setCategory] = useState<Category>('その他');
  const [priority, setPriority] = useState<Priority>('中');
  const [hasDeadline, setHasDeadline] = useState(false);
  const [deadlineDate, setDeadlineDate] = useState(todayInputValue());
  const [deadlineTime, setDeadlineTime] = useState('23:59');
  const [deadlineNotify, setDeadlineNotify] = useState(true);
  const [deadlineNotifyBefore, setDeadlineNotifyBefore] = useState(30);
  const [showDeadlineDatePicker, setShowDeadlineDatePicker] = useState(false);
  const [showDeadlineTimePicker, setShowDeadlineTimePicker] = useState(false);
  const [navigationEnabled, setNavigationEnabled] = useState(false);
  const [preparationMinutes, setPreparationMinutes] = useState(30);
  const [travelMinutes, setTravelMinutes] = useState(30);
  const [bufferMinutes, setBufferMinutes] = useState(10);
  const [repeatRule, setRepeatRule] = useState<RepeatRule>('none');
  const [repeatManuallySelected, setRepeatManuallySelected] = useState(false);
  const [nudgeMode, setNudgeMode] = useState<NudgeMode>('once');
  const [scheduledDate, setScheduledDate] = useState(todayInputValue());
  const [scheduledTime, setScheduledTime] = useState('');
  const [scheduledEndTime, setScheduledEndTime] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState<number>();
  const [isRoutine, setIsRoutine] = useState(false);
  const [showScheduledDatePicker, setShowScheduledDatePicker] = useState(false);
  const [showScheduledTimePicker, setShowScheduledTimePicker] = useState(false);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [smartResult, setSmartResult] = useState<SmartTaskParseResult>({ title: '', matched: [] });
  const [memoItems, setMemoItems] = useState<TaskListItem[]>([]);
  const [newMemo, setNewMemo] = useState('');
  const [expandedSetting, setExpandedSetting] = useState<null | 'date' | 'category' | 'priority' | 'time' | 'estimate' | 'repeat' | 'deadline' | 'reminder' | 'navigation'>(null);
  const effectiveRepeatRule = repeatManuallySelected ? repeatRule : smartResult.repeatRule ?? repeatRule;
  const routineRepeatMissing = isRoutine && effectiveRepeatRule === 'none';
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const titleInputRef = useRef<TextInput>(null);
  const [titleFocused, setTitleFocused] = useState(false);
  const saveGuardRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const explicitFields = useRef(new Set<keyof SmartTaskParseResult>());
  const suppressInferred = (parsed: SmartTaskParseResult) => {
    const next = { ...parsed };
    for (const key of explicitFields.current) delete next[key];
    return next;
  };
  const markExplicit = (...keys: (keyof SmartTaskParseResult)[]) => { keys.forEach(key => explicitFields.current.add(key)); setSmartResult(current => suppressInferred(current)); };


  const [cards, setCards] = useState<TaskRegistrationCard[]>([]);
  const [retryPending,setRetryPending]=useState(false);
  const lastBatchAttempt=useRef<TaskRegistrationEntry[]|undefined>(undefined),lastBatchAt=useRef<number|undefined>(undefined);
  const activeCard = useRef('');
  const cardSequence = useRef(0);
  const cardPrefix = useRef('task-card-'+Date.now()+'-'+Math.random().toString(16).slice(2));
  const initialCardDate = useRef(todayInputValue());
  const scrollRef = useRef<ScrollView>(null);
  const [batchDetailsOpen, setBatchDetailsOpen] = useState(false);
  const [cardErrors, setCardErrors] = useState<Record<string,string>>({});
  const nextCardId = () => cardPrefix.current+'-'+(++cardSequence.current);
  const captureDraft = (): TaskRegistrationDraft => ({ title, remind, time, remindDate, category, priority, hasDeadline, deadlineDate, deadlineTime, deadlineNotify, deadlineNotifyBefore, navigationEnabled, preparationMinutes, travelMinutes, bufferMinutes, repeatRule, repeatManuallySelected, nudgeMode, scheduledDate, scheduledTime, scheduledEndTime, estimatedMinutes, isRoutine, memoItems, newMemo, explicitFields: [...explicitFields.current] });
  const restoreDraft = (draft: TaskRegistrationDraft) => {
    setTitle(draft.title);
    setRemind(draft.remind);
    setTime(draft.time);
    setRemindDate(draft.remindDate);
    setCategory(draft.category);
    setPriority(draft.priority);
    setHasDeadline(draft.hasDeadline);
    setDeadlineDate(draft.deadlineDate);
    setDeadlineTime(draft.deadlineTime);
    setDeadlineNotify(draft.deadlineNotify);
    setDeadlineNotifyBefore(draft.deadlineNotifyBefore);
    setNavigationEnabled(draft.navigationEnabled);
    setPreparationMinutes(draft.preparationMinutes);
    setTravelMinutes(draft.travelMinutes);
    setBufferMinutes(draft.bufferMinutes);
    setRepeatRule(draft.repeatRule);
    setRepeatManuallySelected(draft.repeatManuallySelected);
    setNudgeMode(draft.nudgeMode);
    setScheduledDate(draft.scheduledDate);
    setScheduledTime(draft.scheduledTime);
    setScheduledEndTime(draft.scheduledEndTime);
    setEstimatedMinutes(draft.estimatedMinutes);
    setIsRoutine(draft.isRoutine);
    setMemoItems(draft.memoItems);
    setNewMemo(draft.newMemo);
    explicitFields.current = new Set(draft.explicitFields);
    const parsed = {...parseSmartTaskInput(draft.title,retryPending&&lastBatchAt.current?new Date(lastBatchAt.current):new Date(),dateKey)};
    for (const key of draft.explicitFields) delete parsed[key];
    setSmartResult(parsed);
    setExpandedSetting(null); setTemplatePickerOpen(false);
    setShowScheduledDatePicker(false); setShowScheduledTimePicker(false);
    setShowDeadlineDatePicker(false); setShowDeadlineTimePicker(false);
  };
  const currentCards = () => cards.map(card => card.id === activeCard.current ? {...card,draft:captureDraft()} : card);
  const activateCard = (id: string, expanded = true) => {
    if (saving) return;
    const current=currentCards(), target=current.find(card=>card.id===id);
    if (!target) return;
    setCards(current); activeCard.current=id; restoreDraft(target.draft); setBatchDetailsOpen(expanded);
  };
  const addCard = () => {
    if (saving || retryPending || task || isRoutine || !onSaveBatch) return;
    const current=cards.length?currentCards():[{id:nextCardId(),draft:captureDraft()}];
    if (current.length>=MAX_TASK_REGISTRATION_CARDS) { Alert.alert('追加件数を確認してください','一度に追加できるのは50件までです。'); return; }
    const card={id:nextCardId(),draft:emptyTaskRegistrationDraft(initialCardDate.current)};
    setCards([...current,card]); activeCard.current=card.id; restoreDraft(card.draft); setBatchDetailsOpen(false);
    requestAnimationFrame(()=>{if(mounted.current)scrollRef.current?.scrollToEnd({animated:true});});
  };
  const removeCard = (id: string) => {
    if (saving || retryPending) return;
    const current=currentCards(), target=current.find(card=>card.id===id);
    if (!target) return;
    const remove=()=>{
      const remaining=current.filter(card=>card.id!==id);
      if (!remaining.length) return;
      if(activeCard.current===id) {activeCard.current=remaining[0]!.id;restoreDraft(remaining[0]!.draft);}
      setCards(remaining);setCardErrors({});
    };
    if(taskDraftHasContent(target.draft))Alert.alert('このToDoを削除しますか？','このカードの入力内容だけを削除します。',[{text:'戻る',style:'cancel'},{text:'削除する',style:'destructive',onPress:remove}]);
    else remove();
  };
  const changeKind = (routine: boolean) => {
    if(retryPending)return;
    if (cards.length>1 && routine) {Alert.alert('ルーティンは1件ずつ登録できます','入力したToDoは残しています。先に登録するか、不要なカードを削除してください。');return;}
    if(cards.length)setCards([]);
    setIsRoutine(routine); if(routine)setExpandedSetting('repeat');
  };
  const saveBatch = async () => {
    if(saveGuardRef.current || !onSaveBatch)return;
    const current=currentCards(), at=new Date();
    const result=retryPending&&lastBatchAttempt.current?{entries:lastBatchAttempt.current,errors:[]}:prepareTaskRegistration(current,at,dateKey);
    if(result.errors.length){
      setCardErrors(Object.fromEntries(result.errors.map(error=>[error.id,error.message])));
      activateCard(result.errors[0]!.id);Alert.alert('入力内容を確認してください',result.errors[0]!.message);return;
    }
    if(!result.entries.length){Alert.alert('タスクを入力してください');return;}
    const proceed=async()=>{
      if(saveGuardRef.current)return;
      saveGuardRef.current=true;setSaving(true);setCardErrors({});
      lastBatchAttempt.current=result.entries;lastBatchAt.current=lastBatchAt.current??at.getTime();
      try {if(await onSaveBatch(result.entries))return;}
      catch {Alert.alert('保存できませんでした','入力内容は残っています。もう一度お試しください。');}
      if(mounted.current){saveGuardRef.current=false;setSaving(false);setRetryPending(true);Keyboard.dismiss();}
    };
    const past=result.entries.some(({values})=>values.scheduledDate&&values.scheduledTime&&dateForReminder(values.scheduledDate,values.scheduledTime).getTime()<=Date.now());
    if(past)Alert.alert('日時を確認してください','過去の日時を含みます。保存しますか？',[{text:'修正する',style:'cancel'},{text:'保存する',onPress:()=>void proceed()}]);
    else await proceed();
  };

  useEffect(() => {
    if (!visible) return;
    saveGuardRef.current = false; setSaving(false); explicitFields.current.clear();
    setCards([]); setRetryPending(false); lastBatchAttempt.current=undefined;lastBatchAt.current=undefined; activeCard.current=''; setCardErrors({}); setBatchDetailsOpen(false);
    initialCardDate.current=initialDraft?.scheduledDate??todayInputValue();
    setTitle(initialDraft?.title ?? task?.title ?? '');
    setRemind(Boolean(task?.remindAt));
    setTime(task?.remindAt ?? '09:00');
    setRemindDate(task?.remindDate ?? todayInputValue());
    setCategory(task?.category ?? 'その他');
    setPriority(initialDraft?.priority ?? task?.priority ?? '中');
    setHasDeadline(Boolean(task?.deadlineDate));
    setDeadlineDate(task?.deadlineDate ?? todayInputValue());
    setDeadlineTime(task?.deadlineTime ?? '23:59');
    setDeadlineNotify(task?.deadlineNotifyBefore !== undefined || !task);
    setDeadlineNotifyBefore(task?.deadlineNotifyBefore ?? 30);
    setShowDeadlineDatePicker(false);
    setShowDeadlineTimePicker(false);
    setNavigationEnabled(task?.navigationEnabled ?? false);
    setNavigationOpen(false);
    setPreparationMinutes(task?.preparationMinutes ?? 30);
    setTravelMinutes(task?.travelMinutes ?? 30);
    setBufferMinutes(task?.bufferMinutes ?? 10);
    setRepeatRule(initialDraft?.repeatRule ?? task?.repeatRule ?? 'none');
    setRepeatManuallySelected(false);
    setNudgeMode(task?.nudgeMode ?? 'once');
    setScheduledDate(initialDraft?.scheduledDate ?? task?.scheduledDate ?? todayInputValue());
    setScheduledTime(initialDraft?.scheduledTime ?? task?.scheduledTime ?? '');
    setScheduledEndTime(task?.endAt ?? '');
    setEstimatedMinutes(normalizeEstimatedMinutes(task?.estimatedMinutes));
    setIsRoutine(initialDraft?.isRoutine ?? task?.isRoutine ?? false);
    const existingMemos = task ? taskWithUnifiedMemos(task).listItems ?? [] : [];
    setMemoItems(existingMemos.map((item, index) => ({ ...item, order: item.order ?? index })));
    setNewMemo('');
    setSmartResult({ title: task?.title ?? '', matched: [] });
    setShowScheduledDatePicker(false);
    setShowScheduledTimePicker(false);
    setExpandedSetting(null);
    setTemplatePickerOpen(false);
    const focusTimer = setTimeout(() => { if (!readOnlyPreview) titleInputRef.current?.focus(); }, 120);
    return () => clearTimeout(focusTimer);
  }, [initialDraft, readOnlyPreview, visible, task]);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setSmartResult(suppressInferred(parseSmartTaskInput(title, retryPending&&lastBatchAt.current?new Date(lastBatchAt.current):new Date(), dateKey))), 120);
    return () => clearTimeout(timer);
  }, [dateKey, title, visible, retryPending]);

  const requestVoice = () => closeThenPresent(() => onOpenVoice?.(result => {
    if (!mounted.current) return;
    setTitle(result.title);
    // Only explicit recognized values replace fields. Everything else remains
    // in this mounted editor, including pending memo text and manual choices.
    if (result.scheduledDate !== undefined) { markExplicit('scheduledDate'); setScheduledDate(result.scheduledDate); }
    if (result.scheduledTime !== undefined) { markExplicit('scheduledTime'); setScheduledTime(result.scheduledTime); }
    if (result.priority !== undefined) setPriority(result.priority);
    if (result.repeatRule !== undefined) { setRepeatRule(result.repeatRule); setRepeatManuallySelected(true); }
    if (!task && !cards.length && result.intent === 'routine') setIsRoutine(true);
  }));
  const updateTitle = (value: string) => {
    setTitle(value);
  };

  // An explicit clock in the title wins over the existing field value. A
  // daypart (朝/昼/夜) is inference-only, so a time chosen in the details
  // picker must remain authoritative while the inferred value is the fallback.
  const resolveScheduledTime = (parsed: SmartTaskParseResult) => {
    const hasExplicitParsedTime = Boolean(parsed.scheduledTime && parsed.matched.some((value) => /\d/u.test(value)));
    return hasExplicitParsedTime ? parsed.scheduledTime : scheduledTime || parsed.scheduledTime;
  };

  // Explicit choices in the form take priority over inferred title wording.
  const resolveRepeatRule = (parsed: SmartTaskParseResult) => repeatManuallySelected ? repeatRule : parsed.repeatRule ?? repeatRule;

  const save = () => {
    if(cards.length){void saveBatch();return;}
    if (saveGuardRef.current) return;
    const clean = title.trim();
    if (!clean) {
      Alert.alert('タスクを入力してください');
      return;
    }
    // Parse once on submit so quick templates and pasted text are always
    // reflected, while the input path itself remains debounced.
    const parsed = suppressInferred(parseSmartTaskInput(title, new Date(), dateKey));
    if (isRoutine && resolveRepeatRule(parsed) === 'none') { setExpandedSetting('repeat'); return; }
    const resolvedScheduledTime = resolveScheduledTime(parsed);
    const startForRange = resolvedScheduledTime;
    const endForRange = parsed.endTime ?? scheduledEndTime;
    if (startForRange && endForRange && /^\d{2}:\d{2}$/.test(endForRange) && endForRange <= startForRange) {
      Alert.alert('終了時間を確認してください', '終了時間は開始時間より後にしてください。');
      return;
    }
    if (parsed.scheduledDate && resolvedScheduledTime && dateForReminder(parsed.scheduledDate, resolvedScheduledTime).getTime() <= Date.now()) {
      Alert.alert('日時を確認してください', '指定した日時が過去になっています。保存しますか？', [{ text: '修正する', style: 'cancel' }, { text: '保存する', onPress: () => saveTask(parsed) }]);
      return;
    }
    void saveTask(parsed);
  };

  const saveTask = async (parsed: SmartTaskParseResult) => {
    if (saveGuardRef.current) return;
    saveGuardRef.current = true; setSaving(true);
    const clean = title.trim(), pending = newMemo.trim();
    const items = [...memoItems, ...(pending ? [{ id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, text: pending, checked: false, order: memoItems.length }] : [])];
    try {
      const accepted = await onSave(parsed.title || clean, category, priority, parsed.remindAt ? parsed.remindDate ?? remindDate : remind ? remindDate : undefined, parsed.remindAt ? parsed.remindAt : remind ? time : undefined, hasDeadline ? deadlineDate : undefined, hasDeadline ? deadlineTime : undefined, hasDeadline && deadlineNotify ? deadlineNotifyBefore : undefined, hasDeadline && navigationEnabled, preparationMinutes, travelMinutes, bufferMinutes, resolveRepeatRule(parsed), nudgeMode, parsed.scheduledDate ?? scheduledDate, resolveScheduledTime(parsed) ?? undefined, parsed.endTime ?? (scheduledEndTime || undefined), isRoutine, [], estimatedMinutes, items.filter(item => item.text.trim()).map((item, index) => ({ ...item, text: item.text.trim(), order: index })));
      if (accepted === false) { saveGuardRef.current = false; setSaving(false); }
      // Successful submission remains locked until the parent closes/reopens.
      // App's existing persistence queue/retry remains the durable save path.
    } catch {
      saveGuardRef.current = false; setSaving(false);
      Alert.alert('保存できませんでした', '入力内容は残っています。もう一度お試しください。');
    }
  };

  const addMemo = () => {
    const clean = newMemo.trim();
    if (!clean) return;
    setMemoItems((current) => [...current, { id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, text: clean, checked: false, order: current.length }]);
    setNewMemo('');
  };
  const moveMemo = (index: number, direction: -1 | 1) => setMemoItems((current) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= current.length) return current;
    const next = [...current];
    [next[index], next[nextIndex]] = [next[nextIndex]!, next[index]!];
    return next.map((item, itemIndex) => ({ ...item, order: itemIndex }));
  });

  const applySavedTemplate = (template: PremiumTaskTemplate) => {
    setTitle(template.title);
    setCategory(template.category);
    setPriority(template.priority);
    setRepeatRule(template.repeatRule); setRepeatManuallySelected(true);
    markExplicit('scheduledDate', 'scheduledTime', 'endTime', 'remindAt', 'remindDate');
    setRemind(Boolean(template.remindAt));
    setTime(template.remindAt ?? '09:00');
    setRemindDate(todayInputValue());
    setNudgeMode(template.nudgeMode);
    setNavigationEnabled(template.navigationEnabled);
    setPreparationMinutes(template.preparationMinutes ?? 30);
    setTravelMinutes(template.travelMinutes ?? 30);
    setBufferMinutes(template.bufferMinutes ?? 10);
    setTemplatePickerOpen(false);

  };

  const savedTemplateContent = !task && (hasPremiumAccess(planTier, 'saved_task_templates') ? <View style={styles.savedTemplatePicker}><Text style={[styles.templateGroupLabel, taskPrimaryText]}>マイひな型</Text>{savedTemplates.length === 0 ? <Text style={[styles.savedTemplateEmpty, taskSecondaryText]}>タスクの「•••」から設定ごと保存できます。</Text> : readOnlyPreview ? <View style={{ gap: 8 }}>{savedTemplates.map((template) => <Pressable key={template.id} style={[styles.savedTemplateChip, { width: '100%' }]} onPress={() => applySavedTemplate(template)}><Text numberOfLines={1} style={[styles.savedTemplateChipTitle, taskPrimaryText]}>{template.title}</Text><Text numberOfLines={2} style={[styles.savedTemplateChipCopy, taskSecondaryText]}>{summarizePremiumTaskTemplate(template)}</Text><Text style={[styles.savedTemplateChoose, { color: taskAccent }]}>{'選ぶ ›'}</Text></Pressable>)}</View> : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.savedTemplateChips}>{savedTemplates.map((template) => <Pressable key={template.id} style={styles.savedTemplateChip} onPress={() => applySavedTemplate(template)}><Text numberOfLines={1} style={[styles.savedTemplateChipTitle, taskPrimaryText]}>{template.title}</Text><Text numberOfLines={2} style={[styles.savedTemplateChipCopy, taskSecondaryText]}>{summarizePremiumTaskTemplate(template)}</Text><Text style={[styles.savedTemplateChoose, { color: taskAccent }]}>{'選ぶ ›'}</Text></Pressable>)}</ScrollView>}</View> : <Pressable style={styles.savedTemplateLocked} onPress={() => closeThenPresent(() => onPremium('templates'))}><View style={{ flex: 1 }}><Text style={[styles.savedTemplateLockedTitle, taskPrimaryText]}>マイひな型</Text><Text style={[styles.savedTemplateLockedCopy, taskSecondaryText]}>一度作った設定を、次からそのまま使う</Text></View><Text style={[styles.taskTemplateSavePremium, { color: taskAccent }]}>Premium機能</Text></Pressable>);

  const closeForm = () => {
    if (saveGuardRef.current || saving) return;
    setShowScheduledDatePicker(false);
    setShowScheduledTimePicker(false);
    setShowDeadlineDatePicker(false);
    setShowDeadlineTimePicker(false);
    setHasDeadline(false);
    setExpandedSetting(null);
    setTemplatePickerOpen(false);
    onClose();
  };

  const toggleScheduledDatePicker = () => {
    setShowScheduledTimePicker(false);
    setShowDeadlineDatePicker(false);
    setShowDeadlineTimePicker(false);
    setShowScheduledDatePicker((value) => !value);
  };

  const toggleScheduledTimePicker = () => {
    setShowScheduledDatePicker(false);
    setShowDeadlineDatePicker(false);
    setShowDeadlineTimePicker(false);
    setShowScheduledTimePicker((value) => !value);
  };

  const toggleDeadlineDatePicker = () => {
    setShowScheduledDatePicker(false);
    setShowScheduledTimePicker(false);
    setShowDeadlineTimePicker(false);
    setShowDeadlineDatePicker((value) => !value);
  };

  const toggleDeadlineTimePicker = () => {
    setShowScheduledDatePicker(false);
    setShowScheduledTimePicker(false);
    setShowDeadlineDatePicker(false);
    setShowDeadlineTimePicker((value) => !value);
  };

  if (readOnlyPreview && previewSection === 'savedTemplates') return <View style={[styles.premiumPreview, { backgroundColor: theme.colors.surface, padding: 14 }]} pointerEvents="none">{savedTemplateContent}</View>;

  const displayedDate = smartResult.scheduledDate ?? scheduledDate;
  const scheduledDateLabel = !displayedDate ? '指定なし' : displayedDate === todayInputValue() ? '今日' : displayedDate === todayInputValue(1) ? '明日' : `${Number(displayedDate.slice(5, 7))}月${Number(displayedDate.slice(8, 10))}日`;
  const displayedTime = resolveScheduledTime(smartResult), displayedEnd = smartResult.endTime ?? scheduledEndTime;
  const editorFields = (<>
{!cards.length && <>
          <View style={styles.voiceAddInputRow}>
            <TextInput ref={titleInputRef} onFocus={() => setTitleFocused(true)} onBlur={() => setTitleFocused(false)} multiline textAlignVertical="top" submitBehavior="submit" value={title} onChangeText={updateTitle} placeholder="例：資料をバッグに入れる" placeholderTextColor={theme.colors.secondaryText} style={[styles.modalInput, { flex: 1, minWidth: 0, height: undefined, minHeight: 64, maxHeight: 132, paddingVertical: 14, backgroundColor: usesDarkInputSurface ? theme.colors.secondarySurface : undefined, borderColor: usesDarkInputSurface ? theme.colors.border : undefined, color: theme.colors.primaryText }, usesDarkInputSurface && styles.darkInput, { borderColor: titleFocused ? (isChic && chicPalette ? chicPalette.accent : theme.colors.primaryAccent) : (isChic && chicPalette ? chicPalette.border : theme.colors.border) }]} selectionColor={isChic && chicPalette ? chicPalette.accent : theme.colors.primaryAccent} returnKeyType="done" onSubmitEditing={save} />
          </View></>}

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="音声入力" onPress={onOpenVoice ? requestVoice : () => titleInputRef.current?.focus()} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}><TaskInputIcon kind="voice" color={taskAccent} /><Text style={{ color: taskAccent }}>音声入力</Text></Pressable>
            {!task && <Pressable accessibilityRole="button" accessibilityLabel="ひな型" accessibilityState={{ expanded: templatePickerOpen }} onPress={() => setTemplatePickerOpen(value => !value)} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}><TaskInputIcon kind="template" color={taskAccent} /><Text style={{ color: taskAccent }}>ひな型</Text></Pressable>}
          </View>
          <View testID="task-memos-section" style={{ marginTop: 12, borderBottomWidth: 1, borderBottomColor: taskBorder, paddingBottom: 8 }}>
            <View style={{ minHeight: 44, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Text accessibilityRole="header" style={{ color: theme.colors.primaryText, fontSize: 15, fontWeight: '700' }}>チェックリスト・メモ</Text><Text style={{ color: theme.colors.secondaryText }}>{memoItems.length}件</Text></View>
            {<View style={{ gap: 8 }}>
              {memoItems.map((item, index) => <View key={item.id} style={{ gap: 4 }}>
                <TextInput editable={!saving&&!retryPending} accessibilityLabel="チェックリスト・メモの内容" value={item.text} multiline onChangeText={value => setMemoItems(current => current.map(entry => entry.id === item.id ? { ...entry, text: value } : entry))} style={[styles.modalInput, { minHeight: 44, color: theme.colors.primaryText, backgroundColor: usesDarkInputSurface ? theme.colors.secondarySurface : undefined, borderColor: usesDarkInputSurface ? theme.colors.border : undefined }, usesDarkInputSurface && styles.darkInput]} placeholder="項目の内容" placeholderTextColor={theme.colors.secondaryText} />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 }}>
                  <Pressable accessibilityRole="button" accessibilityLabel={item.text + 'を上へ'} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }} onPress={() => moveMemo(index, -1)}><Text style={{ color: taskAccent }}>↑</Text></Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={item.text + 'を下へ'} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }} onPress={() => moveMemo(index, 1)}><Text style={{ color: taskAccent }}>↓</Text></Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={item.text + 'を削除'} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }} onPress={() => setMemoItems(current => current.filter(entry => entry.id !== item.id))}><Text style={{ color: theme.colors.danger }}>削除</Text></Pressable>
                </View>
              </View>)}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TextInput editable={!saving&&!retryPending} value={newMemo} onChangeText={setNewMemo} onSubmitEditing={addMemo} placeholder="買うもの・持ち物・補足など" placeholderTextColor={theme.colors.secondaryText} style={[styles.modalInput, { flex: 1, minWidth: 0, minHeight: 44, color: theme.colors.primaryText, backgroundColor: usesDarkInputSurface ? theme.colors.secondarySurface : undefined, borderColor: usesDarkInputSurface ? theme.colors.border : undefined }, usesDarkInputSurface && styles.darkInput]} />
                <Pressable accessibilityRole="button" accessibilityLabel="チェックリスト・メモを追加する" style={[styles.taskTemplateSaveAction, { minHeight: 44, backgroundColor: taskTemplateSurface, borderColor: taskBorder }]} onPress={addMemo}><Text style={{ color: taskTemplateText }}>追加</Text></Pressable>
              </View>
            </View>}
          </View>
          {!task && templatePickerOpen && <View style={{ paddingVertical: 8 }}>{templates.map((item) => <Pressable key={item} onPress={() => { setTitle(item); setTemplatePickerOpen(false); }} style={{ minHeight: 42, paddingHorizontal: 8, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: taskBorder }}><Text style={{ color: theme.colors.primaryText, fontSize: 13 }}>{item}</Text></Pressable>)}</View>}
          {!task && templatePickerOpen && savedTemplateContent}
          {Boolean(smartResult.scheduledDate || smartResult.scheduledTime || smartResult.endTime || smartResult.remindAt || smartResult.repeatRule) && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}><Text style={[styles.fieldLabel, designMode === 'dark' && styles.fieldLabelDark]}>解析結果</Text>{smartResult.scheduledDate && <Pressable style={[styles.taskTemplateChip, { backgroundColor: taskTemplateSurface, borderColor: taskBorder }]} onPress={() => { markExplicit('scheduledDate'); setScheduledDate(''); setSmartResult((current) => ({ ...current, scheduledDate: undefined })); }}><Text style={[styles.taskTemplateText, { color: taskTemplateText }]}>日付 {smartResult.scheduledDate} ×</Text></Pressable>}{smartResult.scheduledTime && <Pressable style={[styles.taskTemplateChip, { backgroundColor: taskTemplateSurface, borderColor: taskBorder }]} onPress={() => { markExplicit('scheduledTime'); setScheduledTime(''); setSmartResult((current) => ({ ...current, scheduledTime: undefined })); }}><Text style={[styles.taskTemplateText, { color: taskTemplateText }]}>時刻 {smartResult.scheduledTime} ×</Text></Pressable>}{smartResult.endTime && <Pressable style={[styles.taskTemplateChip, { backgroundColor: taskTemplateSurface, borderColor: taskBorder }]} onPress={() => { markExplicit('endTime'); setScheduledEndTime(''); setSmartResult((current) => ({ ...current, endTime: undefined })); }}><Text style={[styles.taskTemplateText, { color: taskTemplateText }]}>終了 {smartResult.endTime} ×</Text></Pressable>}{smartResult.remindAt && <Pressable style={[styles.taskTemplateChip, { backgroundColor: taskTemplateSurface, borderColor: taskBorder }]} onPress={() => { markExplicit('remindAt', 'remindDate'); setRemind(false); }}><Text style={[styles.taskTemplateText, { color: taskTemplateText }]}>通知 {smartResult.remindDate} {smartResult.remindAt} ×</Text></Pressable>}{smartResult.repeatRule && <Pressable style={[styles.taskTemplateChip, { backgroundColor: taskTemplateSurface, borderColor: taskBorder }]} onPress={() => { setRepeatManuallySelected(true); setRepeatRule('none'); setSmartResult(current => ({ ...current, repeatRule: undefined })); }}><Text style={[styles.taskTemplateText, { color: taskTemplateText }]}>繰り返し {smartResult.repeatRule} ×</Text></Pressable>}</View>}
          {!cards.length && !task && !isRoutine && !readOnlyPreview && Boolean(sharing?.groups.length) && <><Text style={{ color: theme.colors.secondaryText, fontSize: 12 }}>登録先：自分だけ（非公開）</Text><Pressable accessibilityRole="button" accessibilityLabel="共有ToDoの登録に切り替える" onPress={requestSharedTodo} disabled={!sharing?.groups.some(group => sharing.snapshot && sharingGroupAccess(sharing.snapshot, group, true))} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: taskAccent, fontSize: 13 }}>共有ToDoを登録する（入力はコピーしません）</Text></Pressable></>}
          <Text accessibilityRole="header" style={{ color: theme.colors.primaryText, fontSize: 16, fontWeight: '800', marginTop: 20, marginBottom: 4 }}>いつやる？</Text>
          <TaskSettingRow id="date" label="日付" description={"やる日を決める。初期値は今日です。"} value={scheduledDateLabel} expanded={expandedSetting === 'date'} onPress={() => setExpandedSetting((value) => value === 'date' ? null : 'date')} primary={theme.colors.primaryText} secondary={theme.colors.secondaryText} accent={taskAccent} border={taskBorder} />
          {expandedSetting === 'date' && <View style={{ paddingVertical: 6 }}>{[{ label: '今日', value: todayInputValue() }, { label: '明日', value: todayInputValue(1) }].map((item) => <Pressable key={item.value} onPress={() => { markExplicit('scheduledDate'); setScheduledDate(item.value); setExpandedSetting(null); }} style={{ minHeight: 40, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: taskBorder, justifyContent: 'center' }}><Text style={{ color: scheduledDate === item.value ? taskAccent : theme.colors.primaryText, fontSize: 13, fontWeight: scheduledDate === item.value ? '800' : '500' }}>{item.label}</Text></Pressable>)}<Pressable onPress={toggleScheduledDatePicker} style={{ minHeight: 40, paddingHorizontal: 8, justifyContent: 'center' }}><Text style={{ color: theme.colors.primaryText, fontSize: 13 }}>日付を選ぶ ›</Text></Pressable>{showScheduledDatePicker && <DateTimePicker value={dateForReminder(scheduledDate, '12:00')} mode="date" minimumDate={new Date()} display={Platform.OS === 'ios' ? 'inline' : 'default'} themeVariant={usesDarkInputSurface ? 'dark' : undefined} textColor={theme.colors.primaryText} accentColor={theme.colors.primaryAccent} onChange={(event: DateTimePickerEvent, selected) => { if (Platform.OS !== 'ios') setShowScheduledDatePicker(false); if (event.type === 'set' && selected) { markExplicit('scheduledDate'); setScheduledDate(dateKey(selected)); setExpandedSetting(null); } }} />}</View>}
          <TaskSettingRow id="time" label="開始・終了時刻" description={"予定に合わせて始めたいときに。"} value={displayedTime ? displayedTime + (displayedEnd ? '–' + displayedEnd : '') : '指定なし'} expanded={expandedSetting === 'time'} onPress={() => setExpandedSetting((value) => value === 'time' ? null : 'time')} primary={theme.colors.primaryText} secondary={theme.colors.secondaryText} accent={taskAccent} border={taskBorder} />
            {expandedSetting === 'time' && <View style={{ paddingVertical: 6 }}><Pressable onPress={toggleScheduledTimePicker} style={{ minHeight: 40, paddingHorizontal: 8, justifyContent: 'center' }}><Text style={{ color: theme.colors.primaryText, fontSize: 13 }}>開始時刻 {scheduledTime || '指定なし'} ›</Text></Pressable><TextInput editable={!saving&&!retryPending} value={scheduledEndTime} onChangeText={value => { markExplicit('endTime'); setScheduledEndTime(value); }} placeholder="終了時間（任意）" placeholderTextColor={theme.colors.secondaryText} keyboardType="numbers-and-punctuation" style={[styles.modalInput, { marginTop: 4, minHeight: 40, backgroundColor: usesDarkInputSurface ? theme.colors.secondarySurface : undefined, borderColor: usesDarkInputSurface ? theme.colors.border : undefined, color: theme.colors.primaryText }, usesDarkInputSurface && styles.darkInput]} />{showScheduledTimePicker && <DateTimePicker value={dateForReminder(scheduledDate, scheduledTime || '09:00')} mode="time" display={Platform.OS === 'ios' ? 'spinner' : 'default'} themeVariant={usesDarkInputSurface ? 'dark' : undefined} textColor={theme.colors.primaryText} accentColor={theme.colors.primaryAccent} onChange={(event: DateTimePickerEvent, selected) => { if (Platform.OS !== 'ios') setShowScheduledTimePicker(false); if (event.type === 'set' && selected) { markExplicit('scheduledTime'); setScheduledTime(formatLiveTime(selected)); setShowScheduledTimePicker(false); } }} />}</View>}
          <TaskSettingRow id="estimate" label="かかる時間" description={"何分くらいかかるかの目安です。"} value={estimatedMinutes ? `${estimatedMinutes}分` : '指定なし'} expanded={expandedSetting === 'estimate'} onPress={() => setExpandedSetting((value) => value === 'estimate' ? null : 'estimate')} primary={theme.colors.primaryText} secondary={theme.colors.secondaryText} accent={taskAccent} border={taskBorder} />
            {expandedSetting === 'estimate' && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 8 }}>{[5, 15, 30, 45, 60, 90].map((minutes) => <Pressable key={minutes} onPress={() => setEstimatedMinutes(minutes)} style={{ minHeight: 34, paddingHorizontal: 10, justifyContent: 'center', borderRadius: 17, backgroundColor: estimatedMinutes === minutes ? taskAccent : taskTemplateSurface, borderWidth: 1, borderColor: estimatedMinutes === minutes ? taskAccent : taskBorder }}><Text style={{ color: estimatedMinutes === minutes ? taskOnAccent : theme.colors.primaryText, fontSize: 12, fontWeight: '700' }}>{minutes}分</Text></Pressable>)}{estimatedMinutes !== undefined && <Pressable onPress={() => setEstimatedMinutes(undefined)} style={{ minHeight: 34, paddingHorizontal: 10, justifyContent: 'center' }}><Text style={{ color: theme.colors.secondaryText, fontSize: 12 }}>解除</Text></Pressable>}</View>}
          <View testID="task-repeat-section" style={isRoutine ? { marginTop: 8, padding: 12, borderRadius: 12, backgroundColor: taskTemplateSurface, borderWidth: 1, borderColor: taskBorder } : undefined}>
          {isRoutine ? <View style={{ marginBottom: 6 }}><Text style={{ color: theme.colors.primaryText, fontSize: 15, lineHeight: 23, fontWeight: '700' }}>繰り返す間隔（必須）</Text><Text style={{ color: theme.colors.secondaryText, fontSize: 13, lineHeight: 20 }}>どの間隔で続けますか？</Text></View> : <TaskSettingRow id="repeat" label="繰り返し" description={isRoutine ? 'ルーティンを繰り返す間隔を選びます。' : '同じTODOを定期的に作るときに。'} value={routineRepeatMissing ? '選んでください' : repeatOptions.find((option) => option.id === effectiveRepeatRule)?.label || 'なし'} expanded={expandedSetting === 'repeat' || isRoutine} onPress={() => setExpandedSetting((value) => value === 'repeat' ? null : 'repeat')} primary={theme.colors.primaryText} secondary={theme.colors.secondaryText} accent={taskAccent} border={taskBorder} />}
          {routineRepeatMissing && <Text accessibilityLiveRegion="polite" style={{ color: taskAccent, fontSize: 14, lineHeight: 22, marginTop: 8 }}>毎日・平日・毎週・毎月から選ぶと登録できます。</Text>}
            {(isRoutine || expandedSetting === 'repeat') && <View style={{ paddingVertical: 4 }}>{repeatOptions.filter(option => !isRoutine || option.id !== 'none').map((option) => <Pressable accessibilityRole="radio" accessibilityLabel={option.label} accessibilityState={{ checked: effectiveRepeatRule === option.id }} key={option.id} onPress={() => { setRepeatRule(option.id); setRepeatManuallySelected(true); setExpandedSetting(null); }} style={{ minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' }}><Text style={{ color: effectiveRepeatRule === option.id ? taskAccent : theme.colors.primaryText, fontSize: 15, fontWeight: effectiveRepeatRule === option.id ? '800' : '500' }}>{option.label}</Text></Pressable>)}</View>}
          </View>
          <Text accessibilityRole="header" style={{ color: theme.colors.primaryText, fontSize: 16, fontWeight: '800', marginTop: 20, marginBottom: 4 }}>忘れずに・間に合わせる</Text>
          <TaskSettingRow id="reminder" label="通知する日時" description={"忘れないように知らせる。取り組む時刻とは別です。"} value={smartResult.remindAt ? (smartResult.remindDate ?? remindDate) + ' ' + smartResult.remindAt : remind ? remindDate + ' ' + time : 'なし'} expanded={expandedSetting === 'reminder'} onPress={() => setExpandedSetting((value) => value === 'reminder' ? null : 'reminder')} primary={theme.colors.primaryText} secondary={theme.colors.secondaryText} accent={taskAccent} border={taskBorder} />
            {expandedSetting === 'reminder' && <View style={{ paddingVertical: 6 }}><View style={{ minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: theme.colors.primaryText, fontSize: 13 }}>通知する</Text><Switch value={remind} onValueChange={value => { markExplicit('remindAt', 'remindDate'); setRemind(value); }} trackColor={{ true: taskAccent }} /></View>{remind && <><Text style={{ color: theme.colors.primaryText, fontSize: 14, marginTop: 8 }}>通知する日</Text><TextInput editable={!saving&&!retryPending} accessibilityLabel="通知する日" style={[styles.modalInput, { minHeight: 40, marginTop: 4 }, usesDarkInputSurface && styles.darkInput, { color: theme.colors.primaryText, backgroundColor: usesDarkInputSurface ? theme.colors.secondarySurface : undefined, borderColor: usesDarkInputSurface ? theme.colors.border : undefined }]} value={remindDate} onChangeText={value => { markExplicit('remindAt', 'remindDate'); setRemindDate(value); }} maxLength={10} keyboardType="numbers-and-punctuation" placeholder="日付 YYYY-MM-DD" placeholderTextColor={theme.colors.secondaryText} /><Text style={{ color: theme.colors.primaryText, fontSize: 14, marginTop: 8 }}>通知する時刻</Text><TextInput editable={!saving&&!retryPending} accessibilityLabel="通知する時刻" style={[styles.modalInput, { minHeight: 44, fontSize: 16, marginTop: 6 }, usesDarkInputSurface && styles.darkInput, { color: theme.colors.primaryText, backgroundColor: usesDarkInputSurface ? theme.colors.secondarySurface : undefined, borderColor: usesDarkInputSurface ? theme.colors.border : undefined }]} value={time} onChangeText={value => { markExplicit('remindAt', 'remindDate'); setTime(value); }} maxLength={5} keyboardType="numbers-and-punctuation" placeholder="時刻 HH:MM" placeholderTextColor={theme.colors.secondaryText} />{[{ id: 'once', label: '1回', copy: '通常' }, { id: 'repeat', label: '2回', copy: 'Premium' }, { id: 'strong', label: '3回', copy: 'Premium' }].map((item) => { const locked = item.id !== 'once' && !hasPremiumAccess(planTier, item.id === 'repeat' ? 'repeat_nudge' : 'strong_nudge'); return <Pressable key={item.id} onPress={() => locked ? closeThenPresent(() => onPremium('nudge')) : setNudgeMode(item.id as NudgeMode)} style={{ minHeight: 38, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 }}><Text style={{ color: nudgeMode === item.id ? taskAccent : theme.colors.primaryText, fontSize: 13 }}>{item.label}{locked ? ' 🔒' : ''} <Text style={{ color: theme.colors.secondaryText, fontSize: 12 }}>{item.copy}</Text></Text></Pressable>; })}</>}</View>}
          <TaskSettingRow id="deadline" label="終わらせる期限" description={"この日時までに終わらせたいときに。"} value={hasDeadline ? deadlineDate.slice(5).replace('-', '/') + ' ' + deadlineTime : 'なし'} expanded={expandedSetting === 'deadline'} onPress={() => setExpandedSetting((value) => value === 'deadline' ? null : 'deadline')} primary={theme.colors.primaryText} secondary={theme.colors.secondaryText} accent={taskAccent} border={taskBorder} />
            {expandedSetting === 'deadline' && <View style={{ paddingVertical: 6 }}><View style={{ minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: theme.colors.primaryText, fontSize: 13 }}>期限を設定</Text><Switch value={hasDeadline} onValueChange={setHasDeadline} trackColor={{ true: taskAccent }} /></View>{hasDeadline && <><Pressable onPress={toggleDeadlineDatePicker} style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 8 }}><Text style={{ color: theme.colors.primaryText, fontSize: 13 }}>期限日 {deadlineDate} ›</Text></Pressable>{showDeadlineDatePicker && <DateTimePicker value={dateForReminder(deadlineDate, deadlineTime)} mode="date" minimumDate={new Date()} display={Platform.OS === 'ios' ? 'inline' : 'default'} themeVariant={usesDarkInputSurface ? 'dark' : undefined} textColor={theme.colors.primaryText} accentColor={theme.colors.primaryAccent} onChange={(event: DateTimePickerEvent, selected) => { if (Platform.OS !== 'ios') setShowDeadlineDatePicker(false); if (event.type === 'set' && selected) setDeadlineDate(dateKey(selected)); }} />}<Pressable onPress={toggleDeadlineTimePicker} style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 8 }}><Text style={{ color: theme.colors.primaryText, fontSize: 13 }}>期限の時刻 {deadlineTime} ›</Text></Pressable>{showDeadlineTimePicker && <DateTimePicker value={dateForReminder(deadlineDate, deadlineTime)} mode="time" display={Platform.OS === 'ios' ? 'spinner' : 'default'} themeVariant={usesDarkInputSurface ? 'dark' : undefined} textColor={theme.colors.primaryText} accentColor={theme.colors.primaryAccent} onChange={(event: DateTimePickerEvent, selected) => { if (Platform.OS !== 'ios') setShowDeadlineTimePicker(false); if (event.type === 'set' && selected) setDeadlineTime(String(selected.getHours()).padStart(2, '0') + ':' + String(selected.getMinutes()).padStart(2, '0')); }} />}<View style={{ minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: theme.colors.primaryText, fontSize: 13 }}>期限前に通知</Text><Switch value={deadlineNotify} onValueChange={setDeadlineNotify} trackColor={{ true: taskAccent }} /></View>{deadlineNotify && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 4 }}>{[0, 10, 30, 60, 1440].map((minutes) => <Pressable key={minutes} onPress={() => setDeadlineNotifyBefore(minutes)} style={{ paddingHorizontal: 9, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: deadlineNotifyBefore === minutes ? taskAccent : taskBorder }}><Text style={{ color: deadlineNotifyBefore === minutes ? taskAccent : theme.colors.secondaryText, fontSize: 12 }}>{minutes === 0 ? '時刻通り' : minutes === 1440 ? '1日前' : minutes >= 60 ? minutes / 60 + '時間前' : minutes + '分前'}</Text></Pressable>)}</View>}</>}</View>}
          {expandedSetting === 'deadline' && <View style={{ paddingLeft: 8 }}>
          <TaskSettingRow id="navigation" label="間に合うナビ" description={"期限から準備・移動の時間を逆算します。"} value={navigationEnabled ? 'ON' : 'OFF'} expanded={navigationOpen} onPress={() => setNavigationOpen(value => !value)} primary={theme.colors.primaryText} secondary={theme.colors.secondaryText} accent={taskAccent} border={taskBorder} />
            {navigationOpen && <View style={{ paddingVertical: 6 }}><View style={{ minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: theme.colors.primaryText, fontSize: 13 }}>間に合うナビ</Text><Switch value={navigationEnabled} onValueChange={(value) => { setNavigationEnabled(value); if (value) setHasDeadline(true); }} trackColor={{ true: taskAccent }} /></View>{navigationEnabled && <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 6 }}><CompactNumberSetting label="準備" value={preparationMinutes} onChange={setPreparationMinutes} isDark={usesDarkInputSurface} /><CompactNumberSetting label="移動" value={travelMinutes} onChange={setTravelMinutes} isDark={usesDarkInputSurface} /><CompactNumberSetting label="余裕" value={bufferMinutes} onChange={setBufferMinutes} isDark={usesDarkInputSurface} /></View>}</View>}
          </View>}
          <Text accessibilityRole="header" style={{ color: theme.colors.primaryText, fontSize: 16, fontWeight: '800', marginTop: 20, marginBottom: 4 }}>分類する</Text>
          <TaskSettingRow id="category" label="ジャンル" description={"仕事・家事などに分類したいときに。"} value={category} expanded={expandedSetting === 'category'} onPress={() => setExpandedSetting((value) => value === 'category' ? null : 'category')} primary={theme.colors.primaryText} secondary={theme.colors.secondaryText} accent={taskAccent} border={taskBorder} />
            {expandedSetting === 'category' && <View style={{ paddingVertical: 4 }}>{categories.map((item) => <Pressable key={item} onPress={() => { setCategory(item); setExpandedSetting(null); }} style={{ minHeight: 38, paddingHorizontal: 8, justifyContent: 'center' }}><Text style={{ color: category === item ? taskAccent : theme.colors.primaryText, fontSize: 13, fontWeight: category === item ? '800' : '500' }}>{item}</Text></Pressable>)}</View>}
          <View testID="task-setting-priority" style={{ paddingVertical: 12 }}><Text style={{ color: theme.colors.primaryText, fontSize: 15, fontWeight: '700' }}>優先度</Text><View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>{priorities.map(item => <Pressable key={item} accessibilityRole="radio" accessibilityLabel={`優先度：${item}`} accessibilityState={{ checked: priority === item }} onPress={() => setPriority(item)} style={{ minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, borderRadius: theme.radius.button, backgroundColor: priority === item ? taskAccent : taskTemplateSurface }}><Text style={{ color: priority === item ? taskOnAccent : theme.colors.primaryText }}>{item}</Text></Pressable>)}</View></View>

  </>);
  const visibleCards=currentCards();
  const cardPreviewEntries=retryPending&&lastBatchAttempt.current?lastBatchAttempt.current:prepareTaskRegistration(visibleCards,new Date(),dateKey).entries;
  const registrationCount=visibleCards.filter(card=>card.draft.title.trim()).length;
  const modalContent = (
      <KeyboardAvoidingView style={readOnlyPreview ? { width: '100%' } : styles.keyboardView} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={8}>
      <Pressable style={[styles.modalBackdrop, readOnlyPreview && { flex: 0, backgroundColor: 'transparent', padding: 0 }]} onPress={closeForm}>
        <Pressable style={[styles.modalSheet, { backgroundColor: theme.colors.screenBackground, borderRadius: theme.radius.modal }, photoGlass?.surfaces.modal, readOnlyPreview && { maxHeight: undefined, borderRadius: 14 }]} onPress={(event) => event.stopPropagation()}>
          <View style={{ position: 'relative', flexShrink: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}><Text accessibilityRole="header" style={[styles.modalTitle, taskPrimaryText]}>{task ? '編集' : '新規登録'}</Text><Pressable accessibilityRole="button" accessibilityLabel="登録画面を閉じる" onPress={closeForm} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: taskAccent, fontSize: 26 }}>×</Text></Pressable></View>
          <ScrollView ref={scrollRef} style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[styles.modalScroll, isDark && styles.taskModalScrollDark]}>
          <View style={styles.modalHandle} />
          <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 8, marginVertical: 8 }}>{[{ label: 'ToDo', routine: false }, { label: 'ルーティン', routine: true }].map(item => <Pressable key={item.label} accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{ selected: isRoutine === item.routine, disabled: saving || retryPending }} disabled={saving||retryPending} onPress={() => { changeKind(item.routine); }} style={{ flex: 1, minHeight: 44, padding: 10, borderRadius: theme.radius.button, alignItems: 'center', justifyContent: 'center', backgroundColor: isRoutine === item.routine ? taskAccent : taskTemplateSurface }}><Text style={{ color: isRoutine === item.routine ? taskOnAccent : theme.colors.primaryText, fontWeight: '700' }}>{item.label}</Text></Pressable>)}</View>
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:8}}>
          <Text accessibilityRole="header" style={{ color: theme.colors.primaryText, fontSize: 16, fontWeight: '800', marginTop: 20, marginBottom: 4 }}>何をする？</Text>
            {!task && !isRoutine && !readOnlyPreview && onSaveBatch && <Pressable accessibilityRole="button" accessibilityLabel="ToDoを追加" disabled={saving||retryPending} onPress={addCard} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:taskAccent,fontWeight:'700'}}>＋ ToDoを追加</Text></Pressable>}
          </View>
          {cards.length ? <View style={{gap:12}}>{visibleCards.map((card,index)=><View key={card.id} testID={'task-card-'+card.id} style={{padding:12,borderWidth:1,borderColor:cardErrors[card.id]?theme.colors.danger:taskBorder,borderRadius:theme.radius.button}}>
            <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Text style={taskSecondaryText}>{index+1}件目</Text>{cards.length>1&&<Pressable accessibilityRole="button" accessibilityLabel={(index+1)+'件目のToDoを削除'} disabled={saving||retryPending} onPress={()=>removeCard(card.id)} style={{minHeight:44,justifyContent:'center',paddingHorizontal:8}}><Text style={{color:theme.colors.danger}}>削除</Text></Pressable>}</View>
            <TextInput accessibilityLabel={'ToDo名 '+(index+1)} multiline editable={!saving&&!retryPending} value={card.draft.title} placeholder="例：資料をバッグに入れる" placeholderTextColor={theme.colors.secondaryText} onChangeText={value=>{if(card.id===activeCard.current)setTitle(value);else setCards(current=>current.map(item=>item.id===card.id?{...item,draft:{...item.draft,title:value}}:item));}} style={[styles.modalInput,{minHeight:52,color:theme.colors.primaryText}]}/>
            <Pressable accessibilityRole="button" accessibilityLabel={(index+1)+'件目の日付'} disabled={saving} onPress={()=>{activateCard(card.id);setExpandedSetting('date');}} style={{minHeight:44,justifyContent:'center'}}><Text style={taskPrimaryText}>日付　{cardPreviewEntries.find(entry=>entry.id===card.id)?.values.scheduledDate || card.draft.scheduledDate || '指定なし'}</Text></Pressable>
            {cardErrors[card.id]&&<Text accessibilityLiveRegion="polite" style={{color:theme.colors.danger}}>{cardErrors[card.id]}</Text>}
            <Pressable accessibilityRole="button" accessibilityLabel={(index+1)+'件目の詳細設定'} accessibilityState={{expanded:card.id===activeCard.current&&batchDetailsOpen}} disabled={saving} onPress={()=>activateCard(card.id,card.id!==activeCard.current||!batchDetailsOpen)} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:taskAccent}}>詳細設定 {card.id===activeCard.current&&batchDetailsOpen?'⌃':'›'}</Text></Pressable>
            {card.id===activeCard.current&&batchDetailsOpen&&<View pointerEvents={retryPending?'none':'auto'}>{editorFields}</View>}
          </View>)}
          <Pressable accessibilityRole="button" accessibilityLabel="さらにToDoを追加" disabled={saving||retryPending} onPress={addCard} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:taskAccent}}>＋ ToDoを追加</Text></Pressable>
          </View>:editorFields}
          </ScrollView>
          <SafeAreaView testID="task-fixed-footer" style={[{ backgroundColor: theme.colors.screenBackground, borderTopWidth: 1, borderTopColor: taskBorder }, photoGlass?.surfaces.modal]}>
            {retryPending&&<Text accessibilityLiveRegion="polite" style={{color:theme.colors.danger,fontSize:12,paddingVertical:8}}>保存状態が未確認のため入力を保護しています。「登録する」で再試行してください。閉じても保存待ちの項目は削除しません。</Text>}
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: routineRepeatMissing || saving, busy: saving }} disabled={routineRepeatMissing || saving} style={[styles.primaryButton, { minHeight: 48, backgroundColor: taskAccent, borderRadius: theme.radius.button, opacity: routineRepeatMissing || saving ? 0.45 : 1 }]} onPress={save}><Text style={[styles.primaryButtonText, { color: taskOnAccent }]}>{saving ? '保存中…' : task ? '変更を保存' : isRoutine ? 'ルーティンを登録する' : cards.length && registrationCount>1 ? registrationCount+'件のToDoを登録する' : 'ToDoを登録する'}</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={closeForm} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={styles.cancelText}>キャンセル</Text></Pressable>
          </SafeAreaView>
          {guideOverlay ? <View pointerEvents="box-none" style={{ position: 'absolute', left: 12, right: 12, bottom: 12 }}>{guideOverlay}</View> : null}
          </View>
        </Pressable>
      </Pressable>
      </KeyboardAvoidingView>
  );
  return readOnlyPreview ? <View style={{ width: '100%' }} pointerEvents={guideOverlay ? 'box-none' : 'none'}>{modalContent}</View> : <Modal visible={visible && !closingForShared && !auxiliarySuspended} transparent animationType="slide" onDismiss={() => { finishSharedDismiss(); finishAuxiliaryDismiss(); onEditorDismissed?.(); }} onRequestClose={closeForm}>{modalContent}</Modal>;
}
