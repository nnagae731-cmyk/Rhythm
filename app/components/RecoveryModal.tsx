import React from 'react';
import { Alert, InteractionManager, Modal, Platform, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { DesignMode, getThemeTokens } from '../theme';
import { createRecoveryRecord, formatEstimateTime, getRecoveryOptions, RecoveryOption, RecoveryRecord } from '../recovery';
import { calculateArrivalEstimate, getDepartureEstimateContext } from '../features/departure/arrivalEstimate';
import { departureNotificationRevision } from '../features/departure/departureNotificationPolicy';
import type { BehaviorEvent } from '../behaviorEvents';
import type { DepartureCheckIn } from '../departureCheckIn';
import { DeparturePlan } from '../types';
import { hasPremiumAccess, PlanTier } from '../premiumAccess';
import { ChicThemePalette } from '../theme';
import { TravelAppLaunchActions } from './TravelAppLaunchActions';
import { TravelAppSettings } from '../features/travel/travelApps';
import { PremiumGuideFeatureId } from '../premiumGuide';

type RecoveryModalProps = {
  visible: boolean;
  plan?: DeparturePlan;
  now: Date;
  designMode: DesignMode;
  onClose: () => void;
  onApply: (record: RecoveryRecord) => Promise<boolean> | boolean | void;
  onEditPlan?: (plan: DeparturePlan) => void;
  onDismiss?: () => void;
  behaviorEvents?: BehaviorEvent[];
  departureCheckIns?: DepartureCheckIn[];
  recoveryHistory?: RecoveryRecord[];
  sourceCurrent?: boolean;
  onPremium: (featureId?: PremiumGuideFeatureId) => void;
  styles: any;
  travelApps?: TravelAppSettings;
  planTier?: PlanTier;
  chicPalette?: ChicThemePalette;
  onOpenTravelAppSettings?: () => void;
  inlinePreview?: boolean;
  /** Premium GUIDE tutorial mode: show the real recovery UI without mutations. */
  readOnly?: boolean;
  guideOverlay?: React.ReactNode;
};

export function RecoveryModal({ visible, plan, now, designMode, onClose, onApply, onEditPlan, onDismiss, behaviorEvents = [], departureCheckIns = [], recoveryHistory = [], sourceCurrent = true, onPremium, styles, travelApps, planTier = 'free', chicPalette, onOpenTravelAppSettings, inlinePreview = false, readOnly = false, guideOverlay }: RecoveryModalProps) {
  const context = plan ? getDepartureEstimateContext(plan, now, behaviorEvents, departureCheckIns, recoveryHistory) : undefined;
  const [sessionPlan, setSessionPlan] = React.useState(plan);
  const [remainingText, setRemainingText] = React.useState(String(context?.remainingPreparationMinutes ?? 0));
  const [travelText, setTravelText] = React.useState(String(context?.travelMinutes ?? 0));
  const [contactEditing, setContactEditing] = React.useState(false);
  const [contactDraft, setContactDraft] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const savingRef = React.useRef(false);
  const pendingRecord = React.useRef<{ signature: string; record: RecoveryRecord } | undefined>(undefined);
  const afterDismiss = React.useRef<(() => void) | undefined>(undefined);
  const dismissed = React.useRef(false), alive = React.useRef(true);
  React.useEffect(() => { alive.current = true; return () => { alive.current = false; afterDismiss.current = undefined; }; }, []);
  // Initialize only at an actual opening/occurrence change, never on a clock tick or draft edit.
  React.useEffect(() => {
    if (!visible || !plan) return;
    const initial = getDepartureEstimateContext(plan, now, behaviorEvents, departureCheckIns, recoveryHistory);
    setSessionPlan(plan); setRemainingText(String(initial.remainingPreparationMinutes)); setTravelText(String(initial.travelMinutes));
    setContactEditing(false); setContactDraft(''); pendingRecord.current = undefined; dismissed.current = false;
  }, [visible, plan?.id, plan?.date]);
  if (!plan || !sessionPlan || !context) return null;
  const base = getThemeTokens(designMode, chicPalette?.id ?? 'cool');
  const themed = (designMode === 'chic' || designMode === 'photo') && chicPalette;
  const theme = themed ? { ...base, colors: { ...base.colors, primaryText: themed.textPrimary, secondaryText: themed.textSecondary, primaryAccent: themed.accent, surface: themed.cardSurface, screenBackground: themed.cardSurface, secondarySurface: themed.accentSoft, softAccent: themed.accentSoft, border: themed.border } } : base;
  const onAccent = themed ? themed.onAccent : designMode === 'dark' ? theme.colors.screenBackground : theme.colors.surface;
  const stale = !sourceCurrent || departureNotificationRevision(plan) !== departureNotificationRevision(sessionPlan);
  const minutes = (value: string) => /^\d+$/.test(value.trim()) ? Number(value) : NaN;
  const remaining = context.prepared || context.departedAt ? 0 : minutes(remainingText);
  const travel = minutes(travelText);
  const estimate = calculateArrivalEstimate(sessionPlan, now, remaining, travel, context.departedAt, context.deferrals);
  const options = getRecoveryOptions(sessionPlan, now, { remainingPreparationMinutes: remaining, travelMinutes: travel, departedAt: context.departedAt, deferrals: context.deferrals });
  const shortened = estimate ? calculateArrivalEstimate(sessionPlan, now, Math.max(0, remaining - estimate.lateMinutes), travel, context.departedAt, context.deferrals) : undefined;
  const canShorten = estimate && estimate.lateMinutes <= remaining && shortened && shortened.lateMinutes === 0;
  const blocked = readOnly || saving || stale || context.arrived || !estimate;
  const finishDismiss = () => {
    if (dismissed.current) return;
    dismissed.current = true;
    const action = afterDismiss.current; afterDismiss.current = undefined;
    onDismiss?.(); if (alive.current) action?.();
  };
  const close = (action?: () => void) => {
    if (savingRef.current) return;
    afterDismiss.current = action; onClose();
    if (Platform.OS !== 'ios') InteractionManager.runAfterInteractions(finishDismiss);
  };
  const closeThenPremium = (featureId?: PremiumGuideFeatureId) => close(() => onPremium(featureId));
  const apply = async (option: RecoveryOption) => {
    if (blocked || savingRef.current) return;
    if (!hasPremiumAccess(planTier, 'late_recovery')) { closeThenPremium('recovery'); return; }
    const at = new Date();
    const freshContext = getDepartureEstimateContext(plan, at, behaviorEvents, departureCheckIns, recoveryHistory);
    const fresh = getRecoveryOptions(sessionPlan, at, { remainingPreparationMinutes: remaining, travelMinutes: travel, departedAt: freshContext.departedAt, deferrals: freshContext.deferrals }).find(item => item.action === option.action);
    if (!fresh) return;
    const signature = JSON.stringify([departureNotificationRevision(sessionPlan), option.action, remaining, travel, freshContext.deferrals]);
    const record = pendingRecord.current?.signature === signature ? pendingRecord.current.record : createRecoveryRecord(sessionPlan, fresh, at);
    if (!record) { Alert.alert('この予定はまだ保存されていません'); return; }
    pendingRecord.current = { signature, record };
    savingRef.current = true; setSaving(true);
    let saved = false;
    try { saved = await onApply(record) === true; } catch { /* Parent persistence notice and the retained draft provide retry. */ }
    finally { savingRef.current = false; if (alive.current) setSaving(false); }
    if (!alive.current) return;
    if (saved) close();
    else Alert.alert('まだ反映できていません', '入力は保持しています。保存状態や予定の変更を確認して、もう一度お試しください。');
  };
  const select = (option: RecoveryOption) => {
    if (!hasPremiumAccess(planTier, 'late_recovery')) { closeThenPremium('recovery'); return; }
    if (option.action === 'contact') {
      setContactDraft(current => current || option.contactMessage || ''); setContactEditing(true); return;
    }
    if (option.action === 'delay_arrival') { if (onEditPlan) close(() => onEditPlan(plan)); return; }
    if (option.action === 'leave_now' && remaining > 0) {
      Alert.alert('今から出発しますか？', '準備が済んで実際に出発する場合だけ確定してください。準備完了時刻を自動では記録しません。', [{ text: '戻る', style: 'cancel' }, { text: '今から出発する', onPress: () => { void apply(option); } }]); return;
    }
    void apply(option);
  };
  const numberRow = (label: string, value: string, change: (text: string) => void, disabled = false) => <View key={label} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginVertical: 8 }}>
    <Text style={{ color: theme.colors.primaryText, flexGrow: 1 }}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={label + 'を5分減らす'} disabled={readOnly || saving || disabled} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' }} onPress={() => change(String(Math.max(0, (minutes(value) || 0) - 5)))}><Text style={{ color: theme.colors.primaryAccent }}>−</Text></Pressable>
    <TextInput accessibilityLabel={label} keyboardType="number-pad" value={disabled ? '0' : value} editable={!readOnly && !saving && !disabled} onChangeText={change} style={{ minHeight: 44, minWidth: 64, borderWidth: 1, borderRadius: 10, padding: 8, textAlign: 'center', borderColor: theme.colors.border, color: theme.colors.primaryText, backgroundColor: theme.colors.surface }} />
    <Text style={{ color: theme.colors.secondaryText }}>分</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={label + 'を5分増やす'} disabled={readOnly || saving || disabled} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' }} onPress={() => change(String((minutes(value) || 0) + 5))}><Text style={{ color: theme.colors.primaryAccent }}>＋</Text></Pressable>
  </View>;
  const recoveryBody = <>
    <View style={styles.modalHandle} />
    <View style={[styles.recoveryHeader, { backgroundColor: theme.colors.softAccent, borderColor: theme.colors.border, borderWidth: 1 }]}>
      <Text style={[styles.recoveryEyebrow, { color: theme.colors.primaryAccent }]}>ここから立て直す</Text>
      <Text style={[styles.recoveryTitle, { color: theme.colors.primaryText }]}>{plan.title}</Text>
      <Text style={[styles.recoverySummary, { color: theme.colors.primaryText }]}>約束の時刻 {sessionPlan.date} {sessionPlan.arrival}</Text>
      <Text style={[styles.recoverySummary, { color: theme.colors.primaryText }]}>{estimate ? '現在の到着見込み ' + formatEstimateTime(estimate.estimatedAt, now) : '時間を確認してください'}</Text>
      {estimate ? <Text style={{ color: theme.colors.secondaryText }}>{estimate.lateMinutes ? '遅刻見込み ' + estimate.lateMinutes + '分' : '残りの余裕 ' + estimate.spareMinutes + '分'}</Text> : null}
      {estimate && estimate.waitingMinutes > 0 ? <Text style={{ color: theme.colors.secondaryText }}>再通知の待ち 約{estimate.waitingMinutes}分を含む見込みです。今から出発する場合、この待ち時間は含めません。</Text> : null}
    </View>
    {stale ? <Text accessibilityRole="alert" style={{ color: theme.colors.primaryText }}>予定が更新されています。閉じて開き直してください。</Text> : null}
    {context.arrived ? <Text style={{ color: theme.colors.primaryText }}>この予定は到着済みです。</Text> : null}
    {numberRow('残りの準備時間', remainingText, setRemainingText, Boolean(context.prepared || context.departedAt))}
    {numberRow('移動時間', travelText, setTravelText)}
    <Text style={[styles.recoveryNote, { color: theme.colors.secondaryText }]}>調整中はプレビューです。余裕時間は移動時間へ加算しません。準備の目安が0分でも、準備完了を自動では記録しません。</Text>
    {estimate ? <Text style={[styles.recoveryPrompt, { color: theme.colors.primaryText }]}>{estimate.lateMinutes > 0 ? canShorten ? '準備を' + estimate.lateMinutes + '分短縮すると、約束の時刻に間に合う見込みです。' : '準備の短縮だけでは間に合わない見込みです。無理をせず、遅れる連絡を検討してください。' : 'この見込みなら約束の時刻に間に合います。安全に準備・移動しましょう。'}</Text> : null}
    {options.filter(option => option.action !== 'leave_now' || !context.departedAt).map(option => <Pressable key={option.action} accessibilityRole="button" disabled={Boolean(blocked || (option.action === 'delay_arrival' && !onEditPlan))} style={[styles.recoveryOption, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }, blocked && { opacity: 0.6 }]} onPress={() => select(option)}>
      <View style={{ flex: 1, minWidth: 0, paddingVertical: 10 }}><Text style={[styles.recoveryOptionTitle, { color: theme.colors.primaryText }]}>{option.title}</Text><Text style={[styles.recoveryOptionCopy, { color: theme.colors.secondaryText }]}>{option.description}</Text></View>
      <Text style={[styles.recoveryOptionArrow, { color: theme.colors.primaryAccent }]}>{hasPremiumAccess(planTier, 'late_recovery') ? '›' : 'Premium'}</Text>
    </Pressable>)}
    {saving ? <Text style={{ color: theme.colors.secondaryText }}>保存中…</Text> : null}
    {contactEditing && <View style={[styles.recoveryContactEditor, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <Text style={[styles.recoveryContactLabel, { color: theme.colors.primaryText }]}>共有する連絡文</Text>
      <TextInput accessibilityLabel="共有する連絡文" editable={!readOnly && !saving} value={contactDraft} onChangeText={setContactDraft} multiline selectTextOnFocus style={[styles.recoveryContactInput, { backgroundColor: theme.colors.secondarySurface, borderColor: theme.colors.border, color: theme.colors.primaryText }]} />
      <Text style={{ color: theme.colors.secondaryText }}>長押しでコピーできます。文章を確認してから共有してください。自動送信や連絡済みの記録はしません。</Text>
      <View style={styles.recoveryContactActions}><Pressable accessibilityRole="button" disabled={saving} onPress={() => setContactEditing(false)}><Text style={{ color: theme.colors.secondaryText }}>戻る</Text></Pressable><Pressable accessibilityRole="button" disabled={Boolean(blocked || !contactDraft.trim())} style={[styles.recoveryContactSend, { backgroundColor: theme.colors.primaryAccent }]} onPress={() => { void Share.share({ message: contactDraft.trim() }).catch(() => Alert.alert('共有できませんでした', '文章は保持しています。')); }}><Text style={{ color: onAccent }}>共有する</Text></Pressable></View>
    </View>}
    <Text style={[styles.recoveryNote, { color: theme.colors.secondaryText }]}>登録・入力した移動時間による目安です。位置情報の常時追跡やリアルタイム交通情報は使用しません。</Text>
    {!readOnly && plan.destination?.trim() ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}><TravelAppLaunchActions settings={travelApps} category="transit" destination={plan.destination} planTier={planTier} designMode={designMode} chicPalette={chicPalette} onPremium={closeThenPremium} onOpenSettings={onOpenTravelAppSettings} /><TravelAppLaunchActions settings={travelApps} category="taxi" destination={plan.destination} planTier={planTier} designMode={designMode} chicPalette={chicPalette} onPremium={closeThenPremium} onOpenSettings={onOpenTravelAppSettings} /></View> : null}
    <Pressable accessibilityRole="button" disabled={saving} onPress={() => close()}><Text style={[styles.cancelText, { color: theme.colors.secondaryText }]}>閉じる</Text></Pressable>
  </>;
  const content = inlinePreview ? <View>{recoveryBody}</View> : <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{recoveryBody}</ScrollView>;
  if (inlinePreview) return <View style={[styles.modalSheet, { backgroundColor: theme.colors.screenBackground, borderRadius: theme.radius.modal, position: 'relative', width: '100%', maxHeight: undefined, overflow: 'visible', zIndex: 20 }]} pointerEvents="none">{content}</View>;
  return <Modal visible={visible} transparent animationType="slide" onDismiss={finishDismiss} onRequestClose={() => close()}><Pressable style={styles.modalBackdrop} onPress={() => close()}><Pressable style={[styles.modalSheet, { backgroundColor: theme.colors.screenBackground, borderRadius: theme.radius.modal, position: 'relative' }]} onPress={event => event.stopPropagation()}>{content}{guideOverlay ? <View pointerEvents="box-none" style={{ position: 'absolute', left: 12, right: 12, bottom: 12 }}>{guideOverlay}</View> : null}</Pressable></Pressable></Modal>;
}
