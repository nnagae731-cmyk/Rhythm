import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, InteractionManager, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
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
function TaskSettingRow({ id, label, description, value, expanded, onPress, primary, secondary, accent, border }: { id: string; label: string; description: string; value: string; expanded: boolean; onPress: () => void; primary: string; secondary: string; accent: string; border: string }) {
  return <Pressable testID={`task-setting-${id}`} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded }} onPress={onPress} style={{ minHeight: 64, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: border, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 6 }}>
    <View style={{ flex: 1, minWidth: 150 }}><Text style={{ color: primary, fontSize: 15, lineHeight: 23, fontWeight: '700' }}>{label}</Text><Text style={{ color: secondary, fontSize: 13, lineHeight: 20, marginTop: 2 }}>{description}</Text></View>
    <Text style={{ color: accent, fontSize: 15, lineHeight: 23, flexShrink: 1 }}>{value} {expanded ? '⌃' : '›'}</Text>
  </Pressable>;
}

export function TaskModal({ visible, task, templates, savedTemplates, designMode, chicPalette, planTier, onPremium, onClose, onOpenBulkAdd, onOpenVoice, onSave, initialDraft, readOnlyPreview = false, previewSection, guideOverlay, styles: baseStyles, helpers, components }: { task?: Task; visible: boolean; templates: string[]; savedTemplates: PremiumTaskTemplate[]; designMode: DesignMode; chicPalette?: ChicThemePalette; planTier: PlanTier; onPremium: (featureId?: PremiumGuideFeatureId) => void; onClose: () => void; onOpenBulkAdd?: () => void; onOpenVoice?: () => void; onSave: (title: string, category: Category, priority: Priority, remindDate?: string, remindAt?: string, deadlineDate?: string, deadlineTime?: string, deadlineNotifyBefore?: number, navigationEnabled?: boolean, preparationMinutes?: number, travelMinutes?: number, bufferMinutes?: number, repeatRule?: RepeatRule, nudgeMode?: NudgeMode, scheduledDate?: string, scheduledTime?: string, endAt?: string, isRoutine?: boolean, subtasks?: Subtask[], estimatedMinutes?: number, listItems?: TaskListItem[]) => void; initialDraft?: { title?: string; scheduledDate?: string; scheduledTime?: string; repeatRule?: RepeatRule; priority?: Priority; isRoutine?: boolean }; readOnlyPreview?: boolean; previewSection?: 'savedTemplates'; guideOverlay?: React.ReactNode; styles: any; helpers: any; components: any }) {
  const sharing = useSharedUI();
  const [closingForShared, setClosingForShared] = useState(false);
  const pendingShared = useRef<(() => void) | undefined>(undefined);
  useEffect(() => { if (visible) { setClosingForShared(false); pendingShared.current = undefined; } }, [visible]);
  const finishSharedDismiss = () => { const action = pendingShared.current; pendingShared.current = undefined; if (action) { onClose(); action(); } };
  const requestSharedTodo = () => {
    if (!sharing || pendingShared.current || !sharing.groups.some(group => sharing.snapshot && sharingGroupAccess(sharing.snapshot, group, true))) return;
    // Keep this component mounted until its own native onDismiss fires. Never
    // copy the personal draft into the shared editor or stack native modals.
    pendingShared.current = () => sharing.openCreate('todo'); setClosingForShared(true);
    if (Platform.OS !== 'ios') InteractionManager.runAfterInteractions(finishSharedDismiss);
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
    closeForm();
    if (!action) return;
    // Do not present Voice / Bulk Add while this native Modal is still dismissing.
    InteractionManager.runAfterInteractions(() => {
      requestAnimationFrame(() => requestAnimationFrame(action));
    });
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
  const scheduledDateLabel = scheduledDate ? String(Number(scheduledDate.slice(5, 7))) + '月' + String(Number(scheduledDate.slice(8, 10))) + '日' : '今日';
  const [scheduledTime, setScheduledTime] = useState('');
  const [scheduledEndTime, setScheduledEndTime] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState<number>();
  const [isRoutine, setIsRoutine] = useState(false);
  const [showScheduledDatePicker, setShowScheduledDatePicker] = useState(false);
  const [showScheduledTimePicker, setShowScheduledTimePicker] = useState(false);
  const [smartResult, setSmartResult] = useState<SmartTaskParseResult>({ title: '', matched: [] });
  const [memoItems, setMemoItems] = useState<TaskListItem[]>([]);
  const [memosOpen, setMemosOpen] = useState(false);
  const [newMemo, setNewMemo] = useState('');
  const [expandedSetting, setExpandedSetting] = useState<null | 'date' | 'category' | 'priority' | 'time' | 'estimate' | 'repeat' | 'deadline' | 'reminder' | 'navigation'>(null);
  const effectiveRepeatRule = repeatManuallySelected ? repeatRule : smartResult.repeatRule ?? repeatRule;
  const routineRepeatMissing = isRoutine && effectiveRepeatRule === 'none';
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(Boolean(task));
  const titleInputRef = useRef<TextInput>(null);
  const [titleFocused, setTitleFocused] = useState(false);
  const saveGuardRef = useRef(false);

  useEffect(() => {
    if (!visible) return;
    saveGuardRef.current = false;
    setDetailsOpen(Boolean(task));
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
    setMemosOpen(existingMemos.length > 0);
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
    const timer = setTimeout(() => setSmartResult(parseSmartTaskInput(title, new Date(), dateKey)), 120);
    return () => clearTimeout(timer);
  }, [dateKey, title, visible]);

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
    if (saveGuardRef.current) return;
    const clean = title.trim();
    if (!clean) {
      Alert.alert('タスクを入力してください');
      return;
    }
    // Parse once on submit so quick templates and pasted text are always
    // reflected, while the input path itself remains debounced.
    const parsed = parseSmartTaskInput(title, new Date(), dateKey);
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
    saveGuardRef.current = true;
    const parsedReminder = parsed.remindAt ? true : remind;
    onSave(parsed.title || clean, category, priority, parsedReminder ? parsed.remindDate ?? remindDate : undefined, parsedReminder ? parsed.remindAt ?? time : undefined, hasDeadline ? deadlineDate : undefined, hasDeadline ? deadlineTime : undefined, hasDeadline && deadlineNotify ? deadlineNotifyBefore : undefined, hasDeadline && navigationEnabled, preparationMinutes, travelMinutes, bufferMinutes, resolveRepeatRule(parsed), nudgeMode, parsed.scheduledDate ?? scheduledDate, resolvedScheduledTime ?? undefined, parsed.endTime ?? (scheduledEndTime || undefined), isRoutine, [], estimatedMinutes, memoItems.filter((item) => item.text.trim()).map((item, index) => ({ ...item, text: item.text.trim(), order: index })));
    requestAnimationFrame(() => { saveGuardRef.current = false; });
  };

  const saveTask = (parsed: SmartTaskParseResult) => {
    const clean = title.trim();
    const resolvedScheduledTime = resolveScheduledTime(parsed);
    onSave(parsed.title || clean, category, priority, parsed.remindAt ? parsed.remindDate ?? remindDate : remind ? remindDate : undefined, parsed.remindAt ? parsed.remindAt : remind ? time : undefined, hasDeadline ? deadlineDate : undefined, hasDeadline ? deadlineTime : undefined, hasDeadline && deadlineNotify ? deadlineNotifyBefore : undefined, hasDeadline && navigationEnabled, preparationMinutes, travelMinutes, bufferMinutes, resolveRepeatRule(parsed), nudgeMode, parsed.scheduledDate ?? scheduledDate, resolvedScheduledTime ?? undefined, parsed.endTime ?? (scheduledEndTime || undefined), isRoutine, [], estimatedMinutes, memoItems.filter((item) => item.text.trim()).map((item, index) => ({ ...item, text: item.text.trim(), order: index })));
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
    setRepeatRule(template.repeatRule);
    setRemind(Boolean(template.remindAt));
    setTime(template.remindAt ?? '09:00');
    setRemindDate(todayInputValue());
    setNudgeMode(template.nudgeMode);
    setNavigationEnabled(template.navigationEnabled);
    setPreparationMinutes(template.preparationMinutes ?? 30);
    setTravelMinutes(template.travelMinutes ?? 30);
    setBufferMinutes(template.bufferMinutes ?? 10);
    setScheduledDate(todayInputValue());
    setScheduledTime('');
    setIsRoutine(false);
    setHasDeadline(false);
    setDeadlineDate(todayInputValue());
    setDeadlineTime('23:59');
    setDeadlineNotify(false);
  };

  const savedTemplateContent = !task && (hasPremiumAccess(planTier, 'saved_task_templates') ? <View style={styles.savedTemplatePicker}><Text style={[styles.templateGroupLabel, taskPrimaryText]}>マイひな型</Text>{savedTemplates.length === 0 ? <Text style={[styles.savedTemplateEmpty, taskSecondaryText]}>タスクの「•••」から設定ごと保存できます。</Text> : readOnlyPreview ? <View style={{ gap: 8 }}>{savedTemplates.map((template) => <Pressable key={template.id} style={[styles.savedTemplateChip, { width: '100%' }]} onPress={() => applySavedTemplate(template)}><Text numberOfLines={1} style={[styles.savedTemplateChipTitle, taskPrimaryText]}>{template.title}</Text><Text numberOfLines={2} style={[styles.savedTemplateChipCopy, taskSecondaryText]}>{summarizePremiumTaskTemplate(template)}</Text><Text style={[styles.savedTemplateChoose, { color: taskAccent }]}>{'選ぶ ›'}</Text></Pressable>)}</View> : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.savedTemplateChips}>{savedTemplates.map((template) => <Pressable key={template.id} style={styles.savedTemplateChip} onPress={() => applySavedTemplate(template)}><Text numberOfLines={1} style={[styles.savedTemplateChipTitle, taskPrimaryText]}>{template.title}</Text><Text numberOfLines={2} style={[styles.savedTemplateChipCopy, taskSecondaryText]}>{summarizePremiumTaskTemplate(template)}</Text><Text style={[styles.savedTemplateChoose, { color: taskAccent }]}>{'選ぶ ›'}</Text></Pressable>)}</ScrollView>}</View> : <Pressable style={styles.savedTemplateLocked} onPress={() => closeThenPresent(() => onPremium('templates'))}><View style={{ flex: 1 }}><Text style={[styles.savedTemplateLockedTitle, taskPrimaryText]}>マイひな型</Text><Text style={[styles.savedTemplateLockedCopy, taskSecondaryText]}>一度作った設定を、次からそのまま使う</Text></View><Text style={[styles.taskTemplateSavePremium, { color: taskAccent }]}>Premium機能</Text></Pressable>);

  const closeForm = () => {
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

  const modalContent = (
      <KeyboardAvoidingView style={readOnlyPreview ? { width: '100%' } : styles.keyboardView} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={8}>
      <Pressable style={[styles.modalBackdrop, readOnlyPreview && { flex: 0, backgroundColor: 'transparent', padding: 0 }]} onPress={closeForm}>
        <Pressable style={[styles.modalSheet, { backgroundColor: theme.colors.screenBackground, borderRadius: theme.radius.modal }, readOnlyPreview && { maxHeight: undefined, borderRadius: 14 }]} onPress={(event) => event.stopPropagation()}>
          <View style={{ position: 'relative' }}>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[styles.modalScroll, isDark && styles.taskModalScrollDark]}>
          <View style={styles.modalHandle} />
          <Text style={[styles.modalTitle, taskPrimaryText, designMode === 'dark' && styles.modalTitleDark]}>{task ? 'タスクを編集' : '新しいタスク'}</Text>
          {!task && !isRoutine && !readOnlyPreview && Boolean(sharing?.groups.length) && <><Text style={{ color: theme.colors.secondaryText, fontSize: 12 }}>登録先：自分だけ（非公開）</Text><Pressable accessibilityRole="button" accessibilityLabel="共有ToDoの登録に切り替える" onPress={requestSharedTodo} disabled={!sharing?.groups.some(group => sharing.snapshot && sharingGroupAccess(sharing.snapshot, group, true))} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: taskAccent, fontSize: 13 }}>共有ToDoを登録する（入力はコピーしません）</Text></Pressable></>}
          <Text style={{ color: theme.colors.secondaryText, fontSize: 14, lineHeight: 22, marginBottom: 12 }}>やることだけで登録できます。ほかの設定は必要なときだけ。</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}><Text style={[styles.fieldLabel, taskPrimaryText, designMode === 'dark' && styles.fieldLabelDark]}>やること・ToDoメモ</Text><Text style={{ color: taskAccent, fontSize: 12, fontWeight: '500' }}>必須</Text></View>
          <View style={styles.voiceAddInputRow}>
            <TextInput ref={titleInputRef} onFocus={() => setTitleFocused(true)} onBlur={() => setTitleFocused(false)} multiline textAlignVertical="top" submitBehavior="submit" value={title} onChangeText={updateTitle} placeholder="例：資料をバッグに入れる" placeholderTextColor={theme.colors.secondaryText} style={[styles.modalInput, { flex: 1, minWidth: 0, height: undefined, minHeight: 64, maxHeight: 132, paddingVertical: 14, backgroundColor: usesDarkInputSurface ? theme.colors.secondarySurface : undefined, borderColor: usesDarkInputSurface ? theme.colors.border : undefined, color: theme.colors.primaryText }, usesDarkInputSurface && styles.darkInput, { borderColor: titleFocused ? (isChic && chicPalette ? chicPalette.accent : theme.colors.primaryAccent) : (isChic && chicPalette ? chicPalette.border : theme.colors.border) }]} selectionColor={isChic && chicPalette ? chicPalette.accent : theme.colors.primaryAccent} returnKeyType="done" onSubmitEditing={save} />
            <Pressable accessibilityRole="button" accessibilityLabel="音声入力" style={[styles.voiceAddMicButton, usesDarkInputSurface && styles.voiceAddMicButtonDark]} onPress={onOpenVoice ? () => closeThenPresent(onOpenVoice) : () => titleInputRef.current?.focus()}><Text style={styles.voiceAddMicText}>⌕</Text></Pressable>
          </View>
          <Pressable accessibilityRole="button" onPress={onOpenVoice ? () => closeThenPresent(onOpenVoice) : () => titleInputRef.current?.focus()}><Text style={[styles.voiceAddHint, taskSecondaryText, isDark && styles.darkMutedText]}>音声で入力する　日時・通知・繰り返しを解析します</Text></Pressable>
          <View testID="task-memos-section" style={{ marginTop: 12, borderBottomWidth: 1, borderBottomColor: taskBorder, paddingBottom: 8 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="関連メモ" accessibilityState={{ expanded: memosOpen }} onPress={() => setMemosOpen(value => !value)} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <Text style={{ flexShrink: 1, color: theme.colors.primaryText, fontSize: 16, fontWeight: '700' }}>関連メモ</Text>
              <Text style={{ flexShrink: 0, color: taskAccent, fontSize: 14 }}>{memoItems.length ? memoItems.length + '件' : '＋ 追加'} {memosOpen ? '⌃' : '⌄'}</Text>
            </Pressable>
            {memosOpen && <View style={{ gap: 8 }}>
              {memoItems.map((item, index) => <View key={item.id} style={{ gap: 4 }}>
                <TextInput accessibilityLabel="関連メモの内容" value={item.text} multiline onChangeText={value => setMemoItems(current => current.map(entry => entry.id === item.id ? { ...entry, text: value } : entry))} style={[styles.modalInput, { minHeight: 44, color: theme.colors.primaryText, backgroundColor: usesDarkInputSurface ? theme.colors.secondarySurface : undefined, borderColor: usesDarkInputSurface ? theme.colors.border : undefined }, usesDarkInputSurface && styles.darkInput]} placeholder="関連メモ" placeholderTextColor={theme.colors.secondaryText} />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 }}>
                  <Pressable accessibilityRole="button" accessibilityLabel={item.text + 'を上へ'} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }} onPress={() => moveMemo(index, -1)}><Text style={{ color: taskAccent }}>↑</Text></Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={item.text + 'を下へ'} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }} onPress={() => moveMemo(index, 1)}><Text style={{ color: taskAccent }}>↓</Text></Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={item.text + 'を削除'} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }} onPress={() => setMemoItems(current => current.filter(entry => entry.id !== item.id))}><Text style={{ color: theme.colors.danger }}>削除</Text></Pressable>
                </View>
              </View>)}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TextInput value={newMemo} onChangeText={setNewMemo} onSubmitEditing={addMemo} placeholder="メモを追加" placeholderTextColor={theme.colors.secondaryText} style={[styles.modalInput, { flex: 1, minWidth: 0, minHeight: 44, color: theme.colors.primaryText, backgroundColor: usesDarkInputSurface ? theme.colors.secondarySurface : undefined, borderColor: usesDarkInputSurface ? theme.colors.border : undefined }, usesDarkInputSurface && styles.darkInput]} />
                <Pressable accessibilityRole="button" accessibilityLabel="関連メモを追加する" style={[styles.taskTemplateSaveAction, { minHeight: 44, backgroundColor: taskTemplateSurface, borderColor: taskBorder }]} onPress={addMemo}><Text style={{ color: taskTemplateText }}>追加</Text></Pressable>
              </View>
            </View>}
          </View>
          {!task && onOpenBulkAdd && <Pressable accessibilityRole="button" onPress={() => closeThenPresent(onOpenBulkAdd)} style={{ minHeight: 42, borderBottomWidth: 1, borderBottomColor: taskBorder, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: theme.colors.primaryText, fontSize: 13, fontWeight: '800' }}>複数まとめて追加</Text><Text style={{ color: taskAccent, fontSize: 18 }}>›</Text></Pressable>}
          {!task && templates.length > 0 && <Pressable accessibilityRole="button" onPress={() => setTemplatePickerOpen((value) => !value)} style={{ minHeight: 44, borderBottomWidth: 1, borderBottomColor: taskBorder, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: theme.colors.primaryText, fontSize: 13, fontWeight: '800' }}>ひな型から選ぶ</Text><Text style={{ color: taskAccent, fontSize: 18 }}>{templatePickerOpen ? '⌃' : '›'}</Text></Pressable>}
          {!task && templatePickerOpen && <View style={{ paddingVertical: 8 }}>{templates.map((item) => <Pressable key={item} onPress={() => { setTitle(item); setTemplatePickerOpen(false); }} style={{ minHeight: 42, paddingHorizontal: 8, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: taskBorder }}><Text style={{ color: theme.colors.primaryText, fontSize: 13 }}>{item}</Text></Pressable>)}</View>}
          {!task && templatePickerOpen && savedTemplateContent}
          {smartResult.matched.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}><Text style={[styles.fieldLabel, designMode === 'dark' && styles.fieldLabelDark]}>解析結果</Text>{smartResult.scheduledDate && <Pressable style={[styles.taskTemplateChip, { backgroundColor: taskTemplateSurface, borderColor: taskBorder }]} onPress={() => { setScheduledDate(''); setSmartResult((current) => ({ ...current, scheduledDate: undefined })); }}><Text style={[styles.taskTemplateText, { color: taskTemplateText }]}>日付 {smartResult.scheduledDate} ×</Text></Pressable>}{smartResult.scheduledTime && <Pressable style={[styles.taskTemplateChip, { backgroundColor: taskTemplateSurface, borderColor: taskBorder }]} onPress={() => { setScheduledTime(''); setSmartResult((current) => ({ ...current, scheduledTime: undefined })); }}><Text style={[styles.taskTemplateText, { color: taskTemplateText }]}>時刻 {smartResult.scheduledTime} ×</Text></Pressable>}{smartResult.endTime && <Pressable style={[styles.taskTemplateChip, { backgroundColor: taskTemplateSurface, borderColor: taskBorder }]} onPress={() => { setScheduledEndTime(''); setSmartResult((current) => ({ ...current, endTime: undefined })); }}><Text style={[styles.taskTemplateText, { color: taskTemplateText }]}>終了 {smartResult.endTime} ×</Text></Pressable>}{smartResult.remindAt && <Pressable style={[styles.taskTemplateChip, { backgroundColor: taskTemplateSurface, borderColor: taskBorder }]} onPress={() => setSmartResult((current) => ({ ...current, remindAt: undefined, remindDate: undefined }))}><Text style={[styles.taskTemplateText, { color: taskTemplateText }]}>通知 {smartResult.remindDate} {smartResult.remindAt} ×</Text></Pressable>}{smartResult.repeatRule && <Pressable style={[styles.taskTemplateChip, { backgroundColor: taskTemplateSurface, borderColor: taskBorder }]} onPress={() => setSmartResult((current) => ({ ...current, repeatRule: undefined }))}><Text style={[styles.taskTemplateText, { color: taskTemplateText }]}>繰り返し {smartResult.repeatRule} ×</Text></Pressable>}</View>}
          <Text style={{ color: theme.colors.secondaryText, fontSize: 13, lineHeight: 20, marginTop: 18 }}>繰り返し・ルーティン（任意）</Text>
          <Pressable accessibilityRole="switch" accessibilityLabel="ルーティンにする" accessibilityState={{ checked: isRoutine }} onPress={() => { setIsRoutine((value) => !value); if (!isRoutine) setExpandedSetting('repeat'); }} style={{ minHeight: 54, borderBottomWidth: 1, borderBottomColor: taskBorder, flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={[styles.routineToggleBox, isRoutine && styles.routineToggleBoxActive, { borderColor: taskBorder }, isRoutine && { backgroundColor: taskAccent, borderColor: taskAccent }]}><Text style={[styles.routineToggleCheck, { color: taskOnAccent }]}>{isRoutine ? '✓' : ''}</Text></View><View style={{ flex: 1 }}><Text style={[styles.switchTitle, designMode === 'dark' && styles.switchTitleDark]}>ルーティンにする</Text><Text style={[styles.switchCopy, isDark && styles.switchCopyDark]}>習慣として続けて、継続率と連続日数を記録</Text></View></Pressable>
          <View testID="task-repeat-section" style={isRoutine ? { marginTop: 8, padding: 12, borderRadius: 12, backgroundColor: taskTemplateSurface, borderWidth: 1, borderColor: taskBorder } : undefined}>
          {isRoutine ? <View style={{ marginBottom: 6 }}><Text style={{ color: theme.colors.primaryText, fontSize: 15, lineHeight: 23, fontWeight: '700' }}>繰り返す間隔（必須）</Text><Text style={{ color: theme.colors.secondaryText, fontSize: 13, lineHeight: 20 }}>どの間隔で続けますか？</Text></View> : <TaskSettingRow id="repeat" label="繰り返し" description={isRoutine ? 'ルーティンを繰り返す間隔を選びます。' : '同じTODOを定期的に作るときに。'} value={routineRepeatMissing ? '選んでください' : repeatOptions.find((option) => option.id === effectiveRepeatRule)?.label || 'なし'} expanded={expandedSetting === 'repeat' || isRoutine} onPress={() => setExpandedSetting((value) => value === 'repeat' ? null : 'repeat')} primary={theme.colors.primaryText} secondary={theme.colors.secondaryText} accent={taskAccent} border={taskBorder} />}
          {routineRepeatMissing && <Text accessibilityLiveRegion="polite" style={{ color: taskAccent, fontSize: 14, lineHeight: 22, marginTop: 8 }}>毎日・平日・毎週・毎月から選ぶと登録できます。</Text>}
            {(isRoutine || expandedSetting === 'repeat') && <View style={{ paddingVertical: 4 }}>{repeatOptions.filter(option => !isRoutine || option.id !== 'none').map((option) => <Pressable accessibilityRole="radio" accessibilityLabel={option.label} accessibilityState={{ checked: effectiveRepeatRule === option.id }} key={option.id} onPress={() => { setRepeatRule(option.id); setRepeatManuallySelected(true); setExpandedSetting(null); }} style={{ minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' }}><Text style={{ color: effectiveRepeatRule === option.id ? taskAccent : theme.colors.primaryText, fontSize: 15, fontWeight: effectiveRepeatRule === option.id ? '800' : '500' }}>{option.label}</Text></Pressable>)}</View>}
          </View>
          <Text style={{ color: theme.colors.secondaryText, fontSize: 13, lineHeight: 20, marginTop: 18 }}>日時・通知（任意）</Text>
          <TaskSettingRow id="date" label="実行する日" description={"やる日を決める。初期値は今日です。"} value={scheduledDateLabel} expanded={expandedSetting === 'date'} onPress={() => setExpandedSetting((value) => value === 'date' ? null : 'date')} primary={theme.colors.primaryText} secondary={theme.colors.secondaryText} accent={taskAccent} border={taskBorder} />
          {expandedSetting === 'date' && <View style={{ paddingVertical: 6 }}>{[{ label: '今日', value: todayInputValue() }, { label: '明日', value: todayInputValue(1) }].map((item) => <Pressable key={item.value} onPress={() => { setScheduledDate(item.value); setExpandedSetting(null); }} style={{ minHeight: 40, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: taskBorder, justifyContent: 'center' }}><Text style={{ color: scheduledDate === item.value ? taskAccent : theme.colors.primaryText, fontSize: 13, fontWeight: scheduledDate === item.value ? '800' : '500' }}>{item.label}</Text></Pressable>)}<Pressable onPress={toggleScheduledDatePicker} style={{ minHeight: 40, paddingHorizontal: 8, justifyContent: 'center' }}><Text style={{ color: theme.colors.primaryText, fontSize: 13 }}>日付を選ぶ ›</Text></Pressable>{showScheduledDatePicker && <DateTimePicker value={dateForReminder(scheduledDate, '12:00')} mode="date" minimumDate={new Date()} display={Platform.OS === 'ios' ? 'inline' : 'default'} themeVariant={usesDarkInputSurface ? 'dark' : undefined} textColor={theme.colors.primaryText} accentColor={theme.colors.primaryAccent} onChange={(event: DateTimePickerEvent, selected) => { if (Platform.OS !== 'ios') setShowScheduledDatePicker(false); if (event.type === 'set' && selected) { setScheduledDate(dateKey(selected)); setExpandedSetting(null); } }} />}</View>}
          <TaskSettingRow id="time" label="取り組む時刻" description={"予定に合わせて始めたいときに。"} value={scheduledTime ? scheduledTime + (scheduledEndTime ? '–' + scheduledEndTime : '') : '指定なし'} expanded={expandedSetting === 'time'} onPress={() => setExpandedSetting((value) => value === 'time' ? null : 'time')} primary={theme.colors.primaryText} secondary={theme.colors.secondaryText} accent={taskAccent} border={taskBorder} />
            {expandedSetting === 'time' && <View style={{ paddingVertical: 6 }}><Pressable onPress={toggleScheduledTimePicker} style={{ minHeight: 40, paddingHorizontal: 8, justifyContent: 'center' }}><Text style={{ color: theme.colors.primaryText, fontSize: 13 }}>開始時刻 {scheduledTime || '指定なし'} ›</Text></Pressable><TextInput value={scheduledEndTime} onChangeText={setScheduledEndTime} placeholder="終了時間（任意）" placeholderTextColor={theme.colors.secondaryText} keyboardType="numbers-and-punctuation" style={[styles.modalInput, { marginTop: 4, minHeight: 40, backgroundColor: usesDarkInputSurface ? theme.colors.secondarySurface : undefined, borderColor: usesDarkInputSurface ? theme.colors.border : undefined, color: theme.colors.primaryText }, usesDarkInputSurface && styles.darkInput]} />{showScheduledTimePicker && <DateTimePicker value={dateForReminder(scheduledDate, scheduledTime || '09:00')} mode="time" display={Platform.OS === 'ios' ? 'spinner' : 'default'} themeVariant={usesDarkInputSurface ? 'dark' : undefined} textColor={theme.colors.primaryText} accentColor={theme.colors.primaryAccent} onChange={(event: DateTimePickerEvent, selected) => { if (Platform.OS !== 'ios') setShowScheduledTimePicker(false); if (event.type === 'set' && selected) { setScheduledTime(formatLiveTime(selected)); setShowScheduledTimePicker(false); } }} />}</View>}
          <TaskSettingRow id="reminder" label="通知" description={"忘れないように知らせる。取り組む時刻とは別です。"} value={remind ? remindDate + ' ' + time : 'しない'} expanded={expandedSetting === 'reminder'} onPress={() => setExpandedSetting((value) => value === 'reminder' ? null : 'reminder')} primary={theme.colors.primaryText} secondary={theme.colors.secondaryText} accent={taskAccent} border={taskBorder} />
            {expandedSetting === 'reminder' && <View style={{ paddingVertical: 6 }}><View style={{ minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: theme.colors.primaryText, fontSize: 13 }}>通知する</Text><Switch value={remind} onValueChange={setRemind} trackColor={{ true: taskAccent }} /></View>{remind && <><Text style={{ color: theme.colors.primaryText, fontSize: 14, marginTop: 8 }}>通知する日</Text><TextInput accessibilityLabel="通知する日" style={[styles.modalInput, { minHeight: 40, marginTop: 4 }, usesDarkInputSurface && styles.darkInput, { color: theme.colors.primaryText, backgroundColor: usesDarkInputSurface ? theme.colors.secondarySurface : undefined, borderColor: usesDarkInputSurface ? theme.colors.border : undefined }]} value={remindDate} onChangeText={setRemindDate} maxLength={10} keyboardType="numbers-and-punctuation" placeholder="日付 YYYY-MM-DD" placeholderTextColor={theme.colors.secondaryText} /><Text style={{ color: theme.colors.primaryText, fontSize: 14, marginTop: 8 }}>通知する時刻</Text><TextInput accessibilityLabel="通知する時刻" style={[styles.modalInput, { minHeight: 44, fontSize: 16, marginTop: 6 }, usesDarkInputSurface && styles.darkInput, { color: theme.colors.primaryText, backgroundColor: usesDarkInputSurface ? theme.colors.secondarySurface : undefined, borderColor: usesDarkInputSurface ? theme.colors.border : undefined }]} value={time} onChangeText={setTime} maxLength={5} keyboardType="numbers-and-punctuation" placeholder="時刻 HH:MM" placeholderTextColor={theme.colors.secondaryText} />{[{ id: 'once', label: '1回', copy: '通常' }, { id: 'repeat', label: '2回', copy: 'Premium' }, { id: 'strong', label: '3回', copy: 'Premium' }].map((item) => { const locked = item.id !== 'once' && !hasPremiumAccess(planTier, item.id === 'repeat' ? 'repeat_nudge' : 'strong_nudge'); return <Pressable key={item.id} onPress={() => locked ? closeThenPresent(() => onPremium('nudge')) : setNudgeMode(item.id as NudgeMode)} style={{ minHeight: 38, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 }}><Text style={{ color: nudgeMode === item.id ? taskAccent : theme.colors.primaryText, fontSize: 13 }}>{item.label}{locked ? ' 🔒' : ''} <Text style={{ color: theme.colors.secondaryText, fontSize: 12 }}>{item.copy}</Text></Text></Pressable>; })}</>}</View>}
          <Pressable accessibilityRole="button" onPress={() => setDetailsOpen((value) => !value)} style={{ minHeight: 46, marginTop: 10, borderBottomWidth: 1, borderBottomColor: taskBorder, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: theme.colors.primaryText, fontSize: 13, fontWeight: '800' }}>{detailsOpen ? '詳しい設定を閉じる' : '必要なら詳しく設定'}</Text><Text style={{ color: taskAccent, fontSize: 18 }}>{detailsOpen ? '⌃' : '›'}</Text></Pressable>
          <Text style={{ color: theme.colors.secondaryText, fontSize: 13, lineHeight: 20, marginTop: 6 }}>ジャンル・優先度・かかる時間・期限など。必要なものだけ設定できます。</Text>
          {detailsOpen && <View testID="task-optional-details" style={{ marginTop: 4 }}>
          <TaskSettingRow id="category" label="ジャンル" description={"仕事・家事などに分類したいときに。"} value={category} expanded={expandedSetting === 'category'} onPress={() => setExpandedSetting((value) => value === 'category' ? null : 'category')} primary={theme.colors.primaryText} secondary={theme.colors.secondaryText} accent={taskAccent} border={taskBorder} />
            {expandedSetting === 'category' && <View style={{ paddingVertical: 4 }}>{categories.map((item) => <Pressable key={item} onPress={() => { setCategory(item); setExpandedSetting(null); }} style={{ minHeight: 38, paddingHorizontal: 8, justifyContent: 'center' }}><Text style={{ color: category === item ? taskAccent : theme.colors.primaryText, fontSize: 13, fontWeight: category === item ? '800' : '500' }}>{item}</Text></Pressable>)}</View>}
          <TaskSettingRow id="priority" label="優先度" description={"先に取り組みたいTODOの目印です。"} value={priority} expanded={expandedSetting === 'priority'} onPress={() => setExpandedSetting((value) => value === 'priority' ? null : 'priority')} primary={theme.colors.primaryText} secondary={theme.colors.secondaryText} accent={taskAccent} border={taskBorder} />
            {expandedSetting === 'priority' && <View style={{ paddingVertical: 4 }}>{priorities.map((item) => <Pressable key={item} onPress={() => { setPriority(item); setExpandedSetting(null); }} style={{ minHeight: 38, paddingHorizontal: 8, justifyContent: 'center' }}><Text style={{ color: priority === item ? taskAccent : theme.colors.primaryText, fontSize: 13, fontWeight: priority === item ? '800' : '500' }}>{item}</Text></Pressable>)}</View>}
          <TaskSettingRow id="estimate" label="かかる時間" description={"何分くらいかかるかの目安です。"} value={estimatedMinutes ? `${estimatedMinutes}分` : '指定なし'} expanded={expandedSetting === 'estimate'} onPress={() => setExpandedSetting((value) => value === 'estimate' ? null : 'estimate')} primary={theme.colors.primaryText} secondary={theme.colors.secondaryText} accent={taskAccent} border={taskBorder} />
            {expandedSetting === 'estimate' && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 8 }}>{[5, 15, 30, 45, 60, 90].map((minutes) => <Pressable key={minutes} onPress={() => setEstimatedMinutes(minutes)} style={{ minHeight: 34, paddingHorizontal: 10, justifyContent: 'center', borderRadius: 17, backgroundColor: estimatedMinutes === minutes ? taskAccent : taskTemplateSurface, borderWidth: 1, borderColor: estimatedMinutes === minutes ? taskAccent : taskBorder }}><Text style={{ color: estimatedMinutes === minutes ? taskOnAccent : theme.colors.primaryText, fontSize: 12, fontWeight: '700' }}>{minutes}分</Text></Pressable>)}{estimatedMinutes !== undefined && <Pressable onPress={() => setEstimatedMinutes(undefined)} style={{ minHeight: 34, paddingHorizontal: 10, justifyContent: 'center' }}><Text style={{ color: theme.colors.secondaryText, fontSize: 12 }}>解除</Text></Pressable>}</View>}
          <TaskSettingRow id="deadline" label="期限" description={"この日時までに終わらせたいときに。"} value={hasDeadline ? deadlineDate.slice(5).replace('-', '/') + ' ' + deadlineTime : '指定なし'} expanded={expandedSetting === 'deadline'} onPress={() => setExpandedSetting((value) => value === 'deadline' ? null : 'deadline')} primary={theme.colors.primaryText} secondary={theme.colors.secondaryText} accent={taskAccent} border={taskBorder} />
            {expandedSetting === 'deadline' && <View style={{ paddingVertical: 6 }}><View style={{ minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: theme.colors.primaryText, fontSize: 13 }}>期限を設定</Text><Switch value={hasDeadline} onValueChange={setHasDeadline} trackColor={{ true: taskAccent }} /></View>{hasDeadline && <><Pressable onPress={toggleDeadlineDatePicker} style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 8 }}><Text style={{ color: theme.colors.primaryText, fontSize: 13 }}>期限日 {deadlineDate} ›</Text></Pressable>{showDeadlineDatePicker && <DateTimePicker value={dateForReminder(deadlineDate, deadlineTime)} mode="date" minimumDate={new Date()} display={Platform.OS === 'ios' ? 'inline' : 'default'} themeVariant={usesDarkInputSurface ? 'dark' : undefined} textColor={theme.colors.primaryText} accentColor={theme.colors.primaryAccent} onChange={(event: DateTimePickerEvent, selected) => { if (Platform.OS !== 'ios') setShowDeadlineDatePicker(false); if (event.type === 'set' && selected) setDeadlineDate(dateKey(selected)); }} />}<Pressable onPress={toggleDeadlineTimePicker} style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 8 }}><Text style={{ color: theme.colors.primaryText, fontSize: 13 }}>期限の時刻 {deadlineTime} ›</Text></Pressable>{showDeadlineTimePicker && <DateTimePicker value={dateForReminder(deadlineDate, deadlineTime)} mode="time" display={Platform.OS === 'ios' ? 'spinner' : 'default'} themeVariant={usesDarkInputSurface ? 'dark' : undefined} textColor={theme.colors.primaryText} accentColor={theme.colors.primaryAccent} onChange={(event: DateTimePickerEvent, selected) => { if (Platform.OS !== 'ios') setShowDeadlineTimePicker(false); if (event.type === 'set' && selected) setDeadlineTime(String(selected.getHours()).padStart(2, '0') + ':' + String(selected.getMinutes()).padStart(2, '0')); }} />}<View style={{ minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: theme.colors.primaryText, fontSize: 13 }}>期限前に通知</Text><Switch value={deadlineNotify} onValueChange={setDeadlineNotify} trackColor={{ true: taskAccent }} /></View>{deadlineNotify && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 4 }}>{[0, 10, 30, 60, 1440].map((minutes) => <Pressable key={minutes} onPress={() => setDeadlineNotifyBefore(minutes)} style={{ paddingHorizontal: 9, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: deadlineNotifyBefore === minutes ? taskAccent : taskBorder }}><Text style={{ color: deadlineNotifyBefore === minutes ? taskAccent : theme.colors.secondaryText, fontSize: 12 }}>{minutes === 0 ? '時刻通り' : minutes === 1440 ? '1日前' : minutes >= 60 ? minutes / 60 + '時間前' : minutes + '分前'}</Text></Pressable>)}</View>}</>}</View>}
          <TaskSettingRow id="navigation" label="間に合うナビ" description={"期限から準備・移動の時間を逆算します。"} value={navigationEnabled ? 'ON' : 'OFF'} expanded={expandedSetting === 'navigation'} onPress={() => setExpandedSetting((value) => value === 'navigation' ? null : 'navigation')} primary={theme.colors.primaryText} secondary={theme.colors.secondaryText} accent={taskAccent} border={taskBorder} />
            {expandedSetting === 'navigation' && <View style={{ paddingVertical: 6 }}><View style={{ minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: theme.colors.primaryText, fontSize: 13 }}>間に合うナビ</Text><Switch value={navigationEnabled} onValueChange={(value) => { setNavigationEnabled(value); if (value) setHasDeadline(true); }} trackColor={{ true: taskAccent }} /></View>{navigationEnabled && <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 6 }}><CompactNumberSetting label="準備" value={preparationMinutes} onChange={setPreparationMinutes} isDark={usesDarkInputSurface} /><CompactNumberSetting label="移動" value={travelMinutes} onChange={setTravelMinutes} isDark={usesDarkInputSurface} /><CompactNumberSetting label="余裕" value={bufferMinutes} onChange={setBufferMinutes} isDark={usesDarkInputSurface} /></View>}</View>}
          </View>}

          <Pressable accessibilityRole="button" accessibilityState={{ disabled: routineRepeatMissing }} disabled={routineRepeatMissing} style={[styles.primaryButton, { backgroundColor: taskAccent, borderRadius: theme.radius.button, opacity: routineRepeatMissing ? 0.45 : 1 }]} onPress={save}><Text style={[styles.primaryButtonText, { color: taskOnAccent }]}>{task ? '変更を保存' : '登録する'}</Text></Pressable>
          <Pressable onPress={closeForm}><Text style={styles.cancelText}>キャンセル</Text></Pressable>
          </ScrollView>
          {guideOverlay ? <View pointerEvents="box-none" style={{ position: 'absolute', left: 12, right: 12, bottom: 12 }}>{guideOverlay}</View> : null}
          </View>
        </Pressable>
      </Pressable>
      </KeyboardAvoidingView>
  );
  return readOnlyPreview ? <View style={{ width: '100%' }} pointerEvents={guideOverlay ? 'box-none' : 'none'}>{modalContent}</View> : <Modal visible={visible && !closingForShared} transparent animationType="slide" onDismiss={finishSharedDismiss} onRequestClose={closeForm}>{modalContent}</Modal>;
}
