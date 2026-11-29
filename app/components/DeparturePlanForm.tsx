import Svg, { Path, Rect } from 'react-native-svg';
import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, InteractionManager, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { BehaviorEvent } from '../behaviorEvents';
import { getDeparturePlanMode, getPlanScheduledTime, isArrivalReversePlan, isDepartureReminderPlan } from '../features/departure/departurePlanMode';
import { recommendPreparationMinutes } from '../features/departure/preparationLearning';
import { PlanTier } from '../premiumAccess';
import { PremiumGuideFeatureId } from '../premiumGuide';
import { ChicPattern, ChicThemePalette, DesignMode, getThemeTokens } from '../theme';
import { DeparturePlan } from '../types';
import { TravelAppLaunchActions } from './TravelAppLaunchActions';
import { TravelAppSettings } from '../features/travel/travelApps';

type DurationField = 'preparationMinutes' | 'travelMinutes' | 'bufferMinutes';
type DurationEditor = { field: DurationField; label: string; values: number[] };

type Props = {
  plan: DeparturePlan;
  plans: DeparturePlan[];
  behaviorEvents: BehaviorEvent[];
  designMode: DesignMode;
  chicPattern: ChicPattern;
  chicPalette?: ChicThemePalette;
  planTier: PlanTier;
  onChange: (plan: DeparturePlan) => void;
  onSubmit: () => Promise<boolean> | boolean | void;
  onClose: () => void;
  onPremium: (featureId?: PremiumGuideFeatureId) => void;
  dateKey: (date: Date | string) => string;
  formatLiveDate: (date: Date) => string;
  formatLiveTime: (date: Date) => string;
  dateForReminder: (date: string, time: string) => Date;
  getDepartureMoments: (plan: DeparturePlan) => { prepare: Date; leave: Date; arrival: Date };
  getMapSearchTarget: (plan: DeparturePlan) => string;
  openMapSearch: (query: string) => Promise<void> | void;
  travelApps?: TravelAppSettings;
  onOpenTravelAppSettings?: () => void;
  /** Shared editing reuses the form without personal travel/notification modes. */
  sharedOnly?: boolean;
  submitDisabled?: boolean;
  pageLayout?: boolean;
  registrationTarget?: React.ReactNode;
  onRequestPremium?: (featureId?: PremiumGuideFeatureId) => void;
  onAddCard?: () => void;
  inlineCard?: boolean;
  inlineDetailsExpanded?: boolean;
};

const DEFAULT_PREPARATION_MINUTES = 30;
const PREPARATION_AND_TRAVEL_VALUES = [15, 30, 45, 60];
const BUFFER_VALUES = [0, 5, 10, 15, 30];

function isClock(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function durationLabel(minutes: number) {
  return `${minutes}分`;
}

export function DeparturePlanForm({
  plan,
  plans,
  behaviorEvents,
  designMode,
  chicPattern: _chicPattern,
  chicPalette,
  planTier,
  onChange,
  onSubmit,
  onClose,
  onPremium,
  dateKey,
  formatLiveDate,
  formatLiveTime,
  dateForReminder,
  getDepartureMoments,
  getMapSearchTarget,
  openMapSearch,
  travelApps,
  onOpenTravelAppSettings,
  sharedOnly = false,
  submitDisabled = false,
  pageLayout = false,
  registrationTarget,
  onRequestPremium,
  onAddCard,
  inlineCard=false,
  inlineDetailsExpanded=false,
}: Props) {
  const theme = getThemeTokens(designMode, chicPalette?.id ?? 'cool');
  const {width,fontScale}=useWindowDimensions();
  const stackedDateTime=width<390||fontScale>1.3;
  const isDark = designMode === 'dark';
  const isDesign = designMode === 'chic' || designMode === 'photo';
  const usesDarkInputSurface = isDark || (designMode === 'chic' && chicPalette?.id === 'nightSky');
  const mode = getDeparturePlanMode(plan);
  const isReverse = !sharedOnly && isArrivalReversePlan(plan);
  const canUseReverse = isReverse && planTier === 'premium';
  const isDirectDeparture = isDepartureReminderPlan(plan);
  const resolvedDestination = getMapSearchTarget(plan);
  const onAccent = isDesign && chicPalette ? chicPalette.onAccent : isDark ? theme.colors.screenBackground : '#FFFFFF';
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [memoExpanded, setMemoExpanded] = useState(false);
  useEffect(()=>setMemoExpanded(false),[plan.id]);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);
  const [durationEditor, setDurationEditor] = useState<DurationEditor>();
  const [showOtherDuration, setShowOtherDuration] = useState(false);
  const [learningMessage, setLearningMessage] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Switch records/modes without collapsing the section while the user types.
  useEffect(() => {
    setSubmitError(null);
  }, [plan.id, mode]);
  const submittingRef = useRef(false);
  const manuallyAdjustedPreparationRef = useRef(false);
  const previousPlanIdRef = useRef<string | undefined>(plan.id);
  const previousDraftTitleRef = useRef(plan.title);

  const recommendation = useMemo(() => recommendPreparationMinutes({
    draft: plan,
    plans,
    events: behaviorEvents,
    standardMinutes: plan.preparationMinutes || DEFAULT_PREPARATION_MINUTES,
  }), [behaviorEvents, plan, plans]);

  useEffect(() => {
    if (previousPlanIdRef.current !== plan.id) {
      previousPlanIdRef.current = plan.id;
      manuallyAdjustedPreparationRef.current = false;
      setLearningMessage(undefined);
    }
  }, [plan.id]);

  useEffect(() => {
    const resetForNextNewPlan = !plan.id
      && plan.title.trim() === ''
      && previousDraftTitleRef.current.trim() !== '';
    if (resetForNextNewPlan) {
      manuallyAdjustedPreparationRef.current = false;
      setLearningMessage(undefined);
    }
    previousDraftTitleRef.current = plan.title;
  }, [plan.id, plan.title]);

  useEffect(() => {
    if (!plan.id) return;
    setLearningMessage(recommendation.sampleCount > 0 ? `実績では準備時間 ${recommendation.minutes}分がおすすめです` : undefined);
  }, [plan.id, recommendation.minutes, recommendation.sampleCount]);

  // Learning proposes a value; remounts, Premium return or delayed learning
  // must never silently overwrite a user's configured preparation time.
  useEffect(() => {
    if (canUseReverse && !manuallyAdjustedPreparationRef.current) setLearningMessage(recommendation.message);
  }, [canUseReverse, recommendation.message]);

  const updatePlan = (patch: Partial<DeparturePlan>) => {if(submittingRef.current||submitDisabled)return;onChange({ ...plan, ...patch });};
  const closeThenPremium = (featureId?: PremiumGuideFeatureId) => {
    if (onRequestPremium) { onRequestPremium(featureId); return; }
    onClose();
    InteractionManager.runAfterInteractions(() => requestAnimationFrame(() => requestAnimationFrame(() => onPremium(featureId))));
  };
  const selectMode = (nextMode: 'calendar_only' | 'departure_reminder' | 'arrival_reverse') => {
    if (nextMode === 'arrival_reverse' && planTier !== 'premium') {
      closeThenPremium('route');
      return;
    }
    if (nextMode === mode) return;
    if (plan.allDay && nextMode !== 'calendar_only') {
      Alert.alert('出発サポートには時刻が必要です', '終日の設定を外して、時刻を設定しますか？', [
        { text: 'キャンセル', style: 'cancel' },
        { text: '時刻を設定する', onPress: () => updatePlan({ planMode: nextMode, countdownEnabled: true, allDay: false, arrival: '', ...(nextMode === 'departure_reminder' ? { departureTime: '' } : {}) }) },
      ]);
      return;
    }
    const currentTime = getPlanScheduledTime(plan);
    const apply = (inherit: boolean) => {
      updatePlan({ planMode: nextMode, countdownEnabled: nextMode !== 'calendar_only',
        ...(nextMode === 'departure_reminder' ? { departureTime: inherit ? currentTime : '' } : { arrival: inherit ? currentTime : '' }),
      });
      setShowDatePicker(false); setShowTimePicker(false); setShowEndTimePicker(false);
      setDurationEditor(undefined); setShowOtherDuration(false);
    };
    const meaningChanges = (mode === 'departure_reminder') !== (nextMode === 'departure_reminder');
    if (meaningChanges && currentTime) {
      Alert.alert('時刻の意味が変わります', nextMode === 'departure_reminder' ? '入力済みの時刻を出発時刻として使いますか？' : '入力済みの出発時刻を予定・到着時刻として使いますか？', [
        { text: 'キャンセル', style: 'cancel' }, { text: '時刻を入力し直す', onPress: () => apply(false) }, { text: '時刻を引き継ぐ', onPress: () => apply(true) },
      ]);
    } else apply(true);
  };

  const selectedTime = getPlanScheduledTime(plan);
  const pickerTime = selectedTime || '12:00';
  const isAllDay = Boolean(plan.allDay);
  const currentDuration = durationEditor ? plan[durationEditor.field] : 0;
  const durationChoiceValues = durationEditor?.field === 'preparationMinutes'
    ? [...new Set([...(durationEditor.values ?? []), recommendation.minutes])].sort((left, right) => left - right)
    : durationEditor?.values ?? [];
  const moments = getDepartureMoments(plan);

  const openDurationEditor = (field: DurationField, label: string, values: number[]) => {
    setDurationEditor({ field, label, values });
    setShowOtherDuration(false);
  };

  const applyDuration = (field: DurationField, value: number, manual = false) => {
    if (field === 'preparationMinutes' && manual) {
      manuallyAdjustedPreparationRef.current = true;
      setLearningMessage('手入力した準備時間を使います');
    }
    updatePlan({ [field]: Math.max(0, Math.round(value / 5) * 5) } as Partial<DeparturePlan>);
    setDurationEditor(undefined);
    setShowOtherDuration(false);
  };

  const adjustCustomDuration = (amount: number) => {
    if (!durationEditor) return;
    if (durationEditor.field === 'preparationMinutes') {
      manuallyAdjustedPreparationRef.current = true;
      setLearningMessage('手入力した準備時間を使います');
    }
    updatePlan({ [durationEditor.field]: Math.max(0, currentDuration + amount) } as Partial<DeparturePlan>);
  };

  const handleSubmit = async () => {
    if (submittingRef.current || submitDisabled) return;
    // An expired reverse plan keeps its data, but cannot stack a Premium Modal
    // over the active personal editor through the parent save guard.
    if (isReverse && planTier !== 'premium') { closeThenPremium('route'); return; }
    setSubmitError(null);
    if (!plan.title.trim()) {
      Alert.alert('予定名を入力してください');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(plan.date) || ((!isAllDay || isReverse || isDirectDeparture) && !isClock(selectedTime))) {
      Alert.alert('日付と時刻を確認してください');
      return;
    }
    if (!isAllDay && plan.endAt && (!isClock(plan.endAt) || (plan.endDate && plan.endDate < plan.date) || ((!plan.endDate || plan.endDate === plan.date) && (sharedOnly ? plan.endAt < selectedTime : plan.endAt <= selectedTime)))) {
      Alert.alert('終了時間を確認してください', '終了時間は開始時間より後にしてください。');
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const saved = await onSubmit();
      if (saved === false) setSubmitError('保存できませんでした。入力内容を残しています。もう一度お試しください。');
    } catch {
      setSubmitError('保存できませんでした。入力内容を残しています。もう一度お試しください。');
    } finally { submittingRef.current = false; setSubmitting(false); }
  };

  const fieldText = { color: theme.colors.primaryText };
  const secondaryText = { color: theme.colors.secondaryText };
  const panel = { backgroundColor: theme.colors.surface, borderColor: theme.colors.border };
  const input = { backgroundColor: usesDarkInputSurface ? theme.colors.secondarySurface : theme.colors.surface, borderColor: theme.colors.border, color: theme.colors.primaryText };

  const header = <>
    <View style={[styles.editorHeader, { borderColor: theme.colors.border }]}>
      <View style={styles.editorTitleRow}><View style={{ flex: 1 }}><Text style={[styles.editorTitle, fieldText]}>{plan.id ? '予定を編集' : '予定を追加'}</Text><Text style={[styles.editorCopy, secondaryText]}>予定の形に合わせて、必要な項目だけ登録できます</Text></View>{pageLayout && <><Pressable accessibilityRole="button" accessibilityLabel="キーボードを閉じる" onPress={Keyboard.dismiss} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: theme.colors.primaryAccent, fontSize: 20 }}>⌄</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="予定の追加を閉じる" disabled={submitting} onPress={onClose} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: theme.colors.primaryAccent }}>閉じる</Text></Pressable></>}</View>
    </View>
  </>;
  const fields = <>




    <View style={[styles.sectionCard, panel]}>
      <View style={styles.labelRow}><Text style={[styles.fieldLabel, fieldText]}>予定名</Text>{onAddCard&&!plan.id&&!sharedOnly?<Pressable accessibilityRole="button" accessibilityLabel="予定を追加" onPress={onAddCard} disabled={submitting||submitDisabled} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:theme.colors.primaryAccent,fontWeight:'700'}}>＋ 予定を追加</Text></Pressable>:<Text style={[styles.required,{color:theme.colors.primaryAccent}]}>必須</Text>}</View>
      <TextInput
        style={[styles.titleInput, input, { minHeight: 56, maxHeight: 132, paddingVertical: 12, textAlignVertical: 'top' }]}
        multiline
        editable={!submitting&&!submitDisabled}
        value={plan.title}
        onChangeText={(title) => updatePlan({ title })}
        placeholder="例：友人と待ち合わせ"
        placeholderTextColor={theme.colors.secondaryText}
        returnKeyType="done"
        submitBehavior="blurAndSubmit"
      />
      <View testID="plan-destination-section">
        <View style={[styles.labelRow,{flexWrap:'wrap',gap:8}]}>
          <Text style={[styles.fieldLabel,fieldText]}>目的地 <Text style={[styles.optional,secondaryText]}>任意</Text></Text>
          <Pressable accessibilityRole="button" accessibilityLabel="地図で確認する" accessibilityState={{disabled:!plan.destination?.trim()}} disabled={!plan.destination?.trim()||submitting} onPress={()=>void openMapSearch(getMapSearchTarget(plan))} style={{minHeight:44,flexDirection:'row',alignItems:'center',gap:6,opacity:plan.destination?.trim()?1:0.45}}>
            <Svg width={18} height={18} viewBox="0 0 24 24" accessible={false}><Path d="M12 21s7-6 7-12A7 7 0 0 0 5 9c0 6 7 12 7 12z" stroke={theme.colors.primaryAccent} strokeWidth={1.8} fill="none"/></Svg>
            <Text style={{color:theme.colors.primaryAccent,fontWeight:'700'}}>地図で確認する</Text>
          </Pressable>
        </View>
      <TextInput
        style={[styles.titleInput, input]}
        editable={!submitting&&!submitDisabled}
        value={plan.destination ?? ''}
        onChangeText={(destination) => updatePlan({ destination })}
        placeholder="例：東京"
        placeholderTextColor={theme.colors.secondaryText}
      />

      {!sharedOnly && plan.destination?.trim() ? <TravelAppLaunchActions settings={travelApps} category="transit" destination={resolvedDestination} planTier={planTier} designMode={designMode} chicPalette={chicPalette} onPremium={closeThenPremium} onOpenSettings={onOpenTravelAppSettings} /> : null}
      </View>
      <View testID="plan-date-time-row" style={[styles.dateTimeRow,{flexDirection:stackedDateTime?'column':'row',flexWrap:'wrap'}]}>
        <View style={[styles.dateTimeField,stackedDateTime&&{flex:0,width:'100%'}]}>
          <View style={styles.labelRow}><Text style={[styles.fieldLabel, fieldText]}>日付</Text><Text style={[styles.required, { color: theme.colors.primaryAccent }]}>必須</Text></View>
          <Pressable style={[styles.dateTimeButton, input]} onPress={() => setShowDatePicker((current) => !current)}>
            <Svg testID="plan-date-calendar-icon" width={20} height={20} viewBox="0 0 24 24" accessible={false}><Rect x="3" y="5" width="18" height="16" rx="3" fill="none" stroke={theme.colors.primaryAccent} strokeWidth={1.8} /><Path d="M7 3v4M17 3v4M3 11h18M7 15h2M12 15h2M7 18h2" fill="none" stroke={theme.colors.primaryAccent} strokeWidth={1.8} strokeLinecap="round" /></Svg>
            <Text style={[styles.dateTimeValue, fieldText]}>{formatLiveDate(dateForReminder(plan.date, pickerTime))}</Text>
          </Pressable>
        </View>
        <View style={[styles.dateTimeField,stackedDateTime&&{flex:0,width:'100%'}]}>
          <View style={styles.labelRow}><Text style={[styles.fieldLabel, fieldText]}>{isReverse ? '到着時刻' : isDirectDeparture ? '出発時刻' : '予定時刻'}</Text><Text style={[styles.required, { color: theme.colors.primaryAccent }]}>必須</Text></View>
          <Pressable disabled={isAllDay} style={[styles.dateTimeButton, input, isAllDay && { opacity: 0.7 }]} onPress={() => setShowTimePicker((current) => !current)}>
            <Text style={[styles.dateTimeIcon, { color: theme.colors.primaryAccent }]}>◷</Text>
            <Text style={[styles.dateTimeValue, fieldText]}>{isAllDay ? '終日' : selectedTime ? `${formatLiveTime(dateForReminder(plan.date, pickerTime))}${isReverse ? ' 到着' : ''}` : '指定してください'}</Text>
          </Pressable>
        </View>
      </View>
      {showDatePicker && <DateTimePicker
        value={dateForReminder(plan.date, pickerTime)}
        mode="date"
        locale="ja-JP"
        minimumDate={sharedOnly ? undefined : new Date()}
        display={Platform.OS === 'ios' ? 'inline' : 'default'}
        themeVariant={usesDarkInputSurface ? 'dark' : 'light'}
        textColor={theme.colors.primaryText}
        accentColor={theme.colors.primaryAccent}
        onChange={(event, selected) => {
          if (Platform.OS !== 'ios') setShowDatePicker(false);
          if (event.type === 'set' && selected) updatePlan({ date: dateKey(selected) });
        }}
      />}
      {showTimePicker && <DateTimePicker
        value={dateForReminder(plan.date, pickerTime)}
        mode="time"
        locale="ja-JP"
        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
        themeVariant={usesDarkInputSurface ? 'dark' : 'light'}
        textColor={theme.colors.primaryText}
        accentColor={theme.colors.primaryAccent}
        onChange={(event, selected) => {
          if (Platform.OS !== 'ios') setShowTimePicker(false);
          if (event.type === 'set' && selected) {
            const time = `${String(selected.getHours()).padStart(2, '0')}:${String(selected.getMinutes()).padStart(2, '0')}`;
            updatePlan(isDirectDeparture ? { departureTime: time } : { arrival: time });
          }
        }}
      />}
      {(!sharedOnly || !isAllDay) && <><View style={styles.endTimeRow}>
        <View style={{ flex: 1 }}><Text style={[styles.fieldLabel, secondaryText]}>終了時間（任意）</Text><Text style={[styles.destinationNote, secondaryText]}>設定するとスケジュールの表示時間が伸びます</Text></View>
        <Pressable style={[styles.dateTimeButton, input, styles.endTimeButton]} onPress={() => { setShowDatePicker(false); setShowTimePicker(false); setShowEndTimePicker((current) => !current); }}>
          <Text style={[styles.dateTimeValue, fieldText]}>{plan.endAt ?? '設定なし'}</Text>
        </Pressable>
      </View>
      {plan.endAt && <Pressable accessibilityRole="button" accessibilityLabel="終了時間を解除" onPress={() => { updatePlan({ endAt: undefined }); setShowEndTimePicker(false); }} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: theme.colors.primaryAccent }}>終了時間を解除</Text></Pressable>}
      {showEndTimePicker && <DateTimePicker
        value={dateForReminder(plan.date, plan.endAt ?? pickerTime)}
        mode="time"
        locale="ja-JP"
        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
        themeVariant={usesDarkInputSurface ? 'dark' : 'light'}
        textColor={theme.colors.primaryText}
        accentColor={theme.colors.primaryAccent}
        onChange={(event, selected) => {
          if (Platform.OS !== 'ios') setShowEndTimePicker(false);
          if (event.type === 'set' && selected) {
            const time = `${String(selected.getHours()).padStart(2, '0')}:${String(selected.getMinutes()).padStart(2, '0')}`;
            updatePlan({ endAt: time });
            if (Platform.OS === 'ios') setShowEndTimePicker(false);
          }
        }}
      />}</>}
    </View>





    {inlineCard&&!inlineDetailsExpanded&&<Text style={secondaryText}>出発サポート：{mode==='calendar_only'?'予定表だけ':mode==='departure_reminder'?'出発時刻':'到着から逆算'}</Text>}
    {(!inlineCard||inlineDetailsExpanded)&&<>
    {!sharedOnly && <Text accessibilityRole="header" style={[styles.cardTitle, fieldText, { marginBottom: 0 }]}>出発サポート</Text>}
    {!sharedOnly && <View accessibilityRole="radiogroup" accessibilityLabel="出発サポート" style={[styles.segmented, styles.segmentedThree, { borderColor: theme.colors.border, backgroundColor: theme.colors.secondarySurface }, isDesign && styles.segmentedDesign]}>
      <Pressable
        accessibilityRole="radio" accessibilityState={{ checked: mode === 'calendar_only' }}
        onPress={() => selectMode('calendar_only')}
        style={[styles.segmentButton, mode === 'calendar_only' && { backgroundColor: theme.colors.primaryAccent }, mode === 'calendar_only' && styles.segmentActive]}
      >
        <Text style={[styles.segmentText, { color: mode === 'calendar_only' ? onAccent : theme.colors.primaryText }]}>予定表だけ</Text>
      </Pressable>
      <Pressable
        accessibilityRole="radio" accessibilityState={{ checked: mode === 'departure_reminder' }}
        onPress={() => selectMode('departure_reminder')}
        style={[styles.segmentButton, mode === 'departure_reminder' && { backgroundColor: theme.colors.primaryAccent }, mode === 'departure_reminder' && styles.segmentActive]}
      >
        <Text style={[styles.segmentText, { color: mode === 'departure_reminder' ? onAccent : theme.colors.primaryText }]}>出発時刻</Text>
      </Pressable>
      <Pressable
        accessibilityRole="radio" accessibilityState={{ checked: isReverse }}
        onPress={() => selectMode('arrival_reverse')}
        style={[styles.segmentButton, isReverse && { backgroundColor: theme.colors.primaryAccent }, isReverse && styles.segmentActive]}
      >
        <Text style={[styles.segmentText, { color: isReverse ? onAccent : theme.colors.primaryText }]}>到着から逆算{planTier === 'free' ? '\nPremium' : ''}</Text>
      </Pressable>
    </View>}

    {canUseReverse && <View style={[styles.sectionCard, panel]}>
      <Text style={[styles.cardTitle, fieldText]}>Rhythmが逆算</Text>
      <View style={[styles.durationRows, { borderColor: theme.colors.border }]}>
        <Pressable style={styles.durationRow} onPress={() => openDurationEditor('preparationMinutes', '準備時間', PREPARATION_AND_TRAVEL_VALUES)}>
          <View><Text style={[styles.durationLabel, secondaryText]}>準備</Text><Text style={[styles.durationValue, fieldText]}>{durationLabel(plan.preparationMinutes)}</Text></View><Text style={[styles.durationChevron, { color: theme.colors.secondaryText }]}>〉</Text>
        </Pressable>
        <Pressable style={[styles.durationRow, styles.durationRowBorder, { borderColor: theme.colors.border }]} onPress={() => openDurationEditor('travelMinutes', '移動時間', PREPARATION_AND_TRAVEL_VALUES)}>
          <View><Text style={[styles.durationLabel, secondaryText]}>移動</Text><Text style={[styles.durationValue, fieldText]}>{durationLabel(plan.travelMinutes)}</Text></View><Text style={[styles.durationChevron, { color: theme.colors.secondaryText }]}>〉</Text>
        </Pressable>
        <Pressable style={styles.durationRow} onPress={() => openDurationEditor('bufferMinutes', '余裕時間', BUFFER_VALUES)}>
          <View><Text style={[styles.durationLabel, secondaryText]}>余裕</Text><Text style={[styles.durationValue, fieldText]}>{durationLabel(plan.bufferMinutes)}</Text></View><Text style={[styles.durationChevron, { color: theme.colors.secondaryText }]}>〉</Text>
        </Pressable>
      </View>
      {durationEditor ? <View accessibilityViewIsModal style={[styles.durationSheet, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, marginTop: 12 }]}>
        <View style={[styles.sheetHandle, { backgroundColor: theme.colors.border }]} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}><View style={{ flex: 1 }}><Text style={[styles.sheetTitle, fieldText]}>{durationEditor.label}</Text><Text style={[styles.sheetCopy, secondaryText]}>5分単位で選べます</Text></View><Pressable accessibilityRole="button" accessibilityLabel="時間の選択を閉じる" hitSlop={8} onPress={() => { setDurationEditor(undefined); setShowOtherDuration(false); }}><Text style={{ color: theme.colors.primaryAccent, fontSize: 18, fontWeight: '900' }}>×</Text></Pressable></View>
        <View style={styles.durationChoices}>
          {durationChoiceValues.map((value) => <Pressable key={value} style={[styles.durationChoice, { borderColor: theme.colors.border }, currentDuration === value && { borderColor: theme.colors.primaryAccent, backgroundColor: theme.colors.softAccent }]} onPress={() => applyDuration(durationEditor.field, value, true)}><Text style={[styles.durationChoiceText, { color: currentDuration === value ? theme.colors.primaryAccent : theme.colors.primaryText }]}>{durationLabel(value)}{durationEditor.field === 'preparationMinutes' && value === recommendation.minutes && !durationEditor.values.includes(value) ? ' おすすめ' : ''}</Text></Pressable>)}
          <Pressable style={[styles.durationChoice, { borderColor: theme.colors.border }, showOtherDuration && { borderColor: theme.colors.primaryAccent, backgroundColor: theme.colors.softAccent }]} onPress={() => setShowOtherDuration(true)}><Text style={[styles.durationChoiceText, { color: theme.colors.primaryText }]}>その他</Text></Pressable>
        </View>
        {showOtherDuration && <View style={[styles.customDuration, { backgroundColor: theme.colors.secondarySurface }]}>
          <Pressable style={[styles.adjustButton, { borderColor: theme.colors.border }]} onPress={() => adjustCustomDuration(-5)}><Text style={[styles.adjustButtonText, { color: theme.colors.primaryAccent }]}>−</Text></Pressable>
          <Text style={[styles.customDurationValue, fieldText]}>{durationLabel(currentDuration)}</Text>
          <Pressable style={[styles.adjustButton, { borderColor: theme.colors.border }]} onPress={() => adjustCustomDuration(5)}><Text style={[styles.adjustButtonText, { color: theme.colors.primaryAccent }]}>＋</Text></Pressable>
        </View>}
        {showOtherDuration && <Pressable style={[styles.applyDurationButton, { backgroundColor: theme.colors.primaryAccent }]} onPress={() => applyDuration(durationEditor.field, currentDuration, true)}><Text style={[styles.applyDurationButtonText, { color: onAccent }]}>この時間にする</Text></Pressable>}
      </View> : null}
      {learningMessage && <View style={[styles.learningHint, { backgroundColor: usesDarkInputSurface ? theme.colors.secondarySurface : theme.colors.softAccent }]}>
        <Text style={[styles.learningHintText, { color: theme.colors.primaryAccent }]}>{learningMessage}</Text>
        {recommendation.sampleCount > 0 && <Pressable accessibilityRole="button" accessibilityLabel="おすすめの準備時間を使う" onPress={() => applyDuration('preparationMinutes', recommendation.minutes, true)} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: theme.colors.primaryAccent, fontWeight: '700' }}>{recommendation.minutes}分を使う</Text></Pressable>}
      </View>}
      {isClock(selectedTime) && <><View style={[styles.timelineLine, { backgroundColor: theme.colors.primaryAccent }]}>
        <View style={[styles.timelineDot, { borderColor: theme.colors.primaryAccent, backgroundColor: theme.colors.surface }]} />
        <View style={[styles.timelineDot, styles.timelineMiddleDot, { borderColor: theme.colors.primaryAccent, backgroundColor: theme.colors.surface }]} />
        <View style={[styles.timelineDot, styles.timelineLastDot, { borderColor: theme.colors.primaryAccent, backgroundColor: theme.colors.surface }]} />
      </View>
      <View style={styles.momentRow}>
        <View style={styles.momentItem}><Text style={[styles.momentTime, fieldText]}>{formatLiveTime(moments.prepare)}</Text><Text style={[styles.momentLabel, secondaryText]}>準備開始</Text></View>
        <View style={[styles.momentItem, styles.momentCenter]}><Text style={[styles.momentTime, fieldText]}>{formatLiveTime(moments.leave)}</Text><Text style={[styles.momentLabel, secondaryText]}>出発</Text></View>
        <View style={[styles.momentItem, styles.momentLast]}><Text style={[styles.momentTime, fieldText]}>{formatLiveTime(moments.arrival)}</Text><Text style={[styles.momentLabel, secondaryText]}>到着</Text></View>
      </View></>}
    </View>}


    {!sharedOnly && <View style={[styles.sectionCard, panel]}>
      <Pressable accessibilityRole="button" accessibilityLabel="予定のメモを開く" accessibilityState={{expanded:memoExpanded}} onPress={()=>setMemoExpanded(value=>!value)} style={{minHeight:44,flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8}}>
        <Text style={[styles.cardTitle,fieldText,{marginBottom:0}]}>メモ（任意）</Text><Text style={secondaryText}>{plan.note?.trim()?plan.note.length+'文字入力済み':'未入力'} {memoExpanded?'⌃':'›'}</Text>
      </Pressable>
      {memoExpanded && <TextInput accessibilityLabel="個人予定のメモ" multiline maxLength={10000} editable={!submitting&&!submitDisabled}
        value={plan.note ?? ''} onChangeText={(note) => updatePlan({ note })}
        placeholder="自分用のメモ" placeholderTextColor={theme.colors.secondaryText}
        style={[styles.titleInput, input, { minHeight: 88, textAlignVertical: 'top' }]} />}
    </View>}
    </>}
  </>;
  const footer = (
    <View testID="plan-fixed-footer" style={[styles.submitArea, { borderColor: theme.colors.border, backgroundColor: theme.colors.surface, flexShrink: 0 }, pageLayout && { padding: 16, paddingBottom: 12 }]}>
      {submitError ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ color: theme.colors.danger, fontSize: 14, lineHeight: 22, marginBottom: 10 }}>{submitError}</Text> : null}
      {canUseReverse && isClock(selectedTime) && <Text style={[styles.finalTimeline, secondaryText]}>{formatLiveTime(moments.prepare)} 準備開始 ・ {formatLiveTime(moments.leave)} 出発</Text>}
      <Pressable accessibilityRole="button" accessibilityState={{ busy: submitting, disabled: submitting || submitDisabled }} disabled={submitting || submitDisabled} style={[styles.submitButton, { backgroundColor: theme.colors.primaryAccent, opacity: submitting || submitDisabled ? 0.65 : 1 }]} onPress={() => void handleSubmit()}>
        <Text style={[styles.submitButtonText, { color: onAccent }]}>{submitting ? '保存中…' : plan.id ? '変更を保存' : canUseReverse ? 'この予定を登録' : isDirectDeparture ? '出発時刻を登録' : '予定表に追加'}</Text>
      </Pressable>
      {!pageLayout && <Pressable accessibilityRole="button" accessibilityLabel="予定の追加を閉じる" style={[styles.bottomCloseButton, { borderColor: theme.colors.border, backgroundColor: usesDarkInputSurface ? theme.colors.secondarySurface : theme.colors.surface }]} onPress={onClose}>
        <Text style={[styles.bottomCloseButtonText, fieldText]}>閉じる</Text>
      </Pressable>}
    </View>
  );
  if (inlineCard) return <View pointerEvents={submitDisabled?'none':'auto'} style={styles.root}>{fields}</View>;
  if (pageLayout) return <KeyboardAvoidingView testID="plan-keyboard-avoidance" behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, minHeight: 0 }}>
    <View pointerEvents={submitting ? 'none' : 'auto'} accessibilityState={{ busy: submitting }} style={{ flex: 1, minHeight: 0 }}>
      <View style={{ paddingHorizontal: 18, paddingTop: 12, flexShrink: 0 }}>{header}</View>
      <ScrollView testID="plan-fields-scroll" style={{ flex: 1, minHeight: 0 }} contentContainerStyle={{ padding: 18, paddingBottom: 24, gap: 16 }} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>{registrationTarget}{fields}</ScrollView>
      {footer}
    </View>
  </KeyboardAvoidingView>;
  return <View pointerEvents={submitting ? 'none' : 'auto'} accessibilityState={{ busy: submitting }} style={styles.root}>{header}{fields}{footer}</View>;
}

const styles = StyleSheet.create({
  root: { gap: 16, paddingBottom: 12 },
  editorHeader: { paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  editorTitleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  editorTitle: { fontSize: 24, fontWeight: '900', letterSpacing: -0.6 },
  editorCopy: { marginTop: 5, fontSize: 12, lineHeight: 18, fontWeight: '600' },
  segmented: { flexDirection: 'row', padding: 3, borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  segmentedThree: { gap: 2 },
  segmentedDesign: { borderRadius: 18 },
  segmentButton: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  segmentActive: { shadowColor: '#4F6FED', shadowOpacity: 0.18, shadowOffset: { width: 0, height: 2 }, shadowRadius: 5, elevation: 2 },
  segmentText: { fontSize: 12, fontWeight: '900', textAlign: 'center', lineHeight: 16 },
  sectionCard: { borderWidth: 1, borderRadius: 18, padding: 16, shadowColor: '#1B2B4A', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 4 }, shadowRadius: 12, elevation: 1 },
  cardTitle: { fontSize: 19, fontWeight: '900', marginBottom: 14, letterSpacing: -0.25 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 7 },
  fieldLabel: { fontSize: 13, fontWeight: '800' },
  required: { fontSize: 12, fontWeight: '900' },
  optional: { fontSize: 12, fontWeight: '700' },
  titleInput: { minHeight: 52, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, fontSize: 16, fontWeight: '700' },
  dateTimeRow: { gap: 10, marginTop: 14 },
  dateTimeField: { minWidth: 0, flex: 1 },
  dateTimeButton: { minHeight: 54, borderWidth: 1, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11 },
  dateTimeIcon: { fontSize: 20, fontWeight: '900' },
  dateTimeValue: { flex: 1, fontSize: 14, fontWeight: '800' },
  endTimeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  endTimeButton: { minWidth: 112, flexGrow: 0 },
  mapButton: { marginTop: 12, minHeight: 48, borderWidth: 1.4, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  mapButtonText: { fontSize: 15, fontWeight: '900' },
  mapChevron: { fontSize: 24, fontWeight: '500', marginTop: -2 },
  destinationNote: { marginTop: 8, fontSize: 12, fontWeight: '600' },
  durationRows: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  durationRow: { flex: 1, minHeight: 72, paddingHorizontal: 10, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 3 },
  durationRowBorder: { borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth },
  durationLabel: { fontSize: 12, fontWeight: '800' },
  durationValue: { marginTop: 5, fontSize: 19, fontWeight: '900' },
  durationChevron: { fontSize: 22, fontWeight: '400' },
  timelineLine: { height: 2, marginHorizontal: 10, marginTop: 31, position: 'relative' },
  timelineDot: { position: 'absolute', width: 17, height: 17, borderRadius: 9, borderWidth: 3, left: -8, top: -7 },
  timelineMiddleDot: { left: '50%', marginLeft: -8 },
  timelineLastDot: { left: undefined, right: -8 },
  momentRow: { flexDirection: 'row', marginTop: 18 },
  momentItem: { flex: 1 },
  momentCenter: { alignItems: 'center' },
  momentLast: { alignItems: 'flex-end' },
  momentTime: { fontSize: 16, fontWeight: '900' },
  momentLabel: { marginTop: 3, fontSize: 12, fontWeight: '700' },
  learningHint: { marginTop: 16, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  learningHintText: { fontSize: 12, fontWeight: '800', lineHeight: 18 },
  submitArea: { paddingTop: 4, borderTopWidth: StyleSheet.hairlineWidth },
  finalTimeline: { marginBottom: 10, textAlign: 'center', fontSize: 13, fontWeight: '800' },
  submitButton: { minHeight: 54, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  submitButtonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '900' },
  bottomCloseButton: { minHeight: 52, marginTop: 10, borderWidth: 1, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  bottomCloseButtonText: { fontSize: 15, fontWeight: '900' },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(8, 14, 28, 0.42)' },
  durationSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 34 },
  sheetHandle: { alignSelf: 'center', width: 38, height: 4, borderRadius: 3, marginBottom: 18 },
  sheetTitle: { fontSize: 20, fontWeight: '900' },
  sheetCopy: { marginTop: 5, fontSize: 13, fontWeight: '600' },
  durationChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 18 },
  durationChoice: { minWidth: '30%', flexGrow: 1, height: 44, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  durationChoiceText: { fontSize: 14, fontWeight: '900' },
  customDuration: { marginTop: 16, borderRadius: 14, minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
  adjustButton: { width: 38, height: 38, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  adjustButtonText: { fontSize: 23, fontWeight: '500', marginTop: -2 },
  customDurationValue: { fontSize: 18, fontWeight: '900' },
  applyDurationButton: { marginTop: 14, minHeight: 48, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  applyDurationButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  darkPrimaryText: { color: '#F4F7FC' },
  darkSecondaryText: { color: '#B4C0D4' },
});
